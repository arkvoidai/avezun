import { Plus } from 'lucide-react';
import {
  forwardRef,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

export interface AccordionItemData {
  value: string;
  trigger: string;
  content: ReactNode;
}

export interface AccordionProps {
  items: AccordionItemData[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(
  function Accordion(
    { items, defaultValue, value, onValueChange, className },
    ref,
  ) {
    const baseId = useId();
    const [uncontrolledValue, setUncontrolledValue] = useState<string>(
      defaultValue ?? '',
    );
    const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const activeValue = value !== undefined ? value : uncontrolledValue;

    function toggleItem(itemValue: string) {
      const next = activeValue === itemValue ? '' : itemValue;
      if (value === undefined) {
        setUncontrolledValue(next);
      }
      onValueChange?.(next);
    }

    function handleTriggerKeyDown(
      event: KeyboardEvent<HTMLButtonElement>,
      index: number,
    ) {
      const count = items.length;
      if (count === 0) return;

      let targetIndex: number | null = null;
      if (event.key === 'ArrowDown') {
        targetIndex = (index + 1) % count;
      } else if (event.key === 'ArrowUp') {
        targetIndex = (index - 1 + count) % count;
      } else if (event.key === 'Home') {
        targetIndex = 0;
      } else if (event.key === 'End') {
        targetIndex = count - 1;
      }

      if (targetIndex !== null) {
        event.preventDefault();
        triggerRefs.current[targetIndex]?.focus();
      }
    }

    return (
      <div
        ref={ref}
        className={cn(
          'divide-y divide-[var(--surface-line)] border-y border-[var(--surface-line)]',
          className,
        )}
      >
        {items.map((item, index) => {
          const isOpen = activeValue === item.value;
          const triggerId = `${baseId}-trigger-${index}`;
          const panelId = `${baseId}-panel-${index}`;

          return (
            <div key={item.value} data-state={isOpen ? 'open' : 'closed'}>
              <h3 className="m-0">
                <button
                  ref={(el) => {
                    triggerRefs.current[index] = el;
                  }}
                  id={triggerId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  data-state={isOpen ? 'open' : 'closed'}
                  onClick={() => toggleItem(item.value)}
                  onKeyDown={(event) => handleTriggerKeyDown(event, index)}
                  className="group flex min-h-[56px] w-full items-center justify-between gap-4 py-5 text-left text-[17px] md:text-[19px] font-semibold leading-snug text-[var(--surface-fg)] cursor-pointer transition-colors duration-200 hover:text-[var(--surface-link)] motion-reduce:transition-none"
                >
                  <span>{item.trigger}</span>
                  <Plus
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 text-[var(--surface-fg-muted)] transition-transform duration-200 group-data-[state=open]:rotate-45 motion-reduce:transition-none motion-reduce:group-data-[state=open]:rotate-0"
                    strokeWidth={1.5}
                  />
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                hidden={!isOpen}
                data-state={isOpen ? 'open' : 'closed'}
                className="pb-6 pr-8 text-[length:var(--text-body)] leading-[1.47] text-[var(--surface-fg-muted)]"
              >
                {item.content}
              </div>
            </div>
          );
        })}
      </div>
    );
  },
);
