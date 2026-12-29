import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { Tabs, type TabItem } from '@/components/Tabs';
import { useAuth, useCan, useOrg } from '@/features/auth/AuthContext';
import { BrandTabPanel } from '@/features/campaigns/builder/BrandTabPanel';
import { GameTabPanel } from '@/features/campaigns/builder/GameTabPanel';
import { LeadFormTabPanel } from '@/features/campaigns/builder/LeadFormTabPanel';
import {
  PreviewFrame,
  type PreviewWidth,
} from '@/features/campaigns/builder/PreviewFrame';
import { PrizesTabPanel } from '@/features/campaigns/builder/PrizesTabPanel';
import { PublishTabPanel } from '@/features/campaigns/builder/PublishTabPanel';
import { ScheduleTabPanel } from '@/features/campaigns/builder/ScheduleTabPanel';
import {
  CAMPAIGN_STATUS_LABELS,
  CAMPAIGN_STATUS_TONES,
  GAME_FORMAT_LABELS,
} from '@/features/campaigns/campaignFormatLabels';
import {
  normalizeConfigWithDefaults,
  validatePublishReadiness,
} from '@/lib/campaignValidation';
import type { Json, TableRow } from '@/lib/database.types';
import { configJsonSchema, type ConfigJson } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

type CampaignRow = TableRow<'campaigns'>;
type VersionRow = TableRow<'campaign_versions'>;
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function formatTimeHHMM(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function summarizeChanges(
  draft: ConfigJson,
  liveVersion: VersionRow | undefined,
): string[] {
  if (!liveVersion) {
    return [
      `Initial publish as v1 (${GAME_FORMAT_LABELS[draft.format]}).`,
      `Brand accent ${draft.brand.accent} on ${draft.brand.background}.`,
      draft.lead_form.enabled
        ? `Lead capture enabled (${draft.lead_form.fields.length} field(s), consent ${draft.consent.version}).`
        : 'Lead capture disabled.',
    ];
  }

  const parsedLive = configJsonSchema.safeParse(liveVersion.config_json);
  if (!parsedLive.success) {
    return [`Publish updated configuration as v${liveVersion.version_no + 1}.`];
  }

  const prev = parsedLive.data;
  const changes: string[] = [];

  if (prev.format !== draft.format) {
    changes.push(
      `Game format changed from ${GAME_FORMAT_LABELS[prev.format]} to ${GAME_FORMAT_LABELS[draft.format]}.`,
    );
  } else if (
    JSON.stringify(prev.game_settings) !== JSON.stringify(draft.game_settings)
  ) {
    changes.push(
      `${GAME_FORMAT_LABELS[draft.format]} game settings updated.`,
    );
  }

  if (JSON.stringify(prev.brand) !== JSON.stringify(draft.brand)) {
    changes.push('Brand styling, logo, or player copy updated.');
  }
  if (
    JSON.stringify(prev.lead_form) !== JSON.stringify(draft.lead_form) ||
    JSON.stringify(prev.consent) !== JSON.stringify(draft.consent)
  ) {
    changes.push(
      `Lead form or consent notice updated (version ${draft.consent.version}).`,
    );
  }
  if ((prev.prizes_text ?? '') !== (draft.prizes_text ?? '')) {
    changes.push('Prize information updated.');
  }
  if (JSON.stringify(prev.schedule) !== JSON.stringify(draft.schedule)) {
    changes.push('Campaign schedule or per-device play limit updated.');
  }

  if (changes.length === 0) {
    changes.push(
      `No config differences detected; publishing creates v${liveVersion.version_no + 1}.`,
    );
  }
  return changes;
}

export function CampaignBuilderPage() {
  const { id: campaignId = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { organisation } = useOrg();
  const { invokeEdgeFunction } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canUpdate = useCan('campaigns:update');
  const canPublish = useCan('campaigns:publish');
  const orgId = organisation?.id ?? '';

  const [activeTab, setActiveTab] = useState('game');
  const [mobilePane, setMobilePane] = useState<'settings' | 'preview'>(
    'settings',
  );
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>(390);
  const [draftState, setDraftState] = useState<{
    campaignId: string;
    config: ConfigJson;
    consentBaselineText: string;
  } | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAtLabel, setSavedAtLabel] = useState('');
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [rollbackTarget, setRollbackTarget] = useState<VersionRow | null>(null);
  const [previewRefreshCounter, setPreviewRefreshCounter] = useState(0);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const {
    data: campaign,
    isLoading: isCampaignLoading,
    isError: isCampaignError,
  } = useQuery<CampaignRow | null>({
    queryKey: ['campaign-detail', orgId, campaignId],
    enabled: Boolean(orgId && campaignId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId || !campaignId) return null;
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .eq('org_id', orgId)
        .maybeSingle();
      if (error) throw new Error('Could not load campaign.');
      return data;
    },
  });

  const { data: client } = useQuery<TableRow<'clients'> | null>({
    queryKey: ['client-detail', orgId, campaign?.client_id ?? ''],
    enabled: Boolean(orgId && campaign?.client_id && supabase),
    queryFn: async () => {
      if (!supabase || !orgId || !campaign?.client_id) return null;
      const { data } = await supabase
        .from('clients')
        .select('*')
        .eq('id', campaign.client_id)
        .eq('org_id', orgId)
        .maybeSingle();
      return data ?? null;
    },
  });

  const { data: versions = [] } = useQuery<VersionRow[]>({
    queryKey: ['campaign-versions', orgId, campaignId],
    enabled: Boolean(orgId && campaignId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId || !campaignId) return [];
      const { data, error } = await supabase
        .from('campaign_versions')
        .select('*')
        .eq('campaign_id', campaignId)
        .eq('org_id', orgId)
        .order('version_no', { ascending: false });
      if (error) throw new Error('Could not load version history.');
      return data ?? [];
    },
  });

  useEffect(() => {
    if (campaign) {
      document.title = `${campaign.name} — Campaign Builder — Avezun`;
    }
  }, [campaign]);

  const normalizedServerDraft = useMemo(
    () =>
      campaign ? normalizeConfigWithDefaults(campaign.draft_json) : null,
    [campaign],
  );

  const activeDraftState = useMemo(() => {
    if (!campaign || !normalizedServerDraft) return null;
    if (draftState && draftState.campaignId === campaign.id) {
      return draftState;
    }
    return {
      campaignId: campaign.id,
      config: normalizedServerDraft,
      consentBaselineText: normalizedServerDraft.consent.text,
    };
  }, [campaign, normalizedServerDraft, draftState]);

  const draftConfig = activeDraftState?.config ?? null;
  const consentBaselineText = activeDraftState?.consentBaselineText ?? '';

  const previewTokenQuery = useQuery({
    queryKey: ['preview-token', orgId, campaignId],
    enabled: Boolean(campaign?.id && orgId && !isOffline),
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: async () => {
      const res = await invokeEdgeFunction<{
        token: string;
        expires_at: string;
        slug: string;
      }>('preview-token', {
        action: 'issue',
        org_id: orgId,
        campaign_id: campaignId,
      });
      if (res.error || !res.data?.token) {
        throw new Error(res.error ?? 'Could not open preview.');
      }
      return res.data;
    },
  });

  const previewToken = previewTokenQuery.data?.token ?? null;
  const previewExpiresAt = previewTokenQuery.data?.expires_at ?? null;
  const previewError =
    previewTokenQuery.error instanceof Error
      ? previewTokenQuery.error.message
      : null;
  const isIssuingPreview = previewTokenQuery.isFetching;

  const persistDraft = useCallback(
    async (configToSave: ConfigJson): Promise<boolean> => {
      if (!supabase || !orgId || !campaignId || !canUpdate) return false;
      setSaveState('saving');
      const { error } = await supabase
        .from('campaigns')
        .update({ draft_json: configToSave as unknown as Json })
        .eq('id', campaignId)
        .eq('org_id', orgId);

      if (error) {
        setSaveState('error');
        return false;
      }

      setSaveState('saved');
      setSavedAtLabel(formatTimeHHMM(new Date()));
      setIsDirty(false);
      setPreviewRefreshCounter((c) => c + 1);
      void queryClient.invalidateQueries({ queryKey: ['campaigns', orgId] });
      return true;
    },
    [orgId, campaignId, canUpdate, queryClient],
  );

  function handleDraftChange(next: ConfigJson) {
    if (!campaign) return;
    setDraftState({
      campaignId: campaign.id,
      config: next,
      consentBaselineText,
    });
    if (!canUpdate) return;
    setIsDirty(true);
    setSaveState('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void persistDraft(next);
    }, 800);
  }

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const hasUnsavedChanges =
    isDirty || saveState === 'saving' || saveState === 'error';

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const publishMutation = useMutation({
    mutationFn: async (rollbackVersion?: VersionRow) => {
      if (!orgId || !campaignId || !draftConfig) {
        throw new Error('Campaign is not ready to publish.');
      }
      if (isOffline) {
        throw new Error('You are offline. Reconnect before publishing.');
      }

      if (!rollbackVersion && isDirty) {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        const savedOk = await persistDraft(draftConfig);
        if (!savedOk) {
          throw new Error('Could not save draft changes before publishing.');
        }
      }

      const body: Record<string, unknown> = {
        org_id: orgId,
        campaign_id: campaignId,
      };
      if (rollbackVersion) {
        body.rollback_from_version_id = rollbackVersion.id;
      } else {
        body.config_json = draftConfig;
      }

      const res = await invokeEdgeFunction<{
        version_id: string;
        version_no: number;
        published_at: string;
        slug: string;
      }>('publish-campaign', body);

      if (res.error || !res.data) {
        throw new Error(res.error ?? 'Publishing failed.');
      }
      return {
        ...res.data,
        isRollback: Boolean(rollbackVersion),
        rolledBackFromNo: rollbackVersion?.version_no,
      };
    },
    onSuccess: (result) => {
      setPublishDialogOpen(false);
      setRollbackTarget(null);
      if (draftConfig && campaign) {
        setDraftState({
          campaignId: campaign.id,
          config: draftConfig,
          consentBaselineText: draftConfig.consent.text,
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ['campaign-detail', orgId, campaignId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['campaign-versions', orgId, campaignId],
      });
      void queryClient.invalidateQueries({ queryKey: ['campaigns', orgId] });

      const liveUrl = `${window.location.origin}/play/${result.slug}`;
      pushToast({
        tone: 'success',
        title: result.isRollback
          ? `Rolled back as v${result.version_no}`
          : `Published v${result.version_no}`,
        description: `Live at ${liveUrl}`,
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Publish blocked',
        description: err.message,
      });
    },
  });

  const readiness = useMemo(
    () =>
      draftConfig
        ? validatePublishReadiness(draftConfig)
        : { canPublish: false, blockers: [], warnings: [], contrast: null },
    [draftConfig],
  );

  const liveVersion = useMemo(
    () => versions.find((v) => v.id === campaign?.current_version_id),
    [versions, campaign?.current_version_id],
  );

  const changeSummary = useMemo(
    () =>
      draftConfig ? summarizeChanges(draftConfig, liveVersion) : [],
    [draftConfig, liveVersion],
  );

  function handleBackClick() {
    if (hasUnsavedChanges) {
      setLeaveDialogOpen(true);
      return;
    }
    navigate('/app/campaigns');
  }

  if (isCampaignLoading) {
    return (
      <AppShell title="Campaign builder">
        <SoftCard radius="md" padding="md" className="space-y-4">
          <Skeleton height="28px" width="35%" />
          <Skeleton height="220px" />
        </SoftCard>
      </AppShell>
    );
  }

  if (isCampaignError || !campaign || !draftConfig) {
    return (
      <AppShell title="Campaign not found">
        <SoftCard radius="md" padding="md" className="space-y-4">
          <p className="text-[length:var(--text-small)] text-[var(--status-error-fg)]">
            This campaign could not be loaded or belongs to another workspace.
          </p>
          <Link
            to="/app/campaigns"
            className="text-[length:var(--text-small)] font-medium text-[var(--surface-link)] hover:underline"
          >
            Back to campaigns
          </Link>
        </SoftCard>
      </AppShell>
    );
  }

  const tabItems: TabItem[] = [
    {
      value: 'game',
      label: 'Game',
      content: (
        <GameTabPanel
          config={draftConfig}
          orgId={orgId}
          campaignId={campaign.id}
          canEdit={canUpdate}
          onChange={handleDraftChange}
        />
      ),
    },
    {
      value: 'brand',
      label: 'Brand',
      content: (
        <BrandTabPanel
          config={draftConfig}
          orgId={orgId}
          campaignId={campaign.id}
          canEdit={canUpdate}
          onChange={handleDraftChange}
        />
      ),
    },
    {
      value: 'lead_form',
      label: 'Lead form',
      content: (
        <LeadFormTabPanel
          config={draftConfig}
          canEdit={canUpdate}
          consentBaselineText={consentBaselineText}
          onChange={handleDraftChange}
        />
      ),
    },
    {
      value: 'prizes',
      label: 'Prizes',
      content: (
        <PrizesTabPanel
          config={draftConfig}
          canEdit={canUpdate}
          onChange={handleDraftChange}
        />
      ),
    },
    {
      value: 'schedule',
      label: 'Schedule',
      content: (
        <ScheduleTabPanel
          config={draftConfig}
          canEdit={canUpdate}
          onChange={handleDraftChange}
        />
      ),
    },
    {
      value: 'publish',
      label: 'Publish',
      content: (
        <PublishTabPanel
          slug={campaign.slug}
          clientName={client?.name ?? 'Client'}
          status={campaign.status}
          currentVersionId={campaign.current_version_id}
          config={draftConfig}
          readiness={readiness}
          versions={versions}
          isOffline={isOffline}
          canPublish={canPublish}
          isPublishing={publishMutation.isPending}
          onRequestPublish={() => setPublishDialogOpen(true)}
          onRequestRollback={(version) => setRollbackTarget(version)}
        />
      ),
    },
  ];

  return (
    <AppShell
      title={campaign.name}
      subtitle={`${client?.name ?? 'Client workspace'} · /play/${campaign.slug}`}
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <div
            aria-live="polite"
            className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] tabular-nums"
          >
            {saveState === 'saving' ? (
              <span>Saving…</span>
            ) : saveState === 'saved' ? (
              <span>Saved at {savedAtLabel}</span>
            ) : saveState === 'error' ? (
              <span className="inline-flex items-center gap-2 text-[var(--status-error-fg)]">
                Could not save —{' '}
                <button
                  type="button"
                  onClick={() => void persistDraft(draftConfig)}
                  className="underline font-medium cursor-pointer"
                >
                  retry
                </button>
              </span>
            ) : null}
          </div>

          <Badge tone={CAMPAIGN_STATUS_TONES[campaign.status]}>
            {CAMPAIGN_STATUS_LABELS[campaign.status]}
          </Badge>

          <Button size="sm" variant="ghost" onClick={handleBackClick}>
            <ArrowLeft
              aria-hidden="true"
              className="h-4 w-4"
              strokeWidth={1.5}
            />
            Campaigns
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {isOffline ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--status-warning-fg)]/35 bg-[var(--status-warning-bg)] px-4 py-3 text-[length:var(--text-small)] text-[var(--status-warning-fg)]"
          >
            <WifiOff
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              strokeWidth={1.75}
            />
            <span>
              You are offline. Draft edits will stay queued locally, and publishing is disabled until connection returns.
            </span>
          </div>
        ) : null}

        <div className="flex lg:hidden">
          <div
            role="group"
            aria-label="Switch builder view"
            className="inline-flex w-full rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-1"
          >
            <button
              type="button"
              onClick={() => setMobilePane('settings')}
              aria-pressed={mobilePane === 'settings'}
              className={`min-h-[44px] flex-1 rounded-[8px] px-3 text-[length:var(--text-small)] font-medium cursor-pointer transition-colors ${
                mobilePane === 'settings'
                  ? 'bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-sm'
                  : 'text-[var(--surface-fg-muted)]'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('preview')}
              aria-pressed={mobilePane === 'preview'}
              className={`min-h-[44px] flex-1 rounded-[8px] px-3 text-[length:var(--text-small)] font-medium cursor-pointer transition-colors ${
                mobilePane === 'preview'
                  ? 'bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-sm'
                  : 'text-[var(--surface-fg-muted)]'
              }`}
            >
              Preview
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] gap-6 items-start">
          <div
            className={
              mobilePane === 'settings' ? 'block min-w-0' : 'hidden lg:block min-w-0'
            }
          >
            <Tabs
              aria-label="Campaign builder sections"
              value={activeTab}
              onValueChange={setActiveTab}
              items={tabItems}
            />
          </div>

          <div
            className={
              mobilePane === 'preview'
                ? 'block min-w-0'
                : 'hidden lg:block lg:sticky lg:top-6 min-w-0'
            }
          >
            <PreviewFrame
              slug={campaign.slug}
              previewToken={previewToken}
              previewExpiresAt={previewExpiresAt}
              previewError={previewError}
              isIssuingToken={isIssuingPreview}
              refreshCounter={previewRefreshCounter}
              width={previewWidth}
              onWidthChange={setPreviewWidth}
              onRefresh={() =>
                void previewTokenQuery
                  .refetch()
                  .then(() => setPreviewRefreshCounter((c) => c + 1))
              }
            />
          </div>
        </div>
      </div>

      <Dialog
        open={publishDialogOpen}
        onOpenChange={setPublishDialogOpen}
        title={`Publish ${campaign.name}?`}
        description="This creates a new immutable version and updates the live player link."
      >
        <div className="space-y-4">
          <ul className="space-y-1.5 text-[length:var(--text-small)] text-[var(--surface-fg)] list-disc pl-5">
            {changeSummary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => setPublishDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              loading={publishMutation.isPending}
              onClick={() => publishMutation.mutate(undefined)}
            >
              Confirm publish
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(open) => {
          if (!open) setRollbackTarget(null);
        }}
        title={
          rollbackTarget
            ? `Roll back to v${rollbackTarget.version_no}?`
            : 'Roll back version'
        }
        description="Rolling back republishes that snapshot as a brand-new version number. Previous version records are never edited."
      >
        <div className="space-y-4">
          {rollbackTarget ? (
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              Version v{rollbackTarget.version_no} was published on{' '}
              {new Date(rollbackTarget.published_at).toLocaleString()}.
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setRollbackTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={publishMutation.isPending}
              onClick={() => {
                if (rollbackTarget) {
                  publishMutation.mutate(rollbackTarget);
                }
              }}
            >
              Publish rollback version
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        title="Unsaved draft changes"
        description="Your latest edits have not finished saving yet."
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setLeaveDialogOpen(false)}>
            Stay in builder
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setLeaveDialogOpen(false);
              navigate('/app/campaigns');
            }}
          >
            Discard and leave
          </Button>
          <Button
            onClick={async () => {
              const ok = await persistDraft(draftConfig);
              if (ok) {
                setLeaveDialogOpen(false);
                navigate('/app/campaigns');
              }
            }}
          >
            Save and leave
          </Button>
        </div>
      </Dialog>
    </AppShell>
  );
}
