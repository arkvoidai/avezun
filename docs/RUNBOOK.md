# Avezun Consolidated Production Runbook

## 1. Database Migrations (Apply in Order)
1. `0001_spike.sql`
2. `0002_core_schema.sql`
3. `0003_security_functions_and_rls.sql`
4. `0004_storage_and_realtime.sql`
5. `0005_invites.sql`
6. `0006_campaign_draft_and_preview_tokens.sql`
7. `0007_play_columns.sql`
8. `0008_leads_hardening.sql`
9. `0009_leaderboard.sql`
10. `0010_reports_admin.sql`

## 2. Supabase Edge Functions to Deploy
- `accept-invite`
- `admin-grant-plan`
- `admin-record-payment`
- `admin-set-org-status`
- `consent-withdraw`
- `create-organisation`
- `display-token`
- `domain-check`
- `export-leads`
- `health`
- `invite-member`
- `lead-submit`
- `leaderboard`
- `operator-action`
- `preview-token`
- `publish-campaign`
- `report-data`
- `report-link`
- `resolve-host`
- `session-start`
- `session-submit`

## 3. Required Environment Variables (.env)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
