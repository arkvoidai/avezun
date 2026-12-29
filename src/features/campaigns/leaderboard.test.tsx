import { describe, it, expect } from 'vitest';
import { normaliseNickname, containsProfanity, sanitizeNickname } from '../../../supabase/functions/_shared/blocklist.ts';

describe('Nickname and Profanity Filter Utilities', () => {
  it('normalises leetspeak and case correctly', () => {
    expect(normaliseNickname('H1tler')).toBe('hitler');
    expect(normaliseNickname('4dm1n')).toBe('admin');
    expect(normaliseNickname('P@$$w0rd')).toBe('possword');
  });

  it('detects profanity and restricted system roles', () => {
    expect(containsProfanity('admin')).toBe(true);
    expect(containsProfanity('moderator')).toBe(true);
    expect(containsProfanity('fuck')).toBe(true);
    expect(containsProfanity('PlayerOne')).toBe(false);
  });

  it('sanitises valid and invalid nicknames with fallback', () => {
    expect(sanitizeNickname('  SuperStar  ', 1234)).toBe('SuperStar');
    expect(sanitizeNickname('admin', 1234)).toBe('Player 1234');
    expect(sanitizeNickname('ab', 1234)).toBe('Player 1234'); // too short
    expect(sanitizeNickname('thisnicknameiswaytoolongtobeallowed', 1234)).toBe('Player 1234'); // too long
  });
});
