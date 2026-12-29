# Avezun Manual Test Script (Auth, Organisations, Clients, Roles, Campaigns & Publishing)

Execute this script after applying migrations `0001`–`0006`, deploying Edge Functions (`create-organisation`, `invite-member`, `accept-invite`, `publish-campaign`, `preview-token`), confirming `brand-assets` & `published-assets` buckets, setting secrets (`APP_ORIGIN`, optional `RESEND_API_KEY`), and configuring `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

---

## 1. Signup & Email Verification

1. Navigate to `/app` while signed out.
   - **Expected**: Immediate redirect to `/login`.
2. Open `/signup`. Enter display name, work email (`owner1@example.com`), and password `"short"` (`< 10` characters). Click **Create account**.
   - **Expected**: Focus moves to the invalid field; calm message appears: `"That password is too short. Use at least 10 characters."`
3. Update password to at least 10 characters and submit.
   - **Expected**: Button enters loading state; screen switches to `"Verify your email"` confirmation prompt.
   - **Supabase Dashboard Check**: `Authentication -> Users` shows `owner1@example.com` with `Email Confirmed = Waiting for verification`.
4. Click the confirmation link in your email inbox.
   - **Expected**: Email verified and user redirected to `/onboarding` (`Create your organisation`).
   - **Supabase Dashboard Check**: `Authentication -> Users` shows `Confirmed At` timestamp.

---

## 2. Organisation Onboarding

1. On `/onboarding`, enter Organisation name `Northstar Live`.
   - **Expected**: Workspace slug auto-populates as `northstar-live` and runs live availability check (`Available: northstar-live`).
2. Click **Create organisation**.
   - **Expected**: Loading spinner shown on button; success toast appears; redirects to `/app` (`Overview`).
   - **Supabase Dashboard Check**:
     - `Table Editor -> organisations`: row created with `slug = 'northstar-live'`, `plan_key = 'none'`.
     - `Table Editor -> memberships`: row linking `owner1` with `role = 'owner'`.
     - `Table Editor -> entitlements`: row with `plan_key = 'none'` and `0` quotas.
     - `Table Editor -> audit_log`: `organisation.created` entry logged.

---

## 3. Client Management (`/app/clients`)

1. Open `/app/clients`. Click **New client**.
   - Enter Name `Apex Mobility` and brand colour `#0071E3`. Save.
   - **Expected**: Success toast; `Apex Mobility` appears in Active clients list with `#0071E3` swatch and `Active` badge.
2. Search `"Apex"` in the search bar, click **Edit**, change colour to `#1D1D1F`, and save.
   - **Expected**: Row updates immediately.
3. Click **Archive** on `Apex Mobility`.
   - **Expected**: Status toast confirms archive; row disappears from Active filter and appears under **Archived** filter; clicking **Restore** moves it back to Active.
   - **Supabase Dashboard Check**: `Table Editor -> clients` shows `brand_json.accent` updated and `archived_at` populated/cleared cleanly.

---

## 4. Team Invitations & Role Enforcement (`/app/team`)

1. Open `/app/team`. Click **Invite member**.
2. Invite `editor1@example.com` with role `Editor`. Click **Send invite**.
   - **Expected**:
     - If `RESEND_API_KEY` is configured: confirmation toast `"Invitation sent"` and Resend delivers email.
     - If `RESEND_API_KEY` is unset: `"Invite link created"` toast and copyable link box displayed.
   - **Supabase Dashboard Check**: `Table Editor -> invites` has a pending row (`used_at = null`, `revoked_at = null`, hashed `token_hash`); `audit_log` has `invite.created`.
3. Click **Resend** then test creating a second invite and clicking **Revoke**.
   - **Expected**: Revoked invite disappears from pending list and shows `revoked_at` timestamp in `public.invites`.
4. Open the active invite URL (`/accept-invite?token=...`) in an incognito browser, sign up as `editor1@example.com`, verify email, and click **Accept invitation**.
   - **Expected**: Redirects to `/app`; Team list now shows `editor1@example.com` with `Editor` badge.
   - **Supabase Dashboard Check**: `invites.used_at` populated; `memberships` row created with `role = 'editor'`; `audit_log` records `invite.accepted`.

---

## 5. Security Negative Checks (Viewer, Editor, Last Owner)

1. Invite and accept `viewer1@example.com` as `Viewer`. Sign in as `viewer1@example.com`.
   - **Expected**: In `/app/clients`, `/app/team`, and `/app/settings`, zero create/edit/archive/invite/role buttons appear. Direct REST API `PATCH` on `memberships` from `viewer1`'s JWT fails (`0` rows updated / permission denied by RLS).
2. Sign in as `editor1@example.com`.
   - **Expected**: `/app/team` shows no **Invite member** button. Calling `POST /functions/v1/invite-member` directly with `editor1`'s bearer token returns HTTP **403**.
   - **Supabase Dashboard Check**: `Edge Functions -> invite-member -> Logs` records status `403` without logging email addresses or tokens.
3. Sign back in as `owner1@example.com` on `/app/team`.
   - **Expected**: As sole owner (`ownerCount === 1`), role dropdown and **Remove** button for `owner1` are disabled with `"Last owner — protected"`. Attempting direct SQL/API demotion or deletion triggers `cannot demote/remove the last owner of an organisation`.
4. Invite or promote a second owner, then demote or remove a teammate.
   - **Expected**: Confirmation modal appears before executing any demotion or removal.

---

## 6. Auth Edge Cases (Login & Password Reset)

1. On `/login`, attempt login with an unknown email and with a wrong password.
   - **Expected**: Both show the exact same message: `"That email or password did not match our records."`
2. On `/forgot-password`, submit both an existing and a non-existent email.
   - **Expected**: Both show the identical response: `"If an account exists for that email address, we have sent a link to choose a new password."`

---

## 7. Automated Database Cross-Tenant Isolation Check

Run `supabase/tests/cross_tenant.sql` via `psql` or SQL Editor.

- **Expected**: Every assertion prints `PASS:` (covering all tables including `public.invites` and `public.preview_tokens`, Storage `brand-assets`, Realtime topics, `play_sessions`/`invites`/`preview_tokens` sensitive columns, and last-owner/immutability triggers) followed by `ROLLBACK`.

---

## 8. Campaigns List, Builder, Preview, Publishing & Rollback (`/app/campaigns`)

1. **Create, filter, duplicate, archive & restore**:
   - Sign in as `editor1@example.com` and open `/app/campaigns`.
   - Click **New campaign**, name `"Spring Booth Challenge"`, select `Apex Mobility`, choose `Quiz`, and click **Create campaign**.
   - **Expected**: Redirects to `/app/campaigns/:id` with slug `/play/spring-booth-challenge-<6chars>`. Returning to `/app/campaigns` allows filtering by Client, Status (`Draft`, `Published`, `Archived`), searching by name/slug, **Duplicate** (creates a draft copy), **Archive**, and **Restore**.
2. **Builder tabs & live autosave**:
   - Edit `Game` settings (e.g., 3 quiz questions with validated min/max hints), switch tabs via keyboard ArrowRight/ArrowLeft keys, and inspect `Saving…` -> `Saved at hh:mm` in the header (`aria-live="polite"`).
   - Attempt to navigate back while `Saving…` is active; **Expected**: unsaved-changes confirmation modal prompts **Stay in builder** / **Discard and leave** / **Save and leave**.
3. **Brand contrast warning & image upload checks**:
   - In `Brand`, enter `#808080` as accent colour.
   - **Expected**: Live contrast ratio `< 4.5:1` renders a warning banner and blocks publishing under `Publish -> Pre-publish checklist`. Restore `#0071E3` (`>= 4.5:1`).
   - Try uploading an `.svg` file or a `> 1 MB` PNG.
   - **Expected**: Upload is rejected immediately with a clear error message.
4. **Lead form consent auto-versioning**:
   - Edit **Consent notice text**.
   - **Expected**: Notice version badge increments automatically (e.g. `v1` -> `v2`), and all consent purposes display as separate unticked checkboxes.
5. **Live preview frame**:
   - Switch preview widths (`320 px`, `390 px`, `768 px`) and click **Refresh**. On `< 1024px` mobile viewports, toggle the `Settings` / `Preview` segmented control.
   - **Expected**: Embedded `/play/:slug?preview=<token>` displays draft welcome text, brand colours, font, and `"Game runtime arrives in the next batch"` without horizontal page overflow at `320px`.
6. **Publish v1, draft isolation, publish v2 & rollback**:
   - Open `Publish`, verify QR code + visible copyable URL, ensure org has active entitlement quota, click **Publish campaign**, review changes in confirmation dialog, and confirm.
   - **Expected**: Success toast shows live link; `campaign_versions` gains `v1`; opening `/play/:slug` in an incognito window loads `latest.json` without login and displays NO internal org/client/lead/staff/key fields.
   - Edit **Welcome text** in the builder and wait for `Saved at ...`, WITHOUT publishing. Reload `/play/:slug` in incognito; **Expected**: public stage still serves `v1` unchanged.
   - Publish `v2`. Then click **Roll back** on `v1` and confirm.
   - **Expected**: A **new** `v3` row is created matching `v1`'s config; `v1` and `v2` rows remain untouched.
7. **Offline guard**:
   - Toggle browser DevTools Network -> Offline inside the builder.
   - **Expected**: Offline banner appears and the **Publish** button is disabled.

---

## 9. Direct API & Security Bypass Checks (Publish & Preview)

Replace `<SUPABASE_URL>`, `<ANON_KEY>`, `<VIEWER_JWT>`, `<EDITOR_JWT>`, `<ORG_ID>`, `<CAMPAIGN_ID>`, `<SLUG>`, and `<PREVIEW_TOKEN>` with real test values:

1. **Viewer cannot publish (`403`)**:
   ```bash
   curl -i -X POST "<SUPABASE_URL>/functions/v1/publish-campaign" \
     -H "Authorization: Bearer <VIEWER_JWT>" -H "apikey: <ANON_KEY>" \
     -H "Content-Type: application/json" \
     -d '{"org_id":"<ORG_ID>","campaign_id":"<CAMPAIGN_ID>"}'
   ```
   - **Expected**: HTTP `403` (`Only owners, admins, or editors can publish campaigns.`).
2. **Server rejects invalid config even if client checks bypassed (`400`)**:
   - Send `publish-campaign` as `editor1` with low-contrast `#808080` accent or `lead_form.enabled: true` + empty `consent.purposes`:
     ```bash
     curl -i -X POST "<SUPABASE_URL>/functions/v1/publish-campaign" \
       -H "Authorization: Bearer <EDITOR_JWT>" -H "apikey: <ANON_KEY>" \
       -H "Content-Type: application/json" \
       -d '{"org_id":"<ORG_ID>","campaign_id":"<CAMPAIGN_ID>","config_json":{"format":"reaction_tap","game_settings":{"rounds":8,"min_delay_ms":600,"max_delay_ms":2200,"target_window_ms":900},"brand":{"accent":"#808080","background":"#FFFFFF","font":"inter","welcome_text":"Hi","thank_you_text":"Thanks"},"lead_form":{"enabled":true,"fields":[{"key":"email","label":"Email","required":true}]},"consent":{"required":true,"version":"v1","purposes":[],"text":""},"schedule":{}}}'
     ```
   - **Expected**: HTTP `400` rejecting missing consent and low contrast; no version created.
3. **Preview token cannot be used on `publish-campaign` (`401`)**:
   ```bash
   curl -i -X POST "<SUPABASE_URL>/functions/v1/publish-campaign" \
     -H "Authorization: Bearer <PREVIEW_TOKEN>" -H "apikey: <ANON_KEY>" \
     -H "Content-Type: application/json" \
     -d '{"org_id":"<ORG_ID>","campaign_id":"<CAMPAIGN_ID>"}'
   ```
   - **Expected**: HTTP `401`.
4. **Quota exhaustion blocks publish (`402`/`403`)**:
   - Set `entitlements.campaigns_included = 0` or `plays_used >= plays_included` (or `plan_key = 'none'`) on the test org and call `publish-campaign`.
   - **Expected**: HTTP `403` (or `402`) with a clear quota/plan message; `campaign_versions` unchanged.
5. **Unauthenticated public JSON contains no private keys**:
   ```bash
   curl -s "<SUPABASE_URL>/storage/v1/object/public/published-assets/<SLUG>/latest.json" | jq 'keys'
   ```
   - **Expected**: HTTP `200`; only public stage keys (`schema_version`, `slug`, `version_no`, `published_at`, `format`, `game_settings`, `brand`, `lead_form`, `consent`, `schedule`, optional `prizes_text`) appear — zero `org_id`, `client_id`, `leads`, `published_by`, `entitlements`, or key values.

