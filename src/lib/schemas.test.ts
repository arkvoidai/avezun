import { describe, expect, it } from 'vitest';
import {
  brandJsonSchema,
  clientFormSchema,
  configJsonSchema,
  createOrganisationSchema,
  fieldsJsonSchema,
  forgotPasswordSchema,
  inviteMemberSchema,
  loginFormSchema,
  organisationSettingsSchema,
  resetPasswordSchema,
  sanitizeSlug,
  signupFormSchema,
  type BrandJson,
  type ConfigJson,
} from '@/lib/schemas';

const validBrand: BrandJson = {
  logo_path: '11111111-1111-4111-8111-111111111111/logo.png',
  accent: '#0A84FF',
  background: '#FFFFFF',
  font: 'inter',
  welcome_text: 'Tap to start and enter the prize draw.',
  thank_you_text: 'Thanks for playing. Check the display board for your score.',
};

const baseConfigParts = {
  brand: validBrand,
  lead_form: {
    enabled: true,
    fields: [
      { key: 'name' as const, label: 'Full name', required: true },
      { key: 'email' as const, label: 'Work email', required: true },
    ],
  },
  consent: {
    required: true,
    version: '2026-01',
    purposes: ['prize_draw', 'event_followup'],
    text: 'I agree that my contact details may be used for the event prize draw.',
  },
  schedule: {
    starts_at: '2026-06-01T09:00:00Z',
    ends_at: '2026-06-03T18:00:00Z',
  },
  prizes_text: 'Top 3 scores win a pair of noise-cancelling headphones.',
};

describe('brandJsonSchema', () => {
  it('accepts valid brand configuration', () => {
    const parsed = brandJsonSchema.safeParse(validBrand);
    expect(parsed.success).toBe(true);
  });

  it('rejects traversal paths, scheme URLs, and invalid hex colors', () => {
    expect(
      brandJsonSchema.safeParse({
        ...validBrand,
        logo_path: '../other-org/logo.png',
      }).success,
    ).toBe(false);

    expect(
      brandJsonSchema.safeParse({
        ...validBrand,
        logo_path: 'https://evil.example/logo.png',
      }).success,
    ).toBe(false);

    expect(
      brandJsonSchema.safeParse({
        ...validBrand,
        accent: 'blue',
      }).success,
    ).toBe(false);
  });
});

describe('configJsonSchema', () => {
  it('accepts valid campaign configs for all four game formats', () => {
    const configs: ConfigJson[] = [
      {
        format: 'memory_match',
        game_settings: { pair_count: 6, time_limit_sec: 90, max_attempts: 24 },
        ...baseConfigParts,
      },
      {
        format: 'quiz',
        game_settings: {
          time_per_question_sec: 20,
          questions: [
            {
              prompt: 'What is our flagship launch city?',
              options: ['Berlin', 'Tokyo', 'Austin'],
              correct_index: 1,
            },
          ],
        },
        ...baseConfigParts,
      },
      {
        format: 'reaction_tap',
        game_settings: {
          rounds: 5,
          min_delay_ms: 800,
          max_delay_ms: 2500,
          target_window_ms: 900,
        },
        ...baseConfigParts,
      },
      {
        format: 'catch_and_dodge',
        game_settings: {
          duration_sec: 45,
          spawn_interval_ms: 650,
          hazard_ratio: 0.3,
          speed: 5,
        },
        ...baseConfigParts,
      },
    ];

    for (const config of configs) {
      expect(configJsonSchema.safeParse(config).success).toBe(true);
    }
  });

  it('rejects mismatched format/settings, invalid schedules, and duplicate lead fields', () => {
    expect(
      configJsonSchema.safeParse({
        format: 'quiz',
        game_settings: { pair_count: 6, time_limit_sec: 90 },
        ...baseConfigParts,
      }).success,
    ).toBe(false);

    expect(
      configJsonSchema.safeParse({
        format: 'reaction_tap',
        game_settings: {
          rounds: 5,
          min_delay_ms: 2000,
          max_delay_ms: 1000,
          target_window_ms: 900,
        },
        ...baseConfigParts,
      }).success,
    ).toBe(false);

    expect(
      configJsonSchema.safeParse({
        format: 'memory_match',
        game_settings: { pair_count: 6, time_limit_sec: 90 },
        ...baseConfigParts,
        schedule: {
          starts_at: '2026-06-05T09:00:00Z',
          ends_at: '2026-06-03T18:00:00Z',
        },
      }).success,
    ).toBe(false);

    expect(
      configJsonSchema.safeParse({
        format: 'memory_match',
        game_settings: { pair_count: 6, time_limit_sec: 90 },
        ...baseConfigParts,
        lead_form: {
          enabled: true,
          fields: [
            { key: 'email', label: 'Email 1', required: true },
            { key: 'email', label: 'Email 2', required: false },
          ],
        },
      }).success,
    ).toBe(false);
  });
});

describe('fieldsJsonSchema', () => {
  it('accepts valid partial and complete lead payloads', () => {
    expect(fieldsJsonSchema.safeParse({}).success).toBe(true);
    expect(
      fieldsJsonSchema.safeParse({
        name: '  Ada Lovelace ',
        email: 'ada@example.com',
        phone: '+44 20 7946 0958',
        company: 'Analytical Engines Ltd',
      }).success,
    ).toBe(true);
  });

  it('rejects malformed email, excessive lengths, and unknown extra keys', () => {
    expect(fieldsJsonSchema.safeParse({ email: 'not-an-email' }).success).toBe(
      false,
    );
    expect(fieldsJsonSchema.safeParse({ name: 'a'.repeat(121) }).success).toBe(
      false,
    );
    expect(fieldsJsonSchema.safeParse({ phone: '12' }).success).toBe(false);
    expect(
      fieldsJsonSchema.safeParse({
        email: 'ada@example.com',
        unexpected_field: 'should fail strict mode',
      }).success,
    ).toBe(false);
  });
});

describe('staff auth and workspace form schemas', () => {
  it('enforces minimum 10-character passwords on login, signup, and reset flows', () => {
    const shortLogin = loginFormSchema.safeParse({
      email: 'alex@agency.com',
      password: 'too-short',
    });
    expect(shortLogin.success).toBe(false);

    expect(
      loginFormSchema.safeParse({
        email: 'alex@agency.com',
        password: 'valid-long-password',
      }).success,
    ).toBe(true);

    expect(
      signupFormSchema.safeParse({
        displayName: 'Samira Patel',
        email: 'samira@agency.com',
        password: 'valid-long-password',
      }).success,
    ).toBe(true);

    expect(forgotPasswordSchema.safeParse({ email: 'bad-email' }).success).toBe(
      false,
    );

    const mismatchReset = resetPasswordSchema.safeParse({
      password: 'valid-long-password',
      confirmPassword: 'different-password',
    });
    expect(mismatchReset.success).toBe(false);
  });

  it('sanitises organisation slugs and validates client, invite, and settings schemas', () => {
    expect(sanitizeSlug('  Northstar Live & Events! ')).toBe(
      'northstar-live-events',
    );

    expect(
      createOrganisationSchema.safeParse({
        name: 'Northstar Live',
        slug: 'northstar-live',
      }).success,
    ).toBe(true);

    expect(
      createOrganisationSchema.safeParse({
        name: 'Northstar Live',
        slug: 'Northstar Live!',
      }).success,
    ).toBe(false);

    expect(
      clientFormSchema.safeParse({
        name: 'Apex Mobility',
        brandColor: '#0071E3',
      }).success,
    ).toBe(true);

    expect(
      clientFormSchema.safeParse({
        name: 'Apex Mobility',
        brandColor: 'red',
      }).success,
    ).toBe(false);

    expect(
      inviteMemberSchema.safeParse({
        email: 'teammate@agency.com',
        role: 'operator',
      }).success,
    ).toBe(true);

    expect(organisationSettingsSchema.safeParse({ name: 'A' }).success).toBe(
      false,
    );
  });
});
