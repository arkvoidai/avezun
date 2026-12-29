# Avezun Security Architecture & Threat Model

## 1. Authentication & Session Security
- **Supabase Auth**: JWT-based session tokens with secure storage and automated refresh.
- **Role-Based Access Control (RBAC)**: Enforced via Row Level Security (RLS) policies and database helper functions (`has_role`, `is_platform_admin`).
- **Edge Security**: All sensitive actions (session starting, score submission, admin grants, domain verification) execute in server-side Supabase Edge Functions with cryptographically secure token validation.

## 2. Cryptographic Score Verification
- Player sessions are initialized with a cryptographically secure random seed.
- Input logs are replayed and verified server-side against the game rule engine before scores are finalized.
- **Honest Limits**: This makes cheating computationally expensive and detectable, protecting against arbitrary score injection.

## 3. Data Privacy & GDPR / UK ICO Compliance
- **Consent Collection**: Unbundled, affirmative (never pre-ticked), specific per purpose, recorded with exact legal text and version.
- **Right to Withdraw**: Dedicated `/withdraw/:receiptId` route allows immediate withdrawal and automated data retention purging.
- **Data Minimization**: Reports display aggregated metrics only; no personal data is exposed in public report endpoints.

## 4. Platform Admin Isolation
- Platform administrators are strictly separated from tenant workspace users via the `platform_admins` table and `is_platform_admin()` SECURITY DEFINER checks.
- Non-admin users attempting to invoke administrative functions receive an immediate 403 Forbidden response.
