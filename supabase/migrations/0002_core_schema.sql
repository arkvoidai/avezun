-- 0002_core_schema.sql
-- Multi-tenant core tables, indexes, constraints, and immutability / ownership integrity triggers.

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) > 0),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  plan_key text not null default 'none',
  status text not null default 'active'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'operator', 'viewer')),
  unique (org_id, user_id)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  brand_json jsonb not null default '{}'::jsonb,
  archived_at timestamptz
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  current_version_id uuid null,
  draft_json jsonb not null default '{}'::jsonb,
  last_exported_at timestamptz null
);

create table public.campaign_versions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  version_no int not null check (version_no > 0),
  config_json jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users(id) on delete set null,
  unique (campaign_id, version_no)
);

alter table public.campaigns
  add constraint campaigns_current_version_fk
  foreign key (current_version_id)
  references public.campaign_versions(id)
  on delete set null;

create table public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  version_id uuid not null references public.campaign_versions(id) on delete restrict,
  seed text not null,
  token_hash text not null,
  status text not null default 'issued' check (status in ('issued', 'submitted', 'rejected', 'expired')),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  input_log jsonb check (input_log is null or pg_column_size(input_log) < 204800),
  score int
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  notice_version text not null,
  purposes text[] not null default '{}',
  given_at timestamptz not null,
  withdrawn_at timestamptz,
  text_snapshot text not null
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  session_id uuid not null references public.play_sessions(id) on delete cascade,
  consent_id uuid not null references public.consents(id) on delete restrict,
  fields_json jsonb not null default '{}'::jsonb,
  delete_after timestamptz not null
);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  plan_key text not null,
  plays_included int not null check (plays_included >= 0),
  plays_used int not null default 0 check (plays_used >= 0),
  clients_included int not null check (clients_included >= 0),
  campaigns_included int not null check (campaigns_included >= 0),
  valid_from timestamptz not null,
  valid_to timestamptz not null
);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  provider text not null,
  provider_ref text not null,
  amount_minor bigint not null,
  currency text not null,
  status text not null,
  raw jsonb not null default '{}'::jsonb,
  unique (provider, provider_ref)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  actor_id uuid,
  action text not null,
  target_table text not null,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip inet
);

-- Required indexes
create index memberships_org_id_idx on public.memberships (org_id);
create index memberships_user_id_idx on public.memberships (user_id);
create index clients_org_id_idx on public.clients (org_id);
create index campaigns_org_id_idx on public.campaigns (org_id);
create index campaigns_client_id_idx on public.campaigns (client_id);
create index campaign_versions_org_id_idx on public.campaign_versions (org_id);
create index campaign_versions_campaign_id_idx on public.campaign_versions (campaign_id);
create index play_sessions_org_id_idx on public.play_sessions (org_id);
create index play_sessions_campaign_id_idx on public.play_sessions (campaign_id);
create unique index play_sessions_token_hash_uidx on public.play_sessions (token_hash);
create index consents_org_id_idx on public.consents (org_id);
create index leads_org_id_idx on public.leads (org_id);
create index leads_campaign_id_idx on public.leads (campaign_id);
create index leads_delete_after_idx on public.leads (delete_after);
create index entitlements_org_id_idx on public.entitlements (org_id);
create index payment_events_org_id_idx on public.payment_events (org_id);
create index audit_log_org_id_idx on public.audit_log (org_id);
create index audit_log_org_created_idx on public.audit_log (org_id, created_at desc);

-- Immutable campaign_versions enforcement
create or replace function public.prevent_campaign_version_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'campaign_versions rows are immutable and cannot be modified or deleted';
end;
$$;

create trigger campaign_versions_immutable
  before update or delete on public.campaign_versions
  for each row
  execute function public.prevent_campaign_version_mutation();
