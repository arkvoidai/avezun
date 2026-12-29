import { Circle, Diamond, Hexagon, Square, Star, Triangle } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface PhoneMockupProps {
  className?: string;
}

const MEMORY_CARDS = [
  { id: 'c1', revealed: true, Icon: Diamond },
  { id: 'c2', revealed: false, Icon: Square },
  { id: 'c3', revealed: true, Icon: Diamond },
  { id: 'c4', revealed: false, Icon: Circle },
  { id: 'c5', revealed: false, Icon: Triangle },
  { id: 'c6', revealed: true, Icon: Star },
  { id: 'c7', revealed: false, Icon: Hexagon },
  { id: 'c8', revealed: true, Icon: Star },
  { id: 'c9', revealed: false, Icon: Square },
  { id: 'c10', revealed: false, Icon: Circle },
  { id: 'c11', revealed: false, Icon: Hexagon },
  { id: 'c12', revealed: false, Icon: Triangle },
];

export function PhoneMockup({ className }: PhoneMockupProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative mx-auto w-[256px] sm:w-[280px] lg:w-[284px] shrink-0 select-none',
        className,
      )}
    >
      <div className="relative rounded-[42px] bg-[var(--bg-dark-2)] p-[7px] ring-1 ring-inset ring-white/[0.08] shadow-[var(--shadow-card-hover)]">
        <div className="relative overflow-hidden rounded-[35px] bg-[var(--bg-dark)] px-4 pb-5 pt-2.5 text-[var(--text-inv)] ring-1 ring-inset ring-white/[0.06]">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 48%)',
            }}
          />

          <div className="relative mb-3.5 flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <span className="h-1 w-1 rounded-full bg-white/45" />
              <span className="h-1 w-1 rounded-full bg-white/45" />
              <span className="h-1 w-1 rounded-full bg-white/45" />
            </div>
            <div className="h-[16px] w-20 rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)] ring-1 ring-inset ring-white/[0.06]" />
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-[2px] bg-white/45" />
            </div>
          </div>

          <div className="relative flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--text-inv-2)] whitespace-nowrap">
                Event stage
              </p>
              <p className="text-[14px] font-semibold tracking-tight text-[var(--text-inv)] whitespace-nowrap">
                Brand Name
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-[var(--radius-pill)] bg-[var(--blue)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bg)] tabular-nums whitespace-nowrap shrink-0">
                1,240 pts
              </span>
              <div className="relative flex h-8 w-8 items-center justify-center">
                <svg
                  viewBox="0 0 36 36"
                  className="h-8 w-8 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="var(--line-dark)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="var(--link-dark)"
                    strokeWidth="2.5"
                    strokeDasharray="94.2"
                    strokeDashoffset="24"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-[10px] font-semibold text-[var(--text-inv)] tabular-nums">
                  42s
                </span>
              </div>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-3 gap-2">
            {MEMORY_CARDS.map(({ id, revealed, Icon }) => (
              <div
                key={id}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-[12px] transition-colors',
                  revealed
                    ? 'bg-[var(--blue)]/20 ring-1 ring-[var(--link-dark)]/50 text-[var(--link-dark)]'
                    : 'bg-[var(--bg-dark-2)] text-[var(--text-inv-2)]/40',
                )}
              >
                {revealed ? (
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-[var(--radius-pill)] bg-[var(--line-dark)]" />
                )}
              </div>
            ))}
          </div>

          <div className="relative mt-4 flex items-center justify-between border-t border-[var(--line-dark)] pt-2.5 text-[11px] text-[var(--text-inv-2)] tabular-nums">
            <span>2 pairs matched</span>
            <span>Round 1 of 3</span>
          </div>
        </div>
      </div>

      <div
        style={{ background: 'var(--mockup-shadow)' }}
        className="mx-auto mt-2.5 h-4 w-4/5 rounded-[var(--radius-pill)] blur-md"
      />
    </div>
  );
}
