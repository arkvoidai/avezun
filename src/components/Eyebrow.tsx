import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface EyebrowProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
}

export const Eyebrow = forwardRef<HTMLParagraphElement, EyebrowProps>(
  function Eyebrow({ className, children, ...props }, ref) {
    return (
      <p
        ref={ref}
        className={cn(
          'text-[length:var(--text-eyebrow)] font-semibold leading-snug tracking-normal text-[var(--surface-fg-muted)]',
          className,
        )}
        {...props}
      >
        {children}
      </p>
    );
  },
);
