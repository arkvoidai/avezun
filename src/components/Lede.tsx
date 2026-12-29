import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface LedeProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
}

export const Lede = forwardRef<HTMLParagraphElement, LedeProps>(function Lede(
  { className, children, ...props },
  ref,
) {
  return (
    <p
      ref={ref}
      className={cn(
        'text-[length:var(--text-body)] leading-[1.47] tracking-normal text-[var(--surface-fg-muted)]',
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
});
