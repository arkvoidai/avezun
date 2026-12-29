// Pure Memory Match engine and deterministic replay verifier.
// Synchronized verbatim into supabase/functions/_shared/games/.

import { createSeededRng, seededShuffle } from './prng.ts';
import {
  MEMORY_MIN_FLIP_INTERVAL_MS,
  pausedMsUpTo,
  validateLogEnvelope,
  type GameDefinition,
  type GameInputEvent,
  type VerifyResult,
} from './types.ts';

export interface MemoryPairConfig {
  id: string;
  label: string;
  image_path?: string;
}

export interface MemoryMatchSettings {
  pair_count: number;
  time_limit_sec: number;
  max_attempts?: number;
  pairs?: MemoryPairConfig[];
}

export interface MemoryCard {
  index: number;
  pairIndex: number;
  pairId: string;
  label: string;
  image_path?: string;
}

export interface MemoryMatchState {
  cards: MemoryCard[];
  pairCount: number;
  timeLimitSec: number;
  maxAttempts?: number;
  cols: number;
  rows: number;
}

const DEFAULT_LABELS = [
  'Launch',
  'Speed',
  'Craft',
  'Stage',
  'Pulse',
  'Spark',
  'Orbit',
  'Prism',
  'Peak',
  'Shift',
  'Echo',
  'Nova',
  'Bloom',
  'Crest',
  'Beacon',
];

export function computeMemoryGridLayout(cardCount: number): {
  cols: number;
  rows: number;
} {
  switch (cardCount) {
    case 4:
      return { cols: 2, rows: 2 };
    case 6:
      return { cols: 3, rows: 2 };
    case 8:
      return { cols: 4, rows: 2 };
    case 10:
      return { cols: 5, rows: 2 };
    case 12:
      return { cols: 4, rows: 3 };
    case 14:
    case 16:
      return { cols: 4, rows: 4 };
    case 18:
    case 20:
      return { cols: 5, rows: 4 };
    case 22:
    case 24:
      return { cols: 6, rows: 4 };
    default:
      return { cols: 6, rows: Math.ceil(cardCount / 6) };
  }
}

export function buildMemoryDeck(
  settings: MemoryMatchSettings,
  seed: string,
): MemoryCard[] {
  const pairCount = Math.min(15, Math.max(2, Math.trunc(settings.pair_count)));
  const rng = createSeededRng(`${seed}:memory_match`);
  const configured = settings.pairs ?? [];

  const unshuffled: Omit<MemoryCard, 'index'>[] = [];
  for (let p = 0; p < pairCount; p += 1) {
    const src = configured[p];
    const label = src?.label?.trim() || DEFAULT_LABELS[p] || `Pair ${p + 1}`;
    const pairId = src?.id || `pair-${p + 1}`;
    const imagePath = src?.image_path;
    const base = imagePath
      ? { pairIndex: p, pairId, label, image_path: imagePath }
      : { pairIndex: p, pairId, label };
    unshuffled.push(base, { ...base });
  }

  return seededShuffle(unshuffled, rng).map((card, index) => ({
    ...card,
    index,
  }));
}

export function calculateMemoryMatchScore(params: {
  matchedPairs: number;
  totalPairs: number;
  activePlayMs: number;
  timeLimitSec: number;
  mistakes: number;
}): number {
  const { matchedPairs, totalPairs, activePlayMs, timeLimitSec, mistakes } =
    params;
  if (matchedPairs <= 0) {
    return 0;
  }

  const pairPoints = matchedPairs * 200;
  const completedAll = matchedPairs >= totalPairs;
  const completionBonus = completedAll ? 300 : 0;
  const timeLimitMs = timeLimitSec * 1000;
  const remainingSec = Math.max(0, (timeLimitMs - activePlayMs) / 1000);
  const timeBonus = completedAll ? Math.round(remainingSec * 15) : 0;
  const mistakePenalty = mistakes * 25;

  return Math.max(0, pairPoints + completionBonus + timeBonus - mistakePenalty);
}

export const memoryMatchGame: GameDefinition<
  MemoryMatchSettings,
  MemoryMatchState
> = {
  id: 'memory_match',
  defaultSettings: {
    pair_count: 6,
    time_limit_sec: 60,
    max_attempts: 24,
    pairs: DEFAULT_LABELS.slice(0, 6).map((label, idx) => ({
      id: `pair-${idx + 1}`,
      label,
    })),
  },
  createGame(settings, seed) {
    const cards = buildMemoryDeck(settings, seed);
    const pairCount = cards.length / 2;
    const layout = computeMemoryGridLayout(cards.length);
    return {
      cards,
      pairCount,
      timeLimitSec: settings.time_limit_sec,
      maxAttempts: settings.max_attempts,
      cols: layout.cols,
      rows: layout.rows,
    };
  },
  getMaxDurationSec(settings) {
    return Math.min(300, Math.max(15, settings.time_limit_sec));
  },
  verify(
    rawLog: readonly GameInputEvent[],
    seed: string,
    settings: MemoryMatchSettings,
  ): VerifyResult {
    const envelope = validateLogEnvelope(rawLog);
    if (!envelope.ok) {
      return envelope.failure;
    }

    const { events, pauseSegments, totalPausedMs, lastTimestampMs } =
      envelope.data;
    const cards = buildMemoryDeck(settings, seed);
    const totalPairs = cards.length / 2;
    const timeLimitMs = settings.time_limit_sec * 1000;

    const matched = new Array<boolean>(cards.length).fill(false);
    let pendingFirstIndex: number | null = null;
    let matchedPairs = 0;
    let mistakes = 0;
    let attempts = 0;
    let lastFlipActiveMs: number | null = null;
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
      if (ev.type !== 'flip') {
        return {
          ok: false,
          reason: 'INVALID_LOG_FORMAT',
          message: `Unexpected action "${ev.type}" in Memory Match log.`,
        };
      }

      if (paused) {
        return {
          ok: false,
          reason: 'ILLEGAL_FLIP_STATE',
          message: 'Card flips cannot occur while gameplay is paused.',
        };
      }

      const rawIndex = ev.payload?.index;
      if (
        typeof rawIndex !== 'number' ||
        !Number.isInteger(rawIndex) ||
        rawIndex < 0 ||
        rawIndex >= cards.length
      ) {
        return {
          ok: false,
          reason: 'INVALID_CARD_INDEX',
          message: 'Card flip referenced an out-of-bounds card index.',
        };
      }

      const activeAtFlip = Math.max(0, ev.t - pausedMsUpTo(pauseSegments, ev.t));
      if (activeAtFlip > timeLimitMs + 2500) {
        return {
          ok: false,
          reason: 'TIME_LIMIT_EXCEEDED',
          message: 'Flip occurred after the campaign time limit expired.',
        };
      }

      if (
        lastFlipActiveMs !== null &&
        activeAtFlip - lastFlipActiveMs < MEMORY_MIN_FLIP_INTERVAL_MS
      ) {
        return {
          ok: false,
          reason: 'FLIP_TOO_FAST',
          message: 'Card flips occurred faster than physically allowed.',
        };
      }
      lastFlipActiveMs = activeAtFlip;

      if (matched[rawIndex]) {
        return {
          ok: false,
          reason: 'ILLEGAL_FLIP_STATE',
          message: 'Card has already been matched.',
        };
      }

      if (pendingFirstIndex === null) {
        pendingFirstIndex = rawIndex;
        continue;
      }

      if (pendingFirstIndex === rawIndex) {
        return {
          ok: false,
          reason: 'ILLEGAL_FLIP_STATE',
          message: 'Cannot flip the same card twice in one pair.',
        };
      }

      attempts += 1;
      if (
        typeof settings.max_attempts === 'number' &&
        attempts > settings.max_attempts
      ) {
        return {
          ok: false,
          reason: 'ATTEMPT_LIMIT_EXCEEDED',
          message: 'Number of attempts exceeded campaign maximum.',
        };
      }

      const firstCard = cards[pendingFirstIndex]!;
      const secondCard = cards[rawIndex]!;
      if (firstCard.pairIndex === secondCard.pairIndex) {
        matched[pendingFirstIndex] = true;
        matched[rawIndex] = true;
        matchedPairs += 1;
      } else {
        mistakes += 1;
      }
      pendingFirstIndex = null;
    }

    const activePlayMs = Math.max(0, lastTimestampMs - totalPausedMs);
    if (activePlayMs > timeLimitMs + 3500) {
      return {
        ok: false,
        reason: 'TIME_LIMIT_EXCEEDED',
        message: 'Game duration exceeded campaign time limit.',
      };
    }

    const score = calculateMemoryMatchScore({
      matchedPairs,
      totalPairs,
      activePlayMs,
      timeLimitSec: settings.time_limit_sec,
      mistakes,
    });

    return {
      ok: true,
      score,
      activePlayMs,
      pausedMs: totalPausedMs,
      summary: {
        matchedPairs,
        totalPairs,
        attempts,
        mistakes,
        completed: matchedPairs >= totalPairs,
      },
    };
  },
};
