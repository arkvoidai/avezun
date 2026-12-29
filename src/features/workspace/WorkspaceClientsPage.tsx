import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useToast } from '@/app/providers/ToastContext';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Input } from '@/components/Input';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { Table, type TableColumn } from '@/components/Table';
import { useCan, useOrg } from '@/features/auth/AuthContext';
import type { Json, TableRow } from '@/lib/database.types';
import { clientFormSchema, type ClientFormValues } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

type ClientRow = TableRow<'clients'>;
type FilterStatus = 'active' | 'archived' | 'all';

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

export function WorkspaceClientsPage() {
  const { organisation } = useOrg();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canCreate = useCan('clients:create');
  const canUpdate = useCan('clients:update');
  const canArchive = useCan('clients:archive');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterStatus>('active');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRow | null>(null);
  const [pendingArchiveId, setPendingArchiveId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Clients — Avezun Workspace';
  }, []);

  const orgId = organisation?.id ?? '';

  const {
    data: clients = [],
    isLoading,
    isError,
  } = useQuery<ClientRow[]>({
    queryKey: ['clients', orgId],
    enabled: Boolean(orgId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId) return [];
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });

      if (error) throw new Error('Could not load client workspaces.');
      return data ?? [];
    },
  });

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    shouldFocusError: true,
    defaultValues: {
      name: '',
      brandColor: '#0071E3',
    },
  });

  const watchedColor = useWatch({ control, name: 'brandColor' });

  function openCreateDialog() {
    setEditingClient(null);
    reset({ name: '', brandColor: '#0071E3' });
    setDialogOpen(true);
  }

  function openEditDialog(client: ClientRow) {
    setEditingClient(client);
    reset({
      name: client.name,
      brandColor: extractBrandAccent(client.brand_json),
    });
    setDialogOpen(true);
  }

  const saveClientMutation = useMutation({
    mutationFn: async (values: ClientFormValues) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace client is unavailable.');
      }

      if (editingClient) {
        const currentBrand =
          editingClient.brand_json &&
          typeof editingClient.brand_json === 'object' &&
          !Array.isArray(editingClient.brand_json)
            ? editingClient.brand_json
            : {};

        const { error } = await supabase
          .from('clients')
          .update({
            name: values.name.trim(),
            brand_json: {
              ...currentBrand,
              accent: values.brandColor.toUpperCase(),
            },
          })
          .eq('id', editingClient.id)
          .eq('org_id', orgId);

        if (error) {
          throw new Error('You do not have permission to edit this client.');
        }
        return 'updated';
      }

      const { error } = await supabase.from('clients').insert({
        org_id: orgId,
        name: values.name.trim(),
        brand_json: {
          accent: values.brandColor.toUpperCase(),
        },
      });

      if (error) {
        throw new Error('You do not have permission to create clients.');
      }
      return 'created';
    },
    onSuccess: (mode) => {
      void queryClient.invalidateQueries({ queryKey: ['clients', orgId] });
      void queryClient.invalidateQueries({
        queryKey: ['overview-metrics', orgId],
      });
      setDialogOpen(false);
      pushToast({
        tone: 'success',
        title: mode === 'created' ? 'Client created' : 'Client updated',
        description:
          mode === 'created'
            ? 'The client workspace is ready.'
            : 'Brand colour and name saved.',
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Save failed',
        description: err.message,
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async ({
      client,
      archive,
    }: {
      client: ClientRow;
      archive: boolean;
    }) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace client is unavailable.');
      }
      setPendingArchiveId(client.id);
      const { error } = await supabase
        .from('clients')
        .update({ archived_at: archive ? new Date().toISOString() : null })
        .eq('id', client.id)
        .eq('org_id', orgId);

      if (error) {
        throw new Error('Could not update archive status.');
      }
      return archive;
    },
    onSuccess: (archived) => {
      setPendingArchiveId(null);
      void queryClient.invalidateQueries({ queryKey: ['clients', orgId] });
      void queryClient.invalidateQueries({
        queryKey: ['overview-metrics', orgId],
      });
      pushToast({
        tone: 'success',
        title: archived ? 'Client archived' : 'Client restored',
        description: archived
          ? 'The client was moved to archived workspaces.'
          : 'The client workspace is active again.',
      });
    },
    onError: (err: Error) => {
      setPendingArchiveId(null);
      pushToast({
        tone: 'error',
        title: 'Update failed',
        description: err.message,
      });
    },
  });

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();
    return clients.filter((client) => {
      if (filter === 'active' && client.archived_at !== null) return false;
      if (filter === 'archived' && client.archived_at === null) return false;
      if (query && !client.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [clients, filter, search]);

  const columns: TableColumn<ClientRow>[] = [
    {
      key: 'name',
      header: 'Client',
      render: (row) => {
        const accent = extractBrandAccent(row.brand_json);
        return (
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-full border border-[var(--surface-line)] shrink-0"
              style={{ backgroundColor: accent }}
            />
            <span className="font-medium truncate">{row.name}</span>
          </div>
        );
      },
    },
    {
      key: 'brandColor',
      header: 'Brand colour',
      render: (row) => (
        <span className="font-mono text-[13px] uppercase">
          {extractBrandAccent(row.brand_json)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge tone={row.archived_at ? 'warning' : 'success'}>
          {row.archived_at ? 'Archived' : 'Active'}
        </Badge>
      ),
    },
    ...(canUpdate || canArchive
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (row: ClientRow) => {
              const isBusy = pendingArchiveId === row.id;
              return (
                <div className="inline-flex items-center justify-end gap-2">
                  {canUpdate ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditDialog(row)}
                    >
                      Edit
                    </Button>
                  ) : null}
                  {canArchive ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={isBusy}
                      onClick={() =>
                        archiveMutation.mutate({
                          client: row,
                          archive: row.archived_at === null,
                        })
                      }
                    >
                      {row.archived_at ? 'Restore' : 'Archive'}
                    </Button>
                  ) : null}
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <AppShell
      title="Clients"
      subtitle="Create and brand client workspaces for multi-brand event campaigns."
      actions={
        canCreate ? (
          <Button size="sm" onClick={openCreateDialog}>
            <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            New client
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="client-search" className="sr-only">
              Search clients
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--surface-fg-muted)]"
              strokeWidth={1.5}
            />
            <input
              id="client-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search clients..."
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] pl-10 pr-3.5 py-2 text-base text-[var(--surface-fg)] placeholder:text-[var(--surface-fg-muted)]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter clients by status"
            className="inline-flex rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-1 self-start"
          >
            {(['active', 'archived', 'all'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                aria-pressed={filter === option}
                className={`min-h-[36px] rounded-[8px] px-3 text-[length:var(--text-small)] font-medium capitalize cursor-pointer transition-colors ${
                  filter === option
                    ? 'bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-sm'
                    : 'text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {isError ? (
          <SoftCard radius="md" padding="md">
            <p className="text-[length:var(--text-small)] text-[var(--status-error-fg)]">
              Could not load clients. Refresh to try again.
            </p>
          </SoftCard>
        ) : isLoading ? (
          <SoftCard radius="md" padding="md" className="space-y-3">
            <Skeleton height="24px" width="40%" />
            <Skeleton height="44px" />
            <Skeleton height="44px" />
          </SoftCard>
        ) : filteredClients.length === 0 ? (
          <EmptyState
            icon={
              <Briefcase
                aria-hidden="true"
                className="h-6 w-6"
                strokeWidth={1.5}
              />
            }
            title={
              clients.length === 0
                ? 'No client workspaces yet'
                : 'No matching clients'
            }
            description={
              clients.length === 0
                ? 'Create a client to organise branded event campaigns and colour presets.'
                : 'Adjust your search query or status filter.'
            }
            action={
              clients.length === 0 && canCreate ? (
                <Button onClick={openCreateDialog}>Add first client</Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table
                caption="Client workspaces"
                columns={columns}
                rows={filteredClients}
                getRowKey={(row) => row.id}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:hidden">
              {filteredClients.map((row) => {
                const accent = extractBrandAccent(row.brand_json);
                const isBusy = pendingArchiveId === row.id;
                return (
                  <SoftCard
                    key={row.id}
                    radius="md"
                    padding="sm"
                    className="space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 rounded-full border border-[var(--surface-line)] shrink-0"
                          style={{ backgroundColor: accent }}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{row.name}</p>
                          <p className="font-mono text-[12px] text-[var(--surface-fg-muted)] uppercase">
                            {accent}
                          </p>
                        </div>
                      </div>
                      <Badge tone={row.archived_at ? 'warning' : 'success'}>
                        {row.archived_at ? 'Archived' : 'Active'}
                      </Badge>
                    </div>

                    {canUpdate || canArchive ? (
                      <div className="flex items-center gap-2 pt-2 border-t border-[var(--surface-line)]">
                        {canUpdate ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="flex-1"
                            onClick={() => openEditDialog(row)}
                          >
                            Edit
                          </Button>
                        ) : null}
                        {canArchive ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="flex-1"
                            loading={isBusy}
                            onClick={() =>
                              archiveMutation.mutate({
                                client: row,
                                archive: row.archived_at === null,
                              })
                            }
                          >
                            {row.archived_at ? 'Restore' : 'Archive'}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </SoftCard>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editingClient ? 'Edit client' : 'New client'}
        description="Set the client display name and primary brand accent colour."
      >
        <form
          onSubmit={handleSubmit((values) => saveClientMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          <Input
            label="Client name"
            placeholder="Apex Mobility"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                label="Brand colour"
                placeholder="#0071E3"
                error={errors.brandColor?.message}
                {...register('brandColor')}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="brand-color-swatch"
                className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]"
              >
                Swatch
              </label>
              <input
                id="brand-color-swatch"
                type="color"
                aria-label="Pick brand colour"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(watchedColor)
                    ? watchedColor
                    : '#0071E3'
                }
                onChange={(event) =>
                  setValue('brandColor', event.target.value.toUpperCase(), {
                    shouldValidate: true,
                  })
                }
                className="h-[44px] w-[52px] rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] p-1 cursor-pointer"
              />
            </div>
          </div>

          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            Logo upload to private brand storage arrives in the campaign builder
            milestone.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={isSubmitting || saveClientMutation.isPending}
            >
              {editingClient ? 'Save changes' : 'Create client'}
            </Button>
          </div>
        </form>
      </Dialog>
    </AppShell>
  );
}
