import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { sha256Hex } from './crypto.ts';

// Fallback isolate-local rate limit store used only if database RPC fails.
// Limit: Deno Edge Function isolates do not share memory across regions/cold starts;
// global enforcement relies on public.consume_rate_limit in PostgreSQL.
const fallbackMemoryBuckets = new Map<
  string,
  { windowStartMs: number; count: number }
>();

function checkMemoryBucket(
  key: string,
  limit: number,
  windowSeconds: number,
): boolean {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = fallbackMemoryBuckets.get(key);
  if (!existing || now - existing.windowStartMs >= windowMs) {
    fallbackMemoryBuckets.set(key, { windowStartMs: now, count: 1 });
    return true;
  }
  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}

export function extractClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return 'unknown';
}

async function consumeBucket(
  admin: SupabaseClient,
  rateKey: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const { data, error } = await admin.rpc('consume_rate_limit', {
    p_rate_key: rateKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error || typeof data !== 'boolean') {
    return checkMemoryBucket(rateKey, limit, windowSeconds);
  }
  return data;
}

export async function enforceIpAndEmailRateLimit(params: {
  admin: SupabaseClient;
  req: Request;
  scope: string;
  emailOrSubject: string;
  ipLimit?: number;
  ipWindowSeconds?: number;
  subjectLimit?: number;
  subjectWindowSeconds?: number;
}): Promise<boolean> {
  const ip = extractClientIp(params.req);
  const ipHash = await sha256Hex(ip);
  const subjectHash = await sha256Hex(
    params.emailOrSubject.trim().toLowerCase(),
  );

  const ipAllowed = await consumeBucket(
    params.admin,
    `${params.scope}:ip:${ipHash.slice(0, 32)}`,
    params.ipLimit ?? 20,
    params.ipWindowSeconds ?? 60,
  );
  if (!ipAllowed) {
    return false;
  }

  const subjectAllowed = await consumeBucket(
    params.admin,
    `${params.scope}:sub:${subjectHash.slice(0, 32)}`,
    params.subjectLimit ?? 8,
    params.subjectWindowSeconds ?? 300,
  );
  return subjectAllowed;
}
