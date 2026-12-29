import { AlertTriangle, ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { Textarea } from '@/components/Textarea';
import {
  BRAND_FONT_OPTIONS,
  getStaffSignedAssetUrl,
  uploadCampaignBrandAsset,
} from '@/features/campaigns/campaignFormatLabels';
import { evaluateBrandContrast } from '@/lib/campaignValidation';
import type { ConfigJson } from '@/lib/schemas';

export interface BrandTabPanelProps {
  config: ConfigJson;
  orgId: string;
  campaignId: string;
  canEdit: boolean;
  onChange: (next: ConfigJson) => void;
}

export function BrandTabPanel({
  config,
  orgId,
  campaignId,
  canEdit,
  onChange,
}: BrandTabPanelProps) {
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoState, setLogoState] = useState<{
    path: string;
    url: string | null;
  } | null>(null);

  const contrast = evaluateBrandContrast(
    config.brand.accent,
    config.brand.background,
  );

  useEffect(() => {
    let active = true;
    const path = config.brand.logo_path;
    if (!path) {
      return;
    }
    void getStaffSignedAssetUrl(path).then((url) => {
      if (active) {
        setLogoState({ path, url });
      }
    });
    return () => {
      active = false;
    };
  }, [config.brand.logo_path]);

  const logoUrl =
    config.brand.logo_path && logoState?.path === config.brand.logo_path
      ? logoState.url
      : null;

  async function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canEdit) return;

    setLogoError(null);
    setUploadingLogo(true);
    try {
      const uploaded = await uploadCampaignBrandAsset({
        orgId,
        campaignId,
        file,
      });
      setLogoState({ path: uploaded.path, url: uploaded.signedUrl });
      onChange({
        ...config,
        brand: {
          ...config.brand,
          logo_path: uploaded.path,
        },
      });
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Could not upload logo.',
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  const normalizedFont = config.brand.font === 'serif' ? 'serif' : 'inter';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <span className="block text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]">
          Brand logo
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Campaign brand logo preview"
              className="h-16 max-w-[160px] rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-white object-contain p-2"
            />
          ) : (
            <div className="flex h-16 w-28 items-center justify-center rounded-[var(--radius-control)] border border-dashed border-[var(--surface-line-control)] text-[12px] text-[var(--surface-fg-muted)]">
              No logo
            </div>
          )}

          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-pill)] border border-[var(--surface-line-control)] bg-[var(--surface-card)] px-4 py-2 text-[length:var(--text-small)] font-medium text-[var(--surface-fg)] cursor-pointer hover:border-[var(--surface-fg)] whitespace-nowrap">
                <ImagePlus
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.5}
                />
                <span>
                  {uploadingLogo
                    ? 'Uploading...'
                    : config.brand.logo_path
                      ? 'Replace logo'
                      : 'Upload logo'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingLogo}
                  onChange={(event) => void handleLogoChange(event)}
                />
              </label>

              {config.brand.logo_path ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const restBrand = { ...config.brand };
                    delete restBrand.logo_path;
                    setLogoState(null);
                    onChange({
                      ...config,
                      brand: restBrand,
                    });
                  }}
                >
                  <Trash2
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.5}
                  />
                  Remove
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
          PNG, JPEG, or WebP up to 1 MB. SVG files are rejected for security.
        </p>
        {logoError ? (
          <p
            role="alert"
            className="text-[length:var(--text-small)] font-medium text-[var(--status-error-fg)]"
          >
            {logoError}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--surface-line)]">
        <div className="space-y-2">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                label="Accent colour"
                placeholder="#0071E3"
                maxLength={7}
                disabled={!canEdit}
                value={config.brand.accent}
                error={
                  !/^#[0-9a-fA-F]{6}$/.test(config.brand.accent)
                    ? 'Enter a 6-digit hex colour (#RRGGBB).'
                    : undefined
                }
                onChange={(event) =>
                  onChange({
                    ...config,
                    brand: {
                      ...config.brand,
                      accent: event.target.value.toUpperCase(),
                    },
                  })
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="builder-accent-swatch"
                className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
              >
                Picker
              </label>
              <input
                id="builder-accent-swatch"
                type="color"
                aria-label="Pick accent colour"
                disabled={!canEdit}
                value={
                  /^#[0-9a-fA-F]{6}$/.test(config.brand.accent)
                    ? config.brand.accent
                    : '#0071E3'
                }
                onChange={(event) =>
                  onChange({
                    ...config,
                    brand: {
                      ...config.brand,
                      accent: event.target.value.toUpperCase(),
                    },
                  })
                }
                className="h-[44px] w-[52px] rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] p-1 cursor-pointer disabled:opacity-55"
              />
            </div>
          </div>
          <p className="text-[12px] text-[var(--surface-fg-muted)] tabular-nums">
            Text on accent contrast: {contrast.accentContrast.toFixed(2)}:1 (
            {contrast.accentMeetsAA ? 'passes 4.5:1' : 'below 4.5:1'})
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                label="Background colour"
                placeholder="#FFFFFF"
                maxLength={7}
                disabled={!canEdit}
                value={config.brand.background}
                error={
                  !/^#[0-9a-fA-F]{6}$/.test(config.brand.background)
                    ? 'Enter a 6-digit hex colour (#RRGGBB).'
                    : undefined
                }
                onChange={(event) =>
                  onChange({
                    ...config,
                    brand: {
                      ...config.brand,
                      background: event.target.value.toUpperCase(),
                    },
                  })
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="builder-background-swatch"
                className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
              >
                Picker
              </label>
              <input
                id="builder-background-swatch"
                type="color"
                aria-label="Pick background colour"
                disabled={!canEdit}
                value={
                  /^#[0-9a-fA-F]{6}$/.test(config.brand.background)
                    ? config.brand.background
                    : '#FFFFFF'
                }
                onChange={(event) =>
                  onChange({
                    ...config,
                    brand: {
                      ...config.brand,
                      background: event.target.value.toUpperCase(),
                    },
                  })
                }
                className="h-[44px] w-[52px] rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] p-1 cursor-pointer disabled:opacity-55"
              />
            </div>
          </div>
          <p className="text-[12px] text-[var(--surface-fg-muted)] tabular-nums">
            Text on background contrast: {contrast.backgroundContrast.toFixed(2)}:1 (
            {contrast.backgroundMeetsAA ? 'passes 4.5:1' : 'below 4.5:1'})
          </p>
        </div>
      </div>

      {!contrast.passes ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-[var(--status-warning-fg)]/35 bg-[var(--status-warning-bg)] p-3.5 text-[length:var(--text-small)] text-[var(--status-warning-fg)]"
        >
          <AlertTriangle
            aria-hidden="true"
            className="h-4 w-4 mt-0.5 shrink-0"
            strokeWidth={1.75}
          />
          <div>
            <p className="font-semibold">Low colour contrast warning</p>
            <p>
              Text on your chosen accent or background falls below WCAG 4.5:1.
              Choose a darker or lighter shade before publishing.
            </p>
          </div>
        </div>
      ) : null}

      <div className="space-y-4 pt-4 border-t border-[var(--surface-line)]">
        <Select
          label="Stage font"
          disabled={!canEdit}
          value={normalizedFont}
          onValueChange={(value) =>
            onChange({
              ...config,
              brand: {
                ...config.brand,
                font: value as 'inter' | 'serif',
              },
            })
          }
          options={BRAND_FONT_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
        />

        <Input
          label="Welcome text"
          maxLength={160}
          disabled={!canEdit}
          hint={`${config.brand.welcome_text.length}/160 characters`}
          error={
            config.brand.welcome_text.trim().length === 0
              ? 'Enter welcome text for players.'
              : undefined
          }
          value={config.brand.welcome_text}
          onChange={(event) =>
            onChange({
              ...config,
              brand: {
                ...config.brand,
                welcome_text: event.target.value,
              },
            })
          }
        />

        <Textarea
          label="Thank-you text"
          rows={3}
          maxLength={240}
          disabled={!canEdit}
          hint={`${config.brand.thank_you_text.length}/240 characters`}
          error={
            config.brand.thank_you_text.trim().length === 0
              ? 'Enter thank-you text shown after playing.'
              : undefined
          }
          value={config.brand.thank_you_text}
          onChange={(event) =>
            onChange({
              ...config,
              brand: {
                ...config.brand,
                thank_you_text: event.target.value,
              },
            })
          }
        />
      </div>
    </div>
  );
}
