import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Headline } from '@/components/Headline';
import { SoftCard } from '@/components/SoftCard';

interface AuthCardLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCardLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthCardLayoutProps) {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-alt)] text-[var(--text)] flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <header className="h-14 border-b border-[var(--line)] bg-[var(--nav-bg)] backdrop-blur-xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex h-full max-w-[var(--container-visual)] items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-[var(--line)] bg-[var(--bg)] px-3.5 py-1 text-[14px] font-semibold tracking-tight text-[var(--text)] shadow-[var(--shadow-card)] whitespace-nowrap shrink-0"
          >
            Avezun
          </Link>
          <Link
            to="/pricing"
            className="inline-flex min-h-[44px] items-center text-[14px] text-[var(--text)] opacity-80 hover:opacity-100 whitespace-nowrap shrink-0"
          >
            Pricing
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 flex items-center justify-center px-4 py-10 focus:outline-none"
      >
        <SoftCard
          radius="lg"
          padding="lg"
          className="w-full max-w-md space-y-6"
        >
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-[var(--surface-line)] bg-[var(--surface-card)] px-3 py-1 text-[12px] font-semibold tracking-wide text-[var(--surface-fg)]">
              Avezun Staff
            </span>
            <Headline as="h1" size="card">
              {title}
            </Headline>
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              {subtitle}
            </p>
          </div>

          {children}

          {footer ? (
            <div className="pt-2 border-t border-[var(--surface-line)] text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              {footer}
            </div>
          ) : null}
        </SoftCard>
      </main>
    </div>
  );
}
