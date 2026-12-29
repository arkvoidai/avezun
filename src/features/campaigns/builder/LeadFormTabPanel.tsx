import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Input } from '@/components/Input';
import { Textarea } from '@/components/Textarea';
import { incrementConsentVersion } from '@/lib/campaignValidation';
import type { ConfigJson } from '@/lib/schemas';

export interface LeadFormTabPanelProps {
  config: ConfigJson;
  canEdit: boolean;
  consentBaselineText: string;
  onChange: (next: ConfigJson) => void;
}

const ALL_LEAD_FIELDS: Array<{
  key: 'name' | 'email' | 'phone' | 'company';
  defaultLabel: string;
}> = [
  { key: 'name', defaultLabel: 'Full name' },
  { key: 'email', defaultLabel: 'Work email' },
  { key: 'phone', defaultLabel: 'Phone number' },
  { key: 'company', defaultLabel: 'Company' },
];

export function LeadFormTabPanel({
  config,
  canEdit,
  consentBaselineText,
  onChange,
}: LeadFormTabPanelProps) {
  const [versionBumpedForEdit, setVersionBumpedForEdit] = useState(false);

  function toggleField(key: 'name' | 'email' | 'phone' | 'company', enabled: boolean) {
    if (!canEdit) return;
    const existing = config.lead_form.fields;
    let nextFields = existing;
    if (enabled && !existing.some((f) => f.key === key)) {
      const def = ALL_LEAD_FIELDS.find((d) => d.key === key);
      nextFields = [
        ...existing,
        {
          key,
          label: def?.defaultLabel ?? key,
          required: key === 'email',
        },
      ];
    } else if (!enabled) {
      nextFields = existing.filter((f) => f.key !== key);
    }

    onChange({
      ...config,
      lead_form: {
        ...config.lead_form,
        fields: nextFields,
      },
    });
  }

  function handleConsentTextChange(nextText: string) {
    if (!canEdit) return;
    let nextVersion = config.consent.version;
    if (
      !versionBumpedForEdit &&
      nextText.trim() !== consentBaselineText.trim()
    ) {
      nextVersion = incrementConsentVersion(config.consent.version);
      setVersionBumpedForEdit(true);
    }

    onChange({
      ...config,
      consent: {
        ...config.consent,
        text: nextText,
        version: nextVersion,
      },
    });
  }

  return (
    <div className="space-y-6">
      <Checkbox
        label="Collect player lead details"
        description="When enabled, players enter contact details before or after playing."
        disabled={!canEdit}
        checked={config.lead_form.enabled}
        onCheckedChange={(checked) =>
          onChange({
            ...config,
            lead_form: {
              ...config.lead_form,
              enabled: checked,
            },
          })
        }
      />

      {config.lead_form.enabled ? (
        <>
          <div className="space-y-3 pt-4 border-t border-[var(--surface-line)]">
            <h3 className="text-base font-semibold text-[var(--surface-fg)]">
              Lead fields
            </h3>
            {config.lead_form.fields.length === 0 ? (
              <p
                role="alert"
                className="text-[length:var(--text-small)] font-medium text-[var(--status-error-fg)]"
              >
                Select at least one lead field to publish with lead capture enabled.
              </p>
            ) : null}

            <div className="space-y-3">
              {ALL_LEAD_FIELDS.map((fieldDef) => {
                const activeField = config.lead_form.fields.find(
                  (f) => f.key === fieldDef.key,
                );
                const isSelected = Boolean(activeField);

                return (
                  <div
                    key={fieldDef.key}
                    className="space-y-2 pb-3 border-b border-[var(--surface-line)] last:border-b-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Checkbox
                        label={fieldDef.defaultLabel}
                        disabled={!canEdit}
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          toggleField(fieldDef.key, checked)
                        }
                      />

                      {isSelected && activeField ? (
                        <Checkbox
                          label="Required"
                          disabled={!canEdit}
                          checked={activeField.required}
                          onCheckedChange={(checked) => {
                            const nextFields = config.lead_form.fields.map((f) =>
                              f.key === fieldDef.key
                                ? { ...f, required: checked }
                                : f,
                            );
                            onChange({
                              ...config,
                              lead_form: {
                                ...config.lead_form,
                                fields: nextFields,
                              },
                            });
                          }}
                        />
                      ) : null}
                    </div>

                    {isSelected && activeField ? (
                      <Input
                        label={`${fieldDef.defaultLabel} label`}
                        maxLength={60}
                        disabled={!canEdit}
                        value={activeField.label}
                        onChange={(event) => {
                          const nextFields = config.lead_form.fields.map((f) =>
                            f.key === fieldDef.key
                              ? { ...f, label: event.target.value }
                              : f,
                          );
                          onChange({
                            ...config,
                            lead_form: {
                              ...config.lead_form,
                              fields: nextFields,
                            },
                          });
                        }}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-[var(--surface-line)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--surface-fg)]">
                Consent block
              </h3>
              <Badge tone="neutral">
                Notice version {config.consent.version}
              </Badge>
            </div>

            <Textarea
              label="Consent notice text"
              rows={3}
              maxLength={1000}
              disabled={!canEdit}
              hint="Editing the notice text automatically increments the consent version number."
              error={
                config.consent.text.trim().length === 0
                  ? 'Consent notice text is required when collecting lead details.'
                  : undefined
              }
              value={config.consent.text}
              onChange={(event) => handleConsentTextChange(event.target.value)}
            />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]">
                    Consent purposes (1–6)
                  </span>
                  <p className="text-[12px] text-[var(--surface-fg-muted)]">
                    Each purpose renders as a separate, unticked checkbox. Marketing consent is never bundled with taking part.
                  </p>
                </div>
                {canEdit && config.consent.purposes.length < 6 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onChange({
                        ...config,
                        consent: {
                          ...config.consent,
                          purposes: [
                            ...config.consent.purposes,
                            'Contact me about this product',
                          ],
                        },
                      })
                    }
                  >
                    <Plus
                      aria-hidden="true"
                      className="h-4 w-4"
                      strokeWidth={1.75}
                    />
                    Add purpose
                  </Button>
                ) : null}
              </div>

              {config.consent.purposes.length === 0 ? (
                <p
                  role="alert"
                  className="text-[length:var(--text-small)] font-medium text-[var(--status-error-fg)]"
                >
                  Add at least one consent purpose when collecting personal details.
                </p>
              ) : null}

              <div className="space-y-2">
                {config.consent.purposes.map((purpose, idx) => (
                  <div
                    key={`purpose-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="checkbox"
                      checked={false}
                      readOnly
                      aria-label={`Unticked preview checkbox for purpose ${idx + 1}`}
                      className="h-4 w-4 rounded border-[var(--surface-line-control)] shrink-0"
                    />
                    <input
                      type="text"
                      aria-label={`Consent purpose ${idx + 1}`}
                      maxLength={80}
                      disabled={!canEdit}
                      value={purpose}
                      onChange={(event) => {
                        const nextPurposes = [...config.consent.purposes];
                        nextPurposes[idx] = event.target.value;
                        onChange({
                          ...config,
                          consent: {
                            ...config.consent,
                            purposes: nextPurposes,
                          },
                        });
                      }}
                      className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] px-3 py-2 text-base text-[var(--surface-fg)]"
                    />
                    {canEdit && config.consent.purposes.length > 1 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove consent purpose ${idx + 1}`}
                        onClick={() => {
                          const nextPurposes = config.consent.purposes.filter(
                            (_, i) => i !== idx,
                          );
                          onChange({
                            ...config,
                            consent: {
                              ...config.consent,
                              purposes: nextPurposes,
                            },
                          });
                        }}
                      >
                        <Trash2
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={1.5}
                        />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] pt-2 border-t border-[var(--surface-line)]">
          Lead capture is off. Players will go straight to the game without submitting personal details.
        </p>
      )}
    </div>
  );
}
