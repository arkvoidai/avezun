import { Briefcase, Gamepad2, Settings, Users } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { buttonVariants } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';

export function WorkspaceCampaignsPage() {
  useEffect(() => {
    document.title = 'Campaigns — Avezun Workspace';
  }, []);

  return (
    <AppShell
      title="Campaigns"
      subtitle="Build, brand, and schedule browser event games."
    >
      <EmptyState
        icon={
          <Gamepad2 aria-hidden="true" className="h-6 w-6" strokeWidth={1.5} />
        }
        title="No campaigns yet"
        description="Campaign creation and QR publishing will connect here in a subsequent milestone."
        action={
          <Link
            to="/play/demo"
            className={buttonVariants({ variant: 'secondary' })}
          >
            Open stage placeholder
          </Link>
        }
      />
    </AppShell>
  );
}

export function WorkspaceClientsPage() {
  useEffect(() => {
    document.title = 'Clients — Avezun Workspace';
  }, []);

  return (
    <AppShell
      title="Clients"
      subtitle="Manage client workspaces, brand kits, and retention defaults."
    >
      <EmptyState
        icon={
          <Briefcase aria-hidden="true" className="h-6 w-6" strokeWidth={1.5} />
        }
        title="No client workspaces configured"
        description="Multi-tenant client records will populate this section once database tables are added."
      />
    </AppShell>
  );
}

export function WorkspaceTeamPage() {
  useEffect(() => {
    document.title = 'Team — Avezun Workspace';
  }, []);

  return (
    <AppShell title="Team" subtitle="Agency operators and client reviewers.">
      <EmptyState
        icon={
          <Users aria-hidden="true" className="h-6 w-6" strokeWidth={1.5} />
        }
        title="Team directory placeholder"
        description="Role assignments and staff invitations arrive with Supabase Auth integration."
      />
    </AppShell>
  );
}

export function WorkspaceSettingsPage() {
  useEffect(() => {
    document.title = 'Settings — Avezun Workspace';
  }, []);

  return (
    <AppShell
      title="Settings"
      subtitle="Workspace defaults, custom domains, and export preferences."
    >
      <EmptyState
        icon={
          <Settings aria-hidden="true" className="h-6 w-6" strokeWidth={1.5} />
        }
        title="Settings placeholder"
        description="Organisation configuration and compliance controls will appear here."
      />
    </AppShell>
  );
}
