import { ChevronRight } from 'lucide-react';
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/cn';

interface SharedTextLinkProps {
  children: ReactNode;
  showChevron?: boolean;
  className?: string;
}

export type RouterTextLinkProps = SharedTextLinkProps & LinkProps;
export type AnchorTextLinkProps = SharedTextLinkProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; to?: never };

const baseClasses =
  'group inline-flex min-h-[44px] items-center gap-1 text-[17px] font-medium text-[var(--surface-link)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap';

export const TextLink = forwardRef<HTMLAnchorElement, RouterTextLinkProps>(
  function TextLink(
    { children, showChevron = true, className, ...props },
    ref,
  ) {
    return (
      <Link ref={ref} className={cn(baseClasses, className)} {...props}>
        <span>{children}</span>
        {showChevron ? (
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
            strokeWidth={1.75}
          />
        ) : null}
      </Link>
    );
  },
);

export const ExternalTextLink = forwardRef<
  HTMLAnchorElement,
  AnchorTextLinkProps
>(function ExternalTextLink(
  { children, showChevron = true, className, ...props },
  ref,
) {
  return (
    <a ref={ref} className={cn(baseClasses, className)} {...props}>
      <span>{children}</span>
      {showChevron ? (
        <ChevronRight
          aria-hidden="true"
          className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
          strokeWidth={1.75}
        />
      ) : null}
    </a>
  );
});
