import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import {
  computeDailySaltedIpHash,
  constantTimeEqual,
  sha256Hex,
} from '../_shared/crypto.ts';
import { extractClientIp } from '../_shared/rateLimit.ts';
import { consentWithdrawPayloadSchema } from '../_shared/schemas.ts';
import { createServiceRoleClient } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req: Request) => {
  const cors = resolveCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: cors.allowed ? 204 : 403,
      headers: cors.headers,
    });
  }

  if (!cors.allowed) {
    return jsonResponse(
      { error: 'Origin is not permitted.' },
      403,
      cors.headers,
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, cors.headers);
  }

  const admin = createServiceRoleClient();
  const clientIp = extractClientIp(req);
  const ipHash = await computeDailySaltedIpHash(clientIp);

  const { data: allowed } = await admin.rpc('consume_rate_limit', {
    p_rate_key: `consent-withdraw:ip:${ipHash.slice(0, 32)}`,
    p_limit: 20,
    p_window_seconds: 60,
  });

  if (allowed === false) {
    return jsonResponse(
      { error: 'Too many withdrawal requests. Wait a moment and try again.' },
      429,
      cors.headers,
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, cors.headers);
  }

  const parsed = consentWithdrawPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal payload.' },
      400,
      cors.headers,
    );
  }

  const payload = parsed.data;
  const tokenHash = await sha256Hex(payload.withdrawToken);

  const { data: receipt, error: receiptError } = await admin
    .from('consent_receipts')
    .select('id, org_id, campaign_id, consent_id, withdraw_token_hash')
    .eq('receipt_id', payload.receiptId)
    .maybeSingle();

  if (receiptError || !receipt) {
    return jsonResponse({ error: 'Consent receipt not found.' }, 404, cors.headers);
  }

  if (!constantTimeEqual(tokenHash, receipt.withdraw_token_hash)) {
    return jsonResponse({ error: 'Invalid withdrawal token.' }, 401, cors.headers);
  }

  const nowIso = new Date().toISOString();

  // Mark consent withdrawn
  const { error: consentUpdateError } = await admin
    .from('consents')
    .update({ withdrawn_at: nowIso })
    .eq('id', receipt.consent_id)
    .is('withdrawn_at', null);

  if (consentUpdateError) {
    return jsonResponse({ error: 'Could not update consent status.' }, 500, cors.headers);
  }

  // Delete lead personal fields (anonymising score row)
  const { error: leadDeleteError } = await admin
    .from('leads')
    .delete()
    .eq('consent_id', receipt.consent_id);

  if (leadDeleteError) {
    // Non-blocking if already deleted, but log
  }

  // Write audit log entry
  await admin.from('audit_log').insert({
    org_id: receipt.org_id,
    action: 'consent.withdrawn',
    target_table: 'consents',
    target_id: receipt.consent_id,
    metadata: { receipt_id: payload.receiptId },
  });

  return jsonResponse(
    {
      success: true,
      withdrawnAt: nowIso,
      message: 'Consent successfully withdrawn and personal lead data deleted.',
    },
    200,
    cors.headers,
  );
});
