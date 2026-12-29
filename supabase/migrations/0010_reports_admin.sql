-- 0010_reports_admin.sql
-- Adds report_links, domains, platform_admins, plans table, white_label & custom_domain entitlements,
-- and platform admin security functions.

alter table public.entitlements
  add column if not exists white_label boolean not null default false,
  add column if not exists custom_domain boolean not null default false;

create table public.report_links (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null
);

create index report_links_org_id_idx on public.report_links (org_id);
create index report_links_campaign_id_idx on public.report_links (campaign_id);
create index report_links_token_hash_idx on public.report_links (token_hash);

create table public.domains (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  hostname text not null unique,
  verified_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'verified', 'failed'))
);

create index domains_org_id_idx on public.domains (org_id);
create index domains_hostname_idx on public.domains (hostname);

create table public.platform_admins (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null unique references auth.users(id) on delete cascade
);

create index platform_admins_user_id_idx on public.platform_admins (user_id);

create table public.plans (
  key text primary key,
  name text not null,
  price_note text not null,
  limits jsonb not null default '{}'::jsonb
);

insert into public.plans (key, name, price_note, limits) values
  ('free', 'Free Trial', '£0 / forever', '{"plays": 100, "clients": 1, "campaigns": 1, "white_label": false, "custom_domain": false}'::jsonb),
  ('starter', 'Starter Event', '£299 / event (hypothesis)', '{"plays": 2500, "clients": 5, "campaigns": 3, "white_label": false, "custom_domain": false}'::jsonb),
  ('pro', 'Professional Agency', '£799 / month (hypothesis)', '{"plays": 15000, "clients": 25, "campaigns": 15, "white_label": true, "custom_domain": false}'::jsonb),
  ('enterprise', 'Enterprise Custom', '£1,999 / month (hypothesis)', '{"plays": 100000, "clients": 100, "campaigns": 50, "white_label": true, "custom_domain": true}'::jsonb),
  ('custom', 'Unlimited Custom', 'Custom pricing', '{"plays": 999999, "clients": 999, "campaigns": 999, "white_label": true, "custom_domain": true}'::jsonb)
on conflict (key) do nothing;

-- SECURITY DEFINER function to check if current user is platform admin
create or replace function public.is_platform_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = auth.uid()
  );
end;
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated, service_role;

-- Enable RLS
alter table public.report_links enable row level security;
alter table public.domains enable row level security;
alter table public.platform_admins enable row level security;
alter table public.plans enable row level security;

revoke all on public.report_links from public, anon, authenticated;
grant select, insert, update on public.report_links to authenticated;

revoke all on public.domains from public, anon, authenticated;
grant select, insert, update, delete on public.domains to authenticated;

revoke all on public.platform_admins from public, anon, authenticated;
grant select on public.platform_admins to authenticated;

revoke all on public.plans from public, anon;
grant select on public.plans to anon, authenticated, service_role;

-- RLS policies
create policy "report_links_org_access"
  on public.report_links
  for all
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']))
  with check (public.has_role(org_id, array['owner', 'admin', 'editor']));

create policy "domains_org_access"
  on public.domains
  for all
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator', 'viewer']))
  with check (public.has_role(org_id, array['owner', 'admin']));

create policy "platform_admins_select"
  on public.platform_admins
  for select
  to authenticated
  using (public.is_platform_admin());
