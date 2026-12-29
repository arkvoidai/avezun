// Strictly limit CORS to configured APP_ORIGIN (never wildcard '*').

function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function getAllowedOrigins(): string[] {
  const configured = Deno.env.get('APP_ORIGIN') ?? '';
  return configured
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0);
}

export function resolveCorsHeaders(req: Request): {
  allowed: boolean;
  headers: Record<string, string>;
} {
  const originHeader = req.headers.get('Origin');
  const allowedOrigins = getAllowedOrigins();

  // Same-origin or server-to-server call with no Origin header
  if (!originHeader) {
    return {
      allowed: true,
      headers: {
        Vary: 'Origin',
      },
    };
  }

  const normalized = normalizeOrigin(originHeader);
  if (!allowedOrigins.includes(normalized)) {
    return {
      allowed: false,
      headers: {
        Vary: 'Origin',
      },
    };
  }

  return {
    allowed: true,
    headers: {
      'Access-Control-Allow-Origin': normalized,
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
    },
  };
}

export function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}
