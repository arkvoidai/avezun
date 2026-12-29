import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  legend: string;
  name: string;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export const RadioGroup = forwardRef<HTMLFieldSetElement, RadioGroupProps>(
  function RadioGroup(
    { legend, name, options, value, defaultValue, onValueChange, className },
    ref,
  ) {
    const groupId = useId();

    return (
      <fieldset
        ref={ref}
        className={cn('flex flex-col gap-2 border-0 p-0 m-0', className)}
      >
        <legend className="mb-1 text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]">
          {legend}
        </legend>
        {options.map((option) => {
          const itemId = `${groupId}-${option.value}`;
          const isControlled = value !== undefined;
          return (
            <label
              key={option.value}
              htmlFor={itemId}
              className={cn(
                'flex min-h-[44px] items-start gap-3 rounded-[var(--radius-control)] px-2 py-1.5 cursor-pointer',
                option.disabled && 'opacity-55 cursor-not-allowed',
              )}
            >
              <input
                id={itemId}
                type="radio"
                name={name}
                value={option.value}
                checked={isControlled ? value === option.value : undefined}
                defaultChecked={
                  !isControlled ? defaultValue === option.value : undefined
                }
                disabled={option.disabled}
                onChange={(event) => onValueChange?.(event.target.value)}
                className="mt-1 h-5 w-5 accent-[var(--blue)] cursor-pointer"
              />
              <span>
                <span className="block text-base font-medium text-[var(--surface-fg)]">
                  {option.label}
                </span>
                {option.description ? (
                  <span className="block text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                    {option.description}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>
    );
  },
);
