import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  function EmptyState(
    { icon, title, description, action, className, ...props },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card-md)] bg-[var(--surface-card)] px-6 py-12 text-center',
          className,
        )}
        {...props}
      >
        {icon ? (
          <div className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-[var(--shadow-card)]">
            {icon}
          </div>
        ) : null}
        <div className="max-w-md space-y-1">
          <h3 className="text-lg font-semibold text-[var(--surface-fg)]">
            {title}
          </h3>
          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            {description}
          </p>
        </div>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    );
  },
);
