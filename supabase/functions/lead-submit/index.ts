import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import {
  computeDailySaltedIpHash,
  constantTimeEqual,
  generateInviteToken,
  sha256Hex,
} from '../_shared/crypto.ts';
import { extractClientIp } from '../_shared/rateLimit.ts';
import {
  configJsonSchema,
  leadSubmitPayloadSchema,
} from '../_shared/schemas.ts';
import { createServiceRoleClient } from '../_shared/supabaseAdmin.ts';

const RECEIPT_ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function generateReceiptId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let result = 'rec_';
  for (const b of bytes) {
    result += RECEIPT_ID_CHARS[b % RECEIPT_ID_CHARS.length];
  }
  return result;
}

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
    p_rate_key: `lead-submit:ip:${ipHash.slice(0, 32)}`,
    p_limit: 15,
    p_window_seconds: 60,
  });

  if (allowed === false) {
    return jsonResponse(
      { error: 'Too many lead submissions. Wait a moment and try again.' },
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

  const parsed = leadSubmitPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message ?? 'Invalid lead submission.' },
      400,
      cors.headers,
    );
  }

  const payload = parsed.data;

  // Load session
  const { data: session, error: sessionError } = await admin
    .from('play_sessions')
    .select('id, org_id, campaign_id, version_id, token_hash, status, submitted_at')
    .eq('id', payload.sessionId)
    .maybeSingle();

  if (sessionError || !session) {
    return jsonResponse({ error: 'Game session not found.' }, 404, cors.headers);
  }

  const presentedHash = await sha256Hex(payload.token);
  if (!constantTimeEqual(presentedHash, session.token_hash)) {
    return jsonResponse({ error: 'Session authentication failed.' }, 401, cors.headers);
  }

  if (session.status !== 'submitted') {
    return jsonResponse(
      { error: 'Leads can only be saved for completed games.' },
      409,
      cors.headers,
    );
  }

  // Ensure no lead already exists for this session
  const { data: existingLead } = await admin
    .from('leads')
    .select('id')
    .eq('session_id', session.id)
    .maybeSingle();

  if (existingLead) {
    return jsonResponse(
      { error: 'A lead has already been recorded for this session.' },
      409,
      cors.headers,
    );
  }

  // Load campaign version config & campaign retention days
  const [{ data: version }, { data: campaign }] = await Promise.all([
    admin.from('campaign_versions').select('config_json').eq('id', session.version_id).single(),
    admin.from('campaigns').select('retention_days').eq('id', session.campaign_id).single(),
  ]);

  if (!version || !campaign) {
    return jsonResponse({ error: 'Campaign details could not be loaded.' }, 500, cors.headers);
  }

  const parsedConfig = configJsonSchema.safeParse(version.config_json);
  if (!parsedConfig.success) {
    return jsonResponse({ error: 'Campaign configuration invalid.' }, 500, cors.headers);
  }

  const config = parsedConfig.data;
  if (config.consent.version !== payload.noticeVersion) {
    return jsonResponse(
      { error: 'Consent notice version has changed. Please review and submit again.' },
      400,
      cors.headers,
    );
  }

  const textSnapshot = config.consent.text;
  const retentionDays = campaign.retention_days ?? 90;
  const deleteAfterIso = new Date(Date.now() + retentionDays * 86400 * 1000).toISOString();

  // Insert consent
  const { data: consentRow, error: consentError } = await admin
    .from('consents')
    .insert({
      org_id: session.org_id,
      campaign_id: session.campaign_id,
      notice_version: payload.noticeVersion,
      purposes: payload.purposes,
      given_at: new Date().toISOString(),
      text_snapshot: textSnapshot,
    })
    .select('id')
    .single();

  if (consentError || !consentRow) {
    return jsonResponse({ error: 'Could not record consent.' }, 500, cors.headers);
  }

  // Insert lead
  const { error: leadError } = await admin.from('leads').insert({
    org_id: session.org_id,
    campaign_id: session.campaign_id,
    session_id: session.id,
    consent_id: consentRow.id,
    fields_json: payload.fields,
    delete_after: deleteAfterIso,
  });

  if (leadError) {
    return jsonResponse({ error: 'Could not save lead details.' }, 500, cors.headers);
  }

  // Create consent receipt
  const receiptId = generateReceiptId();
  const withdrawToken = generateInviteToken();
  const withdrawTokenHash = await sha256Hex(withdrawToken);

  const { error: receiptError } = await admin.from('consent_receipts').insert({
    org_id: session.org_id,
    campaign_id: session.campaign_id,
    session_id: session.id,
    consent_id: consentRow.id,
    receipt_id: receiptId,
    withdraw_token_hash: withdrawTokenHash,
  });

  if (receiptError) {
    return jsonResponse({ error: 'Could not generate consent receipt.' }, 500, cors.headers);
  }

  // Optional Resend email delivery if email is present and RESEND_API_KEY configured
  const emailVal = payload.fields.email?.trim();
  const resendKey = Deno.env.get('RESEND_API_KEY')?.trim();
  const appOrigin = Deno.env.get('APP_ORIGIN')?.trim() || 'https://avezun.com';

  if (emailVal && resendKey) {
    try {
      const withdrawUrl = `${appOrigin}/withdraw/${receiptId}?t=${withdrawToken}`;
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Avezun <noreply@avezun.com>',
          to: [emailVal],
          subject: 'Your Avezun Event Consent & Receipt',
          html: `<p>Thank you for participating! Your entry and consent have been recorded.</p><p>Receipt ID: <strong>${receiptId}</strong></p><p>You can withdraw your consent and delete your personal data at any time via this link: <a href="${withdrawUrl}">Withdraw Consent</a></p>`,
        }),
      });
    } catch {
      // Non-blocking email dispatch failure
    }
  }

  return jsonResponse(
    {
      success: true,
      receiptId,
      withdrawToken,
      givenAt: new Date().toISOString(),
      purposes: payload.purposes,
    },
    201,
    cors.headers,
  );
});
