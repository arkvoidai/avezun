import { Circle, Diamond, RotateCcw, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { pillButtonVariants } from '@/components/PillButton';
import { Section } from '@/components/Section';
import {
  clearFlippedMismatch,
  createInitialDemoState,
  flipDemoCard,
  getCardAccessibleName,
  getMatchedPairCount,
  isCardFaceUp,
  type DemoSymbol,
} from '@/features/marketing/demoMemoryGame';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/useReducedMotion';

function renderSymbolIcon(symbol: DemoSymbol) {
  switch (symbol) {
    case 'diamond':
      return <Diamond aria-hidden="true" className="h-6 w-6" strokeWidth={1.75} />;
    case 'circle':
      return <Circle aria-hidden="true" className="h-6 w-6" strokeWidth={1.75} />;
    case 'star':
      return <Star aria-hidden="true" className="h-6 w-6" strokeWidth={1.75} />;
  }
}

export function MarketingDemoSection() {
  const reducedMotion = useReducedMotion();
  const [gameState, setGameState] = useState(createInitialDemoState);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const matchedPairs = getMatchedPairCount(gameState);

  function handleCardPress(cardId: string) {
    if (resetTimerRef.current !== null) {
      return;
    }

    const { nextState, needsMismatchReset } = flipDemoCard(gameState, cardId);
    setGameState(nextState);

    if (needsMismatchReset) {
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setGameState((prev) => clearFlippedMismatch(prev));
      }, reducedMotion ? 450 : 650);
    }
  }

  function handleReset() {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setGameState(createInitialDemoState());
  }

  return (
    <Section
      id="feel-it"
      tone="alt"
      padding="md"
      aria-labelledby="feel-it-headline"
    >
      <Container size="visual">
        <div className="mx-auto max-w-[660px] text-center">
          <Eyebrow>Feel it</Eyebrow>
          <Headline
            id="feel-it-headline"
            as="h2"
            size="section"
            className="mt-3"
          >
            Tap to play a round right here.
          </Headline>
        </div>

        <div className="mt-10 flex flex-col items-center">
          <div className="w-full max-w-[300px] rounded-[42px] bg-[var(--bg-dark-2)] p-[7px] ring-1 ring-inset ring-white/[0.08] shadow-[var(--shadow-card-hover)]">
            <div className="relative overflow-hidden rounded-[35px] bg-[var(--bg-dark)] px-4 pb-5 pt-3 text-[var(--text-inv)] ring-1 ring-inset ring-white/[0.06]">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 48%)',
                }}
              />

              <div className="relative mx-auto mb-3.5 h-[16px] w-20 rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)]" />

              <div className="relative flex items-center justify-between gap-2 border-b border-[var(--line-dark)] pb-3">
                <div>
                  <p className="text-[11px] font-medium text-[var(--text-inv-2)]">
                    Interactive demo
                  </p>
                  <p className="text-[14px] font-semibold tracking-tight text-[var(--text-inv)]">
                    Memory match (2×3)
                  </p>
                </div>
                <span className="rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--link-dark)] tabular-nums">
                  {matchedPairs}/3 pairs
                </span>
              </div>

              <div
                role="group"
                aria-label="Interactive memory demo cards"
                className="relative mt-4 grid grid-cols-3 gap-2.5"
              >
                {gameState.cards.map((card) => {
                  const faceUp = isCardFaceUp(gameState, card);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleCardPress(card.id)}
                      aria-label={getCardAccessibleName(gameState, card)}
                      aria-pressed={faceUp}
                      className="avezun-card-scene relative aspect-square min-h-[44px] w-full cursor-pointer rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
                    >
                      <span
                        data-flipped={faceUp ? 'true' : 'false'}
                        className="avezun-card-3d relative block h-full w-full"
                      >
                        <span
                          className={cn(
                            'avezun-card-face absolute inset-0 flex items-center justify-center rounded-[14px] bg-[var(--bg-dark-2)] ring-1 ring-inset ring-white/[0.06] transition-opacity',
                            faceUp && reducedMotion ? 'opacity-0' : 'opacity-100',
                          )}
                        >
                          <span className="h-2 w-2 rounded-[var(--radius-pill)] bg-[var(--line-dark-control)]" />
                        </span>

                        <span
                          className={cn(
                            'avezun-card-face avezun-card-face-back absolute inset-0 flex items-center justify-center rounded-[14px]',
                            card.matched
                              ? 'bg-[var(--blue)] text-[var(--bg)]'
                              : 'bg-[var(--bg-dark-3)] text-[var(--link-dark)] ring-1 ring-inset ring-[var(--link-dark)]/50',
                            !faceUp && reducedMotion ? 'opacity-0' : 'opacity-100',
                          )}
                        >
                          {renderSymbolIcon(card.symbol)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <p
                aria-live="polite"
                className="relative mt-4 min-h-[32px] border-t border-[var(--line-dark)] pt-2.5 text-center text-[12px] leading-snug text-[var(--text-inv-2)]"
              >
                {gameState.statusMessage}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <p className="text-[14px] text-[var(--surface-fg-muted)]">
              This is a demo. Real campaigns are branded and verified.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className={pillButtonVariants({
                variant: 'secondary',
                size: 'sm',
                className: 'gap-2',
              })}
            >
              <RotateCcw
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              Reset
            </button>
          </div>
        </div>
      </Container>
    </Section>
  );
}
