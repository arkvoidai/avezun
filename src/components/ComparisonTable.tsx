import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ComparisonRow {
  feature: string;
  values: Array<string | boolean>;
}

export interface ComparisonTableProps {
  caption: string;
  columns: string[];
  rows: ComparisonRow[];
  className?: string;
}

export function ComparisonTable({
  caption,
  columns,
  rows,
  className,
}: ComparisonTableProps) {
  return (
    <div
      className={cn(
        'relative w-full max-w-full min-w-0 overflow-x-auto rounded-[var(--radius-card-md)] bg-[var(--surface-raised)] shadow-[var(--shadow-card)]',
        className,
      )}
    >
      <table className="w-full min-w-[640px] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-[var(--surface-line)]">
            <th
              scope="col"
              className="sticky left-0 z-10 bg-[var(--surface-raised)] px-4 py-4 lg:px-5 text-[14px] font-semibold text-[var(--surface-fg)]"
            >
              Capability
            </th>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-3 py-4 lg:px-4 text-[13px] lg:text-[14px] font-semibold text-[var(--surface-fg)]"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--surface-line)]">
          {rows.map((row) => (
            <tr key={row.feature}>
              <th
                scope="row"
                className="sticky left-0 z-10 bg-[var(--surface-raised)] px-4 py-4 lg:px-5 text-[14px] lg:text-[15px] font-medium text-[var(--surface-fg)]"
              >
                {row.feature}
              </th>
              {row.values.map((cell, index) => (
                <td
                  key={`${row.feature}-${columns[index] ?? index}`}
                  className="px-3 py-4 lg:px-4 text-[14px] lg:text-[15px] text-[var(--surface-fg-muted)] tabular-nums"
                >
                  {typeof cell === 'boolean' ? (
                    cell ? (
                      <span className="relative inline-flex items-center text-[var(--blue)]">
                        <Check
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={2}
                        />
                        <span className="sr-only">Included</span>
                      </span>
                    ) : (
                      <span className="relative inline-flex items-center text-[var(--surface-fg-muted)]">
                        <Minus
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={1.5}
                        />
                        <span className="sr-only">Not included</span>
                      </span>
                    )
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
