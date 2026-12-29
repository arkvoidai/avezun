import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type HeadlineTag = 'h1' | 'h2' | 'h3';
export type HeadlineSize = 'hero' | 'section' | 'card';

export interface HeadlineProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: HeadlineTag;
  size?: HeadlineSize;
  children: ReactNode;
}

const sizeClasses: Record<HeadlineSize, string> = {
  hero: 'text-[length:var(--text-hero)] leading-[1.05] tracking-[-0.035em] font-semibold',
  section:
    'text-[length:var(--text-section)] leading-[1.08] tracking-[-0.03em] font-semibold',
  card: 'text-[length:var(--text-card)] leading-[1.18] tracking-[-0.02em] font-semibold',
};

export const Headline = forwardRef<HTMLHeadingElement, HeadlineProps>(
  function Headline(
    { as: Tag = 'h2', size = 'section', className, children, ...props },
    ref,
  ) {
    return (
      <Tag
        ref={ref}
        className={cn(
          'text-[var(--surface-fg)] [text-wrap:balance]',
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {children}
      </Tag>
    );
  },
);
