// Unified pure game verifier entrypoint — zero DOM/browser/Node dependencies.
// Synchronized verbatim into supabase/functions/_shared/games/.

import { memoryMatchGame, type MemoryMatchSettings } from './memoryMatch.ts';
import { reactionTapGame, type ReactionTapSettings } from './reactionTap.ts';
import { quizGame, type QuizSettings } from './quiz.ts';
import { catchAndDodgeGame, type CatchAndDodgeSettings } from './catchAndDodge.ts';
import type { GameInputEvent, SharedGameFormat, VerifyResult } from './types.ts';

export function getGameMaxDurationSec(
  format: SharedGameFormat,
  settings: unknown,
): number {
  switch (format) {
    case 'memory_match':
      return memoryMatchGame.getMaxDurationSec(settings as MemoryMatchSettings);
    case 'reaction_tap':
      return reactionTapGame.getMaxDurationSec(settings as ReactionTapSettings);
    case 'quiz':
      return quizGame.getMaxDurationSec(settings as QuizSettings);
    case 'catch_and_dodge':
      return catchAndDodgeGame.getMaxDurationSec(settings as CatchAndDodgeSettings);
  }
}

export function verifyPlayLog(
  format: SharedGameFormat,
  log: readonly GameInputEvent[],
  seed: string,
  settings: unknown,
): VerifyResult {
  switch (format) {
    case 'memory_match':
      return memoryMatchGame.verify(
        log,
        seed,
        settings as MemoryMatchSettings,
      );
    case 'reaction_tap':
      return reactionTapGame.verify(
        log,
        seed,
        settings as ReactionTapSettings,
      );
    case 'quiz':
      return quizGame.verify(
        log,
        seed,
        settings as QuizSettings,
      );
    case 'catch_and_dodge':
      return catchAndDodgeGame.verify(
        log,
        seed,
        settings as CatchAndDodgeSettings,
      );
    default:
      return {
        ok: false,
        reason: 'UNSUPPORTED_FORMAT',
        message: `Format "${format}" verification is not enabled.`,
      };
  }
}
