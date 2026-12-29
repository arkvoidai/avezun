import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useToast } from '@/app/providers/ToastContext';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { useCan, useOrg, useRole } from '@/features/auth/AuthContext';
import { ROLE_LABELS } from '@/features/auth/permissions';
import type { TableRow } from '@/lib/database.types';
import {
  organisationSettingsSchema,
  type OrganisationSettingsValues,
} from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

export function WorkspaceSettingsPage() {
  const { organisation, refresh } = useOrg();
  const role = useRole();
  const { pushToast } = useToast();
  const canUpdateOrg = useCan('org:update');
  const canReadBilling = useCan('billing:read');

  useEffect(() => {
    document.title = 'Settings — Avezun Workspace';
  }, []);

  const orgId = organisation?.id ?? '';

  const { data: entitlement, isLoading: entitlementLoading } =
    useQuery<TableRow<'entitlements'> | null>({
      queryKey: ['settings-entitlement', orgId],
      enabled: Boolean(orgId && supabase && canReadBilling),
      queryFn: async () => {
        if (!supabase || !orgId) return null;
        const { data } = await supabase
          .from('entitlements')
          .select('*')
          .eq('org_id', orgId)
          .order('valid_to', { ascending: false })
          .limit(1)
          .maybeSingle();
        return data ?? null;
      },
    });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<OrganisationSettingsValues>({
    resolver: zodResolver(organisationSettingsSchema),
    shouldFocusError: true,
    defaultValues: {
      name: organisation?.name ?? '',
    },
  });

  useEffect(() => {
    if (organisation?.name) {
      reset({ name: organisation.name });
    }
  }, [organisation?.name, reset]);

  async function onSubmit(values: OrganisationSettingsValues) {
    if (!supabase || !orgId) return;
    const { error } = await supabase
      .from('organisations')
      .update({ name: values.name.trim() })
      .eq('id', orgId);

    if (error) {
      pushToast({
        tone: 'error',
        title: 'Could not save settings',
        description: error.message,
      });
      return;
    }

    await refresh();
    pushToast({
      tone: 'success',
      title: 'Organisation updated',
      description: 'Workspace name saved.',
    });
  }

  return (
    <AppShell
      title="Settings"
      subtitle="Organisation profile and read-only plan usage."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SoftCard radius="md" padding="md" className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-[20px] font-semibold tracking-tight">
              Organisation profile
            </h2>
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              {canUpdateOrg
                ? 'Update the workspace name visible to your team.'
                : `Your role (${role ? ROLE_LABELS[role] : 'Staff'}) has read-only access. Only an owner can rename the organisation.`}
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Organisation name"
              disabled={!canUpdateOrg}
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Workspace slug"
              value={organisation?.slug ?? ''}
              disabled
              hint="Workspace slugs cannot be changed after creation."
            />
            {canUpdateOrg ? (
              <div className="pt-1">
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={!isDirty}
                >
                  Save changes
                </Button>
              </div>
            ) : null}
          </form>
        </SoftCard>

        <SoftCard radius="md" padding="md" className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight">
                Plan and usage
              </h2>
              <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                Read-only summary of current entitlements.
              </p>
            </div>
            <Badge tone="neutral" className="capitalize">
              {organisation?.plan_key === 'none'
                ? 'No plan'
                : (organisation?.plan_key ?? 'None')}
            </Badge>
          </div>

          {!canReadBilling ? (
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              Plan quotas and billing usage are restricted to owners and admins.
            </p>
          ) : entitlementLoading ? (
            <div className="space-y-3">
              <Skeleton height="20px" />
              <Skeleton height="20px" />
              <Skeleton height="20px" />
            </div>
          ) : (
            <dl className="divide-y divide-[var(--surface-line)] text-[length:var(--text-small)]">
              <div className="flex items-center justify-between py-3">
                <dt className="text-[var(--surface-fg-muted)]">Plan</dt>
                <dd className="font-medium capitalize">
                  {entitlement?.plan_key ?? organisation?.plan_key ?? 'none'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[var(--surface-fg-muted)]">Plays used</dt>
                <dd className="font-medium tabular-nums">
                  {(entitlement?.plays_used ?? 0).toLocaleString()} /{' '}
                  {(entitlement?.plays_included ?? 0).toLocaleString()}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[var(--surface-fg-muted)]">
                  Client workspaces included
                </dt>
                <dd className="font-medium tabular-nums">
                  {entitlement?.clients_included ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[var(--surface-fg-muted)]">
                  Campaigns included
                </dt>
                <dd className="font-medium tabular-nums">
                  {entitlement?.campaigns_included ?? 0}
                </dd>
              </div>
            </dl>
          )}
        </SoftCard>
      </div>
    </AppShell>
  );
}
