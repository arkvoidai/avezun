import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/useReducedMotion';

export interface DisplayMockupProps {
  className?: string;
}

const LEADERBOARD_ROWS = [
  { rank: '01', player: 'Player One', score: '1,480' },
  { rank: '02', player: 'Player Two', score: '1,390' },
  { rank: '03', player: 'Player Three', score: '1,320' },
  { rank: '04', player: 'Player Four', score: '1,240' },
  { rank: '05', player: 'Player Five', score: '1,180' },
];

function CrispQrSvg() {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className="h-full w-full text-[var(--text)]"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="5.5" y="5.5" width="4" height="4" rx="0.8" fill="currentColor" />
      <rect x="23" y="2" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="26.5" y="5.5" width="4" height="4" rx="0.8" fill="currentColor" />
      <rect x="2" y="23" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="5.5" y="26.5" width="4" height="4" rx="0.8" fill="currentColor" />
      <rect x="16" y="4" width="3" height="3" fill="currentColor" />
      <rect x="16" y="10" width="3" height="3" fill="currentColor" />
      <rect x="4" y="16" width="3" height="3" fill="currentColor" />
      <rect x="10" y="16" width="6" height="3" fill="currentColor" />
      <rect x="19" y="16" width="4" height="4" fill="#0071E3" />
      <rect x="27" y="16" width="7" height="3" fill="currentColor" />
      <rect x="16" y="23" width="4" height="4" fill="currentColor" />
      <rect x="23" y="23" width="4" height="4" fill="currentColor" />
      <rect x="30" y="23" width="4" height="4" fill="currentColor" />
      <rect x="16" y="30" width="7" height="4" fill="currentColor" />
      <rect x="27" y="30" width="7" height="4" fill="currentColor" />
    </svg>
  );
}

export function DisplayMockup({ className }: DisplayMockupProps) {
  const reducedMotion = useReducedMotion();
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    if (reducedMotion) return undefined;

    const handleScroll = () => {
      if (typeof window === 'undefined' || window.innerWidth < 1024) {
        setParallaxY(0);
        return;
      }
      const offset = Math.min(12, Math.max(-12, window.scrollY * 0.03));
      setParallaxY(offset);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      style={
        reducedMotion || parallaxY === 0
          ? undefined
          : { transform: `translate3d(0, ${parallaxY}px, 0)` }
      }
      className={cn(
        'relative w-full select-none transition-transform duration-150 ease-out motion-reduce:transform-none',
        className,
      )}
    >
      <div className="rounded-[20px] sm:rounded-[26px] bg-[var(--bg-dark-2)] p-[6px] sm:p-[8px] ring-1 ring-inset ring-white/[0.08] shadow-[var(--shadow-card-hover)]">
        <div
          className="relative aspect-video w-full overflow-hidden rounded-[14px] sm:rounded-[18px] bg-[var(--bg-dark)] text-[var(--text-inv)] ring-1 ring-inset ring-white/[0.06]"
          style={{ containerType: 'inline-size' }}
        >
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 48%)',
            }}
          />

          <div className="relative flex h-full w-full flex-col justify-between p-[3.2cqw] lg:pl-[12.5cqw]">
            <div className="flex items-center justify-between gap-[2cqw] border-b border-[var(--line-dark)] pb-[1.5cqw]">
              <div className="min-w-0">
                <p className="text-[clamp(8px,1.75cqw,11px)] leading-tight font-medium text-[var(--link-dark)]">
                  Live stage display
                </p>
                <p className="truncate text-[clamp(10px,2.55cqw,17px)] leading-tight font-semibold tracking-tight text-[var(--text-inv)]">
                  Brand Name — Event Leaderboard
                </p>
              </div>
              <span className="shrink-0 rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)] px-[2cqw] py-[0.7cqw] text-[clamp(8px,1.65cqw,11px)] font-medium text-[var(--text-inv-2)] tabular-nums whitespace-nowrap">
                524 plays
              </span>
            </div>

            <div className="grid grid-cols-12 items-center gap-[2.2cqw] py-[1.2cqw]">
              <div className="col-span-8 space-y-[0.9cqw]">
                {LEADERBOARD_ROWS.map((row, index) => (
                  <div
                    key={row.rank}
                    className={cn(
                      'flex items-center justify-between rounded-[1.4cqw] px-[2cqw] py-[0.85cqw] text-[clamp(8px,1.95cqw,13px)] leading-tight',
                      index === 0
                        ? 'bg-[var(--blue)]/20 text-[var(--text-inv)]'
                        : 'bg-[var(--bg-dark-2)]/85 text-[var(--text-inv-2)]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-[1.8cqw]">
                      <span className="font-semibold text-[var(--link-dark)] tabular-nums">
                        {row.rank}
                      </span>
                      <span className="truncate font-medium text-[var(--text-inv)]">
                        {row.player}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-[var(--text-inv)] tabular-nums">
                      {row.score}
                    </span>
                  </div>
                ))}
              </div>

              <div className="col-span-4 flex flex-col items-center justify-center rounded-[2.2cqw] bg-[var(--bg-dark-2)] px-[1.5cqw] py-[2cqw] text-center">
                <div className="h-[11.5cqw] w-[11.5cqw] rounded-[1.6cqw] bg-[var(--bg)] p-[1.4cqw]">
                  <CrispQrSvg />
                </div>
                <p className="mt-[1.3cqw] text-[clamp(8px,1.75cqw,11px)] leading-tight font-medium text-[var(--text-inv)] whitespace-nowrap">
                  Scan to play
                </p>
                <p className="mt-[0.3cqw] text-[clamp(7px,1.45cqw,10px)] leading-tight text-[var(--text-inv-2)] whitespace-nowrap">
                  No app needed
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--line-dark)] pt-[1.2cqw] text-[clamp(7px,1.6cqw,11px)] leading-none text-[var(--text-inv-2)]">
              <span>Verified score ranking</span>
              <span>Auto-refresh</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-0.5 flex flex-col items-center">
        <div className="h-2.5 w-16 sm:h-3 sm:w-20 bg-[var(--bg-dark-3)] opacity-85" />
        <div className="h-1.5 w-28 sm:w-36 rounded-b-[8px] bg-[var(--bg-dark-2)] opacity-90" />
      </div>
      <div
        style={{ background: 'var(--mockup-shadow)' }}
        className="mx-auto mt-2 h-4 w-3/4 rounded-[var(--radius-pill)] blur-md"
      />
    </div>
  );
}
