import { X } from 'lucide-react';
import { useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { pillButtonVariants } from '@/components/PillButton';

export interface MobileNavLink {
  label: string;
  to: string;
}

export interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  links: MobileNavLink[];
  triggerRef: RefObject<HTMLButtonElement | null>;
}

export function MobileMenu({
  open,
  onClose,
  links,
  triggerRef,
}: MobileMenuProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      closeButtonRef.current?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
          return;
        }
        if (event.key === 'Tab' && sheetRef.current) {
          const focusable = Array.from(
            sheetRef.current.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          );
          if (focusable.length === 0) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = previousOverflow;
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
    return undefined;
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  return (
    <div
      ref={sheetRef}
      id="mobile-navigation-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation"
      className="avezun-sheet-enter fixed inset-0 z-50 flex flex-col justify-between bg-[var(--sheet-bg)] backdrop-blur-xl px-6 pb-8 pt-4 md:hidden"
    >
      <div>
        <div className="flex h-10 items-center justify-between">
          <Link
            to="/"
            onClick={onClose}
            className="text-[18px] font-semibold tracking-tight text-[var(--text)]"
          >
            Avezun
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 -mr-2 items-center justify-center rounded-[var(--radius-pill)] text-[var(--text)] cursor-pointer hover:bg-[var(--bg-alt)]"
          >
            <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="mt-10 flex flex-col gap-5"
        >
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={onClose}
              className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--text)] hover:text-[var(--blue)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-3 pt-6">
        <Link
          to="/login"
          onClick={onClose}
          className={pillButtonVariants({
            variant: 'secondary',
            size: 'md',
            className: 'w-full',
          })}
        >
          Staff sign in
        </Link>
        <Link
          to="/app"
          onClick={onClose}
          className={pillButtonVariants({
            variant: 'primary',
            size: 'md',
            className: 'w-full',
          })}
        >
          Open workspace
        </Link>
      </div>
    </div>
  );
}
