import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: 'light' | 'stage';
  padding?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const paddingClasses: Record<NonNullable<CardProps['padding']>, string> = {
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { surface, padding = 'md', className, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-surface={surface}
      className={cn(
        'rounded-[var(--radius-card-md)] bg-[var(--surface-raised)] text-[var(--surface-fg)] shadow-[var(--shadow-card)]',
        paddingClasses[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
});
