-- 0003_security_functions_and_rls.sql
-- Role checks, membership governance, audit triggers, scheduled lead purge, and RLS policies.

-- 1. Role check helper (SECURITY DEFINER, empty search_path)
create or replace function public.has_role(p_org uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = p_org
      and m.user_id = auth.uid()
      and m.role = any(p_roles)
  );
$$;

revoke all on function public.has_role(uuid, text[]) from public, anon;
grant execute on function public.has_role(uuid, text[]) to authenticated, service_role;

-- 2. Membership governance trigger:
--    a) Never remove or demote the last owner of an existing organisation.
--    b) Only an owner (or service_role) may grant, modify, or remove the owner role.
create or replace function public.enforce_membership_governance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining_owners int;
  v_caller_uid uuid;
begin
  v_caller_uid := auth.uid();

  if tg_op = 'INSERT' then
    if new.role = 'owner' and v_caller_uid is not null then
      if not public.has_role(new.org_id, array['owner']) then
        raise exception 'only an owner may grant the owner role';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id then
      raise exception 'membership org_id cannot be reassigned';
    end if;

    if (old.role = 'owner' or new.role = 'owner') and v_caller_uid is not null then
      if not public.has_role(old.org_id, array['owner']) then
        raise exception 'only an owner may grant or revoke the owner role';
      end if;
    end if;

    if old.role = 'owner' and new.role <> 'owner' then
      select count(*) into v_remaining_owners
      from public.memberships m
      where m.org_id = old.org_id
        and m.role = 'owner'
        and m.id <> old.id;

      if v_remaining_owners = 0 then
        raise exception 'cannot demote the last owner of an organisation';
      end if;
    end if;

    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.role = 'owner' then
      if v_caller_uid is not null and not public.has_role(old.org_id, array['owner']) then
        raise exception 'only an owner may remove an owner';
      end if;

      select count(*) into v_remaining_owners
      from public.memberships m
      where m.org_id = old.org_id
        and m.role = 'owner'
        and m.id <> old.id;

      if v_remaining_owners = 0 then
        raise exception 'cannot remove the last owner of an organisation';
      end if;
    end if;

    return old;
  end if;

  return null;
end;
$$;

revoke all on function public.enforce_membership_governance() from public, anon;

create trigger memberships_governance_guard
  before insert or update or delete on public.memberships
  for each row
  execute function public.enforce_membership_governance();

-- 3. Audit trigger for campaign publish, lead export marker, membership role/removal, and lead deletion
create or replace function public.audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
begin
  v_actor := auth.uid();

  if tg_table_name = 'campaigns' and tg_op = 'UPDATE' then
    if old.status is distinct from new.status and new.status = 'published' then
      insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
      values (
        new.org_id,
        v_actor,
        'campaign.published',
        'campaigns',
        new.id,
        jsonb_build_object('version_id', new.current_version_id, 'slug', new.slug)
      );
    end if;

    if old.last_exported_at is distinct from new.last_exported_at and new.last_exported_at is not null then
      insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
      values (
        new.org_id,
        v_actor,
        'lead.export_marker',
        'campaigns',
        new.id,
        jsonb_build_object('exported_at', new.last_exported_at)
      );
    end if;
    return new;
  end if;

  if tg_table_name = 'memberships' then
    if tg_op = 'UPDATE' and old.role is distinct from new.role then
      insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
      values (
        new.org_id,
        v_actor,
        'membership.role_changed',
        'memberships',
        new.id,
        jsonb_build_object('user_id', new.user_id, 'old_role', old.role, 'new_role', new.role)
      );
      return new;
    elsif tg_op = 'DELETE' then
      -- Only log if parent organisation still exists
      if exists (select 1 from public.organisations o where o.id = old.org_id) then
        insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
        values (
          old.org_id,
          v_actor,
          'membership.removed',
          'memberships',
          old.id,
          jsonb_build_object('user_id', old.user_id, 'old_role', old.role)
        );
      end if;
      return old;
    end if;
    return coalesce(new, old);
  end if;

  if tg_table_name = 'leads' and tg_op = 'DELETE' then
    if exists (select 1 from public.organisations o where o.id = old.org_id) then
      insert into public.audit_log (org_id, actor_id, action, target_table, target_id, metadata)
      values (
        old.org_id,
        v_actor,
        'lead.deleted',
        'leads',
        old.id,
        jsonb_build_object('campaign_id', old.campaign_id)
      );
    end if;
    return old;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.audit_trigger() from public, anon;

create trigger campaigns_audit_trigger
  after update on public.campaigns
  for each row
  execute function public.audit_trigger();

create trigger memberships_audit_trigger
  after update or delete on public.memberships
  for each row
  execute function public.audit_trigger();

create trigger leads_audit_trigger
  after delete on public.leads
  for each row
  execute function public.audit_trigger();

-- 4. Expired lead purge helper
-- NOTE: Schedule public.purge_expired_leads() with pg_cron or a Supabase scheduled Edge Function later.
create or replace function public.purge_expired_leads()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_deleted integer := 0;
begin
  with purged as (
    delete from public.leads
    where delete_after < now()
    returning org_id, id
  ),
  per_org as (
    select org_id, count(*)::integer as deleted_count
    from purged
    group by org_id
  ),
  logged as (
    insert into public.audit_log (org_id, actor_id, action, target_table, metadata)
    select
      p.org_id,
      null,
      'leads.purged',
      'leads',
      jsonb_build_object('deleted_count', p.deleted_count, 'purged_at', now())
    from per_org p
    returning (metadata->>'deleted_count')::integer as cnt
  )
  select coalesce(sum(cnt), 0)::integer into v_total_deleted
  from logged;

  return v_total_deleted;
end;
$$;

revoke all on function public.purge_expired_leads() from public, anon, authenticated;
grant execute on function public.purge_expired_leads() to service_role;

-- 5. Safe staff view for play_sessions omitting token_hash, seed, and input_log
create or replace view public.staff_play_sessions
with (security_invoker = true)
as
select
  id,
  created_at,
  org_id,
  campaign_id,
  version_id,
  status,
  expires_at,
  submitted_at,
  score
from public.play_sessions;

-- 6. Enable RLS on EVERY table and remove anon privileges
alter table public.organisations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.clients enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_versions enable row level security;
alter table public.play_sessions enable row level security;
alter table public.consents enable row level security;
alter table public.leads enable row level security;
alter table public.entitlements enable row level security;
alter table public.payment_events enable row level security;
alter table public.audit_log enable row level security;

revoke all on
  public.spike_check,
  public.organisations,
  public.profiles,
  public.memberships,
  public.clients,
  public.campaigns,
  public.campaign_versions,
  public.play_sessions,
  public.consents,
  public.leads,
  public.entitlements,
  public.payment_events,
  public.audit_log,
  public.staff_play_sessions
from anon;

-- Column-level restriction on play_sessions so staff clients cannot read token_hash, seed, or input_log
revoke all on public.play_sessions from authenticated;
grant select (id, created_at, org_id, campaign_id, version_id, status, expires_at, submitted_at, score)
  on public.play_sessions to authenticated;
grant select on public.staff_play_sessions to authenticated;

-- 7. Row-level security policies (zero using (true) anywhere)

-- organisations: members select their org; only owner updates
create policy "organisations_select_members"
  on public.organisations
  for select
  to authenticated
  using (public.has_role(id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

create policy "organisations_update_owner"
  on public.organisations
  for update
  to authenticated
  using (public.has_role(id, array['owner']))
  with check (public.has_role(id, array['owner']));

-- profiles: self read/insert/update, plus read teammates in same org
create policy "profiles_select_self_or_teammate"
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and public.has_role(m.org_id, array['owner', 'admin', 'editor', 'operator', 'viewer'])
    )
  );

create policy "profiles_insert_self"
  on public.profiles
  for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_update_self"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- memberships: members select org rows; owner/admin insert/update/delete; only owner grants/removes owner role
create policy "memberships_select_members"
  on public.memberships
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

create policy "memberships_insert_owner_admin"
  on public.memberships
  for insert
  to authenticated
  with check (
    (role <> 'owner' and public.has_role(org_id, array['owner', 'admin']))
    or (role = 'owner' and public.has_role(org_id, array['owner']))
  );

create policy "memberships_update_owner_admin"
  on public.memberships
  for update
  to authenticated
  using (
    (role <> 'owner' and public.has_role(org_id, array['owner', 'admin']))
    or (role = 'owner' and public.has_role(org_id, array['owner']))
  )
  with check (
    (role <> 'owner' and public.has_role(org_id, array['owner', 'admin']))
    or (role = 'owner' and public.has_role(org_id, array['owner']))
  );

create policy "memberships_delete_owner_admin"
  on public.memberships
  for delete
  to authenticated
  using (
    (role <> 'owner' and public.has_role(org_id, array['owner', 'admin']))
    or (role = 'owner' and public.has_role(org_id, array['owner']))
  );

-- clients: all members select; owner/admin/editor insert/update; owner/admin delete
create policy "clients_select_members"
  on public.clients
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

create policy "clients_insert_editors"
  on public.clients
  for insert
  to authenticated
  with check (public.has_role(org_id, array['owner', 'admin', 'editor']));

create policy "clients_update_editors"
  on public.clients
  for update
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor']))
  with check (public.has_role(org_id, array['owner', 'admin', 'editor']));

create policy "clients_delete_admins"
  on public.clients
  for delete
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- campaigns: all members select; owner/admin/editor insert/update; owner/admin delete
create policy "campaigns_select_members"
  on public.campaigns
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

create policy "campaigns_insert_editors"
  on public.campaigns
  for insert
  to authenticated
  with check (
    public.has_role(org_id, array['owner', 'admin', 'editor'])
    and exists (
      select 1 from public.clients c
      where c.id = campaigns.client_id
        and c.org_id = campaigns.org_id
    )
  );

create policy "campaigns_update_editors"
  on public.campaigns
  for update
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor']))
  with check (
    public.has_role(org_id, array['owner', 'admin', 'editor'])
    and exists (
      select 1 from public.clients c
      where c.id = campaigns.client_id
        and c.org_id = campaigns.org_id
    )
  );

create policy "campaigns_delete_admins"
  on public.campaigns
  for delete
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- campaign_versions: select by org members; service-role Edge Functions only for insert
create policy "campaign_versions_select_members"
  on public.campaign_versions
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

-- play_sessions: select (non-sensitive columns only) by org members; writes via service role only
create policy "play_sessions_select_members"
  on public.play_sessions
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

-- consents: select by org members; writes via service role only
create policy "consents_select_members"
  on public.consents
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']));

-- leads: owner/admin/operator select only (editors and viewers denied); writes via service role only
create policy "leads_select_operators_and_admins"
  on public.leads
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'operator']));

-- entitlements: owner and admin select; no client writes
create policy "entitlements_select_admins"
  on public.entitlements
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- payment_events: owner and admin select; no client writes
create policy "payment_events_select_admins"
  on public.payment_events
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- audit_log: owner and admin select; no client writes
create policy "audit_log_select_admins"
  on public.audit_log
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));
