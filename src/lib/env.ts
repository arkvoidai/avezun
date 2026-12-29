export type SupabaseEnvVarName = 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

export function getMissingSupabaseEnvVars(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseEnvVarName[] {
  const missing: SupabaseEnvVarName[] = [];

  if (!env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL.trim().length === 0) {
    missing.push('VITE_SUPABASE_URL');
  }

  if (
    !env.VITE_SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_ANON_KEY.trim().length === 0
  ) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }

  return missing;
}

export function readSupabaseEnvConfig(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseEnvConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function readTurnstileSiteKey(
  env: Record<string, string | undefined> = import.meta.env,
): string | null {
  const siteKey = env.VITE_TURNSTILE_SITE_KEY?.trim();
  return siteKey && siteKey.length > 0 ? siteKey : null;
}

