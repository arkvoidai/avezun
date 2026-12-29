import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--blue)] text-[var(--bg)] border border-[var(--blue)] hover:bg-[var(--blue-hover)] active:bg-[var(--blue-press)] active:scale-[var(--motion-press-scale)]',
  secondary:
    'bg-[var(--surface-card)] text-[var(--surface-fg)] border border-[var(--surface-line-control)] hover:border-[var(--surface-fg)] active:scale-[var(--motion-press-scale)]',
  ghost:
    'bg-transparent text-[var(--surface-fg)] border border-transparent hover:bg-[var(--surface-card)] active:scale-[var(--motion-press-scale)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] lg:min-h-[36px] px-4 py-1.5 text-[length:var(--text-small)]',
  md: 'min-h-[44px] px-5 py-2.5 text-[length:var(--text-small)]',
  lg: 'min-h-[48px] px-6 py-3 text-base',
};

export function buttonVariants({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-[var(--radius-pill)] font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,transform] duration-[var(--motion-press-duration)] ease-out cursor-pointer disabled:cursor-not-allowed disabled:transform-none motion-reduce:transition-none motion-reduce:transform-none',
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'md',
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
        className={buttonVariants({
          variant,
          size,
          className: cn(disabled && !loading && 'opacity-55', className),
        })}
        {...props}
      >
        {loading ? (
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 animate-spin motion-reduce:animate-none"
            strokeWidth={1.5}
          />
        ) : null}
        <span className="inline-flex items-center justify-center gap-2">
          {children}
        </span>
      </button>
    );
  },
);
