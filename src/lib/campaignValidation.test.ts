import { describe, expect, it } from 'vitest';
import {
  buildDefaultConfig,
  buildPublicCampaignPayload,
  detectImageSignature,
  evaluateBrandContrast,
  findLeakedKeysInObject,
  incrementConsentVersion,
  MAX_ASSET_BYTES,
  validatePublishReadiness,
} from '@/lib/campaignValidation';
import { configJsonSchema, generateCampaignSlug } from '@/lib/schemas';

describe('validatePublishReadiness and configJsonSchema', () => {
  it('accepts valid default configurations for all four game formats', () => {
    const formats = [
      'memory_match',
      'quiz',
      'reaction_tap',
      'catch_and_dodge',
    ] as const;

    for (const format of formats) {
      const cfg = buildDefaultConfig(format, '#0071E3');
      const parsed = configJsonSchema.safeParse(cfg);
      expect(parsed.success).toBe(true);

      const readiness = validatePublishReadiness(cfg);
      expect(readiness.canPublish).toBe(true);
      expect(readiness.blockers).toEqual([]);
      // Default config has no logo_path or prizes_text -> non-blocking warnings only
      expect(readiness.warnings.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('rejects missing consent notice or empty purposes when lead_form is enabled', () => {
    const cfg = buildDefaultConfig('quiz', '#0071E3');
    cfg.lead_form.enabled = true;
    cfg.consent.text = '   ';
    cfg.consent.purposes = [];

    const parsed = configJsonSchema.safeParse(cfg);
    expect(parsed.success).toBe(false);

    const readiness = validatePublishReadiness(cfg);
    expect(readiness.canPublish).toBe(false);
    expect(readiness.blockers.some((b) => b.toLowerCase().includes('consent'))).toBe(true);
  });

  it('rejects low contrast below 4.5:1 on accent or background colour', () => {
    const contrast = evaluateBrandContrast('#808080', '#FFFFFF');
    expect(contrast.accentMeetsAA).toBe(false);
    expect(contrast.passes).toBe(false);

    const cfg = buildDefaultConfig('reaction_tap', '#808080');
    const readiness = validatePublishReadiness(cfg);
    expect(readiness.canPublish).toBe(false);
    expect(
      readiness.blockers.some((b) => b.includes('4.5:1')),
    ).toBe(true);

    const badBgCfg = buildDefaultConfig('reaction_tap', '#0071E3');
    badBgCfg.brand.background = '#808080';
    const bgReadiness = validatePublishReadiness(badBgCfg);
    expect(bgReadiness.canPublish).toBe(false);
    expect(bgReadiness.contrast?.backgroundMeetsAA).toBe(false);
  });

  it('rejects schedule when close time is earlier than or equal to open time', () => {
    const cfg = buildDefaultConfig('memory_match', '#0071E3');
    cfg.schedule = {
      starts_at: '2026-06-10T14:00:00.000Z',
      ends_at: '2026-06-10T12:00:00.000Z',
      play_limit_per_device: 1,
    };

    const parsed = configJsonSchema.safeParse(cfg);
    expect(parsed.success).toBe(false);

    const readiness = validatePublishReadiness(cfg);
    expect(readiness.canPublish).toBe(false);
  });

  it('enforces game format publish bounds for quiz, reaction_tap, and catch_and_dodge', () => {
    const quizCfg = buildDefaultConfig('quiz', '#0071E3');
    if (quizCfg.format === 'quiz') {
      quizCfg.game_settings.questions = quizCfg.game_settings.questions.slice(0, 1);
    }
    expect(validatePublishReadiness(quizCfg).canPublish).toBe(false);

    const tapCfg = buildDefaultConfig('reaction_tap', '#0071E3');
    if (tapCfg.format === 'reaction_tap') {
      tapCfg.game_settings.rounds = 3;
    }
    expect(validatePublishReadiness(tapCfg).canPublish).toBe(false);

    const catchCfg = buildDefaultConfig('catch_and_dodge', '#0071E3');
    if (catchCfg.format === 'catch_and_dodge') {
      catchCfg.game_settings.duration_sec = 15;
    }
    expect(validatePublishReadiness(catchCfg).canPublish).toBe(false);
  });
});

describe('upload signature validation and consent versioning', () => {
  it('accepts valid PNG, JPEG, and WebP magic bytes and rejects SVG or oversized payloads', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(detectImageSignature(png)).toEqual({
      valid: true,
      mime: 'image/png',
      ext: 'png',
    });

    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    expect(detectImageSignature(jpeg)).toEqual({
      valid: true,
      mime: 'image/jpeg',
      ext: 'jpg',
    });

    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(detectImageSignature(webp)).toEqual({
      valid: true,
      mime: 'image/webp',
      ext: 'webp',
    });

    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(detectImageSignature(svgBytes).valid).toBe(false);

    const oversized = new Uint8Array(MAX_ASSET_BYTES + 1);
    oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    expect(detectImageSignature(oversized).valid).toBe(false);
  });

  it('auto-increments consent notice versions cleanly', () => {
    expect(incrementConsentVersion('v1')).toBe('v2');
    expect(incrementConsentVersion('2026-01')).toBe('2026-02');
    expect(incrementConsentVersion('notice')).toBe('notice-2');
  });

  it('generates lowercase unguessable campaign slugs with random suffix', () => {
    const slugA = generateCampaignSlug('Spring Expo 2026!');
    const slugB = generateCampaignSlug('Spring Expo 2026!');
    expect(slugA).toMatch(/^spring-expo-2026-[a-z0-9]{6}$/);
    expect(slugB).toMatch(/^spring-expo-2026-[a-z0-9]{6}$/);
    expect(slugA).not.toBe(slugB);
  });
});

describe('published JSON key-name leak protection', () => {
  it('produces zero private, staff, org, lead, entitlement, or key fields across all formats', () => {
    const formats = [
      'memory_match',
      'quiz',
      'reaction_tap',
      'catch_and_dodge',
    ] as const;

    for (const format of formats) {
      const cfg = buildDefaultConfig(format, '#0071E3');
      cfg.brand.logo_path = 'org-uuid/camp-uuid/logo.png';
      cfg.prizes_text = 'Top scorer wins headphones.';

      const publicJson = buildPublicCampaignPayload({
        slug: 'summit-booth-abc123',
        versionNo: 3,
        publishedAt: '2026-06-01T10:00:00.000Z',
        config: cfg,
        assetPathMap: {
          'org-uuid/camp-uuid/logo.png': 'summit-booth-abc123/assets/logo.png',
        },
      });

      expect(findLeakedKeysInObject(publicJson)).toEqual([]);
      expect(publicJson.brand.logo_path).toBe(
        'summit-booth-abc123/assets/logo.png',
      );
      expect(Object.keys(publicJson).sort()).toEqual([
        'brand',
        'consent',
        'format',
        'game_settings',
        'lead_form',
        'prizes_text',
        'published_at',
        'schedule',
        'schema_version',
        'slug',
        'version_no',
      ]);
    }
  });

  it('flags forbidden keys if accidentally nested anywhere in a JSON payload', () => {
    const badPayload = {
      slug: 'demo-123456',
      org_id: 'secret-org',
      nested: {
        entitlements: { plays_included: 500 },
        leads: [],
        token_hash: 'deadbeef',
      },
    };
    const leaked = findLeakedKeysInObject(badPayload);
    expect(leaked).toContain('org_id');
    expect(leaked).toContain('nested.entitlements');
    expect(leaked).toContain('nested.entitlements.plays_included');
    expect(leaked).toContain('nested.leads');
    expect(leaked).toContain('nested.token_hash');
  });
});
