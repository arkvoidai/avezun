// Profanity blocklist and normalisation utility for player nicknames
// Leetspeak normalisation & case-insensitive matching

const RAW_BAD_WORDS = [
  'admin', 'mod', 'moderator', 'system', 'support', 'staff', 'owner',
  'fuck', 'shit', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard',
  'bitch', 'slut', 'whore', 'nigger', 'nigga', 'fag', 'faggot', 'retard',
  'kys', 'suicide', 'hitler', 'nazi', 'cuck', 'piss', 'twat', 'wanker'
];

// Normalise leetspeak: 0->o, 1->i, 3->e, 4->a, 5->s, 7->t, @->a, $->s, etc.
export function normaliseNickname(input: string): string {
  if (!input) return 'Player';
  let cleaned = input
    .toLowerCase()
    .replace(/[@0]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[4]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/8/g, 'b');

  // Strip non-alphanumeric except spaces/hyphens
  cleaned = cleaned.replace(/[^a-z0-9\s-_]/g, '').trim();
  return cleaned;
}

export function containsProfanity(nickname: string): boolean {
  const normalised = normaliseNickname(nickname);
  const words = normalised.split(/[\s-_]+/);

  for (const word of words) {
    if (RAW_BAD_WORDS.includes(word)) {
      return true;
    }
    // Also check substring matches for extreme words
    for (const bad of RAW_BAD_WORDS) {
      if (bad.length >= 4 && word.includes(bad)) {
        return true;
      }
    }
  }
  return false;
}

export function sanitizeNickname(input: string, fallbackCode = Math.floor(1000 + Math.random() * 9000)): string {
  if (!input || typeof input !== 'string') {
    return `Player ${fallbackCode}`;
  }

  const trimmed = input.trim();
  if (trimmed.length < 3 || trimmed.length > 16) {
    return `Player ${fallbackCode}`;
  }

  if (containsProfanity(trimmed)) {
    return `Player ${fallbackCode}`;
  }

  // Return clean trimmed string
  return trimmed;
}
