import { useEffect, useState, useCallback } from 'react';
import { playStageCue, type ReactionRoundSpec } from '@/games/engine';

interface ReactionTapGameProps {
  rounds: ReactionRoundSpec[];
  targetSizePx: number;
  accentColor: string;
  bgTextColor: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onTapRound: (roundIndex: number) => void;
  onGameOver: (hits: number, avgMs: number) => void;
}

export default function ReactionTapGame({
  rounds,
  targetSizePx,
  accentColor,
  bgTextColor,
  soundEnabled,
  hapticsEnabled,
  onTapRound,
  onGameOver,
}: ReactionTapGameProps) {
  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [phase, setPhase] = useState<'waiting' | 'ready' | 'missed'>('waiting');
  const [hits, setHits] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [message, setMessage] = useState('Get ready...');

  const [roundOnsetPerf, setRoundOnsetPerf] = useState(0);

  const finishGame = useCallback(
    (finalHits: number, times: number[]) => {
      const avg =
        times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
      playStageCue('finish', { soundEnabled, hapticsEnabled });
      onGameOver(finalHits, avg);
    },
    [hapticsEnabled, onGameOver, soundEnabled],
  );

  useEffect(() => {
    let active = true;
    let onsetTimer: number | null = null;
    let deadlineTimer: number | null = null;

    function startRound(idx: number) {
      if (!active || idx >= rounds.length) return;
      const spec = rounds[idx]!;
      setPhase('waiting');
      setMessage(`Round ${idx + 1} of ${rounds.length} — Wait for green...`);

      onsetTimer = window.setTimeout(() => {
        if (!active) return;
        setRoundOnsetPerf(performance.now());
        setPhase('ready');
        setMessage('TAP NOW!');
        playStageCue('tap', { soundEnabled, hapticsEnabled });

        deadlineTimer = window.setTimeout(() => {
          if (!active) return;
          playStageCue('miss', { soundEnabled, hapticsEnabled });
          setPhase('missed');
          setMessage('Too slow!');

          setTimeout(() => {
            if (!active) return;
            const nextIdx = idx + 1;
            if (nextIdx >= rounds.length) {
              finishGame(hits, reactionTimes);
            } else {
              setCurrentRoundIdx(nextIdx);
              startRound(nextIdx);
            }
          }, 600);
        }, spec.windowMs);
      }, spec.delayMs);
    }

    startRound(currentRoundIdx);

    return () => {
      active = false;
      if (onsetTimer) clearTimeout(onsetTimer);
      if (deadlineTimer) clearTimeout(deadlineTimer);
    };
  }, [currentRoundIdx, finishGame, hits, reactionTimes, rounds, soundEnabled, hapticsEnabled]);

  const handleTargetTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (phase === 'waiting') {
      playStageCue('miss', { soundEnabled, hapticsEnabled });
      setPhase('missed');
      setMessage('Too early!');

      setTimeout(() => {
        const nextIdx = currentRoundIdx + 1;
        if (nextIdx >= rounds.length) {
          finishGame(hits, reactionTimes);
        } else {
          setCurrentRoundIdx(nextIdx);
        }
      }, 600);
      return;
    }

    if (phase === 'ready') {
      const now = performance.now();
      const reaction = Math.round(now - roundOnsetPerf);
      playStageCue('match', { soundEnabled, hapticsEnabled });

      const nextHits = hits + 1;
      const nextTimes = [...reactionTimes, reaction];
      setHits(nextHits);
      setReactionTimes(nextTimes);
      setPhase('waiting');
      setMessage(`${reaction}ms! Great reaction.`);
      onTapRound(currentRoundIdx);

      setTimeout(() => {
        const nextIdx = currentRoundIdx + 1;
        if (nextIdx >= rounds.length) {
          finishGame(nextHits, nextTimes);
        } else {
          setCurrentRoundIdx(nextIdx);
        }
      }, 500);
    }
  };

  const spec = rounds[currentRoundIdx] ?? rounds[0]!;

  return (
    <div className="w-full max-w-md mx-auto space-y-6 text-center select-none">
      <div className="flex items-center justify-between text-[length:var(--text-small)] font-semibold px-2">
        <span>
          Round {currentRoundIdx + 1} / {rounds.length}
        </span>
        <span>Hits: {hits}</span>
      </div>

      <div className="relative h-[340px] rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)]/90 backdrop-blur overflow-hidden flex items-center justify-center p-6 border border-white/10">
        <div className="absolute top-4 left-4 right-4 text-center">
          <p className="text-[length:var(--text-small)] font-medium text-[var(--text-inv-2)]">
            {message}
          </p>
        </div>

        {phase === 'ready' ? (
          <button
            type="button"
            onClick={handleTargetTap}
            onTouchStart={handleTargetTap}
            style={{
              width: `${targetSizePx}px`,
              height: `${targetSizePx}px`,
              backgroundColor: accentColor,
              color: bgTextColor,
              left: `${spec.xPct}%`,
              top: `${spec.yPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute rounded-full shadow-lg font-bold flex items-center justify-center cursor-pointer animate-pulse hover:scale-105 active:scale-95 transition-transform"
            aria-label="Tap target now"
          >
            TAP!
          </button>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-2 opacity-50">
            <div
              style={{
                width: `${targetSizePx}px`,
                height: `${targetSizePx}px`,
                border: '2px dashed rgba(255,255,255,0.3)',
              }}
              className="rounded-full flex items-center justify-center"
            >
              <span className="text-[12px]">Wait</span>
            </div>
            <p className="text-[12px] text-[var(--text-inv-2)]">
              {phase === 'missed' ? message : 'Watch for the target'}
            </p>
          </div>
        )}
      </div>

      <p className="text-[12px] opacity-70">
        Tap the target as soon as it appears on screen.
      </p>
    </div>
  );
}
