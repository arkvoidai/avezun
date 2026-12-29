import { Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { Container } from '@/components/Container';
import { useReducedMotion } from '@/lib/useReducedMotion';

const USE_CASES = [
  'Exhibitions',
  'Product launches',
  'Conferences',
  'Dealer meets',
  'Employee events',
  'Retail activations',
];

export function MarketingUseCaseStrip() {
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);

  return (
    <section
      aria-label="Event use cases"
      data-tone="light"
      className="w-full border-t border-[var(--surface-line)] bg-[var(--surface-bg)] py-5"
    >
      <Container size="visual">
        <div className="flex flex-wrap items-center justify-center gap-2.5 md:hidden">
          {USE_CASES.map((label) => (
            <span
              key={label}
              className="rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--surface-fg)]"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-4">
          <div
            data-paused={paused || reducedMotion ? 'true' : 'false'}
            className="avezun-marquee-region relative flex-1 min-w-0 overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[var(--surface-bg)] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[var(--surface-bg)] to-transparent" />

            {reducedMotion ? (
              <div className="flex flex-wrap items-center justify-center gap-3 py-1">
                {USE_CASES.map((label) => (
                  <span
                    key={label}
                    className="rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-4 py-1.5 text-[13px] font-medium text-[var(--surface-fg)] whitespace-nowrap"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : (
              <div className="avezun-marquee-track flex w-max items-center gap-3 py-1">
                {[...USE_CASES, ...USE_CASES].map((label, idx) => (
                  <span
                    key={`${label}-${idx}`}
                    aria-hidden={idx >= USE_CASES.length}
                    className="rounded-[var(--radius-pill)] bg-[var(--surface-card)] px-4 py-1.5 text-[13px] font-medium text-[var(--surface-fg)] whitespace-nowrap"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {!reducedMotion ? (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={
                paused ? 'Resume use-case strip scroll' : 'Pause use-case strip scroll'
              }
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--surface-card)] text-[var(--surface-fg)] cursor-pointer transition-colors hover:bg-[var(--surface-line)]/50"
            >
              {paused ? (
                <Play aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Pause aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
