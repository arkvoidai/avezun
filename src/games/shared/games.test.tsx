import { describe, expect, it } from 'vitest';
import { createSeededRng, mulberry32, seedHexToUint32 } from '@/games/shared/prng';
import { memoryMatchGame, buildMemoryDeck } from '@/games/shared/memoryMatch';
import { reactionTapGame, buildReactionRounds, scoreReactionTapRound } from '@/games/shared/reactionTap';

describe('Shared Game Engine & Deterministic Verifiers', () => {
  it('produces deterministic PRNG sequences from hex seeds', () => {
    const seed = '0123456789abcdef0123456789abcdef';
    const rng1 = createSeededRng(seed);
    const rng2 = createSeededRng(seed);

    expect(rng1()).toBe(rng2());
    expect(rng1()).toBe(rng2());
    expect(mulberry32(seedHexToUint32(seed))()).toBe(mulberry32(seedHexToUint32(seed))());
  });

  describe('Memory Match Game', () => {
    it('builds a deterministic deck of pairs', () => {
      const seed = 'feedfacefeedfacefeedfacefeedface';
      const deck1 = buildMemoryDeck({ pair_count: 4, time_limit_sec: 60 }, seed);
      const deck2 = buildMemoryDeck({ pair_count: 4, time_limit_sec: 60 }, seed);
      expect(deck1).toEqual(deck2);
      expect(deck1).toHaveLength(8);
    });

    it('verifies valid winning memory match log', () => {
      const seed = '111122223333444455556667778899aa';
      const settings = {
        pair_count: 3,
        time_limit_sec: 60,
        pairs: [
          { id: '1', label: 'A' },
          { id: '2', label: 'B' },
          { id: '3', label: 'C' },
        ],
      };
      const deck = buildMemoryDeck(settings, seed);

      // Find matching card indices for pair 0, 1, 2
      const firstPairIndices = deck
        .map((c, i) => (c.pairIndex === 0 ? i : -1))
        .filter((i) => i >= 0);
      const secondPairIndices = deck
        .map((c, i) => (c.pairIndex === 1 ? i : -1))
        .filter((i) => i >= 0);
      const thirdPairIndices = deck
        .map((c, i) => (c.pairIndex === 2 ? i : -1))
        .filter((i) => i >= 0);

      const log = [
        { t: 500, type: 'flip' as const, payload: { index: firstPairIndices[0] } },
        { t: 800, type: 'flip' as const, payload: { index: firstPairIndices[1] } },
        { t: 1200, type: 'flip' as const, payload: { index: secondPairIndices[0] } },
        { t: 1500, type: 'flip' as const, payload: { index: secondPairIndices[1] } },
        { t: 1900, type: 'flip' as const, payload: { index: thirdPairIndices[0] } },
        { t: 2200, type: 'flip' as const, payload: { index: thirdPairIndices[1] } },
      ];

      const res = memoryMatchGame.verify(log, seed, settings);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.score).toBeGreaterThan(0);
        expect(res.summary.matchedPairs).toBe(3);
      }
    });

    it('rejects memory flips occurring too fast (<150ms)', () => {
      const seed = '111122223333444455556667778899aa';
      const settings = { pair_count: 3, time_limit_sec: 60 };
      const log = [
        { t: 500, type: 'flip' as const, payload: { index: 0 } },
        { t: 550, type: 'flip' as const, payload: { index: 1 } }, // 50ms interval < 150ms
      ];
      const res = memoryMatchGame.verify(log, seed, settings);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.reason).toBe('FLIP_TOO_FAST');
      }
    });
  });

  describe('Reaction Tap Game', () => {
    it('builds deterministic reaction rounds', () => {
      const seed = 'abcdefabcdefabcdefabcdefabcdefab';
      const rounds1 = buildReactionRounds({ rounds: 5, min_delay_ms: 500, max_delay_ms: 1500, target_window_ms: 800 }, seed);
      const rounds2 = buildReactionRounds({ rounds: 5, min_delay_ms: 500, max_delay_ms: 1500, target_window_ms: 800 }, seed);
      expect(rounds1).toEqual(rounds2);
      expect(rounds1).toHaveLength(5);
    });

    it('scores reaction taps correctly and rejects sub-100ms superhuman reactions', () => {
      expect(scoreReactionTapRound(50, 900)).toBe(0); // Too fast (<100ms)
      expect(scoreReactionTapRound(300, 900)).toBeGreaterThan(100);

      const seed = 'abcdefabcdefabcdefabcdefabcdefab';
      const settings = { rounds: 3, min_delay_ms: 300, max_delay_ms: 800, target_window_ms: 1000 };
      const rounds = buildReactionRounds(settings, seed);

      // Construct valid tap log matching round delays
      let roundStart = 0;
      const log = rounds.map((r) => {
        const tapT = roundStart + r.delayMs + 250;
        roundStart = tapT + 400; // REACTION_INTER_ROUND_MS
        return { t: tapT, type: 'tap' as const, payload: { round: r.roundIndex } };
      });

      const res = reactionTapGame.verify(log, seed, settings);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.score).toBeGreaterThan(0);
      }
    });
  });
});
