import type { BadgeTone } from '@/components/Badge';
import { detectImageSignature } from '@/lib/campaignValidation';
import type { CampaignStatus } from '@/lib/database.types';
import type { GameFormat } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

export const GAME_FORMAT_LABELS: Record<GameFormat, string> = {
  memory_match: 'Memory match',
  quiz: 'Quiz',
  reaction_tap: 'Reaction tap',
  catch_and_dodge: 'Catch and dodge',
};

export const GAME_FORMAT_DESCRIPTIONS: Record<GameFormat, string> = {
  memory_match: 'Flip matching brand cards against the clock (4–20 cards).',
  quiz: 'Timed multiple-choice trivia with instant scoring (2–15 questions).',
  reaction_tap: 'Tap targets as fast as possible across rounds (5–20 rounds).',
  catch_and_dodge: 'Collect brand items and avoid hazards (20–90 seconds).',
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

export const CAMPAIGN_STATUS_TONES: Record<CampaignStatus, BadgeTone> = {
  draft: 'info',
  published: 'success',
  archived: 'warning',
};

export const BRAND_FONT_OPTIONS = [
  {
    value: 'inter',
    label: 'Modern Sans (Inter / SF Pro)',
  },
  {
    value: 'serif',
    label: 'Editorial Serif (Charter / Georgia)',
  },
] as const;

export function getFontFamilyCss(font: string): string {
  switch (font) {
    case 'serif':
      return "Georgia, Cambria, 'Times New Roman', Times, serif";
    case 'mono':
      return "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
    default:
      return 'var(--font-sans)';
  }
}

export async function uploadCampaignBrandAsset(params: {
  orgId: string;
  campaignId: string;
  file: File;
}): Promise<{ path: string; signedUrl: string }> {
  const { orgId, campaignId, file } = params;
  if (!supabase) {
    throw new Error('Storage is unavailable until Supabase is configured.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sig = detectImageSignature(bytes);
  if (!sig.valid) {
    throw new Error(sig.error);
  }

  const leafId =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const objectPath = `${orgId}/${campaignId}/${leafId}.${sig.ext}`;

  const { error: uploadError } = await supabase.storage
    .from('brand-assets')
    .upload(objectPath, bytes, {
      contentType: sig.mime,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error('Could not upload image. Check your permissions and file size.');
  }

  const { data: signed, error: signError } = await supabase.storage
    .from('brand-assets')
    .createSignedUrl(objectPath, 3600);

  if (signError || !signed?.signedUrl) {
    throw new Error('Image uploaded, but a preview link could not be generated.');
  }

  return {
    path: objectPath,
    signedUrl: signed.signedUrl,
  };
}

export async function getStaffSignedAssetUrl(
  path: string | undefined,
): Promise<string | null> {
  if (!path || !supabase) return null;

  // Already published asset path ({slug}/assets/...)
  if (!path.includes('/') || path.split('/').length === 3) {
    const first = path.split('/')[0] ?? '';
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        first,
      );
    if (!isUuid) {
      const { data } = supabase.storage
        .from('published-assets')
        .getPublicUrl(path);
      return data.publicUrl;
    }
  }

  const { data, error } = await supabase.storage
    .from('brand-assets')
    .createSignedUrl(path, 3600);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}
