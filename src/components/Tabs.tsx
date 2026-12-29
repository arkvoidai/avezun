import * as TabsPrimitive from '@radix-ui/react-tabs';
import { forwardRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  'aria-label'?: string;
  className?: string;
}

export const Tabs = forwardRef<HTMLDivElement, TabsProps>(function Tabs(
  {
    items,
    defaultValue,
    value,
    onValueChange,
    'aria-label': ariaLabel,
    className,
  },
  ref,
) {
  const initialValue = defaultValue ?? items[0]?.value;

  return (
    <TabsPrimitive.Root
      ref={ref}
      value={value}
      defaultValue={value === undefined ? initialValue : undefined}
      onValueChange={onValueChange}
      className={cn('w-full', className)}
    >
      <TabsPrimitive.List
        aria-label={ariaLabel}
        className="inline-flex max-w-full overflow-x-auto gap-1.5 rounded-[var(--radius-pill)] bg-[var(--surface-card)] p-1"
      >
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="min-h-[44px] rounded-[var(--radius-pill)] px-4 py-2 text-[length:var(--text-small)] font-medium text-[var(--surface-fg-muted)] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-[var(--motion-nav-duration)] hover:text-[var(--surface-fg)] data-[state=active]:bg-[var(--surface-bg)] data-[state=active]:text-[var(--surface-fg)] data-[state=active]:shadow-[var(--shadow-card)] data-[state=active]:font-semibold disabled:opacity-50 disabled:cursor-not-allowed motion-reduce:transition-none"
          >
            {item.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.value}
          value={item.value}
          className="mt-4 rounded-[var(--radius-card-md)] bg-[var(--surface-raised)] p-6 text-[var(--surface-fg)] shadow-[var(--shadow-card)]"
        >
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
});
