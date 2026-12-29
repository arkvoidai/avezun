import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, id, className, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
      >
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-[44px] w-full rounded-[var(--radius-control)] border bg-[var(--surface-bg)] px-3.5 py-2.5 text-base text-[var(--surface-fg)] placeholder:text-[var(--surface-fg-muted)] disabled:opacity-55 disabled:cursor-not-allowed',
          error
            ? 'border-[var(--status-error-fg)]'
            : 'border-[var(--surface-line-control)]',
          className,
        )}
        {...props}
      />
      {hint ? (
        <p
          id={hintId}
          className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]"
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-[length:var(--text-small)] font-medium text-[var(--status-error-fg)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
});
