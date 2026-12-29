-- 0004_storage_and_realtime.sql
-- Storage buckets, path-scoped tenant object policies, and org/campaign-scoped Realtime topic policies.

-- 1. Storage buckets
insert into storage.buckets (id, name, public)
values
  ('brand-assets', 'brand-assets', false),
  ('published-assets', 'published-assets', true)
on conflict (id) do update
set public = excluded.public;

-- Helper expression guard: first path segment before '/' must be a valid UUID matching an org the caller belongs to
-- brand-assets (private): authenticated org members read; owner/admin/editor upload/update; owner/admin delete
create policy "brand_assets_select_members"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(name, '/', 1))::uuid,
      array['owner', 'admin', 'editor', 'operator', 'viewer']
    )
  );

create policy "brand_assets_insert_editors"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'brand-assets'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(name, '/', 1))::uuid,
      array['owner', 'admin', 'editor']
    )
  );

create policy "brand_assets_update_editors"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(name, '/', 1))::uuid,
      array['owner', 'admin', 'editor']
    )
  )
  with check (
    bucket_id = 'brand-assets'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(name, '/', 1))::uuid,
      array['owner', 'admin', 'editor']
    )
  );

create policy "brand_assets_delete_admins"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(name, '/', 1))::uuid,
      array['owner', 'admin']
    )
  );

-- published-assets: public read (scoped to bucket_id), writes only by service_role
create policy "published_assets_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'published-assets');

-- 2. Realtime authorization on realtime.messages
-- Topic format: org:{org_id}:campaign:{campaign_id}
alter table realtime.messages enable row level security;

create policy "realtime_messages_receive_org_campaign"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.topic() ~* '^org:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:campaign:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(realtime.topic(), ':', 2))::uuid,
      array['owner', 'admin', 'editor', 'operator', 'viewer']
    )
    and exists (
      select 1
      from public.campaigns c
      where c.id = (split_part(realtime.topic(), ':', 4))::uuid
        and c.org_id = (split_part(realtime.topic(), ':', 2))::uuid
    )
  );

create policy "realtime_messages_send_org_campaign"
  on realtime.messages
  for insert
  to authenticated
  with check (
    realtime.topic() ~* '^org:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:campaign:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_role(
      (split_part(realtime.topic(), ':', 2))::uuid,
      array['owner', 'admin', 'editor', 'operator', 'viewer']
    )
    and exists (
      select 1
      from public.campaigns c
      where c.id = (split_part(realtime.topic(), ':', 4))::uuid
        and c.org_id = (split_part(realtime.topic(), ':', 2))::uuid
    )
  );
