import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ContainerSize = 'text' | 'visual';

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  size?: ContainerSize;
  children: ReactNode;
}

const sizeClasses: Record<ContainerSize, string> = {
  text: 'max-w-[var(--container-text)]',
  visual: 'max-w-[var(--container-visual)]',
};

export const Container = forwardRef<HTMLDivElement, ContainerProps>(
  function Container({ size = 'text', className, children, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          'mx-auto w-full min-w-0 px-5 sm:px-6 lg:px-8',
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
