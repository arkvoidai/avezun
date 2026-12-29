import {
  createClient,
  type SupabaseClient,
  type User,
} from 'npm:@supabase/supabase-js@2';

export function createServiceRoleClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceRoleKey) {
    throw new Error('Missing Supabase server environment configuration.');
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifyCallerJwt(
  req: Request,
): Promise<
  | { user: User; error?: never }
  | { user?: never; error: string; status: number }
> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { error: 'Authentication is required.', status: 401 };
  }

  const jwt = authHeader.slice('Bearer '.length).trim();
  if (!jwt) {
    return { error: 'Authentication is required.', status: 401 };
  }

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !anonKey) {
    return {
      error: 'Server authentication configuration is missing.',
      status: 500,
    };
  }

  const authClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await authClient.auth.getUser(jwt);
  if (error || !data.user) {
    return { error: 'Your session is invalid or has expired.', status: 401 };
  }

  if (!data.user.email || !data.user.email_confirmed_at) {
    return {
      error: 'Please verify your email address before continuing.',
      status: 403,
    };
  }

  return { user: data.user };
}
