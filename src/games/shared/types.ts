// Pure shared types and integrity bounds — zero DOM/browser/Node dependencies.
// Synchronized verbatim into supabase/functions/_shared/games/ via scripts/sync-shared.mjs.

export type SharedGameFormat =
  | 'memory_match'
  | 'quiz'
  | 'reaction_tap'
  | 'catch_and_dodge';

export type GameInputEventType = 'flip' | 'tap' | 'pause' | 'resume' | 'finish';

export interface GameInputEvent {
  t: number;
  type: GameInputEventType;
  payload?: Record<string, unknown>;
}

export const MAX_PAUSE_COUNT = 3;
export const MAX_SINGLE_PAUSE_MS = 20_000;
export const MAX_TOTAL_PAUSE_MS = 30_000;
export const MAX_LOG_EVENTS = 500;
export const MEMORY_MIN_FLIP_INTERVAL_MS = 150;
export const REACTION_MIN_HUMAN_MS = 100;

export type VerifyFailureReason =
  | 'INVALID_LOG_FORMAT'
  | 'NON_MONOTONIC_TIMESTAMPS'
  | 'EXCESSIVE_PAUSES'
  | 'PAUSE_DURATION_EXCEEDED'
  | 'DURATION_OUT_OF_RANGE'
  | 'DURATION_MISMATCH'
  | 'FLIP_TOO_FAST'
  | 'INVALID_CARD_INDEX'
  | 'ILLEGAL_FLIP_STATE'
  | 'TIME_LIMIT_EXCEEDED'
  | 'ATTEMPT_LIMIT_EXCEEDED'
  | 'REACTION_TOO_FAST'
  | 'EARLY_TAP'
  | 'INVALID_ROUND'
  | 'DUPLICATE_ROUND_TAP'
  | 'INCOMPLETE_GAME'
  | 'UNSUPPORTED_FORMAT';

export interface VerifySuccess {
  ok: true;
  score: number;
  activePlayMs: number;
  pausedMs: number;
  summary: Record<string, number | boolean | string>;
}

export interface VerifyFailure {
  ok: false;
  reason: VerifyFailureReason;
  message: string;
}

export type VerifyResult = VerifySuccess | VerifyFailure;

export interface GameDefinition<TSettings, TState> {
  id: SharedGameFormat;
  defaultSettings: TSettings;
  createGame: (settings: TSettings, seed: string) => TState;
  getMaxDurationSec: (settings: TSettings) => number;
  verify: (
    log: readonly GameInputEvent[],
    seed: string,
    settings: TSettings,
  ) => VerifyResult;
}

export interface PauseSegment {
  startMs: number;
  endMs: number;
}

export interface ParsedLogEnvelope {
  events: GameInputEvent[];
  pauseSegments: PauseSegment[];
  totalPausedMs: number;
  lastTimestampMs: number;
}

const ALLOWED_TYPES = new Set<string>(['flip', 'tap', 'pause', 'resume', 'finish']);

export function validateLogEnvelope(
  rawLog: unknown,
): { ok: true; data: ParsedLogEnvelope } | { ok: false; failure: VerifyFailure } {
  if (!Array.isArray(rawLog)) {
    return {
      ok: false,
      failure: {
        ok: false,
        reason: 'INVALID_LOG_FORMAT',
        message: 'Session input log must be an array.',
      },
    };
  }

  if (rawLog.length === 0 || rawLog.length > MAX_LOG_EVENTS) {
    return {
      ok: false,
      failure: {
        ok: false,
        reason: 'INVALID_LOG_FORMAT',
        message: 'Session input log length is outside accepted bounds.',
      },
    };
  }

  const events: GameInputEvent[] = [];
  const pauseSegments: PauseSegment[] = [];
  let prevT = -1;
  let openPauseStart: number | null = null;
  let pauseCount = 0;
  let totalPausedMs = 0;

  for (const item of rawLog) {
    if (!item || typeof item !== 'object') {
      return {
        ok: false,
        failure: {
          ok: false,
          reason: 'INVALID_LOG_FORMAT',
          message: 'Log event entry must be an object.',
        },
      };
    }

    const rec = item as Record<string, unknown>;
    const t = rec.t;
    const type = rec.type;

    if (
      typeof t !== 'number' ||
      !Number.isFinite(t) ||
      t < 0 ||
      t > 3_600_000 ||
      typeof type !== 'string' ||
      !ALLOWED_TYPES.has(type)
    ) {
      return {
        ok: false,
        failure: {
          ok: false,
          reason: 'INVALID_LOG_FORMAT',
          message: 'Log event contains an invalid timestamp or action type.',
        },
      };
    }

    if (t < prevT) {
      return {
        ok: false,
        failure: {
          ok: false,
          reason: 'NON_MONOTONIC_TIMESTAMPS',
          message: 'Log timestamps must be non-decreasing.',
        },
      };
    }
    prevT = t;

    const eventType = type as GameInputEventType;
    if (eventType === 'pause') {
      if (openPauseStart === null) {
        pauseCount += 1;
        if (pauseCount > MAX_PAUSE_COUNT) {
          return {
            ok: false,
            failure: {
              ok: false,
              reason: 'EXCESSIVE_PAUSES',
              message: 'Too many pause interruptions occurred during this play.',
            },
          };
        }
        openPauseStart = t;
      }
    } else if (eventType === 'resume') {
      if (openPauseStart !== null) {
        const segDuration = t - openPauseStart;
        if (segDuration > MAX_SINGLE_PAUSE_MS) {
          return {
            ok: false,
            failure: {
              ok: false,
              reason: 'PAUSE_DURATION_EXCEEDED',
              message: 'A pause interruption lasted longer than allowed.',
            },
          };
        }
        totalPausedMs += segDuration;
        if (totalPausedMs > MAX_TOTAL_PAUSE_MS) {
          return {
            ok: false,
            failure: {
              ok: false,
              reason: 'PAUSE_DURATION_EXCEEDED',
              message: 'Total pause duration exceeded the session allowance.',
            },
          };
        }
        pauseSegments.push({ startMs: openPauseStart, endMs: t });
        openPauseStart = null;
      }
    }

    const payload =
      rec.payload && typeof rec.payload === 'object' && !Array.isArray(rec.payload)
        ? (rec.payload as Record<string, unknown>)
        : undefined;

    events.push(payload ? { t, type: eventType, payload } : { t, type: eventType });
  }

  const lastTimestampMs = events[events.length - 1]?.t ?? 0;

  if (openPauseStart !== null) {
    const trailingDuration = lastTimestampMs - openPauseStart;
    if (trailingDuration > MAX_SINGLE_PAUSE_MS) {
      return {
        ok: false,
        failure: {
          ok: false,
          reason: 'PAUSE_DURATION_EXCEEDED',
          message: 'A trailing pause exceeded allowed duration.',
        },
      };
    }
    totalPausedMs += trailingDuration;
    if (totalPausedMs > MAX_TOTAL_PAUSE_MS) {
      return {
        ok: false,
        failure: {
          ok: false,
          reason: 'PAUSE_DURATION_EXCEEDED',
          message: 'Total pause duration exceeded the session allowance.',
        },
      };
    }
    pauseSegments.push({ startMs: openPauseStart, endMs: lastTimestampMs });
  }

  return {
    ok: true,
    data: {
      events,
      pauseSegments,
      totalPausedMs,
      lastTimestampMs,
    },
  };
}

export function pausedMsUpTo(
  pauseSegments: readonly PauseSegment[],
  tMs: number,
): number {
  let acc = 0;
  for (const seg of pauseSegments) {
    if (tMs <= seg.startMs) break;
    const overlapEnd = Math.min(tMs, seg.endMs);
    if (overlapEnd > seg.startMs) {
      acc += overlapEnd - seg.startMs;
    }
  }
  return acc;
}
