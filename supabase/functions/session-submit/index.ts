import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import {
  computeDailySaltedIpHash,
  constantTimeEqual,
  sha256Hex,
} from '../_shared/crypto.ts';
import type { GameInputEvent } from '../_shared/games/types.ts';
import { verifyPlayLog } from '../_shared/games/verify.ts';
import { extractClientIp } from '../_shared/rateLimit.ts';
import {
  configJsonSchema,
  sessionSubmitPayloadSchema,
} from '../_shared/schemas.ts';
import { createServiceRoleClient } from '../_shared/supabaseAdmin.ts';

const MAX_SUBMIT_BYTES = 204_800;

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
      { verified: false, code: 'ORIGIN_FORBIDDEN', error: 'Origin is not permitted.' },
      403,
      cors.headers,
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { verified: false, code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed.' },
      405,
      cors.headers,
    );
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_SUBMIT_BYTES) {
      return jsonResponse(
        {
          verified: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'Submission exceeds the 200 KB size limit.',
        },
        413,
        cors.headers,
      );
    }
  }

  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return jsonResponse(
      { verified: false, code: 'INVALID_BODY', error: 'Could not read submission.' },
      400,
      cors.headers,
    );
  }

  if (new TextEncoder().encode(bodyText).byteLength > MAX_SUBMIT_BYTES) {
    return jsonResponse(
      {
        verified: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: 'Submission exceeds the 200 KB size limit.',
      },
      413,
      cors.headers,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyText);
  } catch {
    return jsonResponse(
      { verified: false, code: 'INVALID_JSON', error: 'Invalid JSON submission.' },
      400,
      cors.headers,
    );
  }

  const parsed = sessionSubmitPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        verified: false,
        code: 'INVALID_INPUT',
        error: parsed.error.issues[0]?.message ?? 'Invalid submission payload.',
      },
      400,
      cors.headers,
    );
  }

  const payload = parsed.data;
  const admin = createServiceRoleClient();
  const ipHash = await computeDailySaltedIpHash(extractClientIp(req));

  const { data: ipAllowed } = await admin.rpc('consume_rate_limit', {
    p_rate_key: `session-submit:ip:${ipHash.slice(0, 32)}`,
    p_limit: 40,
    p_window_seconds: 60,
  });

  if (ipAllowed === false) {
    return jsonResponse(
      {
        verified: false,
        code: 'RATE_LIMITED',
        error: 'Too many submissions. Wait a moment and try again.',
      },
      429,
      cors.headers,
    );
  }

  const { data: session, error: sessionError } = await admin
    .from('play_sessions')
    .select('id, org_id, campaign_id, version_id, seed, token_hash, status, issued_at, expires_at')
    .eq('id', payload.sessionId)
    .maybeSingle();

  if (sessionError) {
    return jsonResponse(
      { verified: false, code: 'SERVER_ERROR', error: 'Could not verify game session.' },
      500,
      cors.headers,
    );
  }

  if (!session) {
    return jsonResponse(
      { verified: false, code: 'SESSION_NOT_FOUND', error: 'Game session could not be found.' },
      404,
      cors.headers,
    );
  }

  const presentedHash = await sha256Hex(payload.token);
  if (!constantTimeEqual(presentedHash, session.token_hash)) {
    return jsonResponse(
      {
        verified: false,
        code: 'INVALID_SESSION_TOKEN',
        error: 'This game session could not be authenticated.',
      },
      401,
      cors.headers,
    );
  }

  if (session.status !== 'issued') {
    return jsonResponse(
      {
        verified: false,
        code: 'ALREADY_SUBMITTED',
        error: 'This game session has already been completed.',
      },
      409,
      cors.headers,
    );
  }

  const nowMs = Date.now();
  if (Date.parse(session.expires_at) < nowMs) {
    await admin.rpc('submit_play_session_tx', {
      p_session_id: session.id,
      p_status: 'rejected',
      p_input_log: payload.log,
      p_score: null,
      p_reject_reason: 'SESSION_EXPIRED',
    });

    return jsonResponse(
      {
        verified: false,
        code: 'SESSION_EXPIRED',
        error: 'This game session expired before it could be submitted.',
      },
      410,
      cors.headers,
    );
  }

  const { data: version, error: versionError } = await admin
    .from('campaign_versions')
    .select('id, config_json')
    .eq('id', session.version_id)
    .maybeSingle();

  if (versionError || !version) {
    return jsonResponse(
      {
        verified: false,
        code: 'VERSION_NOT_FOUND',
        error: 'Published campaign configuration for this session was not found.',
      },
      500,
      cors.headers,
    );
  }

  const parsedConfig = configJsonSchema.safeParse(version.config_json);
  if (!parsedConfig.success) {
    return jsonResponse(
      {
        verified: false,
        code: 'INVALID_CONFIG',
        error: 'Campaign configuration is invalid.',
      },
      500,
      cors.headers,
    );
  }

  const config = parsedConfig.data;
  const typedLog = payload.log as GameInputEvent[];
  const verification = verifyPlayLog(
    config.format,
    typedLog,
    session.seed,
    config.game_settings,
  );

  let rejectReason: string | null = verification.ok ? null : verification.reason;

  // Plausibility check against server wall-clock elapsed since issued_at
  if (verification.ok) {
    const serverElapsedMs = Math.max(0, nowMs - Date.parse(session.issued_at));
    const logLastT = typedLog[typedLog.length - 1]?.t ?? 0;

    if (
      Math.abs(payload.clientDurationMs - logLastT) > 5000 ||
      payload.clientDurationMs > serverElapsedMs + 4500
    ) {
      rejectReason = 'DURATION_MISMATCH';
    }
  }

  if (!verification.ok || rejectReason) {
    const reasonCode = rejectReason ?? 'VERIFICATION_FAILED';
    await admin.rpc('submit_play_session_tx', {
      p_session_id: session.id,
      p_status: 'rejected',
      p_input_log: payload.log,
      p_score: null,
      p_reject_reason: reasonCode,
    });

    console.warn(
      JSON.stringify({
        event: 'session_rejected',
        sessionId: session.id,
        campaignId: session.campaign_id,
        reason: reasonCode,
      }),
    );

    return jsonResponse(
      {
        verified: false,
        code: reasonCode,
        error: 'We could not verify this game submission.',
      },
      422,
      cors.headers,
    );
  }

  const { data: txResult, error: txError } = await admin.rpc(
    'submit_play_session_tx',
    {
      p_session_id: session.id,
      p_status: 'submitted',
      p_input_log: payload.log,
      p_score: verification.score,
      p_reject_reason: null,
    },
  );

  if (txError || !txResult) {
    return jsonResponse(
      {
        verified: false,
        code: 'SERVER_ERROR',
        error: 'Could not finalize game session.',
      },
      500,
      cors.headers,
    );
  }

  const outcome = txResult as {
    ok: boolean;
    code: string;
    score?: number;
  };

  if (!outcome.ok) {
    const statusMap: Record<string, number> = {
      ALREADY_SUBMITTED: 409,
      SESSION_EXPIRED: 410,
      QUOTA_EXHAUSTED: 403,
      SESSION_NOT_FOUND: 404,
    };
    const msgMap: Record<string, string> = {
      ALREADY_SUBMITTED: 'This game session has already been submitted.',
      SESSION_EXPIRED: 'This game session expired before completion.',
      QUOTA_EXHAUSTED: 'This campaign has reached its play limit.',
      SESSION_NOT_FOUND: 'Game session could not be found.',
    };
    return jsonResponse(
      {
        verified: false,
        code: outcome.code,
        error: msgMap[outcome.code] ?? 'Could not verify this game submission.',
      },
      statusMap[outcome.code] ?? 422,
      cors.headers,
    );
  }

  console.info(
    JSON.stringify({
      event: 'session_submit',
      sessionId: session.id,
      campaignId: session.campaign_id,
      score: verification.score,
    }),
  );

  return jsonResponse(
    {
      verified: true,
      score: verification.score,
      rank: null,
      summary: verification.summary,
    },
    200,
    cors.headers,
  );
});
