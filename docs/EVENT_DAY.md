# Avezun Event-Day Runbook & Booth Operations Guide

## 1. Pre-Event Checklist (T-2 Hours)
- [ ] **Network Verification**: Confirm booth Wi-Fi or 5G cellular hotspot stability. Test latency to Supabase & Edge Functions.
- [ ] **Display Setup**: Open `/display/:campaign_slug` on the big-screen TV or projector in full-screen mode (F11 in browser). Verify 16:9 scaling across resolutions (1080p to 4K).
- [ ] **Operator Console**: Open `/app/campaigns/:campaign_id/operate` on the booth iPad or staff laptop.
- [ ] **QR Code Verification**: Scan the big screen QR code and player game QR code with a test smartphone to verify instant load and secure session issuance.
- [ ] **Audio & Haptics**: Ensure participant devices run smoothly in silent or audio mode.

## 2. Live Operations & Moderation
- **Leaderboard Epochs**: At the start of each presentation or hourly session, click **Reset Epoch** in the operator console to give fresh participants a clean leaderboard.
- **Moderation / Profanity**: If an inappropriate nickname slips through the profanity filter, click **Hide** next to the entry in the operator console live feed instantly.
- **Kill Switch / Pause**: In case of venue emergency or event pause, click **Pause Campaign** immediately to halt new play sessions and display the operator pause notice.

## 3. Offline & Network Resilience
- The big-screen display polls the Edge Function with automatic exponential backoff and jitter. If the venue network drops briefly, the display shows a subtle **Reconnecting...** indicator and resumes automatically upon reconnect.
- Play sessions submitted while offline are queued locally and synchronized when connectivity returns.

## 4. Post-Event Wrap-Up
- Export all verified lead records and consent receipts from the workspace CSV export tool.
- Archive or pause the campaign to close play access.
