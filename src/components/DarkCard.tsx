import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DarkCardProps extends HTMLAttributes<HTMLDivElement> {
  radius?: 'md' | 'lg';
  padding?: 'md' | 'lg';
  children: ReactNode;
}

const radiusClasses: Record<NonNullable<DarkCardProps['radius']>, string> = {
  md: 'rounded-[var(--radius-card-md)]',
  lg: 'rounded-[var(--radius-card-lg)]',
};

const paddingClasses: Record<NonNullable<DarkCardProps['padding']>, string> = {
  md: 'p-8',
  lg: 'p-8 md:p-10',
};

export const DarkCard = forwardRef<HTMLDivElement, DarkCardProps>(
  function DarkCard(
    { radius = 'lg', padding = 'lg', className, children, style, ...props },
    ref,
  ) {
    return (
      <div
        ref={ref}
        data-tone="dark"
        style={{ background: 'var(--dark-card-gradient)', ...style }}
        className={cn(
          'text-[var(--surface-fg)]',
          radiusClasses[radius],
          paddingClasses[padding],
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
