# Avezun Architecture (Data, Tenancy, Storage, and Realtime)

## Overview

Avezun is a client-only Vite + React + TypeScript + Tailwind SPA backed by Supabase (PostgreSQL, Staff Auth, Storage, Realtime, and Deno Edge Functions). There is no custom Node or Express server.

- **Tenancy root**: `public.organisations` (agency or brand workspace).
- **Hierarchy**: `organisations` -> `clients` -> `campaigns` -> `campaign_versions` (immutable snapshots).
- **Staff access**: Authenticated Supabase Auth users (`profiles`, `memberships`) assigned one role per organisation (`owner`, `admin`, `editor`, `operator`, `viewer`).
- **Anonymous players**: Players have no Supabase Auth accounts. Player gameplay, score submission, and lead capture execute exclusively through Supabase Edge Functions using the `service_role` key inside `supabase/functions/`.

## Tenant & Role Access Model

All public tables enable Row-Level Security (`RLS`), revoke all privileges from `anon`, and use `public.has_role(p_org, p_roles)` (`SECURITY DEFINER`, `set search_path = ''`) for tenant membership checks:

| Table               | Select (Authenticated)                                                                               | Write (Authenticated Client)                                                                                       | Service Role Edge Function Writes                               |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `organisations`     | All org members                                                                                      | `owner` (`UPDATE` only)                                                                                            | Onboarding & plan status updates                                |
| `profiles`          | Self + same-org teammates                                                                            | Self (`INSERT`/`UPDATE`)                                                                                           | Optional staff provisioning                                     |
| `memberships`       | All org members                                                                                      | `owner`/`admin` (only `owner` touches `owner`; last-owner trigger blocks removing/demoting last owner)             | Initial org owner creation                                      |
| `clients`           | All org members                                                                                      | `owner`/`admin`/`editor` (`INSERT`/`UPDATE`); `owner`/`admin` (`DELETE`)                                           | Automated maintenance                                           |
| `campaigns`         | All org members                                                                                      | `owner`/`admin`/`editor` (`INSERT`/`UPDATE`); `owner`/`admin` (`DELETE`); `client_id` must belong to same `org_id` | Publishing (`status`, `current_version_id`, `last_exported_at`) |
| `campaign_versions` | All org members                                                                                      | None (`UPDATE`/`DELETE` blocked by trigger too)                                                                    | Publish workflow (`INSERT` only)                                |
| `play_sessions`     | Safe columns only via column-level grant or `public.staff_play_sessions` (`security_invoker = true`) | None                                                                                                               | Session issue, score verification, expiry                       |
| `consents`          | All org members                                                                                      | None                                                                                                               | Recorded atomically during consented submission                 |
| `leads`             | `owner`, `admin`, `operator` only (`editor` & `viewer` denied)                                       | None                                                                                                               | Lead capture & `purge_expired_leads()`                          |
| `entitlements`      | `owner`, `admin` only                                                                                | None                                                                                                               | Billing/quota enforcement                                       |
| `payment_events`    | `owner`, `admin` only                                                                                | None                                                                                                               | Payment webhook ingestion                                       |
| `audit_log`         | `owner`, `admin` only                                                                                | None                                                                                                               | Security triggers & Edge Functions                              |
| `preview_tokens`    | Org members (`token_hash` column excluded)                                                           | None                                                                                                               | 15-minute scoped preview token issuance                         |

## Sensitive Play Session Columns

`public.play_sessions` stores anti-cheat and single-use verification fields (`token_hash`, `seed`, `input_log`) used solely by Edge Functions running under `service_role`:

- Direct client `SELECT` privilege on `public.play_sessions` is restricted to safe metadata columns only: `id, created_at, org_id, campaign_id, version_id, status, expires_at, submitted_at, score`.
- `public.staff_play_sessions` (`with (security_invoker = true)`) exposes that same safe projection so staff queries and dashboards never receive `token_hash`, `seed`, or `input_log`.

## Storage Buckets & Path Scoping

1. **`brand-assets` (`public = false`)**:
   - Object keys MUST begin with `{org_id}/...` (validated by UUID regex + `public.has_role`).
   - All authenticated org members can read; `owner`, `admin`, and `editor` can upload/update; `owner` and `admin` can delete.
2. **`published-assets` (`public = true`)**:
   - Public read (`SELECT` scoped strictly to `bucket_id = 'published-assets'`).
   - Client uploads/modifications/deletes are denied; only `service_role` Edge Functions write frozen assets during campaign publish.

## Realtime Topic Format

Realtime broadcast and presence channels are strictly scoped per organisation and campaign:

- **Topic format**: `org:{org_id}:campaign:{campaign_id}` (lowercase/hex UUID segments for both `{org_id}` and `{campaign_id}`).
- **`realtime.messages` RLS**:
  - `SELECT` (receive) and `INSERT` (send) require `authenticated` users whose `realtime.topic()` matches `^org:<uuid>:campaign:<uuid>$`, who satisfy `public.has_role(org_id, ['owner','admin','editor','operator','viewer'])`, and where `campaign_id` exists under that same `org_id` in `public.campaigns`.
  - Anonymous player clients never subscribe directly to staff org channels; big-screen `/display/:slug` updates use scoped Edge Function broadcasts or published public-safe projections when implemented.

## Campaign Publishing & Preview Flow

1. **Draft editing & autosave**:
   - Staff (`owner`, `admin`, `editor`) edit campaigns under `/app/campaigns/:id` (`src/features/campaigns/CampaignBuilderPage.tsx`).
   - Brand logos and Memory Match pair images are validated client-side and server-side by binary magic bytes (PNG, JPEG, WebP only; SVG rejected; max 1 MB) and uploaded to `brand-assets/{org_id}/{campaign_id}/...`.
   - Edits debounce at 800ms and persist to `public.campaigns.draft_json`. Live published versions stay untouched until publish.
2. **Signed draft preview (`/play/:slug?preview=<token>`)**:
   - The builder preview iframe invokes `supabase/functions/preview-token` (`action: 'issue'`) to mint a 15-minute single-campaign token stored hashed (`token_hash`) in `public.preview_tokens` (rate-limited per user).
   - `src/features/stage/PlayStagePage.tsx` calls `preview-token` (`action: 'resolve'`) with the token and slug to fetch `draft_json` and short-lived signed URLs for private `brand-assets`. Preview tokens are never accepted by `publish-campaign`.
3. **Publishing & immutable rollback (`supabase/functions/publish-campaign`)**:
   - Verifies staff JWT and org role (`owner`, `admin`, `editor`), rejects preview tokens, rate-limits per user, re-validates `config_json` with the mirrored Zod schema + `validatePublishReadiness` (WCAG 4.5:1 contrast, game limits, lead/consent requirements, open/close schedule), and checks `entitlements` (non-expired, campaign quota, play quota).
   - Copies only referenced `brand-assets` keys into `published-assets/{campaign_slug}/assets/...` after re-checking file signature & 1 MB limit.
   - Calls `public.publish_campaign_tx` (`0006_campaign_draft_and_preview_tokens.sql`) to insert the next immutable `campaign_versions` row (`version_no = max + 1`), update `campaigns.current_version_id` and `status = 'published'`, and write an `audit_log` entry.
   - Writes sanitized static JSON (containing zero org/client/lead/staff/entitlement/key fields) to `published-assets/{campaign_slug}/v{n}.json` (long cache: `max-age=31536000, immutable`) and `published-assets/{campaign_slug}/latest.json` (`max-age=30, stale-while-revalidate=60`).
   - **Rollback**: Passing `rollback_from_version_id` freezes that historical snapshot as a **new** `version_no` without modifying existing `campaign_versions` rows.

## Schema & Validation Sync

`src/lib/database.types.ts`, `src/lib/schemas.ts`, and `src/lib/campaignValidation.ts` mirror the SQL constraints and Edge Function contracts (`supabase/functions/_shared/schemas.ts` and `supabase/functions/_shared/campaignValidation.ts`). Any schema migration or JSON contract change must update all locations together.

## Signed Sessions, Score Verification & Limitations

1. **Signed Single-Use Sessions (`session-start` & `session-submit`)**:
   - Players open `/play/:slug` anonymously without Supabase Auth accounts.
   - `session-start` verifies Cloudflare Turnstile token, campaign schedule, active entitlements, daily salted IP hash, and per-device rate limits. It issues a 16-byte hex `seed` and stores a SHA-256 hash of a 32-byte secure token (`token_hash`) in `public.play_sessions`.
   - `session-submit` validates the token in constant time, enforces single-use transaction locking (`for update`), runs the pure shared game verifier (`verifyPlayLog`), checks duration plausibility, and atomically increments `entitlements.plays_used`.
2. **Security & Cheating Limits**:
   - **What verification blocks**: Automated script replay, modified scores, forged input logs, out-of-range timestamps, impossible reaction times (<100ms), and rate-limit violations.
   - **Honest architectural limit**: Because the client code runs in the browser, an advanced attacker inspecting memory match card positions in client DOM or delaying timer ticks can submit a valid-looking optimal log. Verification makes cheating costly and detectable rather than mathematically impossible.

