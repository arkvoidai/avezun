import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MobileMenu, type MobileNavLink } from '@/components/MobileMenu';
import { pillButtonVariants } from '@/components/PillButton';
import { cn } from '@/lib/cn';

const NAV_LINKS: MobileNavLink[] = [
  { label: 'Formats', to: '/#formats' },
  { label: 'Agencies', to: '/#agencies' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'FAQ', to: '/#faq' },
];

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeMenu = useCallback(() => {
    setMobileOpen(false);
  }, []);

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 h-14 w-full bg-[var(--nav-bg)] backdrop-blur-xl backdrop-saturate-180 transition-[border-color] duration-[var(--motion-nav-duration)]',
          scrolled
            ? 'border-b border-[var(--line)]'
            : 'border-b border-transparent',
        )}
      >
        <div className="mx-auto flex h-full max-w-[var(--container-visual)] items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="text-[18px] font-semibold tracking-tight text-[var(--text)] whitespace-nowrap"
          >
            Avezun
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex min-h-[44px] items-center text-[14px] font-normal text-[var(--text)] opacity-80 transition-opacity duration-200 hover:opacity-100 whitespace-nowrap motion-reduce:transition-none"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center text-[14px] font-normal text-[var(--text)] opacity-80 transition-opacity duration-200 hover:opacity-100 whitespace-nowrap motion-reduce:transition-none"
            >
              Staff sign in
            </Link>
            <Link
              to="/app"
              className={pillButtonVariants({
                variant: 'primary',
                size: 'sm',
              })}
            >
              Open workspace
            </Link>
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-sheet"
            aria-label={
              mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            className="inline-flex md:hidden h-11 w-11 -mr-2 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-pill)] text-[var(--text)] cursor-pointer hover:bg-[var(--bg-alt)]"
          >
            <span
              aria-hidden="true"
              className={cn(
                'block h-[1.5px] w-5 bg-[var(--text)] transition-transform duration-200 motion-reduce:transition-none',
                mobileOpen && 'translate-y-[3.75px] rotate-45',
              )}
            />
            <span
              aria-hidden="true"
              className={cn(
                'block h-[1.5px] w-5 bg-[var(--text)] transition-transform duration-200 motion-reduce:transition-none',
                mobileOpen && '-translate-y-[3.75px] -rotate-45',
              )}
            />
          </button>
        </div>
      </header>

      <MobileMenu
        open={mobileOpen}
        onClose={closeMenu}
        links={NAV_LINKS}
        triggerRef={menuButtonRef}
      />
    </>
  );
}
