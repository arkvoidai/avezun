-- supabase/tests/cross_tenant.sql
-- Verifies strict cross-tenant isolation, role enforcement, immutability triggers,
-- column-level protections, Storage bucket policies, and Realtime topic policies.
-- Wrapped in BEGIN ... ROLLBACK so no test records persist after execution.

begin;

do $$
declare
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_user_c uuid := gen_random_uuid();

  v_org_a uuid := gen_random_uuid();
  v_org_b uuid := gen_random_uuid();

  v_client_a uuid := gen_random_uuid();
  v_client_b uuid := gen_random_uuid();

  v_campaign_a uuid := gen_random_uuid();
  v_campaign_b uuid := gen_random_uuid();

  v_version_a uuid := gen_random_uuid();
  v_version_b uuid := gen_random_uuid();

  v_session_a uuid := gen_random_uuid();
  v_session_b uuid := gen_random_uuid();

  v_consent_a uuid := gen_random_uuid();
  v_consent_b uuid := gen_random_uuid();

  v_lead_a uuid := gen_random_uuid();
  v_lead_b uuid := gen_random_uuid();

  v_entitlement_a uuid := gen_random_uuid();
  v_entitlement_b uuid := gen_random_uuid();

  v_payment_a uuid := gen_random_uuid();
  v_payment_b uuid := gen_random_uuid();

  v_audit_a uuid := gen_random_uuid();
  v_audit_b uuid := gen_random_uuid();

  v_invite_a uuid := gen_random_uuid();
  v_invite_b uuid := gen_random_uuid();

  v_preview_a uuid := gen_random_uuid();
  v_preview_b uuid := gen_random_uuid();

  v_membership_b uuid := gen_random_uuid();
  v_membership_a_owner uuid;

  v_count bigint;
  v_blocked boolean;
  v_table_without_rls text;
begin
  -- 0. Verify every public table has RLS enabled
  select tablename into v_table_without_rls
  from pg_tables
  where schemaname = 'public'
    and rowsecurity = false
  limit 1;

  if v_table_without_rls is not null then
    raise exception 'FAIL: public.% does not have row level security enabled', v_table_without_rls;
  end if;
  raise notice 'PASS: All public tables have row level security enabled';

  -- 1. Seed minimal auth.users rows (elevated transaction role)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-a@test.local', 'hash-a', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-b@test.local', 'hash-b', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'viewer-c@test.local', 'hash-c', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  -- 2. Seed two organisations and owner memberships
  insert into public.organisations (id, name, slug, plan_key, status)
  values
    (v_org_a, 'Org Alpha', 'org-alpha-' || left(v_org_a::text, 8), 'starter', 'active'),
    (v_org_b, 'Org Beta', 'org-beta-' || left(v_org_b::text, 8), 'pro', 'active');

  insert into public.profiles (id, display_name)
  values
    (v_user_a, 'Owner Alpha'),
    (v_user_b, 'Owner Beta'),
    (v_user_c, 'Viewer Charlie');

  insert into public.memberships (org_id, user_id, role)
  values (v_org_a, v_user_a, 'owner')
  returning id into v_membership_a_owner;

  insert into public.memberships (id, org_id, user_id, role)
  values (v_membership_b, v_org_b, v_user_b, 'owner');

  -- 3. Seed tenant rows across EVERY tenant table for Org A and Org B
  insert into public.clients (id, org_id, name, brand_json)
  values
    (v_client_a, v_org_a, 'Client Alpha', '{"accent":"#0A84FF"}'::jsonb),
    (v_client_b, v_org_b, 'Client Beta', '{"accent":"#FF3B30"}'::jsonb);

  insert into public.campaigns (id, org_id, client_id, name, slug, status)
  values
    (v_campaign_a, v_org_a, v_client_a, 'Campaign Alpha', 'camp-a-' || left(v_campaign_a::text, 8), 'published'),
    (v_campaign_b, v_org_b, v_client_b, 'Campaign Beta', 'camp-b-' || left(v_campaign_b::text, 8), 'published');

  insert into public.campaign_versions (id, org_id, campaign_id, version_no, config_json, published_by)
  values
    (v_version_a, v_org_a, v_campaign_a, 1, '{"format":"memory_match"}'::jsonb, v_user_a),
    (v_version_b, v_org_b, v_campaign_b, 1, '{"format":"quiz"}'::jsonb, v_user_b);

  insert into public.play_sessions (id, org_id, campaign_id, version_id, seed, token_hash, status, expires_at, input_log, score)
  values
    (v_session_a, v_org_a, v_campaign_a, v_version_a, 'secret-seed-a', 'hash-secret-a-' || v_session_a::text, 'submitted', now() + interval '1 hour', '[{"t":10}]'::jsonb, 120),
    (v_session_b, v_org_b, v_campaign_b, v_version_b, 'secret-seed-b', 'hash-secret-b-' || v_session_b::text, 'submitted', now() + interval '1 hour', '[{"t":12}]'::jsonb, 240);

  insert into public.consents (id, org_id, campaign_id, notice_version, purposes, given_at, text_snapshot)
  values
    (v_consent_a, v_org_a, v_campaign_a, '2026-01', array['prize_draw'], now(), 'Consent Alpha'),
    (v_consent_b, v_org_b, v_campaign_b, '2026-01', array['prize_draw'], now(), 'Consent Beta');

  insert into public.leads (id, org_id, campaign_id, session_id, consent_id, fields_json, delete_after)
  values
    (v_lead_a, v_org_a, v_campaign_a, v_session_a, v_consent_a, '{"email":"alpha@example.com"}'::jsonb, now() + interval '30 days'),
    (v_lead_b, v_org_b, v_campaign_b, v_session_b, v_consent_b, '{"email":"beta@example.com"}'::jsonb, now() + interval '30 days');

  insert into public.entitlements (id, org_id, plan_key, plays_included, plays_used, clients_included, campaigns_included, valid_from, valid_to)
  values
    (v_entitlement_a, v_org_a, 'starter', 1000, 1, 2, 2, now() - interval '1 day', now() + interval '30 days'),
    (v_entitlement_b, v_org_b, 'pro', 10000, 5, 10, 10, now() - interval '1 day', now() + interval '30 days');

  insert into public.payment_events (id, org_id, provider, provider_ref, amount_minor, currency, status, raw)
  values
    (v_payment_a, v_org_a, 'stripe', 'pi_a_' || left(v_payment_a::text, 8), 9900, 'USD', 'succeeded', '{}'::jsonb),
    (v_payment_b, v_org_b, 'stripe', 'pi_b_' || left(v_payment_b::text, 8), 29900, 'USD', 'succeeded', '{}'::jsonb);

  insert into public.audit_log (id, org_id, actor_id, action, target_table, target_id, metadata)
  values
    (v_audit_a, v_org_a, v_user_a, 'seed.check', 'organisations', v_org_a, '{}'::jsonb),
    (v_audit_b, v_org_b, v_user_b, 'seed.check', 'organisations', v_org_b, '{}'::jsonb);

  insert into public.invites (id, org_id, email, role, token_hash, invited_by)
  values
    (v_invite_a, v_org_a, 'invite-a@test.local', 'operator', 'invite-hash-a-' || v_invite_a::text, v_user_a),
    (v_invite_b, v_org_b, 'invite-b@test.local', 'editor', 'invite-hash-b-' || v_invite_b::text, v_user_b);

  insert into public.preview_tokens (id, org_id, campaign_id, token_hash, created_by)
  values
    (v_preview_a, v_org_a, v_campaign_a, 'preview-hash-a-' || v_preview_a::text, v_user_a),
    (v_preview_b, v_org_b, v_campaign_b, 'preview-hash-b-' || v_preview_b::text, v_user_b);

  insert into storage.objects (bucket_id, name, owner)
  values
    ('brand-assets', v_org_a::text || '/logo.png', v_user_a),
    ('brand-assets', v_org_b::text || '/logo.png', v_user_b);

  insert into realtime.messages (topic, extension, event, payload, private)
  values
    (format('org:%s:campaign:%s', v_org_a, v_campaign_a), 'broadcast', 'score_update', '{"score":120}'::jsonb, true),
    (format('org:%s:campaign:%s', v_org_b, v_campaign_b), 'broadcast', 'score_update', '{"score":240}'::jsonb, true);

  -- 4. Verify anon role has zero access to application tables
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}'::text, true);

  v_blocked := false;
  begin
    perform id from public.organisations limit 1;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: anon was not blocked from public.organisations';
  end if;

  v_blocked := false;
  begin
    perform id from public.spike_check limit 1;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: anon was not blocked from public.spike_check';
  end if;
  raise notice 'PASS: anon role is denied table privileges';

  reset role;

  -- 5. Simulate authenticated JWT for User A (owner of Org A, zero membership in Org B)
  set local role authenticated;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  -- Positive control: User A can see own Org A rows
  select count(*) into v_count from public.organisations where id = v_org_a;
  if v_count <> 1 then
    raise exception 'FAIL: User A positive control on organisations expected 1, got %', v_count;
  end if;

  -- organisations cross-tenant check (SELECT / UPDATE / DELETE / INSERT)
  select count(*) into v_count from public.organisations where id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B from organisations';
  end if;

  update public.organisations set name = 'Hijacked' where id = v_org_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B in organisations';
  end if;

  v_blocked := false;
  begin
    delete from public.organisations where id = v_org_b;
    get diagnostics v_count = row_count;
    v_blocked := (v_count = 0);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A deleted Org B in organisations';
  end if;

  v_blocked := false;
  begin
    insert into public.organisations (id, name, slug) values (gen_random_uuid(), 'Rogue Org', 'rogue-' || left(gen_random_uuid()::text, 8));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted new row into organisations';
  end if;
  raise notice 'PASS: organisations cross-tenant isolation';

  -- profiles cross-tenant check
  select count(*) into v_count from public.profiles where id = v_user_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected User B profile across tenants';
  end if;
  update public.profiles set display_name = 'Pwned' where id = v_user_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated User B profile';
  end if;
  v_blocked := false;
  begin
    insert into public.profiles (id, display_name) values (v_user_c, 'Spoofed');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted profile for another user';
  end if;
  raise notice 'PASS: profiles isolation';

  -- memberships cross-tenant check
  select count(*) into v_count from public.memberships where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B memberships';
  end if;
  update public.memberships set role = 'viewer' where id = v_membership_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B membership';
  end if;
  delete from public.memberships where id = v_membership_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B membership';
  end if;
  v_blocked := false;
  begin
    insert into public.memberships (org_id, user_id, role) values (v_org_b, v_user_a, 'admin');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted membership into Org B';
  end if;
  raise notice 'PASS: memberships cross-tenant isolation';

  -- clients cross-tenant check
  select count(*) into v_count from public.clients where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B clients';
  end if;
  update public.clients set name = 'Hijacked' where id = v_client_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B client';
  end if;
  delete from public.clients where id = v_client_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B client';
  end if;
  v_blocked := false;
  begin
    insert into public.clients (org_id, name) values (v_org_b, 'Rogue Client');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted client into Org B';
  end if;
  raise notice 'PASS: clients cross-tenant isolation';

  -- campaigns cross-tenant check (including cross-org client_id link prevention)
  select count(*) into v_count from public.campaigns where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B campaigns';
  end if;
  update public.campaigns set name = 'Hijacked' where id = v_campaign_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B campaign';
  end if;
  delete from public.campaigns where id = v_campaign_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B campaign';
  end if;
  v_blocked := false;
  begin
    insert into public.campaigns (org_id, client_id, name, slug)
    values (v_org_b, v_client_b, 'Rogue Campaign', 'rogue-camp-' || left(gen_random_uuid()::text, 8));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted campaign into Org B';
  end if;
  v_blocked := false;
  begin
    insert into public.campaigns (org_id, client_id, name, slug)
    values (v_org_a, v_client_b, 'Cross Link Campaign', 'cross-camp-' || left(gen_random_uuid()::text, 8));
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A linked Org A campaign to Org B client_id';
  end if;
  raise notice 'PASS: campaigns cross-tenant isolation';

  -- campaign_versions cross-tenant check
  select count(*) into v_count from public.campaign_versions where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B campaign_versions';
  end if;
  v_blocked := false;
  begin
    insert into public.campaign_versions (org_id, campaign_id, version_no, config_json)
    values (v_org_b, v_campaign_b, 2, '{}'::jsonb);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted campaign_version into Org B';
  end if;
  update public.campaign_versions set config_json = '{}'::jsonb where id = v_version_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B campaign_version';
  end if;
  delete from public.campaign_versions where id = v_version_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B campaign_version';
  end if;
  raise notice 'PASS: campaign_versions cross-tenant isolation';

  -- play_sessions cross-tenant + sensitive column exclusion check
  select count(*) into v_count from public.play_sessions where org_id = v_org_a;
  if v_count <> 1 then
    raise exception 'FAIL: User A could not select safe columns on own play_sessions';
  end if;
  select count(*) into v_count from public.play_sessions where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B play_sessions';
  end if;
  select count(*) into v_count from public.staff_play_sessions where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B staff_play_sessions view';
  end if;
  v_blocked := false;
  begin
    perform token_hash from public.play_sessions where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read play_sessions.token_hash';
  end if;
  v_blocked := false;
  begin
    perform seed from public.play_sessions where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read play_sessions.seed';
  end if;
  v_blocked := false;
  begin
    perform input_log from public.play_sessions where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read play_sessions.input_log';
  end if;
  v_blocked := false;
  begin
    perform device_hash from public.play_sessions where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read play_sessions.device_hash';
  end if;
  v_blocked := false;
  begin
    perform ip_hash from public.play_sessions where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read play_sessions.ip_hash';
  end if;
  v_blocked := false;
  begin
    perform public.increment_plays(v_org_a);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: Authenticated user executed service_role-only increment_plays';
  end if;
  v_blocked := false;
  begin
    insert into public.play_sessions (org_id, campaign_id, version_id, seed, token_hash, expires_at)
    values (v_org_b, v_campaign_b, v_version_b, 's', 'h-' || gen_random_uuid()::text, now());
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B play_sessions';
  end if;
  raise notice 'PASS: play_sessions isolation and column protection';

  -- consents cross-tenant check
  select count(*) into v_count from public.consents where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B consents';
  end if;
  v_blocked := false;
  begin
    insert into public.consents (org_id, campaign_id, notice_version, given_at, text_snapshot)
    values (v_org_b, v_campaign_b, 'v1', now(), 'x');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B consents';
  end if;
  update public.consents set text_snapshot = 'x' where id = v_consent_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B consents';
  end if;
  delete from public.consents where id = v_consent_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B consents';
  end if;
  raise notice 'PASS: consents cross-tenant isolation';

  -- leads cross-tenant check
  select count(*) into v_count from public.leads where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B leads';
  end if;
  v_blocked := false;
  begin
    insert into public.leads (org_id, campaign_id, session_id, consent_id, fields_json, delete_after)
    values (v_org_b, v_campaign_b, v_session_b, v_consent_b, '{}'::jsonb, now() + interval '1 day');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B leads';
  end if;
  update public.leads set fields_json = '{}'::jsonb where id = v_lead_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B leads';
  end if;
  delete from public.leads where id = v_lead_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B leads';
  end if;
  raise notice 'PASS: leads cross-tenant isolation';

  -- entitlements cross-tenant check
  select count(*) into v_count from public.entitlements where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B entitlements';
  end if;
  v_blocked := false;
  begin
    insert into public.entitlements (org_id, plan_key, plays_included, clients_included, campaigns_included, valid_from, valid_to)
    values (v_org_b, 'pro', 100, 1, 1, now(), now() + interval '1 day');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B entitlements';
  end if;
  update public.entitlements set plays_included = 999999 where id = v_entitlement_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B entitlements';
  end if;
  delete from public.entitlements where id = v_entitlement_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B entitlements';
  end if;
  raise notice 'PASS: entitlements cross-tenant isolation';

  -- payment_events cross-tenant check
  select count(*) into v_count from public.payment_events where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B payment_events';
  end if;
  v_blocked := false;
  begin
    insert into public.payment_events (org_id, provider, provider_ref, amount_minor, currency, status)
    values (v_org_b, 'stripe', 'pi_rogue_' || left(gen_random_uuid()::text, 8), 100, 'USD', 'succeeded');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B payment_events';
  end if;
  update public.payment_events set status = 'refunded' where id = v_payment_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B payment_events';
  end if;
  delete from public.payment_events where id = v_payment_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B payment_events';
  end if;
  raise notice 'PASS: payment_events cross-tenant isolation';

  -- audit_log cross-tenant check
  select count(*) into v_count from public.audit_log where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: User A selected Org B audit_log';
  end if;
  v_blocked := false;
  begin
    insert into public.audit_log (org_id, actor_id, action, target_table)
    values (v_org_b, v_user_a, 'rogue.action', 'organisations');
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into Org B audit_log';
  end if;
  update public.audit_log set action = 'tampered' where id = v_audit_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A updated Org B audit_log';
  end if;
  delete from public.audit_log where id = v_audit_b;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: User A deleted Org B audit_log';
  end if;
  raise notice 'PASS: audit_log cross-tenant isolation';

  -- Storage brand-assets cross-tenant check
  select count(*) into v_count
  from storage.objects
  where bucket_id = 'brand-assets'
    and name = v_org_a::text || '/logo.png';
  if v_count <> 1 then
    raise exception 'FAIL: User A could not read own brand-assets object';
  end if;

  select count(*) into v_count
  from storage.objects
  where bucket_id = 'brand-assets'
    and name = v_org_b::text || '/logo.png';
  if v_count <> 0 then
    raise exception 'FAIL: User A read Org B brand-assets object';
  end if;

  v_blocked := false;
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('brand-assets', v_org_b::text || '/hack.png', v_user_a);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A uploaded brand-assets object into Org B prefix';
  end if;
  raise notice 'PASS: storage.objects brand-assets cross-tenant isolation';

  -- Realtime topic cross-tenant check
  perform set_config('realtime.topic', format('org:%s:campaign:%s', v_org_a, v_campaign_a), true);
  select count(*) into v_count from realtime.messages;
  if v_count <> 1 then
    raise exception 'FAIL: User A could not read own Org A realtime topic';
  end if;

  perform set_config('realtime.topic', format('org:%s:campaign:%s', v_org_b, v_campaign_b), true);
  select count(*) into v_count from realtime.messages;
  if v_count <> 0 then
    raise exception 'FAIL: User A read Org B realtime topic messages';
  end if;

  v_blocked := false;
  begin
    insert into realtime.messages (topic, extension, event, payload, private)
    values (format('org:%s:campaign:%s', v_org_b, v_campaign_b), 'broadcast', 'spoof', '{}'::jsonb, true);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A sent message on Org B realtime topic';
  end if;
  raise notice 'PASS: realtime.messages cross-tenant topic isolation';

  -- 5b. Intra-org RBAC check: editor in Org A cannot read leads, entitlements, payment_events, or audit_log
  reset role;
  insert into public.memberships (org_id, user_id, role)
  values (v_org_a, v_user_c, 'editor');

  set local role authenticated;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_c::text, 'role', 'authenticated')::text,
    true
  );

  select count(*) into v_count from public.campaigns where org_id = v_org_a;
  if v_count <> 1 then
    raise exception 'FAIL: Org A editor could not read Org A campaigns';
  end if;

  select count(*) into v_count from public.leads where org_id = v_org_a;
  if v_count <> 0 then
    raise exception 'FAIL: Org A editor was able to read Org A leads';
  end if;

  select count(*) into v_count from public.entitlements where org_id = v_org_a;
  if v_count <> 0 then
    raise exception 'FAIL: Org A editor was able to read Org A entitlements';
  end if;

  select count(*) into v_count from public.payment_events where org_id = v_org_a;
  if v_count <> 0 then
    raise exception 'FAIL: Org A editor was able to read Org A payment_events';
  end if;

  select count(*) into v_count from public.audit_log where org_id = v_org_a;
  if v_count <> 0 then
    raise exception 'FAIL: Org A editor was able to read Org A audit_log';
  end if;

  select count(*) into v_count from public.invites where org_id = v_org_a;
  if v_count <> 0 then
    raise exception 'FAIL: Org A editor was able to read Org A invites';
  end if;
  raise notice 'PASS: Intra-org RBAC restricts editor from leads, billing, audit_log, and invites';

  -- invites cross-tenant & token_hash protection (as Org A owner)
  set local role authenticated;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  select count(*) into v_count from public.invites where org_id = v_org_a;
  if v_count <> 1 then
    raise exception 'FAIL: Org A owner could not select own Org A invites';
  end if;

  select count(*) into v_count from public.invites where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: Org A owner selected Org B invites';
  end if;

  v_blocked := false;
  begin
    perform token_hash from public.invites where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read invites.token_hash';
  end if;

  v_blocked := false;
  begin
    insert into public.invites (org_id, email, role, token_hash)
    values (v_org_b, 'rogue@test.local', 'admin', 'rogue-hash-' || gen_random_uuid()::text);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into invites';
  end if;
  raise notice 'PASS: invites cross-tenant isolation and token_hash column protection';

  -- preview_tokens cross-tenant & token_hash protection (as Org A owner)
  select count(*) into v_count from public.preview_tokens where org_id = v_org_a;
  if v_count <> 1 then
    raise exception 'FAIL: Org A owner could not select own Org A preview_tokens';
  end if;

  select count(*) into v_count from public.preview_tokens where org_id = v_org_b;
  if v_count <> 0 then
    raise exception 'FAIL: Org A owner selected Org B preview_tokens';
  end if;

  v_blocked := false;
  begin
    perform token_hash from public.preview_tokens where org_id = v_org_a;
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A read preview_tokens.token_hash';
  end if;

  v_blocked := false;
  begin
    insert into public.preview_tokens (org_id, campaign_id, token_hash)
    values (v_org_b, v_campaign_b, 'rogue-preview-' || gen_random_uuid()::text);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: User A inserted into preview_tokens';
  end if;
  raise notice 'PASS: preview_tokens cross-tenant isolation and token_hash column protection';

  -- 6. Immutability & last-owner trigger checks (run as elevated role)
  reset role;

  v_blocked := false;
  begin
    update public.campaign_versions set config_json = '{"tampered":true}'::jsonb where id = v_version_a;
  exception when others then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: campaign_versions allowed UPDATE';
  end if;

  v_blocked := false;
  begin
    delete from public.campaign_versions where id = v_version_a;
  exception when others then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: campaign_versions allowed DELETE';
  end if;
  raise notice 'PASS: campaign_versions immutability enforced';

  v_blocked := false;
  begin
    update public.memberships set role = 'admin' where id = v_membership_a_owner;
  exception when others then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: Last owner demotion was allowed';
  end if;

  v_blocked := false;
  begin
    delete from public.memberships where id = v_membership_a_owner;
  exception when others then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: Last owner deletion was allowed';
  end if;
  raise notice 'PASS: memberships last-owner protection enforced';
end $$;

rollback;
