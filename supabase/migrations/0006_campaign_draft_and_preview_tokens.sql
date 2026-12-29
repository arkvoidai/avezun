-- 0006_campaign_draft_and_preview_tokens.sql
-- Adds preview_tokens table (15-minute campaign-scoped draft preview tokens),
-- campaign status index, and atomic publish_campaign_tx RPC for publish & rollback.

create index if not exists campaigns_org_status_idx
  on public.campaigns (org_id, status);

create table public.preview_tokens (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  revoked_at timestamptz
);

create index preview_tokens_org_id_idx on public.preview_tokens (org_id);
create index preview_tokens_campaign_id_idx on public.preview_tokens (campaign_id);
create index preview_tokens_expires_at_idx on public.preview_tokens (expires_at);

alter table public.preview_tokens enable row level security;

revoke all on public.preview_tokens from public, anon, authenticated;
grant select (id, created_at, org_id, campaign_id, created_by, expires_at, revoked_at)
  on public.preview_tokens to authenticated;

create policy "preview_tokens_select_editors"
  on public.preview_tokens
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor']));

-- Atomic publish & rollback transaction called exclusively by the publish-campaign Edge Function (service_role).
create or replace function public.publish_campaign_tx(
  p_org_id uuid,
  p_campaign_id uuid,
  p_actor_id uuid,
  p_config_json jsonb,
  p_rollback_from_version_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_entitlement public.entitlements%rowtype;
  v_published_count int;
  v_next_version_no int;
  v_version public.campaign_versions%rowtype;
  v_action text;
begin
  select * into v_campaign
  from public.campaigns c
  where c.id = p_campaign_id
    and c.org_id = p_org_id
  for update;

  if not found then
    raise exception 'campaign_not_found' using errcode = 'P0002';
  end if;

  if v_campaign.status = 'archived' then
    raise exception 'campaign_archived' using errcode = 'P0001';
  end if;

  select * into v_entitlement
  from public.entitlements e
  where e.org_id = p_org_id
    and e.valid_from <= now()
    and e.valid_to >= now()
  order by e.valid_to desc, e.created_at desc
  limit 1;

  if not found then
    raise exception 'entitlement_expired_or_missing' using errcode = 'P0001';
  end if;

  if v_entitlement.plays_included <= 0 or v_entitlement.plays_used >= v_entitlement.plays_included then
    raise exception 'entitlement_plays_exhausted' using errcode = 'P0001';
  end if;

  if v_entitlement.campaigns_included <= 0 then
    raise exception 'entitlement_campaigns_exhausted' using errcode = 'P0001';
  end if;

  select count(*)::int into v_published_count
  from public.campaigns c
  where c.org_id = p_org_id
    and c.status = 'published'
    and c.id <> p_campaign_id;

  if v_published_count >= v_entitlement.campaigns_included then
    raise exception 'entitlement_campaigns_exhausted' using errcode = 'P0001';
  end if;

  select coalesce(max(cv.version_no), 0) + 1 into v_next_version_no
  from public.campaign_versions cv
  where cv.campaign_id = p_campaign_id;

  insert into public.campaign_versions (
    org_id,
    campaign_id,
    version_no,
    config_json,
    published_at,
    published_by
  )
  values (
    p_org_id,
    p_campaign_id,
    v_next_version_no,
    p_config_json,
    now(),
    p_actor_id
  )
  returning * into v_version;

  update public.campaigns
  set
    current_version_id = v_version.id,
    status = 'published'
  where id = p_campaign_id
    and org_id = p_org_id;

  v_action := case
    when p_rollback_from_version_id is not null then 'campaign.rolled_back'
    else 'campaign.version_published'
  end;

  insert into public.audit_log (
    org_id,
    actor_id,
    action,
    target_table,
    target_id,
    metadata
  )
  values (
    p_org_id,
    p_actor_id,
    v_action,
    'campaigns',
    p_campaign_id,
    jsonb_build_object(
      'version_id', v_version.id,
      'version_no', v_version.version_no,
      'slug', v_campaign.slug,
      'rollback_from_version_id', p_rollback_from_version_id
    )
  );

  return jsonb_build_object(
    'version_id', v_version.id,
    'version_no', v_version.version_no,
    'published_at', v_version.published_at,
    'slug', v_campaign.slug
  );
end;
$$;

revoke all on function public.publish_campaign_tx(uuid, uuid, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.publish_campaign_tx(uuid, uuid, uuid, jsonb, uuid) to service_role;
