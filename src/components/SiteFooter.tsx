import { Link } from 'react-router-dom';
import { Container } from '@/components/Container';

export function SiteFooter() {
  return (
    <footer
      data-tone="alt"
      className="w-full border-t border-[var(--surface-line)] bg-[var(--surface-bg)] py-14 text-[var(--surface-fg)]"
    >
      <Container size="visual">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <Link
              to="/"
              className="text-[16px] font-semibold tracking-tight text-[var(--surface-fg)]"
            >
              Avezun
            </Link>
            <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-[var(--surface-fg-muted)]">
              The campaign workspace for agencies running branded event games.
            </p>
          </div>

          <div>
            <h2 className="text-[12px] font-semibold text-[var(--surface-fg)]">
              Product
            </h2>
            <ul className="mt-3 space-y-2 text-[13px] text-[var(--surface-fg-muted)]">
              <li>
                <Link to="/#formats" className="hover:text-[var(--surface-fg)]">
                  Game formats
                </Link>
              </li>
              <li>
                <Link
                  to="/#feel-it"
                  className="hover:text-[var(--surface-fg)]"
                >
                  Interactive demo
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[var(--surface-fg)]">
                  Pricing
                </Link>
              </li>
              <li>
                <Link
                  to="/play/demo"
                  className="hover:text-[var(--surface-fg)]"
                >
                  Player stage
                </Link>
              </li>
              <li>
                <Link
                  to="/display/demo"
                  className="hover:text-[var(--surface-fg)]"
                >
                  Stage display
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[12px] font-semibold text-[var(--surface-fg)]">
              Company
            </h2>
            <ul className="mt-3 space-y-2 text-[13px] text-[var(--surface-fg-muted)]">
              <li>
                <Link
                  to="/#agencies"
                  className="hover:text-[var(--surface-fg)]"
                >
                  For agencies
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="hover:text-[var(--surface-fg)]">
                  FAQ
                </Link>
              </li>
              <li>
                <Link to="/app" className="hover:text-[var(--surface-fg)]">
                  Open workspace
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[var(--surface-fg)]">
                  Staff sign in
                </Link>
              </li>
              <li>
                <a
                  href="mailto:heyarkvoid@gmail.com"
                  className="hover:text-[var(--surface-fg)]"
                >
                  heyarkvoid@gmail.com
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[12px] font-semibold text-[var(--surface-fg)]">
              Legal
            </h2>
            <ul className="mt-3 space-y-2 text-[13px] text-[var(--surface-fg-muted)]">
              <li>
                <Link to="/privacy" className="hover:text-[var(--surface-fg)]">
                  Privacy notice
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[var(--surface-fg)]">
                  Terms of service
                </Link>
              </li>
            </ul>
            <p className="mt-3 text-[12px] text-[var(--surface-fg-muted)]">
              Draft legal pages pending counsel review.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--surface-line)] pt-6 text-[12px] text-[var(--surface-fg-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Avezun. Browser-based event campaigns for exhibitions, launches, and
            conferences.
          </p>
          <p>All listed prices exclude GST.</p>
        </div>
      </Container>
    </footer>
  );
}
