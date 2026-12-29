import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Gamepad2, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/Badge';
import { Button, buttonVariants } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { Table, type TableColumn } from '@/components/Table';
import { useCan, useOrg } from '@/features/auth/AuthContext';
import {
  CAMPAIGN_STATUS_LABELS,
  CAMPAIGN_STATUS_TONES,
  GAME_FORMAT_DESCRIPTIONS,
  GAME_FORMAT_LABELS,
} from '@/features/campaigns/campaignFormatLabels';
import {
  buildDefaultConfig,
  normalizeConfigWithDefaults,
} from '@/lib/campaignValidation';
import type { CampaignStatus, Json, TableRow } from '@/lib/database.types';
import {
  createCampaignSchema,
  generateCampaignSlug,
  type CreateCampaignValues,
  type GameFormat,
} from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

type CampaignRow = TableRow<'campaigns'>;
type ClientRow = TableRow<'clients'>;
type StatusFilter = 'all' | CampaignStatus;

function extractBrandAccent(brandJson: Json): string {
  if (
    brandJson &&
    typeof brandJson === 'object' &&
    !Array.isArray(brandJson) &&
    typeof brandJson.accent === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(brandJson.accent)
  ) {
    return brandJson.accent;
  }
  return '#0071E3';
}

function extractFormatFromDraft(draftJson: Json): GameFormat {
  if (
    draftJson &&
    typeof draftJson === 'object' &&
    !Array.isArray(draftJson) &&
    typeof draftJson.format === 'string'
  ) {
    const fmt = draftJson.format;
    if (
      fmt === 'memory_match' ||
      fmt === 'quiz' ||
      fmt === 'reaction_tap' ||
      fmt === 'catch_and_dodge'
    ) {
      return fmt;
    }
  }
  return 'memory_match';
}

export function WorkspaceCampaignsPage() {
  const { organisation } = useOrg();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const canCreate = useCan('campaigns:create');
  const canUpdate = useCan('campaigns:update');
  const canArchive = useCan('campaigns:archive');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Campaigns — Avezun Workspace';
  }, []);

  const orgId = organisation?.id ?? '';

  const { data: clients = [] } = useQuery<ClientRow[]>({
    queryKey: ['clients', orgId],
    enabled: Boolean(orgId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId) return [];
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('org_id', orgId)
        .order('name', { ascending: true });
      if (error) throw new Error('Could not load client workspaces.');
      return data ?? [];
    },
  });

  const {
    data: campaigns = [],
    isLoading,
    isError,
  } = useQuery<CampaignRow[]>({
    queryKey: ['campaigns', orgId],
    enabled: Boolean(orgId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId) return [];
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });
      if (error) throw new Error('Could not load campaigns.');
      return data ?? [];
    },
  });

  const clientMap = useMemo(() => {
    const map = new Map<string, ClientRow>();
    for (const c of clients) {
      map.set(c.id, c);
    }
    return map;
  }, [clients]);

  const activeClients = useMemo(
    () => clients.filter((c) => c.archived_at === null),
    [clients],
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateCampaignValues>({
    resolver: zodResolver(createCampaignSchema),
    shouldFocusError: true,
    defaultValues: {
      name: '',
      client_id: '',
      format: 'memory_match',
    },
  });

  const watchedClientId = useWatch({ control, name: 'client_id' });
  const watchedFormat = useWatch({ control, name: 'format' });

  function openCreateDialog() {
    const firstClientId = activeClients[0]?.id ?? '';
    reset({
      name: '',
      client_id: firstClientId,
      format: 'memory_match',
    });
    setCreateOpen(true);
  }

  const createMutation = useMutation({
    mutationFn: async (values: CreateCampaignValues) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace is unavailable.');
      }
      const chosenClient = clientMap.get(values.client_id);
      const clientAccent = chosenClient
        ? extractBrandAccent(chosenClient.brand_json)
        : '#0071E3';
      const defaultDraft = buildDefaultConfig(values.format, clientAccent);
      const slug = generateCampaignSlug(values.name);

      const { data, error } = await supabase
        .from('campaigns')
        .insert({
          org_id: orgId,
          client_id: values.client_id,
          name: values.name.trim(),
          slug,
          status: 'draft',
          draft_json: defaultDraft as unknown as Json,
        })
        .select('*')
        .single();

      if (error || !data) {
        throw new Error('Could not create campaign. Check your permissions.');
      }
      return data;
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['campaigns', orgId] });
      void queryClient.invalidateQueries({
        queryKey: ['overview-metrics', orgId],
      });
      setCreateOpen(false);
      pushToast({
        tone: 'success',
        title: 'Campaign created',
        description: `${created.name} is ready in the builder.`,
      });
      navigate(`/app/campaigns/${created.id}`);
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Create failed',
        description: err.message,
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (campaign: CampaignRow) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace is unavailable.');
      }
      setBusyId(campaign.id);
      const copyName = `${campaign.name} (Copy)`.slice(0, 80);
      const copySlug = generateCampaignSlug(copyName);
      const clientAccent = extractBrandAccent(
        clientMap.get(campaign.client_id)?.brand_json ?? {},
      );
      const normalizedDraft = normalizeConfigWithDefaults(
        campaign.draft_json,
        clientAccent,
      );

      const { data, error } = await supabase
        .from('campaigns')
        .insert({
          org_id: orgId,
          client_id: campaign.client_id,
          name: copyName,
          slug: copySlug,
          status: 'draft',
          draft_json: normalizedDraft as unknown as Json,
        })
        .select('*')
        .single();

      if (error || !data) {
        throw new Error('Could not duplicate campaign.');
      }
      return data;
    },
    onSuccess: (created) => {
      setBusyId(null);
      void queryClient.invalidateQueries({ queryKey: ['campaigns', orgId] });
      void queryClient.invalidateQueries({
        queryKey: ['overview-metrics', orgId],
      });
      pushToast({
        tone: 'success',
        title: 'Campaign duplicated',
        description: `${created.name} created as a draft.`,
      });
    },
    onError: (err: Error) => {
      setBusyId(null);
      pushToast({
        tone: 'error',
        title: 'Duplicate failed',
        description: err.message,
      });
    },
  });

  const archiveRestoreMutation = useMutation({
    mutationFn: async ({
      campaign,
      archive,
    }: {
      campaign: CampaignRow;
      archive: boolean;
    }) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace is unavailable.');
      }
      setBusyId(campaign.id);
      const nextStatus: CampaignStatus = archive
        ? 'archived'
        : campaign.current_version_id
          ? 'published'
          : 'draft';

      const { error } = await supabase
        .from('campaigns')
        .update({ status: nextStatus })
        .eq('id', campaign.id)
        .eq('org_id', orgId);

      if (error) {
        throw new Error('Could not update campaign status.');
      }
      return { archive, nextStatus };
    },
    onSuccess: ({ archive }) => {
      setBusyId(null);
      void queryClient.invalidateQueries({ queryKey: ['campaigns', orgId] });
      pushToast({
        tone: 'success',
        title: archive ? 'Campaign archived' : 'Campaign restored',
        description: archive
          ? 'Moved to archived campaigns.'
          : 'Campaign restored to active list.',
      });
    },
    onError: (err: Error) => {
      setBusyId(null);
      pushToast({
        tone: 'error',
        title: 'Update failed',
        description: err.message,
      });
    },
  });

  const filteredCampaigns = useMemo(() => {
    const query = search.trim().toLowerCase();
    return campaigns.filter((campaign) => {
      if (statusFilter !== 'all' && campaign.status !== statusFilter) {
        return false;
      }
      if (clientFilter !== 'all' && campaign.client_id !== clientFilter) {
        return false;
      }
      if (
        query &&
        !campaign.name.toLowerCase().includes(query) &&
        !campaign.slug.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [campaigns, statusFilter, clientFilter, search]);

  const clientFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'All clients' },
      ...clients.map((c) => ({
        value: c.id,
        label: c.archived_at ? `${c.name} (Archived)` : c.name,
      })),
    ],
    [clients],
  );

  const columns: TableColumn<CampaignRow>[] = [
    {
      key: 'name',
      header: 'Campaign',
      render: (row) => (
        <div className="min-w-0">
          <Link
            to={`/app/campaigns/${row.id}`}
            className="font-semibold text-[var(--surface-fg)] hover:text-[var(--surface-link)] hover:underline block truncate"
          >
            {row.name}
          </Link>
          <p className="font-mono text-[12px] text-[var(--surface-fg-muted)] truncate">
            /play/{row.slug}
          </p>
        </div>
      ),
    },
    {
      key: 'client',
      header: 'Client',
      render: (row) => {
        const client = clientMap.get(row.client_id);
        const accent = client
          ? extractBrandAccent(client.brand_json)
          : '#0071E3';
        return (
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-full border border-[var(--surface-line)] shrink-0"
              style={{ backgroundColor: accent }}
            />
            <span className="truncate">{client?.name ?? 'Unknown client'}</span>
          </div>
        );
      },
    },
    {
      key: 'format',
      header: 'Format',
      render: (row) => (
        <span className="whitespace-nowrap">
          {GAME_FORMAT_LABELS[extractFormatFromDraft(row.draft_json)]}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge tone={CAMPAIGN_STATUS_TONES[row.status]}>
          {CAMPAIGN_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const isBusy = busyId === row.id;
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <Link
              to={`/app/campaigns/${row.id}`}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              {canUpdate ? 'Edit' : 'View'}
            </Link>
            {canCreate ? (
              <Button
                size="sm"
                variant="ghost"
                loading={isBusy && duplicateMutation.isPending}
                onClick={() => duplicateMutation.mutate(row)}
                aria-label={`Duplicate ${row.name}`}
              >
                <Copy aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
                Duplicate
              </Button>
            ) : null}
            {canArchive ? (
              <Button
                size="sm"
                variant="secondary"
                loading={isBusy && archiveRestoreMutation.isPending}
                onClick={() =>
                  archiveRestoreMutation.mutate({
                    campaign: row,
                    archive: row.status !== 'archived',
                  })
                }
              >
                {row.status === 'archived' ? 'Restore' : 'Archive'}
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <AppShell
      title="Campaigns"
      subtitle="Build, brand, preview, and publish interactive event games."
      actions={
        canCreate ? (
          <Button size="sm" onClick={openCreateDialog}>
            <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            New campaign
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-end lg:justify-between">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-end flex-1">
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="campaign-search" className="sr-only">
                Search campaigns
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--surface-fg-muted)]"
                strokeWidth={1.5}
              />
              <input
                id="campaign-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search campaigns..."
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] pl-10 pr-3.5 py-2 text-base text-[var(--surface-fg)] placeholder:text-[var(--surface-fg-muted)]"
              />
            </div>

            <div className="w-full sm:w-56">
              <Select
                label="Filter by client"
                value={clientFilter}
                onValueChange={setClientFilter}
                options={clientFilterOptions}
              />
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter campaigns by status"
            className="inline-flex flex-wrap rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-1 self-start"
          >
            {(['all', 'draft', 'published', 'archived'] as const).map(
              (option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setStatusFilter(option)}
                  aria-pressed={statusFilter === option}
                  className={`min-h-[36px] rounded-[8px] px-3 text-[length:var(--text-small)] font-medium capitalize cursor-pointer transition-colors whitespace-nowrap ${
                    statusFilter === option
                      ? 'bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-sm'
                      : 'text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)]'
                  }`}
                >
                  {option === 'all' ? 'All' : CAMPAIGN_STATUS_LABELS[option]}
                </button>
              ),
            )}
          </div>
        </div>

        {isError ? (
          <SoftCard radius="md" padding="md">
            <p className="text-[length:var(--text-small)] text-[var(--status-error-fg)]">
              Could not load campaigns. Refresh to try again.
            </p>
          </SoftCard>
        ) : isLoading ? (
          <SoftCard radius="md" padding="md" className="space-y-3">
            <Skeleton height="24px" width="40%" />
            <Skeleton height="44px" />
            <Skeleton height="44px" />
          </SoftCard>
        ) : filteredCampaigns.length === 0 ? (
          <EmptyState
            icon={
              <Gamepad2
                aria-hidden="true"
                className="h-6 w-6"
                strokeWidth={1.5}
              />
            }
            title={
              campaigns.length === 0
                ? 'No campaigns yet'
                : 'No matching campaigns'
            }
            description={
              campaigns.length === 0
                ? activeClients.length === 0
                  ? 'Create a client workspace first, then launch your first interactive game campaign.'
                  : 'Create a campaign to configure your game format, brand styling, consent, and live QR link.'
                : 'Adjust your search query, client filter, or status filter.'
            }
            action={
              campaigns.length === 0 && canCreate ? (
                activeClients.length === 0 ? (
                  <Link
                    to="/app/clients"
                    className={buttonVariants({ variant: 'primary' })}
                  >
                    Create first client
                  </Link>
                ) : (
                  <Button onClick={openCreateDialog}>
                    Create first campaign
                  </Button>
                )
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table
                caption="Event campaigns"
                columns={columns}
                rows={filteredCampaigns}
                getRowKey={(row) => row.id}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:hidden">
              {filteredCampaigns.map((row) => {
                const client = clientMap.get(row.client_id);
                const accent = client
                  ? extractBrandAccent(client.brand_json)
                  : '#0071E3';
                const format = extractFormatFromDraft(row.draft_json);
                const isBusy = busyId === row.id;
                return (
                  <SoftCard
                    key={row.id}
                    radius="md"
                    padding="sm"
                    className="space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/app/campaigns/${row.id}`}
                          className="font-semibold text-[var(--surface-fg)] hover:underline block truncate"
                        >
                          {row.name}
                        </Link>
                        <p className="font-mono text-[12px] text-[var(--surface-fg-muted)] truncate">
                          /play/{row.slug}
                        </p>
                      </div>
                      <Badge tone={CAMPAIGN_STATUS_TONES[row.status]}>
                        {CAMPAIGN_STATUS_LABELS[row.status]}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full border border-[var(--surface-line)] shrink-0"
                          style={{ backgroundColor: accent }}
                        />
                        <span className="truncate">
                          {client?.name ?? 'Client'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{GAME_FORMAT_LABELS[format]}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--surface-line)]">
                      <Link
                        to={`/app/campaigns/${row.id}`}
                        className={buttonVariants({
                          variant: 'primary',
                          size: 'sm',
                          className: 'flex-1',
                        })}
                      >
                        {canUpdate ? 'Open builder' : 'View'}
                      </Link>
                      {canCreate ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={isBusy && duplicateMutation.isPending}
                          onClick={() => duplicateMutation.mutate(row)}
                        >
                          Duplicate
                        </Button>
                      ) : null}
                      {canArchive ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={isBusy && archiveRestoreMutation.isPending}
                          onClick={() =>
                            archiveRestoreMutation.mutate({
                              campaign: row,
                              archive: row.status !== 'archived',
                            })
                          }
                        >
                          {row.status === 'archived' ? 'Restore' : 'Archive'}
                        </Button>
                      ) : null}
                    </div>
                  </SoftCard>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New campaign"
        description="Choose a client workspace and game format to start configuring your draft."
      >
        {activeClients.length === 0 ? (
          <div className="space-y-4">
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              You need at least one active client workspace before creating a
              campaign.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Link
                to="/app/clients"
                className={buttonVariants({ variant: 'primary' })}
              >
                Go to Clients
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((values) => createMutation.mutate(values))}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Campaign name"
              placeholder="Summit Booth Challenge"
              error={errors.name?.message}
              {...register('name')}
            />

            <Select
              label="Client"
              value={watchedClientId}
              onValueChange={(value) =>
                setValue('client_id', value, { shouldValidate: true })
              }
              options={activeClients.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              error={errors.client_id?.message}
            />

            <Select
              label="Game format"
              value={watchedFormat}
              onValueChange={(value) =>
                setValue('format', value as GameFormat, {
                  shouldValidate: true,
                })
              }
              options={(
                [
                  'memory_match',
                  'quiz',
                  'reaction_tap',
                  'catch_and_dodge',
                ] as const
              ).map((fmt) => ({
                value: fmt,
                label: GAME_FORMAT_LABELS[fmt],
              }))}
              error={errors.format?.message}
            />

            {watchedFormat ? (
              <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                {GAME_FORMAT_DESCRIPTIONS[watchedFormat]}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={isSubmitting || createMutation.isPending}
              >
                Create campaign
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </AppShell>
  );
}
