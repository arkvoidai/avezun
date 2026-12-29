import type { Session, User } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/app/providers/ToastContext';
import {
  AuthContext,
  useCan,
  type ActiveMembership,
  type AuthContextValue,
} from '@/features/auth/AuthContext';
import {
  RequireAuth,
  RequireGuest,
  RequireOnboarding,
} from '@/features/auth/RouteGuards';
import LoginPage from '@/features/login/LoginPage';
import type { MemberRole } from '@/lib/database.types';

function makeAuthValue(
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    session: null,
    user: null,
    membership: null,
    organisation: null,
    role: null,
    isLoading: false,
    isMembershipLoading: false,
    refreshMembership: vi.fn(async () => {}),
    signIn: vi.fn(async () => ({})),
    signUp: vi.fn(async () => ({ needsVerification: true })),
    signInWithGoogle: vi.fn(async () => ({})),
    signOut: vi.fn(async () => {}),
    requestPasswordReset: vi.fn(async () => ({})),
    updatePassword: vi.fn(async () => ({})),
    invokeEdgeFunction: vi.fn(async () => ({})),
    ...overrides,
  };
}

function makeFakeUser(): User {
  return {
    id: 'user-1',
    email: 'staff@agency.com',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
  };
}

function makeMembership(role: MemberRole = 'owner'): ActiveMembership {
  return {
    id: 'mem-1',
    org_id: 'org-1',
    role,
    organisation: {
      id: 'org-1',
      created_at: '2026-01-01T00:00:00Z',
      name: 'Northstar Live',
      slug: 'northstar-live',
      plan_key: 'none',
      status: 'active',
    },
  };
}

function renderWithAuth(
  ui: ReactNode,
  authValue: AuthContextValue,
  initialEntries: string[] = ['/'],
) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('RouteGuards', () => {
  it('redirects unauthenticated users accessing /app to /login', () => {
    renderWithAuth(
      <Routes>
        <Route
          path="/app"
          element={
            <RequireAuth>
              <p>Protected desk</p>
            </RequireAuth>
          }
        />
        <Route path="/login" element={<p>Login destination</p>} />
      </Routes>,
      makeAuthValue(),
      ['/app'],
    );

    expect(screen.getByText('Login destination')).toBeInTheDocument();
  });

  it('redirects authenticated users without an organisation to /onboarding', () => {
    const fakeUser = makeFakeUser();
    renderWithAuth(
      <Routes>
        <Route
          path="/app"
          element={
            <RequireAuth>
              <p>Protected desk</p>
            </RequireAuth>
          }
        />
        <Route path="/onboarding" element={<p>Onboarding destination</p>} />
      </Routes>,
      makeAuthValue({
        user: fakeUser,
        session: { user: fakeUser } as Session,
        membership: null,
      }),
      ['/app'],
    );

    expect(screen.getByText('Onboarding destination')).toBeInTheDocument();
  });

  it('allows authenticated users with an organisation into /app and redirects away from /onboarding and /login', () => {
    const fakeUser = makeFakeUser();
    const membership = makeMembership('editor');
    const authValue = makeAuthValue({
      user: fakeUser,
      session: { user: fakeUser } as Session,
      membership,
      organisation: membership.organisation,
      role: 'editor',
    });

    renderWithAuth(
      <Routes>
        <Route
          path="/login"
          element={
            <RequireGuest>
              <p>Guest login</p>
            </RequireGuest>
          }
        />
        <Route
          path="/onboarding"
          element={
            <RequireOnboarding>
              <p>Onboarding page</p>
            </RequireOnboarding>
          }
        />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <p>Workspace ready</p>
            </RequireAuth>
          }
        />
      </Routes>,
      authValue,
      ['/onboarding'],
    );

    expect(screen.getByText('Workspace ready')).toBeInTheDocument();
  });
});

function UseCanProbe() {
  const canCreateClient = useCan('clients:create');
  const canInvite = useCan('team:invite');
  return (
    <div>
      <span>create:{String(canCreateClient)}</span>
      <span>invite:{String(canInvite)}</span>
    </div>
  );
}

describe('useCan hook', () => {
  it('reflects active membership role permissions in React components', () => {
    const fakeUser = makeFakeUser();
    const membership = makeMembership('viewer');
    renderWithAuth(
      <UseCanProbe />,
      makeAuthValue({
        user: fakeUser,
        session: { user: fakeUser } as Session,
        membership,
        organisation: membership.organisation,
        role: 'viewer',
      }),
    );

    expect(screen.getByText('create:false')).toBeInTheDocument();
    expect(screen.getByText('invite:false')).toBeInTheDocument();
  });
});

describe('LoginPage accessibility and validation', () => {
  it('focuses first invalid field on submit, enforces 10-char password message, and toggles password visibility', async () => {
    const user = userEvent.setup();
    renderWithAuth(<LoginPage />, makeAuthValue(), ['/login']);

    const emailInput = screen.getByLabelText('Work email');
    const passwordInput = screen.getByLabelText('Password');
    const toggleBtn = screen.getByRole('button', { name: 'Show password' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(
      screen.getByRole('button', { name: 'Hide password' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(emailInput).toHaveFocus();
      expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    });

    await user.type(emailInput, 'staff@agency.com');
    await user.type(passwordInput, 'short');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText(
        'That password is too short. Use at least 10 characters.',
      ),
    ).toBeInTheDocument();
  });
});
