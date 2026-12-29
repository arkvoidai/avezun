import type { MemberRole } from '@/lib/database.types';

export type WorkspaceAction =
  | 'org:update'
  | 'billing:read'
  | 'team:read'
  | 'team:invite'
  | 'team:invite_owner'
  | 'team:change_role'
  | 'team:remove_member'
  | 'clients:read'
  | 'clients:create'
  | 'clients:update'
  | 'clients:archive'
  | 'clients:restore'
  | 'campaigns:read'
  | 'campaigns:create'
  | 'campaigns:update'
  | 'campaigns:publish'
  | 'campaigns:archive'
  | 'leads:read';

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  operator: 'Operator',
  viewer: 'Viewer',
};

export const ROLE_RANK: Record<MemberRole, number> = {
  owner: 5,
  admin: 4,
  editor: 3,
  operator: 2,
  viewer: 1,
};

const ACTION_ROLES: Record<WorkspaceAction, readonly MemberRole[]> = {
  'org:update': ['owner'],
  'billing:read': ['owner', 'admin'],
  'team:read': ['owner', 'admin', 'editor', 'operator', 'viewer'],
  'team:invite': ['owner', 'admin'],
  'team:invite_owner': ['owner'],
  'team:change_role': ['owner', 'admin'],
  'team:remove_member': ['owner', 'admin'],
  'clients:read': ['owner', 'admin', 'editor', 'operator', 'viewer'],
  'clients:create': ['owner', 'admin', 'editor'],
  'clients:update': ['owner', 'admin', 'editor'],
  'clients:archive': ['owner', 'admin', 'editor'],
  'clients:restore': ['owner', 'admin', 'editor'],
  'campaigns:read': ['owner', 'admin', 'editor', 'operator', 'viewer'],
  'campaigns:create': ['owner', 'admin', 'editor'],
  'campaigns:update': ['owner', 'admin', 'editor'],
  'campaigns:publish': ['owner', 'admin', 'editor'],
  'campaigns:archive': ['owner', 'admin', 'editor'],
  'leads:read': ['owner', 'admin', 'operator'],
};

export function canRolePerform(
  role: MemberRole | null | undefined,
  action: WorkspaceAction,
): boolean {
  if (!role) return false;
  return ACTION_ROLES[action].includes(role);
}

export function canManageMember(params: {
  actorRole: MemberRole | null | undefined;
  targetCurrentRole: MemberRole;
  nextRole?: MemberRole;
  ownerCount: number;
}): { allowed: boolean; reason?: string } {
  const { actorRole, targetCurrentRole, nextRole, ownerCount } = params;

  if (!actorRole || (actorRole !== 'owner' && actorRole !== 'admin')) {
    return {
      allowed: false,
      reason: 'Only owners and admins can manage team members.',
    };
  }

  if (targetCurrentRole === 'owner' && actorRole !== 'owner') {
    return {
      allowed: false,
      reason: 'Only an owner can modify or remove another owner.',
    };
  }

  if (nextRole === 'owner' && actorRole !== 'owner') {
    return {
      allowed: false,
      reason: 'Only an owner can grant the owner role.',
    };
  }

  const isDemotingLastOwner =
    targetCurrentRole === 'owner' &&
    ownerCount <= 1 &&
    nextRole !== undefined &&
    nextRole !== 'owner';

  const isRemovingLastOwner =
    targetCurrentRole === 'owner' && ownerCount <= 1 && nextRole === undefined;

  if (isDemotingLastOwner) {
    return {
      allowed: false,
      reason: 'The last owner cannot be demoted. Assign another owner first.',
    };
  }

  if (isRemovingLastOwner) {
    return {
      allowed: false,
      reason: 'The last owner cannot be removed from the organisation.',
    };
  }

  return { allowed: true };
}
