import type { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  canRolePerform,
  type WorkspaceAction,
} from '@/features/auth/permissions';
import type { MemberRole, TableRow } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

export const ENABLE_GOOGLE_AUTH =
  import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

export type Organisation = TableRow<'organisations'>;

export interface ActiveMembership {
  id: string;
  org_id: string;
  role: MemberRole;
  organisation: Organisation;
}

export interface AuthActionResult {
  error?: string;
}

export interface EdgeFunctionResult<T = unknown> {
  data?: T;
  error?: string;
  status?: number;
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  membership: ActiveMembership | null;
  organisation: Organisation | null;
  role: MemberRole | null;
  isLoading: boolean;
  isMembershipLoading: boolean;
  refreshMembership: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
    emailRedirectTo: string;
  }) => Promise<AuthActionResult & { needsVerification?: boolean }>;
  signInWithGoogle: (redirectTo: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (
    email: string,
    redirectTo: string,
  ) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  invokeEdgeFunction: <T = unknown>(
    name: string,
    body: Record<string, unknown>,
  ) => Promise<EdgeFunctionResult<T>>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchPrimaryMembership(
  userId: string,
): Promise<ActiveMembership | null> {
  if (!supabase) return null;

  const { data: membershipRow, error: membershipErr } = await supabase
    .from('memberships')
    .select('id, org_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipErr || !membershipRow) {
    return null;
  }

  const { data: orgRow, error: orgErr } = await supabase
    .from('organisations')
    .select('*')
    .eq('id', membershipRow.org_id)
    .maybeSingle();

  if (orgErr || !orgRow) {
    return null;
  }

  return {
    id: membershipRow.id,
    org_id: membershipRow.org_id,
    role: membershipRow.role,
    organisation: orgRow,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(supabase));
  const [membership, setMembership] = useState<ActiveMembership | null>(null);
  const [isMembershipLoading, setIsMembershipLoading] = useState<boolean>(
    Boolean(supabase),
  );

  const loadedUserIdRef = useRef<string | null>(null);

  const loadMembershipForSession = useCallback(
    async (nextSession: Session | null) => {
      if (!nextSession?.user) {
        loadedUserIdRef.current = null;
        setMembership(null);
        setIsMembershipLoading(false);
        return;
      }

      const userId = nextSession.user.id;
      const isInitialUserLoad = loadedUserIdRef.current !== userId;
      if (isInitialUserLoad) {
        setIsMembershipLoading(true);
      }

      const resolved = await fetchPrimaryMembership(userId);
      loadedUserIdRef.current = userId;
      setMembership(resolved);
      setIsMembershipLoading(false);
    },
    [],
  );

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      await loadMembershipForSession(currentSession);
      if (mounted) {
        setIsLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession ?? null);
        if (
          event === 'TOKEN_REFRESHED' &&
          nextSession?.user?.id &&
          loadedUserIdRef.current === nextSession.user.id
        ) {
          return;
        }
        void loadMembershipForSession(nextSession ?? null);
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadMembershipForSession]);

  const refreshMembership = useCallback(async () => {
    await loadMembershipForSession(session);
  }, [loadMembershipForSession, session]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            'Authentication is unavailable until Supabase environment variables are set.',
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        // Deliberately use identical copy whether the email is unknown or the password is wrong.
        if (error.message.toLowerCase().includes('email not confirmed')) {
          return {
            error:
              'Verify your email address before signing in. Check your inbox for the confirmation link.',
          };
        }
        return {
          error: 'That email or password did not match our records.',
        };
      }

      if (data.session) {
        setSession(data.session);
        await loadMembershipForSession(data.session);
      }
      return {};
    },
    [loadMembershipForSession],
  );

  const signUp = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      emailRedirectTo: string;
    }): Promise<AuthActionResult & { needsVerification?: boolean }> => {
      if (!supabase) {
        return {
          error:
            'Authentication is unavailable until Supabase environment variables are set.',
        };
      }

      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim().toLowerCase(),
        password: params.password,
        options: {
          emailRedirectTo: params.emailRedirectTo,
          data: {
            display_name: params.displayName.trim(),
          },
        },
      });

      if (error) {
        return {
          error:
            'Unable to create your account right now. Check your details and try again.',
        };
      }

      if (!data.session) {
        return { needsVerification: true };
      }

      setSession(data.session);
      await loadMembershipForSession(data.session);
      return { needsVerification: false };
    },
    [loadMembershipForSession],
  );

  const signInWithGoogle = useCallback(
    async (redirectTo: string): Promise<AuthActionResult> => {
      if (!ENABLE_GOOGLE_AUTH || !supabase) {
        return { error: 'Google sign-in is disabled.' };
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) {
        return { error: 'Could not start Google sign-in.' };
      }
      return {};
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    loadedUserIdRef.current = null;
    setSession(null);
    setMembership(null);
    queryClient.clear();
  }, [queryClient]);

  const requestPasswordReset = useCallback(
    async (email: string, redirectTo: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            'Authentication is unavailable until Supabase environment variables are set.',
        };
      }
      // Deliberately ignore account-existence errors so reset responses are uniform.
      await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo,
      });
      return {};
    },
    [],
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            'Authentication is unavailable until Supabase environment variables are set.',
        };
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return {
          error:
            'Could not update your password. Request a fresh reset link and try again.',
        };
      }
      return {};
    },
    [],
  );

  const invokeEdgeFunction = useCallback(
    async <T = unknown,>(
      name: string,
      body: Record<string, unknown>,
    ): Promise<EdgeFunctionResult<T>> => {
      if (!supabase) {
        return {
          error:
            'Supabase client is not configured. Check your environment variables.',
          status: 500,
        };
      }

      const { data, error } = await supabase.functions.invoke<T>(name, {
        body,
      });

      if (!error) {
        return { data: data ?? undefined, status: 200 };
      }

      let message = 'The request could not be completed.';
      let status = 500;
      const context = (error as { context?: Response }).context;
      if (context && typeof context.json === 'function') {
        status = context.status ?? 500;
        try {
          const payload = (await context.json()) as { error?: string };
          if (payload?.error) {
            message = payload.error;
          }
        } catch {
          // Keep generic calm fallback message
        }
      }

      return { error: message, status };
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      membership,
      organisation: membership?.organisation ?? null,
      role: membership?.role ?? null,
      isLoading,
      isMembershipLoading,
      refreshMembership,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      requestPasswordReset,
      updatePassword,
      invokeEdgeFunction,
    }),
    [
      session,
      membership,
      isLoading,
      isMembershipLoading,
      refreshMembership,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      requestPasswordReset,
      updatePassword,
      invokeEdgeFunction,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function useOrg() {
  const { organisation, membership, isMembershipLoading, refreshMembership } =
    useAuth();
  return {
    organisation,
    membership,
    isLoading: isMembershipLoading,
    refresh: refreshMembership,
  };
}

export function useRole(): MemberRole | null {
  return useAuth().role;
}

export function useCan(action: WorkspaceAction): boolean {
  const role = useRole();
  return canRolePerform(role, action);
}
