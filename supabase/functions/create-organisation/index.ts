import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import { enforceIpAndEmailRateLimit } from '../_shared/rateLimit.ts';
import { createOrganisationPayloadSchema } from '../_shared/schemas.ts';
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
  if (!authResult.user) {
    return jsonResponse(
      { error: authResult.error },
      authResult.status,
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

  const parsed = createOrganisationPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? 'Invalid organisation details.';
    return jsonResponse({ error: firstIssue }, 400, cors.headers);
  }

  const admin = createServiceRoleClient();
  const allowedByRate = await enforceIpAndEmailRateLimit({
    admin,
    req,
    scope: 'create-organisation',
    emailOrSubject: authResult.user.id,
    ipLimit: 12,
    ipWindowSeconds: 60,
    subjectLimit: 6,
    subjectWindowSeconds: 300,
  });

  if (!allowedByRate) {
    return jsonResponse(
      { error: 'Too many requests. Wait a moment and try again.' },
      429,
      cors.headers,
    );
  }

  const { data, error } = await admin.rpc('create_organisation_tx', {
    p_user_id: authResult.user.id,
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
  });

  if (error) {
    if (error.code === '23505' || error.message.includes('slug_taken')) {
      return jsonResponse(
        { error: 'That workspace slug is already taken. Try another.' },
        409,
        cors.headers,
      );
    }
    return jsonResponse(
      { error: 'Could not create the organisation right now.' },
      500,
      cors.headers,
    );
  }

  return jsonResponse({ organisation: data }, 201, cors.headers);
});
