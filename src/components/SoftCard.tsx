import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SoftCardProps extends HTMLAttributes<HTMLDivElement> {
  radius?: 'md' | 'lg';
  padding?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  children: ReactNode;
}

const radiusClasses: Record<NonNullable<SoftCardProps['radius']>, string> = {
  md: 'rounded-[var(--radius-card-md)]',
  lg: 'rounded-[var(--radius-card-lg)]',
};

const paddingClasses: Record<NonNullable<SoftCardProps['padding']>, string> = {
  sm: 'p-6',
  md: 'p-8',
  lg: 'p-8 md:p-10',
};

export const SoftCard = forwardRef<HTMLDivElement, SoftCardProps>(
  function SoftCard(
    {
      radius = 'lg',
      padding = 'md',
      interactive = false,
      className,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          'bg-[var(--surface-raised)] text-[var(--surface-fg)] shadow-[var(--shadow-card)]',
          radiusClasses[radius],
          paddingClasses[padding],
          interactive && 'avezun-card-hover',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
