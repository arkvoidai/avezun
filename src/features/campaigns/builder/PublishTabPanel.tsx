import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/Badge';
import { Button, buttonVariants } from '@/components/Button';
import { GAME_FORMAT_LABELS } from '@/features/campaigns/campaignFormatLabels';
import { QrCodeSvg } from '@/features/campaigns/QrCodeSvg';
import type { PublishReadinessReport } from '@/lib/campaignValidation';
import type { CampaignStatus, TableRow } from '@/lib/database.types';
import type { ConfigJson } from '@/lib/schemas';

type VersionRow = TableRow<'campaign_versions'>;

export interface PublishTabPanelProps {
  slug: string;
  clientName: string;
  status: CampaignStatus;
  currentVersionId: string | null;
  config: ConfigJson;
  readiness: PublishReadinessReport;
  versions: VersionRow[];
  isOffline: boolean;
  canPublish: boolean;
  isPublishing: boolean;
  onRequestPublish: () => void;
  onRequestRollback: (version: VersionRow) => void;
}

export function PublishTabPanel({
  slug,
  clientName,
  status,
  currentVersionId,
  config,
  readiness,
  versions,
  isOffline,
  canPublish,
  isPublishing,
  onRequestPublish,
  onRequestRollback,
}: PublishTabPanelProps) {
  const [copied, setCopied] = useState(false);

  const playerPath = `/play/${slug}`;
  const playerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${playerPath}`
      : playerPath;

  const latestVersionNo = versions[0]?.version_no ?? 0;
  const nextVersionNo = latestVersionNo + 1;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(playerUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-base font-semibold text-[var(--surface-fg)]">
          Pre-publish checklist
        </h3>

        {readiness.blockers.length === 0 ? (
          <div className="flex items-center gap-2 text-[length:var(--text-small)] text-[var(--status-success-fg)] font-medium">
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              strokeWidth={1.75}
            />
            <span>All required checks pass. Ready to publish.</span>
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Blocking publish checks">
            {readiness.blockers.map((blocker) => (
              <li
                key={blocker}
                className="flex items-start gap-2 text-[length:var(--text-small)] text-[var(--status-error-fg)]"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="h-4 w-4 mt-0.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>{blocker}</span>
              </li>
            ))}
          </ul>
        )}

        {readiness.warnings.length > 0 ? (
          <ul className="space-y-1.5 pt-1" aria-label="Non-blocking warnings">
            {readiness.warnings.map((warning) => (
              <li
                key={warning}
                className="flex items-start gap-2 text-[length:var(--text-small)] text-[var(--status-warning-fg)]"
              >
                <AlertTriangle
                  aria-hidden="true"
                  className="h-4 w-4 mt-0.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>{warning} (non-blocking)</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[length:var(--text-small)] font-semibold text-[var(--surface-fg)]">
            Going live summary
          </span>
          <Badge tone="accent">Version v{nextVersionNo}</Badge>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[length:var(--text-small)]">
          <div>
            <dt className="text-[var(--surface-fg-muted)]">Client</dt>
            <dd className="font-medium text-[var(--surface-fg)]">
              {clientName}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--surface-fg-muted)]">Game format</dt>
            <dd className="font-medium text-[var(--surface-fg)]">
              {GAME_FORMAT_LABELS[config.format]}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--surface-fg-muted)]">Lead capture</dt>
            <dd className="font-medium text-[var(--surface-fg)]">
              {config.lead_form.enabled
                ? `${config.lead_form.fields.length} field(s), consent ${config.consent.version}`
                : 'Disabled'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--surface-fg-muted)]">Contrast</dt>
            <dd className="font-medium text-[var(--surface-fg)] tabular-nums">
              {readiness.contrast
                ? `Accent ${readiness.contrast.accentContrast.toFixed(1)}:1 · Bg ${readiness.contrast.backgroundContrast.toFixed(1)}:1`
                : 'Pending'}
            </dd>
          </div>
        </dl>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <Button
            disabled={
              !canPublish ||
              !readiness.canPublish ||
              isOffline ||
              status === 'archived'
            }
            loading={isPublishing}
            onClick={onRequestPublish}
          >
            {status === 'published'
              ? `Publish v${nextVersionNo}`
              : 'Publish campaign'}
          </Button>
          {!canPublish ? (
            <span className="text-[12px] text-[var(--surface-fg-muted)]">
              Only owners, admins, and editors can publish.
            </span>
          ) : status === 'archived' ? (
            <span className="text-[12px] text-[var(--surface-fg-muted)]">
              Restore this campaign before publishing.
            </span>
          ) : isOffline ? (
            <span className="text-[12px] text-[var(--status-error-fg)]">
              Reconnect to the internet to publish.
            </span>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-[var(--surface-line)]">
        <h3 className="text-base font-semibold text-[var(--surface-fg)]">
          Player link & QR code
        </h3>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <QrCodeSvg
            value={playerUrl}
            size={152}
            label={`QR code linking to player page ${playerUrl}`}
          />

          <div className="flex-1 min-w-0 space-y-3 w-full">
            <div>
              <span className="block text-[12px] text-[var(--surface-fg-muted)] mb-1">
                Public player URL
              </span>
              <code className="block w-full truncate rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] px-3 py-2 text-[13px] font-mono text-[var(--surface-fg)]">
                {playerUrl}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={handleCopyLink}>
                {copied ? (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                ) : (
                  <Copy
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.5}
                  />
                )}
                {copied ? 'Copied' : 'Copy link'}
              </Button>

              {status === 'published' ? (
                <a
                  href={playerPath}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <ExternalLink
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.5}
                  />
                  Open live page
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-[var(--surface-line)]">
        <h3 className="text-base font-semibold text-[var(--surface-fg)]">
          Version history
        </h3>

        {versions.length === 0 ? (
          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            No published versions yet. Your first publish creates v1.
          </p>
        ) : (
          <ol className="space-y-3" aria-label="Published version timeline">
            {versions.map((version) => {
              const isLive = version.id === currentVersionId;
              return (
                <li
                  key={version.id}
                  className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--surface-line)] last:border-b-0"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isLive ? 'success' : 'neutral'}>
                        v{version.version_no}
                        {isLive ? ' · Live' : ''}
                      </Badge>
                      <span className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] tabular-nums">
                        {new Date(version.published_at).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {!isLive && canPublish && status !== 'archived' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isOffline || isPublishing}
                      onClick={() => onRequestRollback(version)}
                    >
                      <RotateCcw
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                        strokeWidth={1.5}
                      />
                      Roll back
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
