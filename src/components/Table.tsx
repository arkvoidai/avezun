import { forwardRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

export interface TableProps<T> {
  caption?: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string;
  className?: string;
}

function TableInner<T>(
  { caption, columns, rows, getRowKey, className }: TableProps<T>,
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'relative w-full max-w-full min-w-0 overflow-x-auto rounded-[var(--radius-card-md)] bg-[var(--surface-raised)] shadow-[var(--shadow-card)]',
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-[length:var(--text-small)]">
        {caption ? (
          <caption className="px-5 py-3 text-left font-medium text-[var(--surface-fg-muted)]">
            {caption}
          </caption>
        ) : null}
        <thead>
          <tr className="border-b border-[var(--surface-line)] bg-[var(--surface-card)]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-5 py-3.5 font-semibold text-[var(--surface-fg)] whitespace-nowrap',
                  column.align === 'right' && 'text-right',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={getRowKey(row, index)}
              className="border-b border-[var(--surface-line)] last:border-b-0"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-5 py-3.5 text-[var(--surface-fg)] tabular-nums',
                    column.align === 'right' && 'text-right',
                  )}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Table = forwardRef(TableInner) as <T>(
  props: TableProps<T> & { ref?: React.ForwardedRef<HTMLDivElement> },
) => React.ReactElement;
