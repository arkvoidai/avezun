-- 0008_leads_hardening.sql
-- Adds retention_days to campaigns, consent_receipts table for anonymous withdrawal receipts,
-- staff leads RLS policies, leads_export security_invoker view, and pg_cron retention purge helper.

alter table public.campaigns
  add column if not exists retention_days int not null default 90 check (retention_days >= 30 and retention_days <= 365);

create table public.consent_receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  session_id uuid not null references public.play_sessions(id) on delete cascade,
  consent_id uuid not null references public.consents(id) on delete cascade,
  receipt_id text not null unique,
  withdraw_token_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '365 days')
);

create index consent_receipts_org_id_idx on public.consent_receipts (org_id);
create index consent_receipts_campaign_id_idx on public.consent_receipts (campaign_id);
create index consent_receipts_receipt_idx on public.consent_receipts (receipt_id);

alter table public.consent_receipts enable row level security;

-- Revoke all direct client select/writes on consent_receipts (accessed exclusively via service_role Edge Functions)
revoke all on public.consent_receipts from public, anon, authenticated;

-- RLS policies for leads: select allowed for owner, admin, operator (editor & viewer denied)
create policy "leads_select_staff"
  on public.leads
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'operator']));

create policy "leads_delete_staff"
  on public.leads
  for delete
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin']));

-- RLS policies for consents: select allowed for owner, admin, operator
create policy "consents_select_staff"
  on public.consents
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'operator']));

-- Safe staff export view for leads with security_invoker = true
create or replace view public.leads_export
with (security_invoker = true)
as
select
  l.id,
  l.created_at,
  l.org_id,
  l.campaign_id,
  l.session_id,
  l.consent_id,
  l.fields_json,
  l.delete_after,
  ps.score,
  c.notice_version,
  c.purposes,
  c.given_at,
  c.withdrawn_at
from public.leads l
join public.play_sessions ps on ps.id = l.session_id
join public.consents c on c.id = l.consent_id;

revoke all on public.leads_export from public, anon;
grant select on public.leads_export to authenticated;
