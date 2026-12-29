import { useState, useEffect } from 'react';
import { playStageCue } from '@/games/engine';

interface MemoryMatchGameProps {
  pairCount: number;
  timeLimitSec: number;
  cards: Array<{ index: number; pairIndex: number; label: string; image_path?: string }>;
  accentColor: string;
  bgTextColor: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onFlip: (cardIndex: number) => void;
  onGameOver: (won: boolean, mistakes: number) => void;
}

export default function MemoryMatchGame({
  pairCount,
  timeLimitSec,
  cards,
  accentColor,
  bgTextColor,
  soundEnabled,
  hapticsEnabled,
  onFlip,
  onGameOver,
}: MemoryMatchGameProps) {
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedIndices, setMatchedIndices] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftSec, setTimeLeftSec] = useState(timeLimitSec);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onGameOver(false, mistakes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mistakes, onGameOver]);

  const handleCardClick = (idx: number) => {
    if (
      isProcessing ||
      matchedIndices.has(idx) ||
      flippedIndices.includes(idx) ||
      flippedIndices.length >= 2
    ) {
      return;
    }

    playStageCue('tap', { soundEnabled, hapticsEnabled });
    onFlip(idx);

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setIsProcessing(true);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = cards[firstIdx!];
      const secondCard = cards[secondIdx!];

      if (firstCard && secondCard && firstCard.pairIndex === secondCard.pairIndex) {
        playStageCue('match', { soundEnabled, hapticsEnabled });
        const nextMatched = new Set(matchedIndices);
        nextMatched.add(firstIdx!);
        nextMatched.add(secondIdx!);
        setMatchedIndices(nextMatched);
        setFlippedIndices([]);
        setIsProcessing(false);

        if (nextMatched.size === cards.length) {
          setTimeout(() => {
            playStageCue('finish', { soundEnabled, hapticsEnabled });
            onGameOver(true, mistakes);
          }, 350);
        }
      } else {
        playStageCue('miss', { soundEnabled, hapticsEnabled });
        setMistakes((m) => m + 1);
        setTimeout(() => {
          setFlippedIndices([]);
          setIsProcessing(false);
        }, 700);
      }
    }
  };

  const minutes = Math.floor(timeLeftSec / 60);
  const seconds = timeLeftSec % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  const matchedPairsCount = matchedIndices.size / 2;

  return (
    <div className="w-full max-w-lg mx-auto space-y-6">
      <div className="flex items-center justify-between text-[length:var(--text-small)] font-semibold px-2">
        <span>
          Pairs: {matchedPairsCount} / {pairCount}
        </span>
        <span className="px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)] text-[var(--text-inv)] font-mono">
          {timeStr}
        </span>
      </div>

      <div
        className="grid gap-3 sm:gap-4 p-4 rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)]/90 backdrop-blur"
        style={{
          gridTemplateColumns: `repeat(${pairCount >= 6 ? 4 : 3}, minmax(0, 1fr))`,
        }}
      >
        {cards.map((card) => {
          const isFlipped = flippedIndices.includes(card.index);
          const isMatched = matchedIndices.has(card.index);
          const showFace = isFlipped || isMatched;

          return (
            <button
              key={card.index}
              type="button"
              disabled={isMatched || isProcessing}
              onClick={() => handleCardClick(card.index)}
              className={`aspect-square rounded-[var(--radius-control)] font-semibold transition-all duration-200 flex items-center justify-center p-2 text-center select-none shadow-sm cursor-pointer ${
                isMatched
                  ? 'opacity-40 scale-95 bg-emerald-950 text-emerald-200 border border-emerald-800'
                  : showFace
                  ? 'bg-white text-black shadow-md scale-[1.02]'
                  : 'hover:brightness-110 active:scale-95'
              }`}
              style={{
                backgroundColor: showFace ? '#ffffff' : accentColor,
                color: showFace ? '#1D1D1F' : bgTextColor,
              }}
              aria-label={`Card ${card.index + 1} ${showFace ? card.label : 'hidden'}`}
            >
              <span className="text-[14px] sm:text-[16px] font-bold tracking-tight truncate">
                {showFace ? card.label : '★'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between items-center text-[12px] opacity-80 px-2">
        <span>Mistakes: {mistakes}</span>
        <span>Tap cards to reveal pairs</span>
      </div>
    </div>
  );
}
