import { describe, expect, it } from 'vitest';
import { canManageMember, canRolePerform } from '@/features/auth/permissions';

describe('canRolePerform', () => {
  it('denies all actions when role is null or undefined', () => {
    expect(canRolePerform(null, 'clients:read')).toBe(false);
    expect(canRolePerform(undefined, 'team:read')).toBe(false);
  });

  it('grants viewer strictly read-only visibility', () => {
    expect(canRolePerform('viewer', 'clients:read')).toBe(true);
    expect(canRolePerform('viewer', 'team:read')).toBe(true);
    expect(canRolePerform('viewer', 'clients:create')).toBe(false);
    expect(canRolePerform('viewer', 'clients:update')).toBe(false);
    expect(canRolePerform('viewer', 'clients:archive')).toBe(false);
    expect(canRolePerform('viewer', 'team:invite')).toBe(false);
    expect(canRolePerform('viewer', 'team:change_role')).toBe(false);
    expect(canRolePerform('viewer', 'team:remove_member')).toBe(false);
    expect(canRolePerform('viewer', 'org:update')).toBe(false);
    expect(canRolePerform('viewer', 'leads:read')).toBe(false);
  });

  it('restricts editor from invites, billing, org settings, and leads', () => {
    expect(canRolePerform('editor', 'clients:create')).toBe(true);
    expect(canRolePerform('editor', 'campaigns:create')).toBe(true);
    expect(canRolePerform('editor', 'team:invite')).toBe(false);
    expect(canRolePerform('editor', 'billing:read')).toBe(false);
    expect(canRolePerform('editor', 'org:update')).toBe(false);
    expect(canRolePerform('editor', 'leads:read')).toBe(false);
  });

  it('allows operator to read leads but not mutate clients or invite staff', () => {
    expect(canRolePerform('operator', 'leads:read')).toBe(true);
    expect(canRolePerform('operator', 'clients:read')).toBe(true);
    expect(canRolePerform('operator', 'campaigns:read')).toBe(true);
    expect(canRolePerform('operator', 'campaigns:publish')).toBe(false);
    expect(canRolePerform('operator', 'clients:create')).toBe(false);
    expect(canRolePerform('operator', 'team:invite')).toBe(false);
  });

  it('grants campaign publish and archive only to editor, admin, and owner', () => {
    expect(canRolePerform('viewer', 'campaigns:read')).toBe(true);
    expect(canRolePerform('viewer', 'campaigns:create')).toBe(false);
    expect(canRolePerform('viewer', 'campaigns:publish')).toBe(false);
    expect(canRolePerform('viewer', 'campaigns:archive')).toBe(false);

    expect(canRolePerform('editor', 'campaigns:read')).toBe(true);
    expect(canRolePerform('editor', 'campaigns:publish')).toBe(true);
    expect(canRolePerform('editor', 'campaigns:archive')).toBe(true);

    expect(canRolePerform('admin', 'campaigns:publish')).toBe(true);
    expect(canRolePerform('owner', 'campaigns:publish')).toBe(true);
  });

  it('separates owner-only actions from admin permissions', () => {
    expect(canRolePerform('admin', 'team:invite')).toBe(true);
    expect(canRolePerform('admin', 'billing:read')).toBe(true);
    expect(canRolePerform('admin', 'team:invite_owner')).toBe(false);
    expect(canRolePerform('admin', 'org:update')).toBe(false);

    expect(canRolePerform('owner', 'team:invite_owner')).toBe(true);
    expect(canRolePerform('owner', 'org:update')).toBe(true);
  });
});

describe('canManageMember', () => {
  it('blocks removing or demoting the last owner', () => {
    expect(
      canManageMember({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        ownerCount: 1,
      }).allowed,
    ).toBe(false);

    expect(
      canManageMember({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        nextRole: 'admin',
        ownerCount: 1,
      }).allowed,
    ).toBe(false);
  });

  it('allows removing or demoting an owner when another owner exists', () => {
    expect(
      canManageMember({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        ownerCount: 2,
      }).allowed,
    ).toBe(true);

    expect(
      canManageMember({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        nextRole: 'admin',
        ownerCount: 2,
      }).allowed,
    ).toBe(true);
  });

  it('prevents admins from modifying owners or granting owner role', () => {
    expect(
      canManageMember({
        actorRole: 'admin',
        targetCurrentRole: 'owner',
        nextRole: 'admin',
        ownerCount: 2,
      }).allowed,
    ).toBe(false);

    expect(
      canManageMember({
        actorRole: 'admin',
        targetCurrentRole: 'editor',
        nextRole: 'owner',
        ownerCount: 1,
      }).allowed,
    ).toBe(false);

    expect(
      canManageMember({
        actorRole: 'admin',
        targetCurrentRole: 'editor',
        nextRole: 'viewer',
        ownerCount: 1,
      }).allowed,
    ).toBe(true);
  });
});
