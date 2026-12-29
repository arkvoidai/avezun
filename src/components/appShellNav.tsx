import {
  Briefcase,
  Gamepad2,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { WorkspaceAction } from '@/features/auth/permissions';

export interface AppShellNavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  requiredAction?: WorkspaceAction;
}

export const APP_SHELL_NAV_ITEMS: AppShellNavItem[] = [
  {
    to: '/app',
    label: 'Overview',
    end: true,
    icon: (
      <LayoutDashboard
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={1.5}
      />
    ),
  },
  {
    to: '/app/campaigns',
    label: 'Campaigns',
    icon: (
      <Gamepad2
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={1.5}
      />
    ),
  },
  {
    to: '/app/clients',
    label: 'Clients',
    requiredAction: 'clients:read',
    icon: (
      <Briefcase
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={1.5}
      />
    ),
  },
  {
    to: '/app/team',
    label: 'Team',
    requiredAction: 'team:read',
    icon: (
      <Users
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={1.5}
      />
    ),
  },
  {
    to: '/app/settings',
    label: 'Settings',
    icon: (
      <Settings
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={1.5}
      />
    ),
  },
];
