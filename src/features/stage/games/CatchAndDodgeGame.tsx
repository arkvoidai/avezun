import { useEffect, useRef, useState, useCallback } from 'react';
import { playStageCue } from '@/games/engine';

interface CatchAndDodgeGameProps {
  durationSec: number;
  lives: number;
  accentColor: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onSteer: (xPct: number) => void;
  onGameOver: (score: number, caught: number) => void;
}

export default function CatchAndDodgeGame({
  durationSec,
  lives: initialLives,
  accentColor,
  soundEnabled,
  hapticsEnabled,
  onSteer,
  onGameOver,
}: CatchAndDodgeGameProps) {
  const [playerX, setPlayerX] = useState(50);
  const [score] = useState(0);
  const [lives] = useState(initialLives);
  const [timeLeftSec, setTimeLeftSec] = useState(durationSec);
  const [itemsCaught] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const finishGame = useCallback(
    (finalScore: number, caught: number) => {
      playStageCue('finish', { soundEnabled, hapticsEnabled });
      onGameOver(finalScore, caught);
    },
    [hapticsEnabled, onGameOver, soundEnabled],
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1 || lives <= 0) {
          clearInterval(timer);
          finishGame(score, itemsCaught);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finishGame, itemsCaught, lives, score]);

  const handlePointerMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const xRel = clientX - rect.left;
    const pct = Math.max(5, Math.min(95, Math.round((xRel / rect.width) * 100)));
    setPlayerX(pct);
    onSteer(pct);
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-4 select-none">
      <div className="flex items-center justify-between text-[length:var(--text-small)] font-semibold px-2">
        <span>Lives: {'❤️'.repeat(Math.max(0, lives))}</span>
        <span>Score: {score}</span>
        <span className="font-mono">{timeLeftSec}s</span>
      </div>

      <div
        ref={containerRef}
        onPointerMove={(e) => handlePointerMove(e.clientX)}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          if (touch) handlePointerMove(touch.clientX);
        }}
        className="relative h-[380px] rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)]/90 backdrop-blur overflow-hidden border border-white/10 cursor-ew-resize touch-none"
      >
        <div className="absolute top-3 left-3 text-[11px] opacity-60">
          Drag horizontally to catch items and dodge hazards
        </div>

        {/* Player basket / catcher */}
        <div
          style={{
            left: `${playerX}%`,
            backgroundColor: accentColor,
          }}
          className="absolute bottom-6 w-16 h-4 rounded-[var(--radius-pill)] -translate-x-1/2 shadow-lg flex items-center justify-center text-[10px] font-bold text-white"
        >
          ▲
        </div>
      </div>

      <div className="flex justify-between items-center text-[12px] opacity-70 px-2">
        <span>Caught: {itemsCaught}</span>
        <span>Keyboard arrows or touch drag</span>
      </div>
    </div>
  );
}
