// KEEP IN SYNC WITH src/lib/schemas.ts

import { z } from 'npm:zod@3';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const safeStoragePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(
    (value) =>
      !value.startsWith('/') &&
      !value.includes('..') &&
      !value.includes('\\') &&
      !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value),
    'logo_path must be a relative Storage object key without traversal or scheme',
  );

export const hexColorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR_RE, 'Color must be a 6-digit hex value (#RRGGBB)');

export const brandFontSchema = z.enum(['inter', 'system', 'serif', 'mono']);

export const brandJsonSchema = z
  .object({
    logo_path: safeStoragePathSchema.optional(),
    accent: hexColorSchema,
    background: hexColorSchema,
    font: brandFontSchema,
    welcome_text: z.string().trim().min(1).max(160),
    thank_you_text: z.string().trim().min(1).max(240),
  })
  .strict();

export const leadFieldKeySchema = z.enum(['name', 'email', 'phone', 'company']);

export const leadFormFieldConfigSchema = z
  .object({
    key: leadFieldKeySchema,
    label: z.string().trim().min(1).max(60),
    required: z.boolean(),
  })
  .strict();

export const leadFormConfigSchema = z
  .object({
    enabled: z.boolean(),
    fields: z
      .array(leadFormFieldConfigSchema)
      .max(4)
      .refine(
        (items) => new Set(items.map((item) => item.key)).size === items.length,
        'Duplicate lead form field keys are not allowed',
      ),
  })
  .strict()
  .refine(
    (form) => !form.enabled || form.fields.length > 0,
    'At least one lead form field is required when lead capture is enabled',
  );

export const consentConfigSchema = z
  .object({
    required: z.boolean(),
    version: z.string().trim().min(1).max(32),
    purposes: z.array(z.string().trim().min(1).max(80)).max(6),
    text: z.string().trim().max(1000),
  })
  .strict();

export const scheduleConfigSchema = z
  .object({
    starts_at: z.string().datetime({ offset: true }).optional(),
    ends_at: z.string().datetime({ offset: true }).optional(),
    play_limit_per_device: z.number().int().min(0).max(100).optional(),
  })
  .strict()
  .refine((schedule) => {
    if (!schedule.starts_at || !schedule.ends_at) {
      return true;
    }
    return Date.parse(schedule.ends_at) > Date.parse(schedule.starts_at);
  }, 'ends_at must be later than starts_at');

export const memoryMatchPairSchema = z
  .object({
    id: z.string().trim().min(1).max(40),
    label: z.string().trim().max(40),
    image_path: safeStoragePathSchema.optional(),
  })
  .strict()
  .refine(
    (pair) => pair.label.length > 0 || Boolean(pair.image_path),
    'Each memory pair needs text or an uploaded image',
  );

export const memoryMatchSettingsSchema = z
  .object({
    pair_count: z.number().int().min(2).max(15),
    time_limit_sec: z.number().int().min(15).max(300),
    max_attempts: z.number().int().min(8).max(100).optional(),
    pairs: z.array(memoryMatchPairSchema).max(15).optional(),
  })
  .strict();

export const quizQuestionSchema = z
  .object({
    prompt: z.string().trim().min(1).max(200),
    options: z.array(z.string().trim().min(1).max(120)).min(2).max(4),
    correct_index: z.number().int().min(0).max(3),
  })
  .strict()
  .refine(
    (q) => q.correct_index < q.options.length,
    'correct_index must reference an existing option',
  );

export const quizSettingsSchema = z
  .object({
    questions: z.array(quizQuestionSchema).min(1).max(20),
    time_per_question_sec: z.number().int().min(5).max(120),
    points_per_correct: z.number().int().min(10).max(1000).optional(),
    speed_bonus: z.boolean().optional(),
  })
  .strict();

export const reactionTapSettingsSchema = z
  .object({
    rounds: z.number().int().min(3).max(20),
    min_delay_ms: z.number().int().min(300).max(5000),
    max_delay_ms: z.number().int().min(500).max(8000),
    target_window_ms: z.number().int().min(200).max(3000),
    target_size_px: z.number().int().min(36).max(160).optional(),
    speed_curve: z.enum(['steady', 'ramp', 'burst']).optional(),
  })
  .strict()
  .refine(
    (s) => s.max_delay_ms >= s.min_delay_ms,
    'max_delay_ms must be greater than or equal to min_delay_ms',
  );

export const catchAndDodgeSettingsSchema = z
  .object({
    duration_sec: z.number().int().min(15).max(180),
    spawn_interval_ms: z.number().int().min(250).max(2000),
    hazard_ratio: z.number().min(0).max(0.8),
    speed: z.number().int().min(1).max(10),
    speed_curve: z.enum(['steady', 'ramp', 'intense']).optional(),
    lives: z.number().int().min(1).max(5).optional(),
  })
  .strict();

const sharedConfigShape = {
  brand: brandJsonSchema,
  lead_form: leadFormConfigSchema,
  consent: consentConfigSchema,
  schedule: scheduleConfigSchema,
  prizes_text: z.string().trim().max(1000).optional(),
};

const baseConfigJsonSchema = z.discriminatedUnion('format', [
  z
    .object({
      format: z.literal('memory_match'),
      game_settings: memoryMatchSettingsSchema,
      ...sharedConfigShape,
    })
    .strict(),
  z
    .object({
      format: z.literal('quiz'),
      game_settings: quizSettingsSchema,
      ...sharedConfigShape,
    })
    .strict(),
  z
    .object({
      format: z.literal('reaction_tap'),
      game_settings: reactionTapSettingsSchema,
      ...sharedConfigShape,
    })
    .strict(),
  z
    .object({
      format: z.literal('catch_and_dodge'),
      game_settings: catchAndDodgeSettingsSchema,
      ...sharedConfigShape,
    })
    .strict(),
]);

export const configJsonSchema = baseConfigJsonSchema.superRefine((cfg, ctx) => {
  if (cfg.lead_form.enabled) {
    if (cfg.consent.text.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['consent', 'text'],
        message: 'Consent text is required when collecting lead details',
      });
    }
    if (cfg.consent.purposes.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['consent', 'purposes'],
        message:
          'At least one consent purpose is required when collecting lead details',
      });
    }
  }
});

export type ConfigJson = z.infer<typeof configJsonSchema>;

export const createOrganisationPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organisation name must be at least 2 characters.')
    .max(80, 'Organisation name must be 80 characters or fewer.'),
  slug: z
    .string()
    .transform(sanitizeSlug)
    .refine(
      (value) => value.length >= 2 && value.length <= 48 && SLUG_RE.test(value),
      'Slug must use 2 to 48 lowercase letters, numbers, or hyphens.',
    ),
});

export const memberRoleSchema = z.enum([
  'owner',
  'admin',
  'editor',
  'operator',
  'viewer',
]);

export const inviteCreatePayloadSchema = z.object({
  action: z.literal('create').optional().default('create'),
  org_id: z.string().uuid('Valid organisation ID is required.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid work email address.')
    .max(254),
  role: memberRoleSchema,
});

export const inviteActionPayloadSchema = z.object({
  action: z.enum(['resend', 'revoke']),
  org_id: z.string().uuid('Valid organisation ID is required.'),
  invite_id: z.string().uuid('Valid invite ID is required.'),
});

export const inviteMemberPayloadSchema = z.union([
  inviteCreatePayloadSchema,
  inviteActionPayloadSchema,
]);

export const acceptInvitePayloadSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, 'Invite token is invalid or incomplete.')
    .max(256),
});

export const publishCampaignPayloadSchema = z
  .object({
    org_id: z.string().uuid('Valid organisation ID is required.'),
    campaign_id: z.string().uuid('Valid campaign ID is required.'),
    rollback_from_version_id: z.string().uuid().optional(),
    config_json: z.unknown().optional(),
  })
  .strict();

export const previewTokenIssuePayloadSchema = z
  .object({
    action: z.literal('issue').optional().default('issue'),
    org_id: z.string().uuid('Valid organisation ID is required.'),
    campaign_id: z.string().uuid('Valid campaign ID is required.'),
  })
  .strict();

export const previewTokenResolvePayloadSchema = z
  .object({
    action: z.literal('resolve'),
    slug: z.string().trim().min(1).max(120),
    token: z.string().trim().min(16).max(256),
  })
  .strict();

export const previewTokenPayloadSchema = z.union([
  previewTokenIssuePayloadSchema,
  previewTokenResolvePayloadSchema,
]);

export const sessionStartPayloadSchema = z
  .object({
    slug: z.string().trim().min(1).max(120),
    turnstileToken: z.string().trim().min(1).max(4096),
    deviceId: z.string().trim().min(8).max(128),
  })
  .strict();

export const sessionSubmitPayloadSchema = z
  .object({
    sessionId: z.string().uuid('Valid sessionId is required.'),
    token: z.string().trim().min(16).max(256),
    log: z.array(z.unknown()).min(1).max(500),
    clientDurationMs: z.number().min(0).max(3_600_000),
  })
  .strict();

export const leadSubmitPayloadSchema = z
  .object({
    sessionId: z.string().uuid('Valid sessionId is required.'),
    token: z.string().trim().min(16).max(256),
    fields: z
      .object({
        name: z.string().trim().max(120).optional(),
        email: z.string().trim().max(254).pipe(z.email()).optional(),
        phone: z.string().trim().max(32).optional(),
        company: z.string().trim().max(160).optional(),
      })
      .strict(),
    purposes: z.array(z.string().trim().min(1).max(120)).min(1).max(10),
    noticeVersion: z.string().trim().min(1).max(64),
  })
  .strict();

export const consentWithdrawPayloadSchema = z
  .object({
    receiptId: z.string().trim().min(12).max(64),
    withdrawToken: z.string().trim().min(16).max(256),
  })
  .strict();

export const exportLeadsPayloadSchema = z
  .object({
    orgId: z.string().uuid('Valid orgId is required.'),
    campaignId: z.string().uuid('Valid campaignId is required.'),
    format: z.literal('csv').optional().default('csv'),
    filterPurpose: z.string().trim().optional(),
  })
  .strict();



