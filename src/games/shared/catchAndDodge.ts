// Pure Catch and Dodge engine and deterministic replay verifier.
// Synchronized verbatim into supabase/functions/_shared/games/.

import { createSeededRng } from './prng.ts';
import {
  pausedMsUpTo,
  validateLogEnvelope,
  type GameDefinition,
  type GameInputEvent,
  type VerifyResult,
} from './types.ts';

export type CatchSpeedCurve = 'steady' | 'ramp' | 'intense';

export interface CatchAndDodgeSettings {
  duration_sec: number;
  spawn_interval_ms: number;
  hazard_ratio: number;
  speed: number;
  speed_curve?: CatchSpeedCurve;
  lives?: number;
}

export interface CatchItemSpec {
  id: number;
  spawnTimeMs: number;
  xPct: number;
  isHazard: boolean;
  points: number;
}

export const catchAndDodgeGame: GameDefinition<
  CatchAndDodgeSettings,
  { items: CatchItemSpec[] }
> = {
  id: 'catch_and_dodge',
  defaultSettings: {
    duration_sec: 45,
    spawn_interval_ms: 650,
    hazard_ratio: 0.3,
    speed: 5,
    speed_curve: 'ramp',
    lives: 3,
  },
  createGame(settings, seed) {
    const rng = createSeededRng(`${seed}:catch_and_dodge`);
    const durationMs = settings.duration_sec * 1000;
    const interval = Math.max(250, settings.spawn_interval_ms);
    const hazardRatio = Math.max(0, Math.min(0.8, settings.hazard_ratio));

    const items: CatchItemSpec[] = [];
    let t = 800;
    let idCounter = 1;

    while (t < durationMs - 500) {
      const isHazard = rng() < hazardRatio;
      const xPct = Math.round(10 + rng() * 80);
      items.push({
        id: idCounter++,
        spawnTimeMs: Math.round(t),
        xPct,
        isHazard,
        points: isHazard ? 0 : 50,
      });
      t += interval * (0.8 + rng() * 0.4);
    }

    return { items };
  },
  getMaxDurationSec(settings) {
    return Math.min(240, Math.max(15, settings.duration_sec + 10));
  },
  verify(
    rawLog: readonly GameInputEvent[],
    seed: string,
    settings: CatchAndDodgeSettings,
  ): VerifyResult {
    const envelope = validateLogEnvelope(rawLog);
    if (!envelope.ok) return envelope.failure;

    const { events, pauseSegments, totalPausedMs, lastTimestampMs } = envelope.data;
    const rng = createSeededRng(`${seed}:catch_and_dodge`);
    const durationMs = settings.duration_sec * 1000;
    const interval = Math.max(250, settings.spawn_interval_ms);
    const hazardRatio = Math.max(0, Math.min(0.8, settings.hazard_ratio));
    const maxLives = Math.max(1, Math.min(5, settings.lives ?? 3));

    // Replay item spawn sequence identically
    const items: CatchItemSpec[] = [];
    let tSpawn = 800;
    let idCounter = 1;
    while (tSpawn < durationMs - 500) {
      const isHazard = rng() < hazardRatio;
      const xPct = Math.round(10 + rng() * 80);
      items.push({
        id: idCounter++,
        spawnTimeMs: Math.round(tSpawn),
        xPct,
        isHazard,
        points: isHazard ? 0 : 50,
      });
      tSpawn += interval * (0.8 + rng() * 0.4);
    }

    let lives = maxLives;
    let score = 0;
    let itemsCaught = 0;
    let hazardsHit = 0;
    let lastPlayerX = 50; // percentage
    let paused = false;

    // Track steer inputs from client log
    const steerEvents: Array<{ t: number; x: number }> = [];
    for (const ev of events) {
      if (ev.type === 'pause') {
        paused = true;
        continue;
      }
      if (ev.type === 'resume') {
        paused = false;
        continue;
      }
      if (ev.type === 'finish') continue;

      if (ev.type === 'tap' || ev.type === 'flip') {
        if (paused) continue;
        const activeT = Math.max(0, ev.t - pausedMsUpTo(pauseSegments, ev.t));
        const x = typeof ev.payload?.x === 'number' ? ev.payload.x : lastPlayerX;
        steerEvents.push({ t: activeT, x: Math.max(0, Math.min(100, x)) });
      }
    }

    // Simulate items falling (approx 1200ms fall duration per item)
    const fallDurationMs = 1200;
    for (const item of items) {
      const catchWindowStart = item.spawnTimeMs + fallDurationMs - 300;
      const catchWindowEnd = item.spawnTimeMs + fallDurationMs + 200;

      // Find player x during catch window
      const relevantSteer = steerEvents.find(
        (s) => s.t >= catchWindowStart && s.t <= catchWindowEnd,
      );
      const playerX = relevantSteer ? relevantSteer.x : lastPlayerX;
      if (relevantSteer) lastPlayerX = relevantSteer.x;

      const distance = Math.abs(playerX - item.xPct);
      const caught = distance <= 18; // catch radius threshold

      if (caught) {
        if (item.isHazard) {
          hazardsHit += 1;
          lives -= 1;
          if (lives <= 0) break;
        } else {
          itemsCaught += 1;
          score += item.points;
        }
      }
    }

    const activePlayMs = Math.max(0, lastTimestampMs - totalPausedMs);
    const maxBudgetMs = (settings.duration_sec + 15) * 1000;
    if (activePlayMs > maxBudgetMs) {
      return {
        ok: false,
        reason: 'DURATION_OUT_OF_RANGE',
        message: 'Catch and Dodge session exceeded maximum duration.',
      };
    }

    return {
      ok: true,
      score: Math.max(0, score),
      activePlayMs,
      pausedMs: totalPausedMs,
      summary: {
        itemsCaught,
        hazardsHit,
        livesRemaining: Math.max(0, lives),
      },
    };
  },
};
