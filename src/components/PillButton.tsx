import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type PillButtonSize = 'sm' | 'md' | 'hero';
export type PillButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: PillButtonSize;
  variant?: PillButtonVariant;
  loading?: boolean;
  children: ReactNode;
}

const variantClasses: Record<PillButtonVariant, string> = {
  primary:
    'bg-[var(--blue)] text-[var(--bg)] hover:bg-[var(--blue-hover)] active:bg-[var(--blue-press)]',
  secondary:
    'bg-[var(--surface-card)] text-[var(--surface-fg)] hover:bg-[var(--surface-line)]/45',
  ghost:
    'bg-transparent text-[var(--surface-fg)] hover:bg-[var(--surface-card)]',
};

const sizeClasses: Record<PillButtonSize, string> = {
  sm: 'min-h-[44px] lg:min-h-[36px] px-4 py-1.5 text-[14px] font-medium',
  md: 'min-h-[44px] px-[22px] py-2.5 text-[17px] font-medium',
  hero: 'min-h-[52px] px-7 py-3 text-[17px] font-medium',
};

export function pillButtonVariants({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-[var(--radius-pill)] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform,opacity] duration-[var(--motion-press-duration)] ease-out active:scale-[var(--motion-press-scale)] disabled:cursor-not-allowed disabled:opacity-55 disabled:transform-none motion-reduce:transition-none motion-reduce:transform-none',
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

export const PillButton = forwardRef<HTMLButtonElement, PillButtonProps>(
  function PillButton(
    {
      size = 'md',
      variant = 'primary',
      loading = false,
      disabled = false,
      type = 'button',
      className,
      children,
      ...props
    },
    ref,
  ) {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={pillButtonVariants({ variant, size, className })}
        {...props}
      >
        {loading ? (
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 animate-spin motion-reduce:animate-none"
            strokeWidth={1.5}
          />
        ) : null}
        <span>{children}</span>
      </button>
    );
  },
);
