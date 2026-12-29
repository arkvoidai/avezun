import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface PasswordInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: string;
  hint?: string;
  error?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ label, hint, error, id, className, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [hintId, errorId].filter(Boolean).join(' ') || undefined;

    return (
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={inputId}
          className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
        >
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              'min-h-[44px] w-full rounded-[var(--radius-control)] border bg-[var(--surface-bg)] pl-3.5 pr-12 py-2.5 text-base text-[var(--surface-fg)] placeholder:text-[var(--surface-fg-muted)] disabled:opacity-55 disabled:cursor-not-allowed',
              error
                ? 'border-[var(--status-error-fg)]'
                : 'border-[var(--surface-line-control)]',
              className,
            )}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)] cursor-pointer"
          >
            {visible ? (
              <EyeOff
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.5}
              />
            ) : (
              <Eye aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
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
  },
);
