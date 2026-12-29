import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
}

export const Select = forwardRef<HTMLButtonElement, SelectProps>(
  function Select(
    {
      label,
      options,
      value,
      defaultValue,
      onValueChange,
      placeholder = 'Select an option',
      disabled = false,
      error,
      className,
    },
    ref,
  ) {
    const triggerId = useId();
    const errorId = error ? `${triggerId}-error` : undefined;

    return (
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={triggerId}
          className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
        >
          {label}
        </label>
        <SelectPrimitive.Root
          value={value}
          defaultValue={defaultValue}
          onValueChange={onValueChange}
          disabled={disabled}
        >
          <SelectPrimitive.Trigger
            ref={ref}
            id={triggerId}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className={cn(
              'min-h-[44px] w-full inline-flex items-center justify-between gap-2 rounded-[var(--radius-control)] border bg-[var(--surface-bg)] px-3.5 py-2.5 text-base text-[var(--surface-fg)] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed',
              error
                ? 'border-[var(--status-error-fg)]'
                : 'border-[var(--surface-line-control)]',
              className,
            )}
          >
            <SelectPrimitive.Value placeholder={placeholder} />
            <SelectPrimitive.Icon asChild>
              <ChevronDown
                aria-hidden="true"
                className="h-4 w-4 text-[var(--surface-fg-muted)] shrink-0"
                strokeWidth={1.5}
              />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>
          <SelectPrimitive.Portal>
            <SelectPrimitive.Content
              position="popper"
              sideOffset={6}
              className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-[var(--shadow-card)] p-1"
            >
              <SelectPrimitive.Viewport>
                {options.map((opt) => (
                  <SelectPrimitive.Item
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="relative flex min-h-[44px] select-none items-center justify-between rounded-[8px] px-3 py-2 text-[length:var(--text-small)] cursor-pointer outline-none data-[highlighted]:bg-[var(--surface-card)] data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed"
                  >
                    <SelectPrimitive.ItemText>
                      {opt.label}
                    </SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator>
                      <Check
                        aria-hidden="true"
                        className="h-4 w-4 text-[var(--blue)]"
                        strokeWidth={1.75}
                      />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
          </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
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
