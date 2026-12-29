import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useToast } from '@/app/providers/ToastContext';
import { AppShell } from '@/components/AppShell';
import { Badge, type BadgeTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Input } from '@/components/Input';
import { Select, type SelectOption } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { SoftCard } from '@/components/SoftCard';
import { Table, type TableColumn } from '@/components/Table';
import { Toast } from '@/components/Toast';
import { useAuth, useCan, useOrg, useRole } from '@/features/auth/AuthContext';
import {
  canManageMember,
  ROLE_LABELS,
  ROLE_RANK,
} from '@/features/auth/permissions';
import type { MemberRole, TableRow } from '@/lib/database.types';
import { inviteMemberSchema, type InviteMemberValues } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

interface TeamMemberRow {
  id: string;
  user_id: string;
  role: MemberRole;
  created_at: string;
  display_name: string;
}

type InviteRow = Omit<TableRow<'invites'>, 'token_hash'>;

const ROLE_TONES: Record<MemberRole, BadgeTone> = {
  owner: 'accent',
  admin: 'info',
  editor: 'neutral',
  operator: 'success',
  viewer: 'neutral',
};

const ALL_ROLE_OPTIONS: SelectOption[] = [
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Admin' },
  { value: 'editor', label: 'Editor' },
  { value: 'operator', label: 'Operator' },
  { value: 'viewer', label: 'Viewer' },
];

type ConfirmAction =
  | { kind: 'remove'; member: TeamMemberRow }
  | { kind: 'demote'; member: TeamMemberRow; nextRole: MemberRole };

export function WorkspaceTeamPage() {
  const { user, refreshMembership, invokeEdgeFunction } = useAuth();
  const { organisation } = useOrg();
  const actorRole = useRole();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canInvite = useCan('team:invite');
  const canInviteOwner = useCan('team:invite_owner');
  const canChangeRole = useCan('team:change_role');
  const canRemoveMember = useCan('team:remove_member');

  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [fallbackInviteUrl, setFallbackInviteUrl] = useState<string | null>(
    null,
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Team — Avezun Workspace';
  }, []);

  const orgId = organisation?.id ?? '';

  const { data: members = [], isLoading: membersLoading } = useQuery<
    TeamMemberRow[]
  >({
    queryKey: ['team-members', orgId],
    enabled: Boolean(orgId && supabase),
    queryFn: async () => {
      if (!supabase || !orgId) return [];

      const { data: membershipRows, error: mErr } = await supabase
        .from('memberships')
        .select('id, user_id, role, created_at')
        .eq('org_id', orgId)
        .order('created_at', { ascending: true });

      if (mErr) throw new Error('Could not load team members.');

      const rows = membershipRows ?? [];
      const userIds = rows.map((row) => row.user_id);

      const profileMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profileRows } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds);

        for (const profile of profileRows ?? []) {
          if (profile.display_name) {
            profileMap.set(profile.id, profile.display_name);
          }
        }
      }

      return rows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        role: row.role,
        created_at: row.created_at,
        display_name:
          profileMap.get(row.user_id) ??
          (row.user_id === user?.id
            ? (user.email ?? 'You')
            : `Staff (${row.user_id.slice(0, 8)})`),
      }));
    },
  });

  const { data: invites = [], isLoading: invitesLoading } = useQuery<
    InviteRow[]
  >({
    queryKey: ['team-invites', orgId],
    enabled: Boolean(orgId && supabase && canInvite),
    queryFn: async () => {
      if (!supabase || !orgId) return [];
      const { data, error } = await supabase
        .from('invites')
        .select(
          'id, created_at, org_id, email, role, invited_by, expires_at, used_at, revoked_at',
        )
        .eq('org_id', orgId)
        .is('used_at', null)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error) throw new Error('Could not load invitations.');
      return data ?? [];
    },
  });

  const ownerCount = useMemo(
    () => members.filter((member) => member.role === 'owner').length,
    [members],
  );

  const inviteForm = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    shouldFocusError: true,
    defaultValues: {
      email: '',
      role: 'editor',
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({
      member,
      nextRole,
    }: {
      member: TeamMemberRow;
      nextRole: MemberRole;
    }) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace client unavailable.');
      }

      const { error } = await supabase
        .from('memberships')
        .update({ role: nextRole })
        .eq('id', member.id)
        .eq('org_id', orgId);

      if (error) {
        throw new Error(error.message);
      }
      return { member, nextRole };
    },
    onSuccess: async ({ member, nextRole }) => {
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ['team-members', orgId] });
      if (member.user_id === user?.id) {
        await refreshMembership();
      }
      pushToast({
        tone: 'success',
        title: 'Role updated',
        description: `${member.display_name} is now ${ROLE_LABELS[nextRole]}.`,
      });
    },
    onError: (err: Error) => {
      setConfirmAction(null);
      pushToast({
        tone: 'error',
        title: 'Role update blocked',
        description: err.message,
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (member: TeamMemberRow) => {
      if (!supabase || !orgId) {
        throw new Error('Workspace client unavailable.');
      }

      const { error } = await supabase
        .from('memberships')
        .delete()
        .eq('id', member.id)
        .eq('org_id', orgId);

      if (error) {
        throw new Error(error.message);
      }
      return member;
    },
    onSuccess: (member) => {
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ['team-members', orgId] });
      pushToast({
        tone: 'success',
        title: 'Member removed',
        description: `${member.display_name} no longer has access.`,
      });
    },
    onError: (err: Error) => {
      setConfirmAction(null);
      pushToast({
        tone: 'error',
        title: 'Could not remove member',
        description: err.message,
      });
    },
  });

  async function handleInviteSubmit(values: InviteMemberValues) {
    setFallbackInviteUrl(null);
    const result = await invokeEdgeFunction<{
      emailed?: boolean;
      invite_url?: string;
    }>('invite-member', {
      action: 'create',
      org_id: orgId,
      email: values.email.trim().toLowerCase(),
      role: values.role,
    });

    if (result.error) {
      pushToast({
        tone: 'error',
        title: 'Invite failed',
        description: result.error,
      });
      return;
    }

    void queryClient.invalidateQueries({ queryKey: ['team-invites', orgId] });
    inviteForm.reset({ email: '', role: 'editor' });
    setInviteDialogOpen(false);

    if (result.data?.invite_url) {
      setFallbackInviteUrl(result.data.invite_url);
      pushToast({
        tone: 'info',
        title: 'Invite link created',
        description: 'Copy the link below to share with your teammate.',
      });
      return;
    }

    pushToast({
      tone: 'success',
      title: 'Invitation sent',
      description: `An email invite was sent to ${values.email.trim().toLowerCase()}.`,
    });
  }

  async function handleInviteAction(
    action: 'resend' | 'revoke',
    invite: InviteRow,
  ) {
    setBusyInviteId(invite.id);
    const result = await invokeEdgeFunction<{ invite_url?: string }>(
      'invite-member',
      {
        action,
        org_id: orgId,
        invite_id: invite.id,
      },
    );
    setBusyInviteId(null);

    if (result.error) {
      pushToast({
        tone: 'error',
        title: `Could not ${action} invite`,
        description: result.error,
      });
      return;
    }

    void queryClient.invalidateQueries({ queryKey: ['team-invites', orgId] });
    if (action === 'resend' && result.data?.invite_url) {
      setFallbackInviteUrl(result.data.invite_url);
      pushToast({
        tone: 'info',
        title: 'Invite link refreshed',
        description: 'Copy the updated invitation link below.',
      });
      return;
    }

    pushToast({
      tone: 'success',
      title: action === 'revoke' ? 'Invitation revoked' : 'Invitation resent',
      description:
        action === 'revoke'
          ? `${invite.email} can no longer use that link.`
          : `Fresh invitation prepared for ${invite.email}.`,
    });
  }

  function handleRoleSelectChange(member: TeamMemberRow, nextRoleRaw: string) {
    const nextRole = nextRoleRaw as MemberRole;
    if (nextRole === member.role) return;

    const check = canManageMember({
      actorRole,
      targetCurrentRole: member.role,
      nextRole,
      ownerCount,
    });

    if (!check.allowed) {
      pushToast({
        tone: 'warning',
        title: 'Role change blocked',
        description: check.reason,
      });
      return;
    }

    const isDemotion =
      ROLE_RANK[nextRole] < ROLE_RANK[member.role] || member.role === 'owner';

    if (isDemotion) {
      setConfirmAction({ kind: 'demote', member, nextRole });
      return;
    }

    roleMutation.mutate({ member, nextRole });
  }

  function requestRemoveMember(member: TeamMemberRow) {
    const check = canManageMember({
      actorRole,
      targetCurrentRole: member.role,
      ownerCount,
    });
    if (!check.allowed) {
      pushToast({
        tone: 'warning',
        title: 'Removal blocked',
        description: check.reason,
      });
      return;
    }
    setConfirmAction({ kind: 'remove', member });
  }

  const selectableInviteRoles = useMemo(
    () =>
      ALL_ROLE_OPTIONS.filter((opt) => opt.value !== 'owner' || canInviteOwner),
    [canInviteOwner],
  );

  function renderMemberRoleEditor(member: TeamMemberRow) {
    const isLastOwner = member.role === 'owner' && ownerCount <= 1;
    const baseCheck = canManageMember({
      actorRole,
      targetCurrentRole: member.role,
      ownerCount,
    });

    const roleOptionsForMember = ALL_ROLE_OPTIONS.map((opt) => ({
      ...opt,
      disabled:
        (opt.value === 'owner' && actorRole !== 'owner') ||
        (isLastOwner && opt.value !== 'owner'),
    }));

    return (
      <div className="w-36">
        <Select
          label={`Role for ${member.display_name}`}
          value={member.role}
          options={roleOptionsForMember}
          disabled={
            !canChangeRole ||
            isLastOwner ||
            (member.role === 'owner' && actorRole !== 'owner') ||
            !baseCheck.allowed
          }
          onValueChange={(value) => handleRoleSelectChange(member, value)}
          className="min-h-[38px] text-[length:var(--text-small)]"
        />
      </div>
    );
  }

  const memberColumns: TableColumn<TeamMemberRow>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (row) => (
        <div>
          <p className="font-medium">
            {row.display_name}
            {row.user_id === user?.id ? ' (You)' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'roleTag',
      header: 'Role',
      render: (row) => (
        <div className="space-y-1">
          <Badge tone={ROLE_TONES[row.role]}>{ROLE_LABELS[row.role]}</Badge>
          {row.role === 'owner' && ownerCount <= 1 ? (
            <p className="text-[12px] text-[var(--surface-fg-muted)]">
              Last owner — protected
            </p>
          ) : null}
        </div>
      ),
    },
    ...(canChangeRole || canRemoveMember
      ? [
          {
            key: 'manage',
            header: 'Manage',
            align: 'right' as const,
            render: (row: TeamMemberRow) => {
              const removeCheck = canManageMember({
                actorRole,
                targetCurrentRole: row.role,
                ownerCount,
              });
              return (
                <div className="inline-flex items-end justify-end gap-2">
                  {canChangeRole ? renderMemberRoleEditor(row) : null}
                  {canRemoveMember ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!removeCheck.allowed}
                      title={removeCheck.reason}
                      onClick={() => requestRemoveMember(row)}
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
              );
            },
          },
        ]
      : []),
  ];

  const activePendingInvites = invites;

  return (
    <AppShell
      title="Team"
      subtitle="Manage staff roles and workspace invitations."
      actions={
        canInvite ? (
          <Button size="sm" onClick={() => setInviteDialogOpen(true)}>
            <UserPlus
              aria-hidden="true"
              className="h-4 w-4"
              strokeWidth={1.75}
            />
            Invite member
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        {fallbackInviteUrl ? (
          <SoftCard radius="md" padding="sm" className="space-y-3">
            <Toast
              tone="info"
              title="Email delivery not configured — copy invite link"
              description="Share this single-use link directly with your teammate."
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                aria-label="Generated invite link"
                value={fallbackInviteUrl}
                className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] px-3 py-2 text-[13px] font-mono text-[var(--surface-fg)]"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(fallbackInviteUrl);
                  pushToast({
                    tone: 'success',
                    title: 'Invite link copied',
                  });
                }}
              >
                <Copy
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.5}
                />
                Copy link
              </Button>
            </div>
          </SoftCard>
        ) : null}

        {membersLoading ? (
          <SoftCard radius="md" padding="md" className="space-y-3">
            <Skeleton height="24px" width="35%" />
            <Skeleton height="44px" />
            <Skeleton height="44px" />
          </SoftCard>
        ) : members.length === 0 ? (
          <EmptyState
            title="No team members found"
            description="Organisation owners and invited staff appear here."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table
                caption="Organisation members"
                columns={memberColumns}
                rows={members}
                getRowKey={(row) => row.id}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:hidden">
              {members.map((member) => {
                const isLastOwner = member.role === 'owner' && ownerCount <= 1;
                const removeCheck = canManageMember({
                  actorRole,
                  targetCurrentRole: member.role,
                  ownerCount,
                });

                return (
                  <SoftCard
                    key={member.id}
                    radius="md"
                    padding="sm"
                    className="space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {member.display_name}
                          {member.user_id === user?.id ? ' (You)' : ''}
                        </p>
                        {isLastOwner ? (
                          <p className="text-[12px] text-[var(--surface-fg-muted)]">
                            Last owner — cannot be removed or demoted.
                          </p>
                        ) : null}
                      </div>
                      <Badge tone={ROLE_TONES[member.role]}>
                        {ROLE_LABELS[member.role]}
                      </Badge>
                    </div>

                    {canChangeRole || canRemoveMember ? (
                      <div className="flex flex-col gap-3 pt-2 border-t border-[var(--surface-line)]">
                        {canChangeRole ? renderMemberRoleEditor(member) : null}
                        {canRemoveMember ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={!removeCheck.allowed}
                            onClick={() => requestRemoveMember(member)}
                          >
                            Remove member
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

        {canInvite ? (
          <section
            aria-labelledby="pending-invites-heading"
            className="space-y-3"
          >
            <h2
              id="pending-invites-heading"
              className="text-[20px] font-semibold tracking-tight"
            >
              Pending invitations
            </h2>

            {invitesLoading ? (
              <Skeleton height="64px" />
            ) : activePendingInvites.length === 0 ? (
              <SoftCard radius="md" padding="sm">
                <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                  No pending invitations right now.
                </p>
              </SoftCard>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {activePendingInvites.map((invite) => {
                  const isBusy = busyInviteId === invite.id;
                  return (
                    <SoftCard
                      key={invite.id}
                      radius="md"
                      padding="sm"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium break-all">
                            {invite.email}
                          </span>
                          <Badge tone={ROLE_TONES[invite.role]}>
                            {ROLE_LABELS[invite.role]}
                          </Badge>
                        </div>
                        <p className="text-[12px] text-[var(--surface-fg-muted)] tabular-nums">
                          Expires{' '}
                          {new Date(invite.expires_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={isBusy}
                          onClick={() =>
                            void handleInviteAction('resend', invite)
                          }
                        >
                          <RefreshCw
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.5}
                          />
                          Resend
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={isBusy}
                          onClick={() =>
                            void handleInviteAction('revoke', invite)
                          }
                        >
                          Revoke
                        </Button>
                      </div>
                    </SoftCard>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>

      <Dialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        title="Invite team member"
        description="Send a single-use workspace invitation to a colleague's email address."
      >
        <form
          onSubmit={inviteForm.handleSubmit(handleInviteSubmit)}
          noValidate
          className="space-y-4"
        >
          <Input
            label="Work email"
            type="email"
            placeholder="teammate@agency.com"
            error={inviteForm.formState.errors.email?.message}
            {...inviteForm.register('email')}
          />

          <Controller
            control={inviteForm.control}
            name="role"
            render={({ field }) => (
              <Select
                label="Role"
                value={field.value}
                onValueChange={field.onChange}
                options={selectableInviteRoles}
                error={inviteForm.formState.errors.role?.message}
              />
            )}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setInviteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={inviteForm.formState.isSubmitting}>
              Send invite
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction?.kind === 'remove'
            ? 'Remove team member?'
            : 'Confirm role demotion'
        }
        description={
          confirmAction?.kind === 'remove'
            ? `${confirmAction.member.display_name} will immediately lose access to ${organisation?.name ?? 'this organisation'}.`
            : confirmAction
              ? `Change ${confirmAction.member.display_name} from ${ROLE_LABELS[confirmAction.member.role]} to ${ROLE_LABELS[confirmAction.nextRole]}?`
              : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setConfirmAction(null)}
          >
            Cancel
          </Button>
          {confirmAction?.kind === 'remove' ? (
            <Button
              type="button"
              loading={removeMutation.isPending}
              onClick={() => removeMutation.mutate(confirmAction.member)}
            >
              Remove member
            </Button>
          ) : confirmAction?.kind === 'demote' ? (
            <Button
              type="button"
              loading={roleMutation.isPending}
              onClick={() =>
                roleMutation.mutate({
                  member: confirmAction.member,
                  nextRole: confirmAction.nextRole,
                })
              }
            >
              Confirm demotion
            </Button>
          ) : null}
        </div>
      </Dialog>
    </AppShell>
  );
}
