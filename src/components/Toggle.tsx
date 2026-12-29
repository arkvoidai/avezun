import * as TogglePrimitive from '@radix-ui/react-toggle';
import { forwardRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ToggleProps {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  disabled?: boolean;
  'aria-label'?: string;
  children: ReactNode;
  className?: string;
}

export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(
  function Toggle(
    {
      pressed,
      defaultPressed,
      onPressedChange,
      disabled = false,
      'aria-label': ariaLabel,
      children,
      className,
    },
    ref,
  ) {
    return (
      <TogglePrimitive.Root
        ref={ref}
        pressed={pressed}
        defaultPressed={defaultPressed}
        onPressedChange={onPressedChange}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-pill)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] px-4 py-2 text-[length:var(--text-small)] font-medium text-[var(--surface-fg)] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-nav-duration)] data-[state=on]:bg-[var(--blue)] data-[state=on]:text-[var(--bg)] data-[state=on]:border-[var(--blue)] disabled:opacity-55 disabled:cursor-not-allowed motion-reduce:transition-none',
          className,
        )}
      >
        {children}
      </TogglePrimitive.Root>
    );
  },
);
