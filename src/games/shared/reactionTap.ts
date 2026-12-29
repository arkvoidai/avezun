// Pure Reaction Tap generator and deterministic replay verifier.
// Synchronized verbatim into supabase/functions/_shared/games/.

import { createSeededRng } from './prng.ts';
import {
  pausedMsUpTo,
  REACTION_MIN_HUMAN_MS,
  validateLogEnvelope,
  type GameDefinition,
  type GameInputEvent,
  type VerifyResult,
} from './types.ts';

export type ReactionSpeedCurve = 'steady' | 'ramp' | 'burst';

export interface ReactionTapSettings {
  rounds: number;
  min_delay_ms: number;
  max_delay_ms: number;
  target_window_ms: number;
  target_size_px?: number;
  speed_curve?: ReactionSpeedCurve;
}

export interface ReactionRoundSpec {
  roundIndex: number;
  delayMs: number;
  windowMs: number;
  xPct: number;
  yPct: number;
}

export interface ReactionTapState {
  rounds: ReactionRoundSpec[];
  targetSizePx: number;
  speedCurve: ReactionSpeedCurve;
}

export const REACTION_INTER_ROUND_MS = 400;
const WINDOW_RENDER_TOLERANCE_MS = 120;

export function buildReactionRounds(
  settings: ReactionTapSettings,
  seed: string,
): ReactionRoundSpec[] {
  const rng = createSeededRng(`${seed}:reaction_tap`);
  const totalRounds = Math.min(20, Math.max(3, Math.trunc(settings.rounds)));
  const minDelay = Math.max(300, settings.min_delay_ms);
  const maxDelay = Math.max(minDelay, settings.max_delay_ms);
  const curve: ReactionSpeedCurve = settings.speed_curve ?? 'steady';

  const specs: ReactionRoundSpec[] = [];
  for (let i = 0; i < totalRounds; i += 1) {
    const progress = totalRounds > 1 ? i / (totalRounds - 1) : 0;

    let windowFactor = 1;
    let delayFactor = 1;
    if (curve === 'ramp') {
      windowFactor = 1 - progress * 0.28;
      delayFactor = 1 - progress * 0.2;
    } else if (curve === 'burst') {
      windowFactor = i % 2 === 1 ? 0.78 : 0.94;
      delayFactor = i % 2 === 1 ? 0.65 : 1.05;
    }

    const baseDelay = minDelay + rng() * (maxDelay - minDelay);
    const delayMs = Math.max(250, Math.round(baseDelay * delayFactor));
    const windowMs = Math.max(220, Math.round(settings.target_window_ms * windowFactor));

    // Keep targets cleanly inside [16%, 84%] horizontally and [18%, 82%] vertically
    const xPct = Math.round(16 + rng() * 68);
    const yPct = Math.round(18 + rng() * 64);

    specs.push({
      roundIndex: i,
      delayMs,
      windowMs,
      xPct,
      yPct,
    });
  }

  return specs;
}

export function scoreReactionTapRound(
  reactionMs: number,
  windowMs: number,
): number {
  if (reactionMs < REACTION_MIN_HUMAN_MS || reactionMs > windowMs) {
    return 0;
  }
  const speedFraction = Math.max(0, (windowMs - reactionMs) / windowMs);
  return 100 + Math.round(speedFraction * 150);
}

export const reactionTapGame: GameDefinition<
  ReactionTapSettings,
  ReactionTapState
> = {
  id: 'reaction_tap',
  defaultSettings: {
    rounds: 8,
    min_delay_ms: 600,
    max_delay_ms: 2200,
    target_window_ms: 900,
    target_size_px: 72,
    speed_curve: 'ramp',
  },
  createGame(settings, seed) {
    return {
      rounds: buildReactionRounds(settings, seed),
      targetSizePx: Math.max(48, Math.min(160, settings.target_size_px ?? 72)),
      speedCurve: settings.speed_curve ?? 'steady',
    };
  },
  getMaxDurationSec(settings) {
    const roundBudgetMs =
      settings.rounds *
      (settings.max_delay_ms +
        settings.target_window_ms +
        REACTION_INTER_ROUND_MS);
    return Math.min(300, Math.max(20, Math.ceil(roundBudgetMs / 1000) + 15));
  },
  verify(
    rawLog: readonly GameInputEvent[],
    seed: string,
    settings: ReactionTapSettings,
  ): VerifyResult {
    const envelope = validateLogEnvelope(rawLog);
    if (!envelope.ok) {
      return envelope.failure;
    }

    const { events, pauseSegments, totalPausedMs, lastTimestampMs } =
      envelope.data;
    const rounds = buildReactionRounds(settings, seed);
    const maxBudgetMs = reactionTapGame.getMaxDurationSec(settings) * 1000;

    // Collect one tap per round; reject invalid/duplicate/early/too-fast taps.
    const roundTaps = new Map<number, number>();
    let paused = false;

    for (const ev of events) {
      if (ev.type === 'pause') {
        paused = true;
        continue;
      }
      if (ev.type === 'resume') {
        paused = false;
        continue;
      }
      if (ev.type === 'finish') {
        continue;
      }
      if (ev.type !== 'tap') {
        return {
          ok: false,
          reason: 'INVALID_LOG_FORMAT',
          message: `Unexpected action "${ev.type}" in Reaction Tap log.`,
        };
      }

      if (paused) {
        return {
          ok: false,
          reason: 'EARLY_TAP',
          message: 'Taps cannot occur while gameplay is paused.',
        };
      }

      const rawRound = ev.payload?.round;
      if (
        typeof rawRound !== 'number' ||
        !Number.isInteger(rawRound) ||
        rawRound < 0 ||
        rawRound >= rounds.length
      ) {
        return {
          ok: false,
          reason: 'INVALID_ROUND',
          message: 'Tap referenced an out-of-range round index.',
        };
      }

      if (roundTaps.has(rawRound)) {
        return {
          ok: false,
          reason: 'DUPLICATE_ROUND_TAP',
          message: 'Only one reaction tap can be recorded per round.',
        };
      }

      const activeAtTap = Math.max(0, ev.t - pausedMsUpTo(pauseSegments, ev.t));
      roundTaps.set(rawRound, activeAtTap);
    }

    let roundStartActiveMs = 0;
    let totalScore = 0;
    let hits = 0;
    let misses = 0;
    let reactionSum = 0;

    for (const spec of rounds) {
      const onsetActiveMs = roundStartActiveMs + spec.delayMs;
      const deadlineActiveMs = onsetActiveMs + spec.windowMs;
      const tapActiveMs = roundTaps.get(spec.roundIndex);

      if (tapActiveMs === undefined) {
        misses += 1;
        roundStartActiveMs = deadlineActiveMs + REACTION_INTER_ROUND_MS;
        continue;
      }

      const reactionMs = tapActiveMs - onsetActiveMs;
      if (reactionMs < 0) {
        return {
          ok: false,
          reason: 'EARLY_TAP',
          message: `Round ${spec.roundIndex + 1} tap occurred before target appearance.`,
        };
      }

      if (reactionMs < REACTION_MIN_HUMAN_MS) {
        return {
          ok: false,
          reason: 'REACTION_TOO_FAST',
          message: `Reaction time under ${REACTION_MIN_HUMAN_MS}ms is outside human limits.`,
        };
      }

      if (reactionMs <= spec.windowMs + WINDOW_RENDER_TOLERANCE_MS) {
        const clampedForScore = Math.min(reactionMs, spec.windowMs);
        totalScore += scoreReactionTapRound(clampedForScore, spec.windowMs);
        hits += 1;
        reactionSum += Math.round(reactionMs);
        roundStartActiveMs = tapActiveMs + REACTION_INTER_ROUND_MS;
      } else {
        misses += 1;
        roundStartActiveMs = deadlineActiveMs + REACTION_INTER_ROUND_MS;
      }
    }

    const activePlayMs = Math.max(0, lastTimestampMs - totalPausedMs);
    if (activePlayMs > maxBudgetMs + 4000) {
      return {
        ok: false,
        reason: 'DURATION_OUT_OF_RANGE',
        message: 'Reaction Tap session exceeded maximum duration.',
      };
    }

    if (hits === rounds.length) {
      totalScore += 150;
    }

    return {
      ok: true,
      score: totalScore,
      activePlayMs,
      pausedMs: totalPausedMs,
      summary: {
        hits,
        misses,
        totalRounds: rounds.length,
        avgReactionMs: hits > 0 ? Math.round(reactionSum / hits) : 0,
      },
    };
  },
};
