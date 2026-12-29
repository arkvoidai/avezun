import { Navigate, Route, Routes } from 'react-router-dom';
import { CampaignBuilderPage } from '@/features/campaigns/CampaignBuilderPage';
import { OperatorConsolePage } from '@/features/campaigns/OperatorConsolePage';
import { CampaignReportPage } from '@/features/reports/CampaignReportPage';
import { WorkspaceCampaignsPage } from '@/features/campaigns/WorkspaceCampaignsPage';
import { WorkspaceClientsPage } from '@/features/workspace/WorkspaceClientsPage';
import { WorkspaceOverviewPage } from '@/features/workspace/WorkspaceOverviewPage';
import { WorkspaceSettingsPage } from '@/features/workspace/WorkspaceSettingsPage';
import { WorkspaceTeamPage } from '@/features/workspace/WorkspaceTeamPage';

export default function WorkspaceRoutes() {
  return (
    <Routes>
      <Route index element={<WorkspaceOverviewPage />} />
      <Route path="campaigns" element={<WorkspaceCampaignsPage />} />
      <Route path="campaigns/:id" element={<CampaignBuilderPage />} />
      <Route path="campaigns/:id/operate" element={<OperatorConsolePage />} />
      <Route path="campaigns/:id/report" element={<CampaignReportPage />} />
      <Route path="clients" element={<WorkspaceClientsPage />} />
      <Route path="team" element={<WorkspaceTeamPage />} />
      <Route path="settings" element={<WorkspaceSettingsPage />} />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}
