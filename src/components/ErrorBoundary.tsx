import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Headline } from '@/components/Headline';
import { pillButtonVariants } from '@/components/PillButton';
import { SoftCard } from '@/components/SoftCard';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export function RouteErrorFallback({
  onReload,
}: {
  onReload?: () => void;
}) {
  return (
    <div
      role="alert"
      className="min-h-[100dvh] bg-[var(--bg-alt)] text-[var(--text)] flex items-center justify-center px-5 py-12"
    >
      <SoftCard radius="lg" padding="lg" className="w-full max-w-md space-y-4">
        <Headline as="h1" size="card">
          Something went wrong
        </Headline>
        <p className="text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
          An unexpected view error interrupted rendering. Reload the page to
          restore your session cleanly.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              if (onReload) {
                onReload();
              } else if (typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
            className={pillButtonVariants({ variant: 'primary', size: 'md' })}
          >
            Reload
          </button>
          <a
            href="/"
            className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-[var(--link)] hover:underline"
          >
            Return home
          </a>
        </div>
      </SoftCard>
    </div>
  );
}

export class GlobalErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Unhandled UI boundary error:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <RouteErrorFallback
          onReload={() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
        />
      );
    }

    return this.props.children;
  }
}
