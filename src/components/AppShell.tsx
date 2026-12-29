import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useContext, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { APP_SHELL_NAV_ITEMS } from '@/components/appShellNav';
import { AuthContext } from '@/features/auth/AuthContext';
import { canRolePerform, ROLE_LABELS } from '@/features/auth/permissions';
import { cn } from '@/lib/cn';

export interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: AppShellProps) {
  const [railExpanded, setRailExpanded] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const auth = useContext(AuthContext);
  const navigate = useNavigate();

  const role = auth?.role ?? null;
  const organisationName = auth?.organisation?.name ?? null;

  const visibleNavItems = APP_SHELL_NAV_ITEMS.filter((item) =>
    item.requiredAction ? canRolePerform(role, item.requiredAction) : true,
  );

  async function handleSignOut() {
    if (!auth) {
      navigate('/login', { replace: true });
      return;
    }
    setSigningOut(true);
    await auth.signOut();
    setSigningOut(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col md:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside
        aria-label="Workspace sidebar"
        className={cn(
          'hidden md:flex flex-col border-r border-[var(--line)] bg-[var(--bg-alt)] shrink-0 transition-[width] duration-[var(--motion-nav-duration)] motion-reduce:transition-none',
          railExpanded ? 'md:w-60' : 'md:w-20',
          'lg:w-64',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-[var(--line)] min-h-[64px]">
          <Link
            to="/app"
            className={cn(
              'min-w-0',
              !railExpanded && 'md:sr-only lg:not-sr-only',
            )}
          >
            <span className="block text-[18px] font-semibold tracking-tight text-[var(--text)] whitespace-nowrap">
              Avezun
            </span>
            {organisationName ? (
              <span className="block truncate text-[12px] text-[var(--text-2)]">
                {organisationName}
                {role ? ` · ${ROLE_LABELS[role]}` : ''}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => setRailExpanded((prev) => !prev)}
            aria-expanded={railExpanded}
            aria-label={
              railExpanded
                ? 'Collapse navigation rail'
                : 'Expand navigation rail'
            }
            className="inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--bg)] text-[var(--text)] cursor-pointer shadow-[var(--shadow-card)]"
          >
            {railExpanded ? (
              <PanelLeftClose
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.5}
              />
            ) : (
              <PanelLeftOpen
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.5}
              />
            )}
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 p-3 space-y-1">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[44px] items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[length:var(--text-small)] font-medium transition-colors duration-[var(--motion-nav-duration)]',
                  !railExpanded && 'md:justify-center lg:justify-start',
                  isActive
                    ? 'bg-[var(--blue)] text-[var(--bg)] font-semibold'
                    : 'text-[var(--text)] hover:bg-[var(--bg)]',
                )
              }
            >
              {item.icon}
              <span
                className={cn(!railExpanded && 'md:sr-only lg:not-sr-only')}
              >
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--line)]">
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className={cn(
              'w-full flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-pill)] bg-[var(--bg)] px-3 py-2 text-[length:var(--text-small)] font-medium text-[var(--text)] shadow-[var(--shadow-card)] whitespace-nowrap cursor-pointer disabled:opacity-55',
              !railExpanded && 'md:px-2 lg:px-3',
            )}
          >
            <LogOut
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
            />
            <span className={cn(!railExpanded && 'md:sr-only lg:not-sr-only')}>
              {signingOut ? 'Signing out...' : 'Sign out'}
            </span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <header className="border-b border-[var(--line)] bg-[var(--bg)] px-4 sm:px-6 lg:px-8 py-5">
          <div className="mx-auto flex max-w-[var(--container-visual)] flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-3 md:hidden mb-1">
                <Link
                  to="/app"
                  className="text-[16px] font-semibold tracking-tight text-[var(--text)] truncate"
                >
                  {organisationName ?? 'Avezun'}
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="text-[13px] font-medium text-[var(--link)] hover:underline cursor-pointer shrink-0"
                >
                  {signingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </div>
              <h1 className="text-[28px] md:text-[32px] font-semibold leading-tight tracking-[-0.025em] text-[var(--text)]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-[length:var(--text-small)] text-[var(--text-2)]">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex items-center gap-2 shrink-0">{actions}</div>
            ) : null}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 sm:px-6 lg:px-8 py-6 focus:outline-none"
        >
          <div className="mx-auto max-w-[var(--container-visual)]">
            {children}
          </div>
        </main>
      </div>

      <nav
        aria-label="Mobile workspace navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden border-t border-[var(--line)] bg-[var(--nav-bg)] backdrop-blur-xl px-1 py-1"
      >
        {visibleNavItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex flex-1 min-h-[48px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-1 py-1 text-[11px] font-medium',
                isActive
                  ? 'bg-[var(--blue)] text-[var(--bg)] font-semibold'
                  : 'text-[var(--text)]',
              )
            }
          >
            {item.icon}
            <span className="truncate max-w-full">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
