import { useQuery } from '@tanstack/react-query';
import { Briefcase, Gamepad2 } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/Badge';
import { buttonVariants } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { useCan, useOrg, useRole } from '@/features/auth/AuthContext';
import { ROLE_LABELS } from '@/features/auth/permissions';
import type { TableRow } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

interface OverviewMetrics {
  activeClientsCount: number;
  campaignsCount: number;
  entitlement: TableRow<'entitlements'> | null;
}

export function WorkspaceOverviewPage() {
  const { organisation } = useOrg();
  const role = useRole();
  const canReadBilling = useCan('billing:read');
  const canCreateClient = useCan('clients:create');

  useEffect(() => {
    document.title = 'Overview — Avezun Workspace';
  }, []);

  const orgId = organisation?.id ?? '';

  const { data, isLoading } = useQuery<OverviewMetrics>({
    queryKey: ['overview-metrics', orgId, canReadBilling],
    enabled: Boolean(orgId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId) {
        return { activeClientsCount: 0, campaignsCount: 0, entitlement: null };
      }

      const [clientsRes, campaignsRes, entitlementRes] = await Promise.all([
        supabase
          .from('clients')
          .select('id', { count: 'exact', head: true })
          .eq('org_id', orgId)
          .is('archived_at', null),
        supabase
          .from('campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('org_id', orgId),
        canReadBilling
          ? supabase
              .from('entitlements')
              .select('*')
              .eq('org_id', orgId)
              .order('valid_to', { ascending: false })
              .limit(1)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      return {
        activeClientsCount: clientsRes.count ?? 0,
        campaignsCount: campaignsRes.count ?? 0,
        entitlement: entitlementRes.data ?? null,
      };
    },
  });

  const planLabel = organisation?.plan_key ?? 'none';
  const playsUsed = data?.entitlement?.plays_used ?? 0;
  const playsIncluded = data?.entitlement?.plays_included ?? 0;
  const clientsIncluded = data?.entitlement?.clients_included ?? 0;
  const campaignsIncluded = data?.entitlement?.campaigns_included ?? 0;

  return (
    <AppShell
      title={`Welcome back${organisation ? `, ${organisation.name}` : ''}`}
      subtitle="Review workspace capacity, active clients, and event campaign readiness."
      actions={
        canCreateClient ? (
          <Link
            to="/app/clients"
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            Manage clients
          </Link>
        ) : null
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
          <SoftCard
            radius="md"
            padding="md"
            className="lg:col-span-2 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <Eyebrow>Plan</Eyebrow>
              {role ? (
                <Badge tone={role === 'owner' ? 'accent' : 'neutral'}>
                  {ROLE_LABELS[role]}
                </Badge>
              ) : null}
            </div>
            {isLoading ? (
              <Skeleton height="28px" width="55%" />
            ) : (
              <p className="text-[22px] font-semibold tracking-tight capitalize">
                {planLabel === 'none' ? 'Starter setup (no plan)' : planLabel}
              </p>
            )}
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] tabular-nums">
              {canReadBilling
                ? `${playsUsed.toLocaleString()} / ${playsIncluded.toLocaleString()} plays used`
                : 'Plan quotas are visible to owners and admins.'}
            </p>
          </SoftCard>

          <SoftCard
            radius="md"
            padding="md"
            className="lg:col-span-2 space-y-2"
          >
            <Eyebrow>Client Workspaces</Eyebrow>
            {isLoading ? (
              <Skeleton height="28px" width="45%" />
            ) : (
              <p className="text-[22px] font-semibold tracking-tight tabular-nums">
                {data?.activeClientsCount ?? 0} active
              </p>
            )}
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] tabular-nums">
              {canReadBilling
                ? `Quota: ${clientsIncluded} client workspaces included.`
                : 'Isolate brand styling per client.'}
            </p>
          </SoftCard>

          <SoftCard
            radius="md"
            padding="md"
            className="lg:col-span-2 space-y-2"
          >
            <Eyebrow>Campaigns</Eyebrow>
            {isLoading ? (
              <Skeleton height="28px" width="45%" />
            ) : (
              <p className="text-[22px] font-semibold tracking-tight tabular-nums">
                {data?.campaignsCount ?? 0} total
              </p>
            )}
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)] tabular-nums">
              {canReadBilling
                ? `Quota: ${campaignsIncluded} campaigns included.`
                : 'Build and publish QR event games.'}
            </p>
          </SoftCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {!isLoading && (data?.activeClientsCount ?? 0) === 0 ? (
            <EmptyState
              icon={
                <Briefcase
                  aria-hidden="true"
                  className="h-6 w-6"
                  strokeWidth={1.5}
                />
              }
              title="No clients yet"
              description="Create a client workspace to store brand colours and organise event campaigns."
              action={
                canCreateClient ? (
                  <Link
                    to="/app/clients"
                    className={buttonVariants({ variant: 'primary' })}
                  >
                    Add first client
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <SoftCard radius="md" padding="md" className="space-y-3">
              <Eyebrow>Clients</Eyebrow>
              <p className="text-[18px] font-semibold tracking-tight tabular-nums">
                {data?.activeClientsCount ?? 0} client workspace
                {data?.activeClientsCount === 1 ? '' : 's'} ready
              </p>
              <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                Search, edit brand colours, or archive inactive brands in
                Clients.
              </p>
              <div>
                <Link
                  to="/app/clients"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'sm',
                  })}
                >
                  Open clients
                </Link>
              </div>
            </SoftCard>
          )}

          {(data?.campaignsCount ?? 0) === 0 ? (
            <EmptyState
              icon={
                <Gamepad2
                  aria-hidden="true"
                  className="h-6 w-6"
                  strokeWidth={1.5}
                />
              }
              title="No campaigns yet"
              description="Create your first interactive event game, brand it, and publish a QR link."
              action={
                <Link
                  to="/app/campaigns"
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  Open campaigns
                </Link>
              }
            />
          ) : (
            <SoftCard radius="md" padding="md" className="space-y-3">
              <Eyebrow>Campaigns</Eyebrow>
              <p className="text-[18px] font-semibold tracking-tight tabular-nums">
                {data?.campaignsCount ?? 0} campaign
                {data?.campaignsCount === 1 ? '' : 's'} configured
              </p>
              <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                Open the campaign builder to edit games, preview on mobile, and
                publish versions.
              </p>
              <div>
                <Link
                  to="/app/campaigns"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'sm',
                  })}
                >
                  Open campaigns
                </Link>
              </div>
            </SoftCard>
          )}
        </div>
      </div>
    </AppShell>
  );
}
