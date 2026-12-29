import {
  buildPublicCampaignPayload,
  detectImageSignature,
  validatePublishReadiness,
} from '../_shared/campaignValidation.ts';
import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import { enforceIpAndEmailRateLimit } from '../_shared/rateLimit.ts';
import {
  publishCampaignPayloadSchema,
  type ConfigJson,
} from '../_shared/schemas.ts';
import {
  createServiceRoleClient,
  verifyCallerJwt,
} from '../_shared/supabaseAdmin.ts';

function collectUsedAssetPaths(config: ConfigJson): string[] {
  const paths = new Set<string>();
  if (config.brand.logo_path) {
    paths.add(config.brand.logo_path);
  }
  if (config.format === 'memory_match' && config.game_settings.pairs) {
    for (const pair of config.game_settings.pairs) {
      if (pair.image_path) {
        paths.add(pair.image_path);
      }
    }
  }
  return Array.from(paths);
}

function rewriteAssetPaths(
  config: ConfigJson,
  assetPathMap: Record<string, string>,
): ConfigJson {
  const mapPath = (path?: string): string | undefined =>
    path ? (assetPathMap[path] ?? path) : undefined;

  if (config.format === 'memory_match' && config.game_settings.pairs) {
    return {
      ...config,
      brand: {
        ...config.brand,
        ...(config.brand.logo_path
          ? { logo_path: mapPath(config.brand.logo_path) }
          : {}),
      },
      game_settings: {
        ...config.game_settings,
        pairs: config.game_settings.pairs.map((pair) => ({
          ...pair,
          ...(pair.image_path
            ? { image_path: mapPath(pair.image_path) }
            : {}),
        })),
      },
    };
  }

  return {
    ...config,
    brand: {
      ...config.brand,
      ...(config.brand.logo_path
        ? { logo_path: mapPath(config.brand.logo_path) }
        : {}),
    },
  };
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

  // Never accept preview tokens for publishing — require verified staff user JWT.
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

  const parsedPayload = publishCampaignPayloadSchema.safeParse(body);
  if (!parsedPayload.success) {
    const firstIssue =
      parsedPayload.error.issues[0]?.message ?? 'Invalid publish payload.';
    return jsonResponse({ error: firstIssue }, 400, cors.headers);
  }

  const payload = parsedPayload.data;
  const admin = createServiceRoleClient();

  const allowedByRate = await enforceIpAndEmailRateLimit({
    admin,
    req,
    scope: 'publish-campaign',
    emailOrSubject: authResult.user.id,
    ipLimit: 20,
    ipWindowSeconds: 60,
    subjectLimit: 10,
    subjectWindowSeconds: 300,
  });

  if (!allowedByRate) {
    return jsonResponse(
      { error: 'Too many publish requests. Wait a moment and try again.' },
      429,
      cors.headers,
    );
  }

  // Verify org membership & role >= editor (never trust client role claims)
  const { data: membership, error: membershipError } = await admin
    .from('memberships')
    .select('role')
    .eq('org_id', payload.org_id)
    .eq('user_id', authResult.user.id)
    .maybeSingle();

  if (membershipError) {
    return jsonResponse(
      { error: 'Could not verify workspace permissions.' },
      500,
      cors.headers,
    );
  }

  if (
    !membership ||
    !['owner', 'admin', 'editor'].includes(membership.role)
  ) {
    return jsonResponse(
      { error: 'Only organisation owners, admins, or editors can publish campaigns.' },
      403,
      cors.headers,
    );
  }

  const { data: campaign, error: campaignError } = await admin
    .from('campaigns')
    .select('id, org_id, slug, status, draft_json')
    .eq('id', payload.campaign_id)
    .eq('org_id', payload.org_id)
    .maybeSingle();

  if (campaignError) {
    return jsonResponse(
      { error: 'Could not load campaign record.' },
      500,
      cors.headers,
    );
  }

  if (!campaign) {
    return jsonResponse(
      { error: 'Campaign not found in this organisation.' },
      404,
      cors.headers,
    );
  }

  if (campaign.status === 'archived') {
    return jsonResponse(
      { error: 'Restore this campaign before publishing.' },
      409,
      cors.headers,
    );
  }

  // Determine candidate config (either rollback version snapshot or draft)
  let rawCandidateConfig: unknown;
  if (payload.rollback_from_version_id) {
    const { data: sourceVersion, error: versionError } = await admin
      .from('campaign_versions')
      .select('id, config_json')
      .eq('id', payload.rollback_from_version_id)
      .eq('campaign_id', campaign.id)
      .eq('org_id', payload.org_id)
      .maybeSingle();

    if (versionError || !sourceVersion) {
      return jsonResponse(
        { error: 'Target rollback version was not found.' },
        404,
        cors.headers,
      );
    }
    rawCandidateConfig = sourceVersion.config_json;
  } else {
    rawCandidateConfig =
      payload.config_json !== undefined
        ? payload.config_json
        : campaign.draft_json;
  }

  const readiness = validatePublishReadiness(rawCandidateConfig);
  if (!readiness.canPublish || !readiness.config) {
    return jsonResponse(
      {
        error:
          readiness.blockers[0] ??
          'Campaign configuration failed publish validation.',
        blockers: readiness.blockers,
      },
      400,
      cors.headers,
    );
  }

  // Pre-check entitlements early before copying Storage assets
  const nowIso = new Date().toISOString();
  const { data: entitlement, error: entitlementError } = await admin
    .from('entitlements')
    .select(
      'id, plays_included, plays_used, campaigns_included, valid_from, valid_to',
    )
    .eq('org_id', payload.org_id)
    .lte('valid_from', nowIso)
    .gte('valid_to', nowIso)
    .order('valid_to', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (entitlementError) {
    return jsonResponse(
      { error: 'Could not verify organisation plan entitlements.' },
      500,
      cors.headers,
    );
  }

  if (!entitlement) {
    return jsonResponse(
      {
        error:
          'Your organisation has no active plan entitlement. Activate or renew a plan before publishing.',
      },
      403,
      cors.headers,
    );
  }

  if (
    entitlement.plays_included <= 0 ||
    entitlement.plays_used >= entitlement.plays_included
  ) {
    return jsonResponse(
      {
        error: `Plays quota exhausted (${entitlement.plays_used}/${entitlement.plays_included}). Upgrade your plan to publish.`,
      },
      403,
      cors.headers,
    );
  }

  if (entitlement.campaigns_included <= 0) {
    return jsonResponse(
      {
        error:
          'Your current plan does not include published campaigns. Upgrade your plan before publishing.',
      },
      403,
      cors.headers,
    );
  }

  const { count: otherPublishedCount, error: countError } = await admin
    .from('campaigns')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', payload.org_id)
    .eq('status', 'published')
    .neq('id', campaign.id);

  if (countError) {
    return jsonResponse(
      { error: 'Could not check published campaign quota.' },
      500,
      cors.headers,
    );
  }

  if ((otherPublishedCount ?? 0) >= entitlement.campaigns_included) {
    return jsonResponse(
      {
        error: `Campaign quota reached (${entitlement.campaigns_included} published campaigns included). Archive another campaign or upgrade your plan.`,
      },
      403,
      cors.headers,
    );
  }

  // Validate and copy only currently referenced brand assets into published-assets
  const usedPaths = collectUsedAssetPaths(readiness.config);
  const assetPathMap: Record<string, string> = {};
  const draftPrefix = `${payload.org_id}/${campaign.id}/`;
  const publishedPrefix = `${campaign.slug}/assets/`;

  for (const sourcePath of usedPaths) {
    if (sourcePath.startsWith(publishedPrefix)) {
      // Rollback referencing an already-frozen published asset under this campaign slug
      const { data: existingBlob, error: dlError } = await admin.storage
        .from('published-assets')
        .download(sourcePath);

      if (dlError || !existingBlob) {
        return jsonResponse(
          { error: 'A published brand asset referenced by this version is missing.' },
          400,
          cors.headers,
        );
      }

      const bytes = new Uint8Array(await existingBlob.arrayBuffer());
      const sig = detectImageSignature(bytes);
      if (!sig.valid) {
        return jsonResponse({ error: sig.error }, 400, cors.headers);
      }
      assetPathMap[sourcePath] = sourcePath;
      continue;
    }

    if (!sourcePath.startsWith(draftPrefix)) {
      return jsonResponse(
        { error: 'Referenced brand asset does not belong to this campaign.' },
        400,
        cors.headers,
      );
    }

    const { data: draftBlob, error: downloadError } = await admin.storage
      .from('brand-assets')
      .download(sourcePath);

    if (downloadError || !draftBlob) {
      return jsonResponse(
        { error: 'Uploaded brand asset could not be read for publishing.' },
        400,
        cors.headers,
      );
    }

    const bytes = new Uint8Array(await draftBlob.arrayBuffer());
    const sig = detectImageSignature(bytes);
    if (!sig.valid) {
      return jsonResponse({ error: sig.error }, 400, cors.headers);
    }

    const fileLeaf = sourcePath.slice(draftPrefix.length).replace(/[^a-zA-Z0-9._-]/g, '');
    const safeFileName = fileLeaf.length > 0 ? fileLeaf : `asset.${sig.ext}`;
    const destPath = `${publishedPrefix}${safeFileName}`;

    const { error: uploadAssetError } = await admin.storage
      .from('published-assets')
      .upload(destPath, bytes, {
        contentType: sig.mime,
        cacheControl: '31536000',
        upsert: true,
      });

    if (uploadAssetError) {
      return jsonResponse(
        { error: 'Could not publish brand image asset to public storage.' },
        502,
        cors.headers,
      );
    }

    assetPathMap[sourcePath] = destPath;
  }

  const frozenConfig = rewriteAssetPaths(readiness.config, assetPathMap);

  // If caller provided updated draft config_json for a normal publish, keep draft_json in sync
  if (!payload.rollback_from_version_id && payload.config_json !== undefined) {
    await admin
      .from('campaigns')
      .update({ draft_json: readiness.config })
      .eq('id', campaign.id)
      .eq('org_id', payload.org_id);
  }

  const { data: txResult, error: txError } = await admin.rpc(
    'publish_campaign_tx',
    {
      p_org_id: payload.org_id,
      p_campaign_id: campaign.id,
      p_actor_id: authResult.user.id,
      p_config_json: frozenConfig,
      p_rollback_from_version_id: payload.rollback_from_version_id ?? null,
    },
  );

  if (txError || !txResult) {
    const msg = txError?.message ?? '';
    if (msg.includes('entitlement_')) {
      return jsonResponse(
        {
          error:
            'Your organisation plan quota is exhausted or expired. Upgrade before publishing.',
        },
        403,
        cors.headers,
      );
    }
    if (msg.includes('campaign_archived')) {
      return jsonResponse(
        { error: 'Restore this campaign before publishing.' },
        409,
        cors.headers,
      );
    }
    return jsonResponse(
      { error: 'Could not record the new campaign version.' },
      500,
      cors.headers,
    );
  }

  const publishedMeta = txResult as {
    version_id: string;
    version_no: number;
    published_at: string;
    slug: string;
  };

  const publicJson = buildPublicCampaignPayload({
    slug: publishedMeta.slug,
    versionNo: publishedMeta.version_no,
    publishedAt: publishedMeta.published_at,
    config: frozenConfig,
    assetPathMap,
  });

  const jsonBytes = new TextEncoder().encode(JSON.stringify(publicJson));
  const versionPath = `${publishedMeta.slug}/v${publishedMeta.version_no}.json`;
  const latestPath = `${publishedMeta.slug}/latest.json`;

  const [versionUpload, latestUpload] = await Promise.all([
    admin.storage.from('published-assets').upload(versionPath, jsonBytes, {
      contentType: 'application/json',
      cacheControl: '31536000',
      upsert: false,
    }),
    admin.storage.from('published-assets').upload(latestPath, jsonBytes, {
      contentType: 'application/json',
      cacheControl: '30',
      upsert: true,
    }),
  ]);

  if (versionUpload.error || latestUpload.error) {
    return jsonResponse(
      {
        error:
          'Version was recorded in the database, but writing public JSON assets failed. Retry publish.',
      },
      502,
      cors.headers,
    );
  }

  return jsonResponse(
    {
      version_id: publishedMeta.version_id,
      version_no: publishedMeta.version_no,
      published_at: publishedMeta.published_at,
      slug: publishedMeta.slug,
      version_path: versionPath,
      latest_path: latestPath,
    },
    200,
    cors.headers,
  );
});
