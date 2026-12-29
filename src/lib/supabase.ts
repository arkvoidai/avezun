import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { getMissingSupabaseEnvVars, readSupabaseEnvConfig } from '@/lib/env';

const config = readSupabaseEnvConfig();

export const missingSupabaseEnvVars = getMissingSupabaseEnvVars();

export const supabase: SupabaseClient<Database> | null = config
  ? createClient<Database>(config.url, config.anonKey)
  : null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      `Missing required Supabase environment variable(s): ${missingSupabaseEnvVars.join(', ')}`,
    );
  }

  return supabase;
}
