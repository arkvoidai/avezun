import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/Skeleton';
import { useAuth } from '@/features/auth/AuthContext';

function GuardLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg)] p-6"
    >
      <div className="w-full max-w-sm space-y-3">
        <Skeleton height="24px" width="45%" />
        <Skeleton height="16px" width="85%" />
        <Skeleton height="16px" width="65%" />
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, membership, isLoading, isMembershipLoading } = useAuth();
  const location = useLocation();

  if (isLoading || (user && isMembershipLoading)) {
    return <GuardLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!membership) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

export function RequireOnboarding({ children }: { children: ReactNode }) {
  const { user, membership, isLoading, isMembershipLoading } = useAuth();
  const location = useLocation();

  if (isLoading || (user && isMembershipLoading)) {
    return <GuardLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (membership) {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}

export function RequireGuest({ children }: { children: ReactNode }) {
  const { user, membership, isLoading, isMembershipLoading } = useAuth();
  const location = useLocation();

  if (isLoading || (user && isMembershipLoading)) {
    return <GuardLoadingScreen />;
  }

  if (user) {
    const returnTo = (
      location.state as { from?: { pathname?: string; search?: string } } | null
    )?.from;

    if (returnTo?.pathname && returnTo.pathname.startsWith('/accept-invite')) {
      return (
        <Navigate to={`${returnTo.pathname}${returnTo.search ?? ''}`} replace />
      );
    }

    return <Navigate to={membership ? '/app' : '/onboarding'} replace />;
  }

  return <>{children}</>;
}
