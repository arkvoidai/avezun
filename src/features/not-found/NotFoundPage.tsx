import { Link } from 'react-router-dom';
import { Headline } from '@/components/Headline';
import { pillButtonVariants } from '@/components/PillButton';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { SoftCard } from '@/components/SoftCard';
import { SeoHead } from '@/lib/seo';

export default function NotFoundPage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-alt)] text-[var(--text)] flex flex-col">
      <SeoHead
        title="Page not found — Avezun"
        description="The page you requested could not be found."
        canonicalPath="/404"
        noIndex
      />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteNav />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 flex items-center justify-center px-4 py-12 focus:outline-none"
      >
        <SoftCard radius="lg" padding="lg" className="w-full max-w-md space-y-4">
          <Headline as="h1" size="card">
            Page not found
          </Headline>
          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            The page you requested could not be found.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/" className={pillButtonVariants({ variant: 'primary' })}>
              Return home
            </Link>
            <Link
              to="/pricing"
              className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-[var(--surface-link)] hover:underline"
            >
              View pricing
            </Link>
          </div>
        </SoftCard>
      </main>
      <SiteFooter />
    </div>
  );
}
