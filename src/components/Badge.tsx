import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone =
  'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'info';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'bg-[var(--surface-card)] text-[var(--surface-fg)] border-[var(--surface-line)]',
  accent: 'bg-[var(--blue)] text-[var(--bg)] border-[var(--blue)]',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-fg)]/30',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-fg)]/30',
  error:
    'bg-[var(--status-error-bg)] text-[var(--status-error-fg)] border-[var(--status-error-fg)]/30',
  info: 'bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/30',
};

function BadgeIcon({ tone }: { tone: BadgeTone }) {
  switch (tone) {
    case 'success':
      return (
        <CheckCircle2
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.5}
        />
      );
    case 'warning':
      return (
        <AlertTriangle
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.5}
        />
      );
    case 'error':
      return (
        <AlertCircle
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.5}
        />
      );
    case 'info':
      return (
        <Info
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.5}
        />
      );
    default:
      return null;
  }
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { tone = 'neutral', className, children, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-1 text-[length:var(--text-small)] font-medium leading-none whitespace-nowrap shrink-0',
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      <BadgeIcon tone={tone} />
      <span>{children}</span>
    </span>
  );
});
