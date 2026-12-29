// KEEP IN SYNC WITH SQL AND EDGE FUNCTIONS

import { z } from 'zod';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PHONE_RE = /^[+0-9()\-\s.]{3,32}$/;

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

export type BrandJson = z.infer<typeof brandJsonSchema>;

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
    starts_at: z.iso.datetime({ offset: true }).optional(),
    ends_at: z.iso.datetime({ offset: true }).optional(),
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

export const speedCurveSchema = z.enum(['steady', 'ramp', 'burst', 'intense']);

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
export type GameFormat = ConfigJson['format'];
export type MemoryMatchPair = z.infer<typeof memoryMatchPairSchema>;

export const fieldsJsonSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().max(254).pipe(z.email()).optional(),
    phone: z
      .string()
      .trim()
      .min(3)
      .max(32)
      .regex(PHONE_RE, 'Invalid phone number characters or length')
      .optional(),
    company: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

export type FieldsJson = z.infer<typeof fieldsJsonSchema>;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function generateCampaignSlug(name: string): string {
  const base = sanitizeSlug(name).slice(0, 36).replace(/-+$/g, '') || 'campaign';
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const randomBytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (const byte of randomBytes) {
    suffix += alphabet[byte % alphabet.length];
  }
  return `${base}-${suffix}`;
}

export const createCampaignSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Campaign name must be at least 2 characters.')
    .max(80, 'Campaign name must be 80 characters or fewer.'),
  client_id: z.string().uuid('Choose a client workspace.'),
  format: z.enum(['memory_match', 'quiz', 'reaction_tap', 'catch_and_dodge']),
});

export type CreateCampaignValues = z.infer<typeof createCampaignSchema>;

const passwordSchema = z
  .string()
  .min(10, 'That password is too short. Use at least 10 characters.')
  .max(128, 'Use 128 characters or fewer for your password.');

const emailFieldSchema = z
  .string()
  .trim()
  .min(1, 'Enter your work email address.')
  .max(254, 'Email address is too long.')
  .pipe(z.email('Enter a valid email address.'));

export const loginFormSchema = z.object({
  email: emailFieldSchema,
  password: passwordSchema,
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const signupFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Enter your full name (at least 2 characters).')
    .max(80, 'Name must be 80 characters or fewer.'),
  email: emailFieldSchema,
  password: passwordSchema,
});

export type SignupFormValues = z.infer<typeof signupFormSchema>;

export const forgotPasswordSchema = z.object({
  email: emailFieldSchema,
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Those passwords do not match.',
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const createOrganisationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organisation name must be at least 2 characters.')
    .max(80, 'Organisation name must be 80 characters or fewer.'),
  slug: z
    .string()
    .trim()
    .min(2, 'Choose a URL slug with at least 2 characters.')
    .max(48, 'URL slug must be 48 characters or fewer.')
    .regex(
      SLUG_RE,
      'Use only lowercase letters, numbers, and single hyphens between words.',
    ),
});

export type CreateOrganisationValues = z.infer<typeof createOrganisationSchema>;

export const clientFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Client name must be at least 2 characters.')
    .max(80, 'Client name must be 80 characters or fewer.'),
  brandColor: z
    .string()
    .trim()
    .regex(HEX_COLOR_RE, 'Enter a 6-digit hex colour such as #0071E3.'),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;

export const memberRoleFormSchema = z.enum([
  'owner',
  'admin',
  'editor',
  'operator',
  'viewer',
]);

export const inviteMemberSchema = z.object({
  email: emailFieldSchema,
  role: memberRoleFormSchema,
});

export type InviteMemberValues = z.infer<typeof inviteMemberSchema>;

export const organisationSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organisation name must be at least 2 characters.')
    .max(80, 'Organisation name must be 80 characters or fewer.'),
});

export type OrganisationSettingsValues = z.infer<
  typeof organisationSettingsSchema
>;
