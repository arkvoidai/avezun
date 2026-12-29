// KEEP IN SYNC WITH supabase/functions/_shared/campaignValidation.ts

import { configJsonSchema, type ConfigJson, type GameFormat } from '@/lib/schemas';

export const MIN_CONTRAST_RATIO = 4.5;
export const MAX_ASSET_BYTES = 1_048_576; // 1 MB

export const FORBIDDEN_PUBLISHED_KEYS = new Set([
  'org_id',
  'organization_id',
  'organisation_id',
  'client_id',
  'published_by',
  'created_by',
  'actor_id',
  'user_id',
  'owner_id',
  'leads',
  'lead_id',
  'fields_json',
  'consents',
  'consent_id',
  'staff',
  'memberships',
  'entitlements',
  'plays_included',
  'plays_used',
  'clients_included',
  'campaigns_included',
  'plan_key',
  'payment_events',
  'audit_log',
  'invites',
  'token_hash',
  'preview_token',
  'service_role',
  'anon_key',
  'api_key',
  'secret',
  'draft_json',
]);

export interface ContrastCheckResult {
  accentContrast: number;
  accentTextColor: '#FFFFFF' | '#1D1D1F';
  backgroundContrast: number;
  backgroundTextColor: '#FFFFFF' | '#1D1D1F';
  accentMeetsAA: boolean;
  backgroundMeetsAA: boolean;
  passes: boolean;
}

export interface PublishReadinessReport {
  canPublish: boolean;
  blockers: string[];
  warnings: string[];
  contrast: ContrastCheckResult | null;
}

export interface PublishedCampaignJson {
  schema_version: 1;
  slug: string;
  version_no: number;
  published_at: string;
  format: GameFormat;
  game_settings: ConfigJson['game_settings'];
  brand: ConfigJson['brand'];
  lead_form: ConfigJson['lead_form'];
  consent: ConfigJson['consent'];
  schedule: ConfigJson['schedule'];
  prizes_text?: string;
}

function channelToLinear(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function hexRelativeLuminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return 0;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = hexRelativeLuminance(hexA);
  const l2 = hexRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function getReadableTextColor(bgHex: string): {
  textColor: '#FFFFFF' | '#1D1D1F';
  contrast: number;
} {
  const whiteContrast = getContrastRatio(bgHex, '#FFFFFF');
  const darkContrast = getContrastRatio(bgHex, '#1D1D1F');
  if (whiteContrast >= darkContrast) {
    return { textColor: '#FFFFFF', contrast: whiteContrast };
  }
  return { textColor: '#1D1D1F', contrast: darkContrast };
}

export function evaluateBrandContrast(
  accentHex: string,
  backgroundHex: string,
): ContrastCheckResult {
  const accentPick = getReadableTextColor(accentHex);
  const backgroundPick = getReadableTextColor(backgroundHex);
  const accentMeetsAA = accentPick.contrast >= MIN_CONTRAST_RATIO;
  const backgroundMeetsAA = backgroundPick.contrast >= MIN_CONTRAST_RATIO;

  return {
    accentContrast: accentPick.contrast,
    accentTextColor: accentPick.textColor,
    backgroundContrast: backgroundPick.contrast,
    backgroundTextColor: backgroundPick.textColor,
    accentMeetsAA,
    backgroundMeetsAA,
    passes: accentMeetsAA && backgroundMeetsAA,
  };
}

export function validatePublishReadiness(rawConfig: unknown): PublishReadinessReport {
  const blockers: string[] = [];
  const warnings: string[] = [];

  const parsed = configJsonSchema.safeParse(rawConfig);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      blockers.push(`${path}${issue.message}`);
    }
    return {
      canPublish: false,
      blockers,
      warnings,
      contrast: null,
    };
  }

  const config = parsed.data;
  const contrast = evaluateBrandContrast(
    config.brand.accent,
    config.brand.background,
  );

  if (!contrast.accentMeetsAA) {
    blockers.push(
      `Text on accent colour (${config.brand.accent}) has ${contrast.accentContrast.toFixed(2)}:1 contrast; at least 4.5:1 is required.`,
    );
  }
  if (!contrast.backgroundMeetsAA) {
    blockers.push(
      `Text on background colour (${config.brand.background}) has ${contrast.backgroundContrast.toFixed(2)}:1 contrast; at least 4.5:1 is required.`,
    );
  }

  if (config.lead_form.enabled && config.lead_form.fields.length === 0) {
    blockers.push('Add at least one lead field when lead capture is enabled.');
  }

  if (config.lead_form.enabled) {
    if (config.consent.text.trim().length === 0) {
      blockers.push('Consent notice text is required when collecting personal details.');
    }
    if (config.consent.purposes.length === 0) {
      blockers.push('Add at least one separate consent purpose when collecting personal details.');
    }
  }

  if (config.schedule.starts_at && config.schedule.ends_at) {
    if (Date.parse(config.schedule.ends_at) <= Date.parse(config.schedule.starts_at)) {
      blockers.push('Close time must be later than open time.');
    }
  }

  if (config.format === 'quiz') {
    if (
      config.game_settings.questions.length < 2 ||
      config.game_settings.questions.length > 15
    ) {
      blockers.push('Quiz campaigns must have between 2 and 15 questions.');
    }
  } else if (config.format === 'reaction_tap') {
    if (config.game_settings.rounds < 5 || config.game_settings.rounds > 20) {
      blockers.push('Reaction tap campaigns must have between 5 and 20 rounds.');
    }
  } else if (config.format === 'catch_and_dodge') {
    if (
      config.game_settings.duration_sec < 20 ||
      config.game_settings.duration_sec > 90
    ) {
      blockers.push('Catch and dodge duration must be between 20 and 90 seconds.');
    }
  }

  if (!config.brand.logo_path) {
    warnings.push('No brand logo uploaded yet.');
  }
  if (!config.prizes_text || config.prizes_text.trim().length === 0) {
    warnings.push('No prize note configured.');
  }

  return {
    canPublish: blockers.length === 0,
    blockers,
    warnings,
    contrast,
  };
}

export function incrementConsentVersion(current: string): string {
  const trimmed = current.trim();
  const match = /^(.*?)(\d+)$/.exec(trimmed);
  if (match) {
    const prefix = match[1] ?? '';
    const digits = match[2] ?? '1';
    const nextNum = Number.parseInt(digits, 10) + 1;
    const padded = String(nextNum).padStart(digits.length, '0');
    return `${prefix}${padded}`;
  }
  return trimmed ? `${trimmed}-2` : 'v2';
}

export function buildDefaultConfig(
  format: GameFormat,
  accentHex = '#0071E3',
): ConfigJson {
  const shared = {
    brand: {
      accent: /^#[0-9a-fA-F]{6}$/.test(accentHex)
        ? accentHex.toUpperCase()
        : '#0071E3',
      background: '#FFFFFF',
      font: 'inter' as const,
      welcome_text: 'Tap play to start and enter the event challenge.',
      thank_you_text: 'Thanks for playing. Check with our team at the booth.',
    },
    lead_form: {
      enabled: true,
      fields: [
        { key: 'name' as const, label: 'Full name', required: true },
        { key: 'email' as const, label: 'Work email', required: true },
      ],
    },
    consent: {
      required: true,
      version: 'v1',
      purposes: ['Contact me about this product', 'Enter me in the event prize draw'],
      text: 'We use your details only for the purposes you select below. You can withdraw consent at any time.',
    },
    schedule: {
      play_limit_per_device: 0,
    },
    prizes_text: '',
  };

  switch (format) {
    case 'memory_match':
      return {
        format: 'memory_match',
        game_settings: {
          pair_count: 4,
          time_limit_sec: 60,
          max_attempts: 20,
          pairs: [
            { id: 'pair-1', label: 'Launch' },
            { id: 'pair-2', label: 'Speed' },
            { id: 'pair-3', label: 'Craft' },
            { id: 'pair-4', label: 'Stage' },
          ],
        },
        ...shared,
      };
    case 'quiz':
      return {
        format: 'quiz',
        game_settings: {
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
        ...shared,
      };
    case 'reaction_tap':
      return {
        format: 'reaction_tap',
        game_settings: {
          rounds: 8,
          min_delay_ms: 600,
          max_delay_ms: 2200,
          target_window_ms: 900,
          target_size_px: 72,
          speed_curve: 'ramp',
        },
        ...shared,
      };
    case 'catch_and_dodge':
      return {
        format: 'catch_and_dodge',
        game_settings: {
          duration_sec: 45,
          spawn_interval_ms: 650,
          hazard_ratio: 0.3,
          speed: 5,
          speed_curve: 'ramp',
          lives: 3,
        },
        ...shared,
      };
  }
}

export function normalizeConfigWithDefaults(
  rawDraft: unknown,
  fallbackAccent = '#0071E3',
): ConfigJson {
  const parsed = configJsonSchema.safeParse(rawDraft);
  if (parsed.success) {
    return parsed.data;
  }
  const maybeFormat =
    rawDraft &&
    typeof rawDraft === 'object' &&
    'format' in rawDraft &&
    typeof (rawDraft as { format?: unknown }).format === 'string'
      ? ((rawDraft as { format: string }).format as GameFormat)
      : 'memory_match';
  const validFormat: GameFormat =
    maybeFormat === 'memory_match' ||
    maybeFormat === 'quiz' ||
    maybeFormat === 'reaction_tap' ||
    maybeFormat === 'catch_and_dodge'
      ? maybeFormat
      : 'memory_match';
  return buildDefaultConfig(validFormat, fallbackAccent);
}

export function detectImageSignature(
  bytes: Uint8Array,
): { valid: true; mime: 'image/png' | 'image/jpeg' | 'image/webp'; ext: 'png' | 'jpg' | 'webp' } | { valid: false; error: string } {
  if (bytes.byteLength === 0) {
    return { valid: false, error: 'Image file is empty.' };
  }
  if (bytes.byteLength > MAX_ASSET_BYTES) {
    return { valid: false, error: 'Image exceeds the 1 MB maximum size.' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, mime: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, mime: 'image/webp', ext: 'webp' };
  }

  return {
    valid: false,
    error: 'Only PNG, JPEG, and WebP images are supported (SVG is not allowed).',
  };
}

export function buildPublicCampaignPayload(params: {
  slug: string;
  versionNo: number;
  publishedAt: string;
  config: ConfigJson;
  assetPathMap?: Record<string, string>;
}): PublishedCampaignJson {
  const { slug, versionNo, publishedAt, config, assetPathMap = {} } = params;

  const mapPath = (path?: string): string | undefined => {
    if (!path) return undefined;
    return assetPathMap[path] ?? path;
  };

  let gameSettings = config.game_settings;
  if (config.format === 'memory_match' && config.game_settings.pairs) {
    gameSettings = {
      ...config.game_settings,
      pairs: config.game_settings.pairs.map((pair) => ({
        id: pair.id,
        label: pair.label,
        ...(pair.image_path ? { image_path: mapPath(pair.image_path) } : {}),
      })),
    };
  }

  return {
    schema_version: 1,
    slug,
    version_no: versionNo,
    published_at: publishedAt,
    format: config.format,
    game_settings: gameSettings,
    brand: {
      ...(config.brand.logo_path
        ? { logo_path: mapPath(config.brand.logo_path) }
        : {}),
      accent: config.brand.accent,
      background: config.brand.background,
      font: config.brand.font,
      welcome_text: config.brand.welcome_text,
      thank_you_text: config.brand.thank_you_text,
    },
    lead_form: {
      enabled: config.lead_form.enabled,
      fields: config.lead_form.fields.map((f) => ({
        key: f.key,
        label: f.label,
        required: f.required,
      })),
    },
    consent: {
      required: config.consent.required,
      version: config.consent.version,
      purposes: [...config.consent.purposes],
      text: config.consent.text,
    },
    schedule: {
      ...(config.schedule.starts_at
        ? { starts_at: config.schedule.starts_at }
        : {}),
      ...(config.schedule.ends_at ? { ends_at: config.schedule.ends_at } : {}),
      ...(config.schedule.play_limit_per_device !== undefined
        ? { play_limit_per_device: config.schedule.play_limit_per_device }
        : {}),
    },
    ...(config.prizes_text ? { prizes_text: config.prizes_text } : {}),
  };
}

export function findLeakedKeysInObject(
  value: unknown,
  prefix = '',
): string[] {
  const leaks: string[] = [];
  if (!value || typeof value !== 'object') {
    return leaks;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      leaks.push(...findLeakedKeysInObject(item, `${prefix}[${index}]`));
    });
    return leaks;
  }
  for (const [key, nested] of Object.entries(value)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_PUBLISHED_KEYS.has(key.toLowerCase())) {
      leaks.push(fullKey);
    }
    leaks.push(...findLeakedKeysInObject(nested, fullKey));
  }
  return leaks;
}
