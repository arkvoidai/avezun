// Pure Quiz engine and deterministic replay verifier.
// Synchronized verbatim into supabase/functions/_shared/games/.

import { createSeededRng, seededShuffle } from './prng.ts';
import {
  pausedMsUpTo,
  validateLogEnvelope,
  type GameDefinition,
  type GameInputEvent,
  type VerifyResult,
} from './types.ts';

export interface QuizQuestionConfig {
  prompt: string;
  options: string[];
  correct_index: number;
}

export interface QuizSettings {
  questions: QuizQuestionConfig[];
  time_per_question_sec: number;
  points_per_correct?: number;
  speed_bonus?: boolean;
}

export const quizGame: GameDefinition<QuizSettings, { questions: QuizQuestionConfig[] }> = {
  id: 'quiz',
  defaultSettings: {
    time_per_question_sec: 20,
    points_per_correct: 100,
    speed_bonus: true,
    questions: [
      {
        prompt: 'Which feature helps teams launch branded event games fastest?',
        options: ['Live template builder', 'Manual HTML editing', 'Printed forms'],
        correct_index: 0,
      },
      {
        prompt: 'How do attendees join your event game on their phone?',
        options: ['App store install', 'Scanning the event QR code', 'USB cable'],
        correct_index: 1,
      },
    ],
  },
  createGame(settings, seed) {
    const rng = createSeededRng(`${seed}:quiz`);
    const questions = seededShuffle(settings.questions, rng);
    return { questions };
  },
  getMaxDurationSec(settings) {
    const count = settings.questions.length;
    const perQ = settings.time_per_question_sec;
    return Math.min(600, Math.max(20, count * perQ + 15));
  },
  verify(
    rawLog: readonly GameInputEvent[],
    seed: string,
    settings: QuizSettings,
  ): VerifyResult {
    const envelope = validateLogEnvelope(rawLog);
    if (!envelope.ok) return envelope.failure;

    const { events, pauseSegments, totalPausedMs, lastTimestampMs } = envelope.data;
    const rng = createSeededRng(`${seed}:quiz`);
    const questions = seededShuffle(settings.questions, rng);
    const timePerQMs = settings.time_per_question_sec * 1000;
    const basePoints = settings.points_per_correct ?? 100;
    const allowSpeedBonus = settings.speed_bonus ?? true;

    const answeredQuestions = new Map<number, number>();
    let correctCount = 0;
    let totalScore = 0;
    let paused = false;
    let qStartTimeActiveMs = 0;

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
      if (ev.type !== 'tap' && ev.type !== 'flip') {
        return {
          ok: false,
          reason: 'INVALID_LOG_FORMAT',
          message: `Unexpected action "${ev.type}" in Quiz log.`,
        };
      }

      if (paused) {
        return {
          ok: false,
          reason: 'EARLY_TAP',
          message: 'Answers cannot be submitted while paused.',
        };
      }

      const qIndex = ev.payload?.questionIndex;
      const optionIndex = ev.payload?.optionIndex;

      if (
        typeof qIndex !== 'number' ||
        !Number.isInteger(qIndex) ||
        qIndex < 0 ||
        qIndex >= questions.length ||
        typeof optionIndex !== 'number' ||
        !Number.isInteger(optionIndex) ||
        optionIndex < 0 ||
        optionIndex > 3
      ) {
        return {
          ok: false,
          reason: 'INVALID_ROUND',
          message: 'Quiz answer payload contains out-of-range indices.',
        };
      }

      if (answeredQuestions.has(qIndex)) {
        return {
          ok: false,
          reason: 'DUPLICATE_ROUND_TAP',
          message: 'Each quiz question can only be answered once.',
        };
      }

      const qSpec = questions[qIndex]!;
      if (optionIndex >= qSpec.options.length) {
        return {
          ok: false,
          reason: 'INVALID_ROUND',
          message: 'Selected option index exceeds available options.',
        };
      }

      const activeAtAnswer = Math.max(0, ev.t - pausedMsUpTo(pauseSegments, ev.t));
      const elapsedForQ = activeAtAnswer - qStartTimeActiveMs;

      if (elapsedForQ > timePerQMs + 2000) {
        return {
          ok: false,
          reason: 'TIME_LIMIT_EXCEEDED',
          message: 'Question answer submitted after time limit expired.',
        };
      }

      answeredQuestions.set(qIndex, optionIndex);
      if (optionIndex === qSpec.correct_index) {
        correctCount += 1;
        let qScore = basePoints;
        if (allowSpeedBonus) {
          const speedRatio = Math.max(0, (timePerQMs - elapsedForQ) / timePerQMs);
          qScore += Math.round(speedRatio * 50);
        }
        totalScore += qScore;
      }

      qStartTimeActiveMs = activeAtAnswer + 400; // transition buffer
    }

    const activePlayMs = Math.max(0, lastTimestampMs - totalPausedMs);
    const maxBudgetMs = quizGame.getMaxDurationSec(settings) * 1000;

    if (activePlayMs > maxBudgetMs + 5000) {
      return {
        ok: false,
        reason: 'DURATION_OUT_OF_RANGE',
        message: 'Quiz session exceeded maximum duration.',
      };
    }

    return {
      ok: true,
      score: totalScore,
      activePlayMs,
      pausedMs: totalPausedMs,
      summary: {
        correctCount,
        totalQuestions: questions.length,
        accuracyPct: Math.round((correctCount / questions.length) * 100),
      },
    };
  },
};
