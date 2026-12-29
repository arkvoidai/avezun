-- 0005_invites.sql
-- Invites table, RLS policies, slug check helper, rate-limit table, and atomic Edge Function transactions.

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(btrim(email)) > 0),
  role text not null check (role in ('owner', 'admin', 'editor', 'operator', 'viewer')),
  token_hash text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_at timestamptz,
  revoked_at timestamptz
);

create index invites_org_id_idx on public.invites (org_id);
create index invites_org_email_idx on public.invites (org_id, email);
create index invites_expires_at_idx on public.invites (expires_at);

alter table public.invites enable row level security;

revoke all on public.invites from public, anon, authenticated;
grant select (id, created_at, org_id, email, role, invited_by, expires_at, used_at, revoked_at)
  on public.invites to authenticated;

create policy "invites_select_admins"
  on public.invites
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- Fixed-window Edge Function rate limit store (service_role RPC only; no client access).
-- Limit note: Expired window keys remain inert until overwritten by the same key or pruned periodically.
create table public.function_rate_limits (
  rate_key text primary key,
  window_start timestamptz not null default now(),
  hit_count int not null default 1 check (hit_count >= 1)
);

alter table public.function_rate_limits enable row level security;
revoke all on public.function_rate_limits from public, anon, authenticated;

create or replace function public.consume_rate_limit(
  p_rate_key text,
  p_limit int,
  p_window_seconds int
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_count int;
begin
  insert into public.function_rate_limits (rate_key, window_start, hit_count)
  values (p_rate_key, v_now, 1)
  on conflict (rate_key) do update
    set
      window_start = case
        when public.function_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
          then v_now
        else public.function_rate_limits.window_start
      end,
      hit_count = case
        when public.function_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
          then 1
        else public.function_rate_limits.hit_count + 1
      end
  returning hit_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, int, int) to service_role;

-- Safe boolean slug availability check for authenticated onboarding users without exposing other org rows
create or replace function public.is_org_slug_available(p_slug text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(coalesce(p_slug, '')));
  if v_clean !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.organisations o
    where o.slug = v_clean
  );
end;
$$;

revoke all on function public.is_org_slug_available(text) from public, anon;
grant execute on function public.is_org_slug_available(text) to authenticated, service_role;

-- Atomic transaction for create-organisation Edge Function
create or replace function public.create_organisation_tx(
  p_user_id uuid,
  p_name text,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organisations%rowtype;
begin
  if exists (select 1 from public.organisations o where o.slug = p_slug) then
    raise exception 'slug_taken' using errcode = '23505';
  end if;

  insert into public.organisations (name, slug, plan_key, status)
  values (p_name, p_slug, 'none', 'active')
  returning * into v_org;

  insert into public.memberships (org_id, user_id, role)
  values (v_org.id, p_user_id, 'owner');

  insert into public.entitlements (
    org_id,
    plan_key,
    plays_included,
    plays_used,
    clients_included,
    campaigns_included,
    valid_from,
    valid_to
  )
  values (
    v_org.id,
    'none',
    0,
    0,
    0,
    0,
    now(),
    now() + interval '3650 days'
  );

  insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
  values (
    v_org.id,
    p_user_id,
    'organisation.created',
    'organisations',
    v_org.id,
    jsonb_build_object('slug', v_org.slug, 'plan_key', v_org.plan_key)
  );

  return to_jsonb(v_org);
end;
$$;

revoke all on function public.create_organisation_tx(uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_organisation_tx(uuid, text, text) to service_role;

-- Atomic transaction for accept-invite Edge Function
create or replace function public.accept_invite_tx(
  p_user_id uuid,
  p_email text,
  p_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invites%rowtype;
  v_membership_id uuid;
begin
  select * into v_invite
  from public.invites i
  where i.token_hash = p_token_hash
  for update;

  if not found then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;

  if v_invite.revoked_at is not null then
    raise exception 'invite_revoked' using errcode = 'P0001';
  end if;

  if v_invite.used_at is not null then
    raise exception 'invite_used' using errcode = 'P0001';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;

  if lower(btrim(v_invite.email)) <> lower(btrim(coalesce(p_email, ''))) then
    raise exception 'invite_email_mismatch' using errcode = '42501';
  end if;

  insert into public.memberships (org_id, user_id, role)
  values (v_invite.org_id, p_user_id, v_invite.role)
  on conflict (org_id, user_id) do nothing
  returning id into v_membership_id;

  update public.invites
  set used_at = now()
  where id = v_invite.id;

  insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
  values (
    v_invite.org_id,
    p_user_id,
    'invite.accepted',
    'invites',
    v_invite.id,
    jsonb_build_object('role', v_invite.role, 'membership_id', v_membership_id)
  );

  return jsonb_build_object(
    'org_id', v_invite.org_id,
    'role', v_invite.role
  );
end;
$$;

revoke all on function public.accept_invite_tx(uuid, text, text) from public, anon, authenticated;
grant execute on function public.accept_invite_tx(uuid, text, text) to service_role;
