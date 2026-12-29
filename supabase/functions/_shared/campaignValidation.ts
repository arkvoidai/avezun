// KEEP IN SYNC WITH src/lib/campaignValidation.ts

import { configJsonSchema, type ConfigJson } from './schemas.ts';

export const MIN_CONTRAST_RATIO = 4.5;
export const MAX_ASSET_BYTES = 1_048_576; // 1 MB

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

export function validatePublishReadiness(rawConfig: unknown): {
  canPublish: boolean;
  blockers: string[];
  config: ConfigJson | null;
} {
  const blockers: string[] = [];
  const parsed = configJsonSchema.safeParse(rawConfig);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      blockers.push(`${path}${issue.message}`);
    }
    return { canPublish: false, blockers, config: null };
  }

  const config = parsed.data;
  const accentPick = getReadableTextColor(config.brand.accent);
  const backgroundPick = getReadableTextColor(config.brand.background);

  if (accentPick.contrast < MIN_CONTRAST_RATIO) {
    blockers.push(
      `Text on accent colour (${config.brand.accent}) has ${accentPick.contrast.toFixed(2)}:1 contrast; at least 4.5:1 is required.`,
    );
  }
  if (backgroundPick.contrast < MIN_CONTRAST_RATIO) {
    blockers.push(
      `Text on background colour (${config.brand.background}) has ${backgroundPick.contrast.toFixed(2)}:1 contrast; at least 4.5:1 is required.`,
    );
  }

  if (config.lead_form.enabled && config.lead_form.fields.length === 0) {
    blockers.push('Add at least one lead field when lead capture is enabled.');
  }

  if (config.lead_form.enabled) {
    if (config.consent.text.trim().length === 0) {
      blockers.push(
        'Consent notice text is required when collecting personal details.',
      );
    }
    if (config.consent.purposes.length === 0) {
      blockers.push(
        'Add at least one separate consent purpose when collecting personal details.',
      );
    }
  }

  if (config.schedule.starts_at && config.schedule.ends_at) {
    if (
      Date.parse(config.schedule.ends_at) <=
      Date.parse(config.schedule.starts_at)
    ) {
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
      blockers.push(
        'Catch and dodge duration must be between 20 and 90 seconds.',
      );
    }
  }

  return {
    canPublish: blockers.length === 0,
    blockers,
    config,
  };
}

export function detectImageSignature(
  bytes: Uint8Array,
):
  | {
      valid: true;
      mime: 'image/png' | 'image/jpeg' | 'image/webp';
      ext: 'png' | 'jpg' | 'webp';
    }
  | { valid: false; error: string } {
  if (bytes.byteLength === 0) {
    return { valid: false, error: 'Image file is empty.' };
  }
  if (bytes.byteLength > MAX_ASSET_BYTES) {
    return { valid: false, error: 'Image exceeds the 1 MB maximum size.' };
  }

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

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { valid: true, mime: 'image/jpeg', ext: 'jpg' };
  }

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
}) {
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
    schema_version: 1 as const,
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
