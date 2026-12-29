-- 0007_play_columns.sql
-- Adds operator pause state on campaigns, session metadata/anti-abuse columns and indexes
-- on play_sessions, and atomic increment_plays + submit_play_session_tx RPCs.

alter table public.campaigns
  add column if not exists is_paused boolean not null default false;

alter table public.play_sessions
  add column if not exists issued_at timestamptz not null default now(),
  add column if not exists device_hash text,
  add column if not exists ip_hash text,
  add column if not exists reject_reason text;

create index if not exists play_sessions_campaign_created_idx
  on public.play_sessions (campaign_id, created_at desc);

create index if not exists play_sessions_campaign_device_idx
  on public.play_sessions (campaign_id, device_hash, created_at desc)
  where device_hash is not null;

-- Append safe metadata columns to the existing staff_play_sessions view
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
  score,
  issued_at,
  reject_reason
from public.play_sessions;

-- Re-affirm strict column-level privileges so staff never see token_hash, seed, input_log, device_hash, or ip_hash
revoke all on public.play_sessions from public, anon, authenticated;
grant select (
  id,
  created_at,
  org_id,
  campaign_id,
  version_id,
  issued_at,
  status,
  expires_at,
  submitted_at,
  score,
  reject_reason
) on public.play_sessions to authenticated;

revoke all on public.staff_play_sessions from public, anon;
grant select on public.staff_play_sessions to authenticated;

-- Atomically increment plays_used on the active valid entitlement for an org.
-- Returns false when expired or exhausted so callers can fail closed without oversubscribing quota.
create or replace function public.increment_plays(p_org uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entitlement_id uuid;
begin
  select e.id into v_entitlement_id
  from public.entitlements e
  where e.org_id = p_org
    and e.valid_from <= now()
    and e.valid_to >= now()
    and e.plays_used < e.plays_included
  order by e.valid_to desc, e.created_at desc
  limit 1
  for update;

  if not found then
    return false;
  end if;

  update public.entitlements
  set plays_used = plays_used + 1
  where id = v_entitlement_id
    and plays_used < plays_included;

  return found;
end;
$$;

revoke all on function public.increment_plays(uuid) from public, anon, authenticated;
grant execute on function public.increment_plays(uuid) to service_role;

-- Atomically finalize a single-use play_session and increment entitlement usage inside one transaction.
create or replace function public.submit_play_session_tx(
  p_session_id uuid,
  p_status text,
  p_input_log jsonb,
  p_score int,
  p_reject_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.play_sessions%rowtype;
  v_incremented boolean;
  v_submitted_at timestamptz := now();
begin
  if p_status not in ('submitted', 'rejected') then
    raise exception 'Invalid submit status: %', p_status using errcode = '22023';
  end if;

  select * into v_session
  from public.play_sessions ps
  where ps.id = p_session_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'SESSION_NOT_FOUND');
  end if;

  if v_session.status <> 'issued' then
    return jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_SUBMITTED',
      'current_status', v_session.status
    );
  end if;

  if v_session.expires_at < v_submitted_at then
    update public.play_sessions
    set
      status = 'expired',
      submitted_at = v_submitted_at,
      reject_reason = 'SESSION_EXPIRED'
    where id = p_session_id;

    return jsonb_build_object('ok', false, 'code', 'SESSION_EXPIRED');
  end if;

  if p_status = 'rejected' then
    update public.play_sessions
    set
      status = 'rejected',
      submitted_at = v_submitted_at,
      input_log = p_input_log,
      score = null,
      reject_reason = coalesce(p_reject_reason, 'VERIFICATION_FAILED')
    where id = p_session_id;

    return jsonb_build_object(
      'ok', false,
      'code', coalesce(p_reject_reason, 'VERIFICATION_FAILED')
    );
  end if;

  v_incremented := public.increment_plays(v_session.org_id);
  if not v_incremented then
    update public.play_sessions
    set
      status = 'rejected',
      submitted_at = v_submitted_at,
      input_log = p_input_log,
      score = null,
      reject_reason = 'QUOTA_EXHAUSTED'
    where id = p_session_id;

    return jsonb_build_object('ok', false, 'code', 'QUOTA_EXHAUSTED');
  end if;

  update public.play_sessions
  set
    status = 'submitted',
    submitted_at = v_submitted_at,
    input_log = p_input_log,
    score = p_score,
    reject_reason = null
  where id = p_session_id;

  return jsonb_build_object(
    'ok', true,
    'code', 'OK',
    'score', p_score,
    'org_id', v_session.org_id,
    'campaign_id', v_session.campaign_id
  );
end;
$$;

revoke all on function public.submit_play_session_tx(uuid, text, jsonb, int, text) from public, anon, authenticated;
grant execute on function public.submit_play_session_tx(uuid, text, jsonb, int, text) to service_role;
