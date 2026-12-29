import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import {
  escapeHtml,
  generateInviteToken,
  sha256Hex,
} from '../_shared/crypto.ts';
import { enforceIpAndEmailRateLimit } from '../_shared/rateLimit.ts';
import { inviteMemberPayloadSchema } from '../_shared/schemas.ts';
import {
  createServiceRoleClient,
  verifyCallerJwt,
} from '../_shared/supabaseAdmin.ts';

async function sendInviteEmail(params: {
  resendApiKey: string;
  toEmail: string;
  orgName: string;
  role: string;
  inviteUrl: string;
}): Promise<boolean> {
  const safeOrg = escapeHtml(params.orgName);
  const safeRole = escapeHtml(params.role);
  const safeUrl = escapeHtml(params.inviteUrl);

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Avezun <no-reply@avezun.com>',
      to: [params.toEmail],
      subject: `You were invited to join ${params.orgName} on Avezun`,
      html: `<p>You have been invited to join <strong>${safeOrg}</strong> on Avezun with the <strong>${safeRole}</strong> role.</p><p><a href="${safeUrl}">Accept invitation</a></p><p>This link expires in 7 days.</p>`,
      text: `You have been invited to join ${params.orgName} on Avezun with the ${params.role} role. Accept invitation: ${params.inviteUrl} (expires in 7 days).`,
    }),
  });

  return response.ok;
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

  const parsed = inviteMemberPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? 'Invalid invite request.';
    return jsonResponse({ error: firstIssue }, 400, cors.headers);
  }

  const admin = createServiceRoleClient();
  const payload = parsed.data;

  // Always check caller role from authoritative database membership row (never client payload)
  const { data: callerMembership, error: membershipError } = await admin
    .from('memberships')
    .select('role')
    .eq('org_id', payload.org_id)
    .eq('user_id', authResult.user.id)
    .maybeSingle();

  if (membershipError) {
    return jsonResponse(
      { error: 'Could not verify workspace role.' },
      500,
      cors.headers,
    );
  }

  if (
    !callerMembership ||
    (callerMembership.role !== 'owner' && callerMembership.role !== 'admin')
  ) {
    return jsonResponse(
      { error: 'Only organisation owners and admins can manage team invites.' },
      403,
      cors.headers,
    );
  }

  const rateSubject =
    payload.action === 'create' ? payload.email : payload.invite_id;

  const allowedByRate = await enforceIpAndEmailRateLimit({
    admin,
    req,
    scope: 'invite-member',
    emailOrSubject: rateSubject,
    ipLimit: 20,
    ipWindowSeconds: 60,
    subjectLimit: 6,
    subjectWindowSeconds: 300,
  });

  if (!allowedByRate) {
    return jsonResponse(
      { error: 'Too many invite requests. Wait a moment before trying again.' },
      429,
      cors.headers,
    );
  }

  const appOrigin = (Deno.env.get('APP_ORIGIN') ?? '')
    .split(',')[0]
    ?.trim()
    .replace(/\/+$/, '');
  const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim() ?? '';

  if (payload.action === 'revoke') {
    const { data: revoked, error: revokeError } = await admin
      .from('invites')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', payload.invite_id)
      .eq('org_id', payload.org_id)
      .is('used_at', null)
      .is('revoked_at', null)
      .select('id, org_id, email, role, expires_at, revoked_at')
      .maybeSingle();

    if (revokeError) {
      return jsonResponse(
        { error: 'Could not revoke invitation.' },
        500,
        cors.headers,
      );
    }

    if (!revoked) {
      return jsonResponse(
        { error: 'Pending invitation not found.' },
        404,
        cors.headers,
      );
    }

    await admin.from('audit_log').insert({
      org_id: payload.org_id,
      actor_id: authResult.user.id,
      action: 'invite.revoked',
      target_table: 'invites',
      target_id: revoked.id,
      metadata: { role: revoked.role },
    });

    return jsonResponse({ invite: revoked }, 200, cors.headers);
  }

  const { data: orgRow, error: orgError } = await admin
    .from('organisations')
    .select('id, name')
    .eq('id', payload.org_id)
    .maybeSingle();

  if (orgError || !orgRow) {
    return jsonResponse(
      { error: 'Organisation not found.' },
      404,
      cors.headers,
    );
  }

  if (payload.action === 'resend') {
    const { data: existingInvite, error: existingErr } = await admin
      .from('invites')
      .select('id, org_id, email, role, used_at, revoked_at')
      .eq('id', payload.invite_id)
      .eq('org_id', payload.org_id)
      .maybeSingle();

    if (existingErr || !existingInvite) {
      return jsonResponse(
        { error: 'Invitation not found.' },
        404,
        cors.headers,
      );
    }

    if (existingInvite.used_at || existingInvite.revoked_at) {
      return jsonResponse(
        { error: 'Only active pending invitations can be resent.' },
        409,
        cors.headers,
      );
    }

    if (existingInvite.role === 'owner' && callerMembership.role !== 'owner') {
      return jsonResponse(
        { error: 'Only an organisation owner can resend an owner invitation.' },
        403,
        cors.headers,
      );
    }

    const token = generateInviteToken();
    const tokenHash = await sha256Hex(token);
    const nextExpiry = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const { data: updated, error: updateErr } = await admin
      .from('invites')
      .update({ token_hash: tokenHash, expires_at: nextExpiry })
      .eq('id', existingInvite.id)
      .select(
        'id, created_at, org_id, email, role, invited_by, expires_at, used_at, revoked_at',
      )
      .single();

    if (updateErr || !updated) {
      return jsonResponse(
        { error: 'Could not refresh invitation.' },
        500,
        cors.headers,
      );
    }

    const inviteUrl = `${appOrigin}/accept-invite?token=${encodeURIComponent(token)}`;
    if (resendApiKey) {
      const sent = await sendInviteEmail({
        resendApiKey,
        toEmail: updated.email,
        orgName: orgRow.name,
        role: updated.role,
        inviteUrl,
      });

      if (!sent) {
        return jsonResponse(
          {
            error:
              'Invitation was refreshed, but the email provider could not send it.',
          },
          502,
          cors.headers,
        );
      }
      return jsonResponse(
        { invite: updated, emailed: true },
        200,
        cors.headers,
      );
    }

    return jsonResponse(
      { invite: updated, emailed: false, invite_url: inviteUrl },
      200,
      cors.headers,
    );
  }

  // action === 'create'
  if (payload.role === 'owner' && callerMembership.role !== 'owner') {
    return jsonResponse(
      { error: 'Only an organisation owner can invite another owner.' },
      403,
      cors.headers,
    );
  }

  const { data: existingPending } = await admin
    .from('invites')
    .select('id')
    .eq('org_id', payload.org_id)
    .eq('email', payload.email)
    .is('used_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (existingPending) {
    return jsonResponse(
      { error: 'A pending invitation already exists for that email address.' },
      409,
      cors.headers,
    );
  }

  const token = generateInviteToken();
  const tokenHash = await sha256Hex(token);

  const { data: createdInvite, error: insertError } = await admin
    .from('invites')
    .insert({
      org_id: payload.org_id,
      email: payload.email,
      role: payload.role,
      token_hash: tokenHash,
      invited_by: authResult.user.id,
    })
    .select(
      'id, created_at, org_id, email, role, invited_by, expires_at, used_at, revoked_at',
    )
    .single();

  if (insertError || !createdInvite) {
    return jsonResponse(
      { error: 'Could not create invitation.' },
      500,
      cors.headers,
    );
  }

  await admin.from('audit_log').insert({
    org_id: payload.org_id,
    actor_id: authResult.user.id,
    action: 'invite.created',
    target_table: 'invites',
    target_id: createdInvite.id,
    metadata: { role: createdInvite.role },
  });

  const inviteUrl = `${appOrigin}/accept-invite?token=${encodeURIComponent(token)}`;
  if (resendApiKey) {
    const sent = await sendInviteEmail({
      resendApiKey,
      toEmail: createdInvite.email,
      orgName: orgRow.name,
      role: createdInvite.role,
      inviteUrl,
    });

    if (!sent) {
      return jsonResponse(
        { error: 'Invitation created, but sending the email failed.' },
        502,
        cors.headers,
      );
    }

    return jsonResponse(
      { invite: createdInvite, emailed: true },
      201,
      cors.headers,
    );
  }

  return jsonResponse(
    { invite: createdInvite, emailed: false, invite_url: inviteUrl },
    201,
    cors.headers,
  );
});
