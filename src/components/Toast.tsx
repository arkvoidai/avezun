import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  tone?: ToastTone;
  title: string;
  description?: string;
  onDismiss?: () => void;
}

const toneStyles: Record<ToastTone, string> = {
  info: 'bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-fg)]/35',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-fg)]/35',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-fg)]/35',
  error:
    'bg-[var(--status-error-bg)] text-[var(--status-error-fg)] border-[var(--status-error-fg)]/35',
};

const toneLabels: Record<ToastTone, string> = {
  info: 'Notice',
  success: 'Confirmed',
  warning: 'Warning',
  error: 'Error',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return (
        <CheckCircle2
          aria-hidden="true"
          className="h-5 w-5 shrink-0"
          strokeWidth={1.5}
        />
      );
    case 'warning':
      return (
        <AlertTriangle
          aria-hidden="true"
          className="h-5 w-5 shrink-0"
          strokeWidth={1.5}
        />
      );
    case 'error':
      return (
        <AlertCircle
          aria-hidden="true"
          className="h-5 w-5 shrink-0"
          strokeWidth={1.5}
        />
      );
    default:
      return (
        <Info
          aria-hidden="true"
          className="h-5 w-5 shrink-0"
          strokeWidth={1.5}
        />
      );
  }
}

export const Toast = forwardRef<HTMLDivElement, ToastProps>(function Toast(
  { tone = 'info', title, description, onDismiss, className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 rounded-[var(--radius-control)] border p-4',
        toneStyles[tone],
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-3">
        <ToastIcon tone={tone} />
        <div className="space-y-0.5">
          <p className="text-[length:var(--text-small)] font-semibold">
            <span className="sr-only">{toneLabels[tone]}: </span>
            {title}
          </p>
          {description ? (
            <p className="text-[length:var(--text-small)] opacity-90">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex min-h-[44px] min-w-[44px] -my-2 -mr-2 items-center justify-center rounded-[var(--radius-control)] cursor-pointer hover:opacity-80 shrink-0"
        >
          <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} />
        </button>
      ) : null}
    </div>
  );
});
