import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps {
  label: string;
  description?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(
  function Checkbox(
    {
      label,
      description,
      checked,
      defaultChecked,
      onCheckedChange,
      disabled = false,
      id,
      className,
    },
    ref,
  ) {
    const generatedId = useId();
    const checkboxId = id ?? generatedId;

    return (
      <div className={cn('flex items-start gap-3', className)}>
        <div className="flex min-h-[44px] min-w-[44px] items-center justify-center shrink-0">
          <CheckboxPrimitive.Root
            ref={ref}
            id={checkboxId}
            checked={checked}
            defaultChecked={defaultChecked}
            onCheckedChange={(state) => onCheckedChange?.(state === true)}
            disabled={disabled}
            className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] text-[var(--bg)] cursor-pointer data-[state=checked]:bg-[var(--blue)] data-[state=checked]:border-[var(--blue)] disabled:opacity-55 disabled:cursor-not-allowed"
          >
            <CheckboxPrimitive.Indicator>
              <Check
                aria-hidden="true"
                className="h-4 w-4 text-[var(--bg)]"
                strokeWidth={2}
              />
            </CheckboxPrimitive.Indicator>
          </CheckboxPrimitive.Root>
        </div>
        <div className="pt-2">
          <label
            htmlFor={checkboxId}
            className="text-base font-medium text-[var(--surface-fg)] cursor-pointer"
          >
            {label}
          </label>
          {description ? (
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              {description}
            </p>
          ) : null}
        </div>
      </div>
    );
  },
);
