import { jsonResponse, resolveCorsHeaders } from '../_shared/cors.ts';
import { exportLeadsPayloadSchema } from '../_shared/schemas.ts';
import {
  createServiceRoleClient,
  verifyCallerJwt,
} from '../_shared/supabaseAdmin.ts';

function sanitizeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  // Formula injection defense: prefix cells starting with =, +, -, @ with a single quote
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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
    return jsonResponse({ error: authResult.error }, authResult.status, cors.headers);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, cors.headers);
  }

  const parsed = exportLeadsPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message ?? 'Invalid export payload.' },
      400,
      cors.headers,
    );
  }

  const payload = parsed.data;
  const admin = createServiceRoleClient();

  // Verify staff membership & role (owner, admin, operator)
  const { data: membership } = await admin
    .from('memberships')
    .select('role')
    .eq('org_id', payload.orgId)
    .eq('user_id', authResult.user.id)
    .maybeSingle();

  if (!membership || !['owner', 'admin', 'operator'].includes(membership.role)) {
    return jsonResponse(
      { error: 'You do not have permission to export leads for this organisation.' },
      403,
      cors.headers,
    );
  }

  const query = admin
    .from('leads_export')
    .select('*')
    .eq('org_id', payload.orgId)
    .eq('campaign_id', payload.campaignId)
    .is('withdrawn_at', null);

  const { data: leads, error: leadsError } = await query;

  if (leadsError) {
    return jsonResponse({ error: 'Could not load leads for export.' }, 500, cors.headers);
  }

  const rows = leads ?? [] as Array<Record<string, unknown>>;
  const filteredRows = payload.filterPurpose
    ? rows.filter((r) => Array.isArray(r.purposes) && r.purposes.includes(payload.filterPurpose!))
    : rows;

  const headers = ['Lead ID', 'Created At', 'Name', 'Email', 'Phone', 'Company', 'Score', 'Purposes', 'Notice Version', 'Given At'];
  const csvLines = [headers.join(',')];

  for (const lead of filteredRows) {
    const fields = (lead.fields_json ?? {}) as Record<string, string>;
    const line = [
      sanitizeCsvCell(lead.id),
      sanitizeCsvCell(lead.created_at),
      sanitizeCsvCell(fields.name ?? ''),
      sanitizeCsvCell(fields.email ?? ''),
      sanitizeCsvCell(fields.phone ?? ''),
      sanitizeCsvCell(fields.company ?? ''),
      sanitizeCsvCell(lead.score ?? 0),
      sanitizeCsvCell(Array.isArray(lead.purposes) ? lead.purposes.join('; ') : ''),
      sanitizeCsvCell(lead.notice_version ?? ''),
      sanitizeCsvCell(lead.given_at ?? ''),
    ];
    csvLines.push(line.join(','));
  }

  const csvContent = csvLines.join('\n');

  // Write audit log
  await admin.from('audit_log').insert({
    org_id: payload.orgId,
    actor_id: authResult.user.id,
    action: 'leads.exported_csv',
    target_table: 'leads',
    metadata: { campaign_id: payload.campaignId, row_count: filteredRows.length },
  });

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leads-export-${payload.campaignId.slice(0, 8)}.csv"`,
      'Cache-Control': 'no-store',
      ...cors.headers,
    },
  });
});
