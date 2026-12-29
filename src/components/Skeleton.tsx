import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  width?: string;
  height?: string;
  circle?: boolean;
}

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(
  function Skeleton(
    { width, height, circle = false, className, style, ...props },
    ref,
  ) {
    return (
      <div
        ref={ref}
        aria-hidden="true"
        style={{ width, height, ...style }}
        className={cn(
          'bg-[var(--surface-line)] animate-pulse motion-reduce:animate-none',
          circle
            ? 'rounded-[var(--radius-pill)]'
            : 'rounded-[var(--radius-control)]',
          !height && 'h-4',
          !width && 'w-full',
          className,
        )}
        {...props}
      />
    );
  },
);
