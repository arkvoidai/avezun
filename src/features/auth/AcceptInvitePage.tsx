import { useEffect, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { Button } from '@/components/Button';
import { Skeleton } from '@/components/Skeleton';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { useAuth } from '@/features/auth/AuthContext';

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const { user, isLoading, refreshMembership, invokeEdgeFunction } = useAuth();
  const { pushToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [accepting, setAccepting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Accept invitation — Avezun';
  }, []);

  async function handleAccept() {
    if (!token) {
      setErrorMessage('This invitation link is missing its token.');
      return;
    }

    setErrorMessage(null);
    setAccepting(true);
    const result = await invokeEdgeFunction('accept-invite', { token });
    setAccepting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }

    await refreshMembership();
    pushToast({
      tone: 'success',
      title: 'Invitation accepted',
      description: 'You now have access to the workspace.',
    });
    navigate('/app', { replace: true });
  }

  return (
    <AuthCardLayout
      title="Join workspace"
      subtitle="Confirm your invitation to join your team on Avezun."
      footer={
        <Link
          to="/"
          className="text-[var(--surface-link)] font-medium hover:underline"
        >
          Return home
        </Link>
      }
    >
      {isLoading ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <Skeleton height="20px" width="60%" />
          <Skeleton height="44px" />
        </div>
      ) : !token ? (
        <Toast
          tone="error"
          title="Invalid invitation link"
          description="Check the link you received or ask an administrator for a fresh invite."
        />
      ) : !user ? (
        <div className="space-y-4">
          <Toast
            tone="info"
            title="Sign in to accept"
            description="Sign in or create an account with the invited work email address."
          />
          <div className="flex flex-col gap-3">
            <Link
              to="/login"
              state={{ from: location }}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-pill)] bg-[var(--blue)] px-5 py-2.5 text-[length:var(--text-small)] font-medium text-[var(--bg)] hover:bg-[var(--blue-hover)]"
            >
              Sign in to accept
            </Link>
            <Link
              to="/signup"
              state={{ from: location }}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-pill)] border border-[var(--surface-line-control)] bg-[var(--surface-card)] px-5 py-2.5 text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
            >
              Create account
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {errorMessage ? (
            <Toast
              tone="error"
              title="Could not accept invitation"
              description={errorMessage}
            />
          ) : (
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg)]">
              Signed in as <strong>{user.email}</strong>. Click below to join
              the invited organisation.
            </p>
          )}
          <Button
            type="button"
            loading={accepting}
            onClick={handleAccept}
            className="w-full"
          >
            Accept invitation
          </Button>
        </div>
      )}
    </AuthCardLayout>
  );
}
