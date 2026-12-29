import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import { sha256Hex } from '../_shared/crypto.ts';
import { enforceIpAndEmailRateLimit } from '../_shared/rateLimit.ts';
import { acceptInvitePayloadSchema } from '../_shared/schemas.ts';
import {
  createServiceRoleClient,
  verifyCallerJwt,
} from '../_shared/supabaseAdmin.ts';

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

  const authResult = await verifyCallerJwt(req);
  if (!authResult.user || !authResult.user.email) {
    return jsonResponse(
      { error: authResult.error ?? 'Authentication is required.' },
      authResult.status ?? 401,
      cors.headers,
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(
      { error: 'Invalid JSON request body.' },
      400,
      cors.headers,
    );
  }

  const parsed = acceptInvitePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message ?? 'Invalid invite token.' },
      400,
      cors.headers,
    );
  }

  const admin = createServiceRoleClient();
  const allowedByRate = await enforceIpAndEmailRateLimit({
    admin,
    req,
    scope: 'accept-invite',
    emailOrSubject: authResult.user.email,
    ipLimit: 20,
    ipWindowSeconds: 60,
    subjectLimit: 10,
    subjectWindowSeconds: 300,
  });

  if (!allowedByRate) {
    return jsonResponse(
      { error: 'Too many requests. Wait a moment and try again.' },
      429,
      cors.headers,
    );
  }

  const tokenHash = await sha256Hex(parsed.data.token);
  const { data, error } = await admin.rpc('accept_invite_tx', {
    p_user_id: authResult.user.id,
    p_email: authResult.user.email,
    p_token_hash: tokenHash,
  });

  if (error) {
    if (error.message.includes('invite_not_found')) {
      return jsonResponse(
        { error: 'That invitation link is invalid.' },
        404,
        cors.headers,
      );
    }
    if (error.message.includes('invite_revoked')) {
      return jsonResponse(
        { error: 'That invitation was revoked.' },
        410,
        cors.headers,
      );
    }
    if (error.message.includes('invite_used')) {
      return jsonResponse(
        { error: 'That invitation has already been used.' },
        410,
        cors.headers,
      );
    }
    if (error.message.includes('invite_expired')) {
      return jsonResponse(
        { error: 'That invitation has expired.' },
        410,
        cors.headers,
      );
    }
    if (error.message.includes('invite_email_mismatch')) {
      return jsonResponse(
        {
          error: 'Sign in with the email address this invitation was sent to.',
        },
        403,
        cors.headers,
      );
    }
    return jsonResponse(
      { error: 'Could not accept invitation.' },
      500,
      cors.headers,
    );
  }

  return jsonResponse({ membership: data }, 200, cors.headers);
});
