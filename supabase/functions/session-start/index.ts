import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import {
  computeDailySaltedIpHash,
  generateHexSeed,
  generateInviteToken,
  sha256Hex,
} from '../_shared/crypto.ts';
import { getGameMaxDurationSec } from '../_shared/games/verify.ts';
import { extractClientIp } from '../_shared/rateLimit.ts';
import {
  configJsonSchema,
  sessionStartPayloadSchema,
} from '../_shared/schemas.ts';
import { createServiceRoleClient } from '../_shared/supabaseAdmin.ts';

async function verifyTurnstileToken(params: {
  secret: string;
  token: string;
  remoteIp: string;
}): Promise<boolean> {
  const form = new URLSearchParams();
  form.set('secret', params.secret);
  form.set('response', params.token);
  if (params.remoteIp && params.remoteIp !== 'unknown') {
    form.set('remoteip', params.remoteIp);
  }

  try {
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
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
      { code: 'ORIGIN_FORBIDDEN', error: 'Origin is not permitted.' },
      403,
      cors.headers,
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed.' },
      405,
      cors.headers,
    );
  }

  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return jsonResponse(
      { code: 'INVALID_BODY', error: 'Could not read request body.' },
      400,
      cors.headers,
    );
  }

  if (new TextEncoder().encode(bodyText).byteLength > 32_768) {
    return jsonResponse(
      { code: 'PAYLOAD_TOO_LARGE', error: 'Request payload is too large.' },
      413,
      cors.headers,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyText);
  } catch {
    return jsonResponse(
      { code: 'INVALID_JSON', error: 'Invalid JSON request body.' },
      400,
      cors.headers,
    );
  }

  const parsed = sessionStartPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        code: 'INVALID_INPUT',
        error: parsed.error.issues[0]?.message ?? 'Invalid session start input.',
      },
      400,
      cors.headers,
    );
  }

  const { slug, turnstileToken, deviceId } = parsed.data;
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')?.trim();
  if (!turnstileSecret) {
    return jsonResponse(
      {
        code: 'TURNSTILE_UNCONFIGURED',
        error: 'Player verification service is temporarily unavailable.',
      },
      503,
      cors.headers,
    );
  }

  const clientIp = extractClientIp(req);
  const turnstileValid = await verifyTurnstileToken({
    secret: turnstileSecret,
    token: turnstileToken,
    remoteIp: clientIp,
  });

  if (!turnstileValid) {
    return jsonResponse(
      {
        code: 'TURNSTILE_FAILED',
        error: 'Human verification failed. Please reload and try again.',
      },
      403,
      cors.headers,
    );
  }

  const admin = createServiceRoleClient();
  const ipHash = await computeDailySaltedIpHash(clientIp);
  const deviceHash = await sha256Hex(`${slug}:${deviceId}`);

  // Enforce per-IP-hash and per-device rate limits before creating a session
  const [{ data: ipAllowed }, { data: deviceAllowed }] = await Promise.all([
    admin.rpc('consume_rate_limit', {
      p_rate_key: `session-start:ip:${ipHash.slice(0, 32)}`,
      p_limit: 40,
      p_window_seconds: 60,
    }),
    admin.rpc('consume_rate_limit', {
      p_rate_key: `session-start:dev:${deviceHash.slice(0, 32)}`,
      p_limit: 25,
      p_window_seconds: 300,
    }),
  ]);

  if (ipAllowed === false || deviceAllowed === false) {
    return jsonResponse(
      {
        code: 'RATE_LIMITED',
        error: 'Too many play attempts. Wait a minute and try again.',
      },
      429,
      cors.headers,
    );
  }

  const { data: campaign, error: campaignError } = await admin
    .from('campaigns')
    .select('id, org_id, slug, status, is_paused, current_version_id')
    .eq('slug', slug)
    .maybeSingle();

  if (campaignError) {
    return jsonResponse(
      { code: 'SERVER_ERROR', error: 'Could not load campaign.' },
      500,
      cors.headers,
    );
  }

  if (!campaign || campaign.status !== 'published' || !campaign.current_version_id) {
    return jsonResponse(
      { code: 'CAMPAIGN_NOT_FOUND', error: 'Campaign is not available.' },
      404,
      cors.headers,
    );
  }

  if (campaign.is_paused) {
    return jsonResponse(
      {
        code: 'CAMPAIGN_PAUSED',
        error: 'This campaign is paused by the event organiser.',
      },
      409,
      cors.headers,
    );
  }

  const { data: version, error: versionError } = await admin
    .from('campaign_versions')
    .select('id, version_no, config_json')
    .eq('id', campaign.current_version_id)
    .eq('campaign_id', campaign.id)
    .maybeSingle();

  if (versionError || !version) {
    return jsonResponse(
      { code: 'CAMPAIGN_NOT_FOUND', error: 'Published campaign version missing.' },
      404,
      cors.headers,
    );
  }

  const parsedConfig = configJsonSchema.safeParse(version.config_json);
  if (!parsedConfig.success) {
    return jsonResponse(
      { code: 'INVALID_CONFIG', error: 'Published campaign configuration is invalid.' },
      500,
      cors.headers,
    );
  }

  const config = parsedConfig.data;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (config.schedule.starts_at && nowMs < Date.parse(config.schedule.starts_at)) {
    return jsonResponse(
      {
        code: 'NOT_YET_OPEN',
        opensAt: config.schedule.starts_at,
        error: 'This campaign has not opened yet.',
      },
      403,
      cors.headers,
    );
  }

  if (config.schedule.ends_at && nowMs > Date.parse(config.schedule.ends_at)) {
    return jsonResponse(
      {
        code: 'CAMPAIGN_CLOSED',
        error: 'This campaign has closed.',
      },
      403,
      cors.headers,
    );
  }

  const { data: entitlement, error: entError } = await admin
    .from('entitlements')
    .select('id, plays_included, plays_used, valid_from, valid_to')
    .eq('org_id', campaign.org_id)
    .lte('valid_from', nowIso)
    .gte('valid_to', nowIso)
    .order('valid_to', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (entError) {
    return jsonResponse(
      { code: 'SERVER_ERROR', error: 'Could not verify campaign play allowance.' },
      500,
      cors.headers,
    );
  }

  if (
    !entitlement ||
    entitlement.plays_included <= 0 ||
    entitlement.plays_used >= entitlement.plays_included
  ) {
    return jsonResponse(
      {
        code: 'QUOTA_EXHAUSTED',
        error: 'This campaign has reached its play limit.',
      },
      403,
      cors.headers,
    );
  }

  const deviceLimit = config.schedule.play_limit_per_device ?? 0;
  if (deviceLimit > 0) {
    const { count: priorPlays, error: countError } = await admin
      .from('play_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign.id)
      .eq('device_hash', deviceHash)
      .in('status', ['submitted', 'issued']);

    if (countError) {
      return jsonResponse(
        { code: 'SERVER_ERROR', error: 'Could not check device play allowance.' },
        500,
        cors.headers,
      );
    }

    if ((priorPlays ?? 0) >= deviceLimit) {
      return jsonResponse(
        {
          code: 'DEVICE_LIMIT_REACHED',
          error: 'This device has reached the play limit for this campaign.',
        },
        429,
        cors.headers,
      );
    }
  }

  const seed = generateHexSeed(16);
  const token = generateInviteToken();
  const tokenHash = await sha256Hex(token);
  const maxDurationSec = getGameMaxDurationSec(config.format, config.game_settings);
  const issuedAtIso = nowIso;
  const expiresAtIso = new Date(nowMs + (maxDurationSec + 120) * 1000).toISOString();

  const { data: created, error: insertError } = await admin
    .from('play_sessions')
    .insert({
      org_id: campaign.org_id,
      campaign_id: campaign.id,
      version_id: version.id,
      seed,
      token_hash: tokenHash,
      status: 'issued',
      issued_at: issuedAtIso,
      expires_at: expiresAtIso,
      device_hash: deviceHash,
      ip_hash: ipHash,
    })
    .select('id')
    .single();

  if (insertError || !created) {
    return jsonResponse(
      { code: 'SERVER_ERROR', error: 'Could not start game session.' },
      500,
      cors.headers,
    );
  }

  console.info(
    JSON.stringify({
      event: 'session_start',
      campaignId: campaign.id,
      versionNo: version.version_no,
      sessionId: created.id,
    }),
  );

  return jsonResponse(
    {
      sessionId: created.id,
      token,
      seed,
      versionNo: version.version_no,
      issuedAt: issuedAtIso,
      expiresAt: expiresAtIso,
    },
    201,
    cors.headers,
  );
});
