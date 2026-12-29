import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import { generateInviteToken, sha256Hex } from '../_shared/crypto.ts';
import { enforceIpAndEmailRateLimit } from '../_shared/rateLimit.ts';
import { previewTokenPayloadSchema } from '../_shared/schemas.ts';
import {
  createServiceRoleClient,
  verifyCallerJwt,
} from '../_shared/supabaseAdmin.ts';

const PREVIEW_TTL_MS = 15 * 60 * 1000;

function extractDraftAssetPaths(draft: unknown): string[] {
  if (!draft || typeof draft !== 'object') return [];
  const obj = draft as Record<string, unknown>;
  const paths = new Set<string>();

  if (obj.brand && typeof obj.brand === 'object') {
    const logo = (obj.brand as Record<string, unknown>).logo_path;
    if (typeof logo === 'string' && logo.trim().length > 0) {
      paths.add(logo.trim());
    }
  }

  if (
    obj.format === 'memory_match' &&
    obj.game_settings &&
    typeof obj.game_settings === 'object'
  ) {
    const pairs = (obj.game_settings as Record<string, unknown>).pairs;
    if (Array.isArray(pairs)) {
      for (const pair of pairs) {
        if (pair && typeof pair === 'object') {
          const img = (pair as Record<string, unknown>).image_path;
          if (typeof img === 'string' && img.trim().length > 0) {
            paths.add(img.trim());
          }
        }
      }
    }
  }

  return Array.from(paths);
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

  const parsed = previewTokenPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? 'Invalid preview token request.';
    return jsonResponse({ error: firstIssue }, 400, cors.headers);
  }

  const admin = createServiceRoleClient();
  const payload = parsed.data;

  if (payload.action === 'issue') {
    const authResult = await verifyCallerJwt(req);
    if (!authResult.user) {
      return jsonResponse(
        { error: authResult.error },
        authResult.status,
        cors.headers,
      );
    }

    const allowedByRate = await enforceIpAndEmailRateLimit({
      admin,
      req,
      scope: 'preview-token-issue',
      emailOrSubject: authResult.user.id,
      ipLimit: 40,
      ipWindowSeconds: 60,
      subjectLimit: 30,
      subjectWindowSeconds: 300,
    });

    if (!allowedByRate) {
      return jsonResponse(
        { error: 'Too many preview token requests. Wait a moment and try again.' },
        429,
        cors.headers,
      );
    }

    const { data: membership, error: membershipError } = await admin
      .from('memberships')
      .select('role')
      .eq('org_id', payload.org_id)
      .eq('user_id', authResult.user.id)
      .maybeSingle();

    if (membershipError) {
      return jsonResponse(
        { error: 'Could not verify workspace membership.' },
        500,
        cors.headers,
      );
    }

    if (!membership) {
      return jsonResponse(
        { error: 'You do not have access to preview campaigns in this organisation.' },
        403,
        cors.headers,
      );
    }

    const { data: campaign, error: campaignError } = await admin
      .from('campaigns')
      .select('id, org_id, slug')
      .eq('id', payload.campaign_id)
      .eq('org_id', payload.org_id)
      .maybeSingle();

    if (campaignError || !campaign) {
      return jsonResponse(
        { error: 'Campaign not found in this organisation.' },
        404,
        cors.headers,
      );
    }

    const token = generateInviteToken();
    const tokenHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS).toISOString();

    const { error: insertError } = await admin.from('preview_tokens').insert({
      org_id: payload.org_id,
      campaign_id: campaign.id,
      token_hash: tokenHash,
      created_by: authResult.user.id,
      expires_at: expiresAt,
    });

    if (insertError) {
      return jsonResponse(
        { error: 'Could not issue preview token.' },
        500,
        cors.headers,
      );
    }

    return jsonResponse(
      {
        token,
        expires_at: expiresAt,
        slug: campaign.slug,
      },
      201,
      cors.headers,
    );
  }

  // action === 'resolve' (used by /play/:slug?preview=<token>)
  const tokenHash = await sha256Hex(payload.token);
  const allowedByRate = await enforceIpAndEmailRateLimit({
    admin,
    req,
    scope: 'preview-token-resolve',
    emailOrSubject: tokenHash.slice(0, 24),
    ipLimit: 60,
    ipWindowSeconds: 60,
    subjectLimit: 60,
    subjectWindowSeconds: 300,
  });

  if (!allowedByRate) {
    return jsonResponse(
      { error: 'Too many preview requests. Wait a moment and reload.' },
      429,
      cors.headers,
    );
  }

  const { data: tokenRow, error: tokenError } = await admin
    .from('preview_tokens')
    .select('id, org_id, campaign_id, expires_at, revoked_at')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (tokenError || !tokenRow) {
    return jsonResponse(
      { error: 'Preview link is invalid or has expired.' },
      401,
      cors.headers,
    );
  }

  if (tokenRow.revoked_at || Date.parse(tokenRow.expires_at) <= Date.now()) {
    return jsonResponse(
      { error: 'Preview link has expired. Refresh preview in the builder.' },
      401,
      cors.headers,
    );
  }

  const { data: campaign, error: campaignError } = await admin
    .from('campaigns')
    .select('id, org_id, slug, draft_json')
    .eq('id', tokenRow.campaign_id)
    .eq('org_id', tokenRow.org_id)
    .eq('slug', payload.slug)
    .maybeSingle();

  if (campaignError || !campaign) {
    return jsonResponse(
      { error: 'Preview token does not match this campaign.' },
      403,
      cors.headers,
    );
  }

  // Generate short-lived signed URLs for private brand-assets used in draft
  const assetPaths = extractDraftAssetPaths(campaign.draft_json);
  const signedAssets: Record<string, string> = {};
  const orgPrefix = `${campaign.org_id}/${campaign.id}/`;

  for (const path of assetPaths) {
    if (path.startsWith(orgPrefix)) {
      const { data: signed } = await admin.storage
        .from('brand-assets')
        .createSignedUrl(path, 900);
      if (signed?.signedUrl) {
        signedAssets[path] = signed.signedUrl;
      }
    }
  }

  return jsonResponse(
    {
      preview: true,
      slug: campaign.slug,
      expires_at: tokenRow.expires_at,
      config: campaign.draft_json,
      signed_assets: signedAssets,
    },
    200,
    cors.headers,
  );
});
