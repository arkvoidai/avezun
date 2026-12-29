# Avezun Backup and Disaster Recovery Procedure

## 1. Database Backups
- Supabase automated daily backups enabled on production instances.
- Point-in-Time Recovery (PITR) active for paid database tiers.
- Configuration and published campaign versions can be exported to JSON snapshots at any time.

## 2. Disaster Recovery & Restoration Drill
1. In the event of data corruption or infrastructure failure, initiate point-in-time restoration from the Supabase Dashboard.
2. Verify table schema integrity and foreign key constraints.
3. Re-deploy Edge Functions via Supabase CLI (`supabase functions deploy`).
4. Perform smoke test verification across `/play/:slug`, `/display/:slug`, and `/app`.
