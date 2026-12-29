import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SectionTone = 'light' | 'alt' | 'dark';
export type SectionPadding = 'none' | 'sm' | 'md' | 'lg' | 'hero';

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  tone?: SectionTone;
  padding?: SectionPadding;
  children: ReactNode;
}

const paddingClasses: Record<SectionPadding, string> = {
  none: 'py-0',
  sm: 'py-12 md:py-20',
  md: 'py-16 md:py-24',
  lg: 'py-20 md:py-[140px]',
  hero: 'pt-14 pb-20 md:pt-24 md:pb-[120px]',
};

export const Section = forwardRef<HTMLElement, SectionProps>(function Section(
  { tone = 'light', padding = 'lg', className, children, ...props },
  ref,
) {
  return (
    <section
      ref={ref}
      data-tone={tone}
      className={cn(
        'w-full min-w-0 overflow-x-clip bg-[var(--surface-bg)] text-[var(--surface-fg)]',
        paddingClasses[padding],
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
});
