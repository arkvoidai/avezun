import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/app/providers/ToastContext';
import {
  AuthContext,
  type AuthContextValue,
} from '@/features/auth/AuthContext';
import { CampaignBuilderPage } from '@/features/campaigns/CampaignBuilderPage';
import { WorkspaceCampaignsPage } from '@/features/campaigns/WorkspaceCampaignsPage';
import PlayStagePage from '@/features/stage/PlayStagePage';
import {
  buildDefaultConfig,
} from '@/lib/campaignValidation';
import type { Json, MemberRole, TableRow } from '@/lib/database.types';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const CLIENT_A_ID = '22222222-2222-4222-8222-222222222222';
const CLIENT_B_ID = '33333333-3333-4333-8333-333333333333';
const CAMPAIGN_1_ID = '44444444-4444-4444-8444-444444444444';
const CAMPAIGN_2_ID = '55555555-5555-4555-8555-555555555555';

interface MockDbState {
  clients: TableRow<'clients'>[];
  campaigns: TableRow<'campaigns'>[];
  versions: TableRow<'campaign_versions'>[];
  updateDraftCalls: Array<{ campaignId: string; draftJson: Json }>;
}

const mockState: MockDbState = {
  clients: [],
  campaigns: [],
  versions: [],
  updateDraftCalls: [],
};

const invokeEdgeFunctionMock = vi.fn();

function seedMockDb() {
  const defaultDraft = buildDefaultConfig('memory_match', '#0071E3');
  mockState.clients = [
    {
      id: CLIENT_A_ID,
      org_id: ORG_ID,
      name: 'Apex Mobility',
      brand_json: { accent: '#0071E3' },
      archived_at: null,
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: CLIENT_B_ID,
      org_id: ORG_ID,
      name: 'Northstar Audio',
      brand_json: { accent: '#1D1D1F' },
      archived_at: null,
      created_at: '2026-01-02T00:00:00Z',
    },
  ];
  mockState.campaigns = [
    {
      id: CAMPAIGN_1_ID,
      org_id: ORG_ID,
      client_id: CLIENT_A_ID,
      name: 'Summit Booth Challenge',
      slug: 'summit-booth-abc123',
      status: 'published',
      draft_json: defaultDraft as unknown as Json,
      current_version_id: 'ver-1',
      last_exported_at: '2026-02-01T10:00:00Z',
      created_at: '2026-01-10T00:00:00Z',
      is_paused: false,
    },
    {
      id: CAMPAIGN_2_ID,
      org_id: ORG_ID,
      client_id: CLIENT_B_ID,
      name: 'Spring Trivia Draft',
      slug: 'spring-trivia-xyz789',
      status: 'draft',
      draft_json: buildDefaultConfig('quiz', '#1D1D1F') as unknown as Json,
      current_version_id: null,
      last_exported_at: null,
      created_at: '2026-01-11T00:00:00Z',
      is_paused: false,
    },
  ];
  mockState.versions = [
    {
      id: 'ver-1',
      campaign_id: CAMPAIGN_1_ID,
      org_id: ORG_ID,
      version_no: 1,
      config_json: defaultDraft as unknown as Json,
      published_by: 'user-1',
      published_at: '2026-02-01T10:00:00Z',
      created_at: '2026-02-01T10:00:00Z',
    },
  ];
  mockState.updateDraftCalls = [];
}

vi.mock('@/lib/supabase', () => {
  return {
    supabase: {
      storage: {
        from: () => ({
          createSignedUrl: vi.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.supabase.co/signed/logo.png' },
            error: null,
          }),
          upload: vi.fn().mockResolvedValue({ error: null }),
        }),
      },
      from: (table: string) => {
        const filters: Record<string, unknown> = {};
        const builder = {
          select: () => builder,
          eq: (col: string, val: unknown) => {
            filters[col] = val;
            return builder;
          },
          order: () => {
            if (table === 'clients') {
              return Promise.resolve({
                data: mockState.clients.filter((c) =>
                  filters.org_id ? c.org_id === filters.org_id : true,
                ),
                error: null,
              });
            }
            if (table === 'campaigns') {
              return Promise.resolve({
                data: mockState.campaigns.filter((c) =>
                  filters.org_id ? c.org_id === filters.org_id : true,
                ),
                error: null,
              });
            }
            if (table === 'campaign_versions') {
              return Promise.resolve({
                data: [...mockState.versions]
                  .filter((v) =>
                    filters.campaign_id
                      ? v.campaign_id === filters.campaign_id
                      : true,
                  )
                  .sort((a, b) => b.version_no - a.version_no),
                error: null,
              });
            }
            return Promise.resolve({ data: [], error: null });
          },
          maybeSingle: () => {
            if (table === 'campaigns') {
              const found =
                mockState.campaigns.find((c) => c.id === filters.id) ?? null;
              return Promise.resolve({ data: found, error: null });
            }
            if (table === 'clients') {
              const found =
                mockState.clients.find((c) => c.id === filters.id) ?? null;
              return Promise.resolve({ data: found, error: null });
            }
            return Promise.resolve({ data: null, error: null });
          },
          insert: (row: Partial<TableRow<'campaigns'>>) => ({
            select: () => ({
              single: () => {
                const inserted: TableRow<'campaigns'> = {
                  id: `camp-${mockState.campaigns.length + 1}`,
                  org_id: row.org_id ?? ORG_ID,
                  client_id: row.client_id ?? CLIENT_A_ID,
                  name: row.name ?? 'Untitled',
                  slug: row.slug ?? 'untitled-123456',
                  status: row.status ?? 'draft',
                  draft_json: row.draft_json ?? {},
                  current_version_id: null,
                  last_exported_at: null,
                  created_at: '2026-02-02T00:00:00Z',
                  is_paused: false,
                };
                mockState.campaigns = [inserted, ...mockState.campaigns];
                return Promise.resolve({ data: inserted, error: null });
              },
            }),
          }),
          update: (patch: Partial<TableRow<'campaigns'>>) => {
            const updateFilters: Record<string, unknown> = {};
            const updateChain = {
              eq: (col: string, val: unknown) => {
                updateFilters[col] = val;
                if (col === 'org_id') {
                  const target = mockState.campaigns.find(
                    (c) => c.id === updateFilters.id,
                  );
                  if (target) {
                    if (patch.draft_json !== undefined) {
                      target.draft_json = patch.draft_json;
                      mockState.updateDraftCalls.push({
                        campaignId: target.id,
                        draftJson: patch.draft_json,
                      });
                    }
                    if (patch.status !== undefined) {
                      target.status = patch.status;
                    }
                  }
                  return Promise.resolve({ error: null });
                }
                return updateChain;
              },
            };
            return updateChain;
          },
        };
        return builder;
      },
    },
  };
});

function createAuthValue(role: MemberRole): AuthContextValue {
  const org: TableRow<'organisations'> = {
    id: ORG_ID,
    name: 'Northstar Live',
    slug: 'northstar-live',
    plan_key: 'pro',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
  };
  return {
    session: { access_token: 'jwt-token' } as AuthContextValue['session'],
    user: { id: 'user-1', email: 'editor@example.com' } as AuthContextValue['user'],
    membership: {
      id: 'mem-1',
      org_id: ORG_ID,
      role,
      organisation: org,
    },
    organisation: org,
    role,
    isLoading: false,
    isMembershipLoading: false,
    refreshMembership: vi.fn().mockResolvedValue(undefined),
    signIn: vi.fn().mockResolvedValue({}),
    signUp: vi.fn().mockResolvedValue({}),
    signInWithGoogle: vi.fn().mockResolvedValue({}),
    signOut: vi.fn().mockResolvedValue(undefined),
    requestPasswordReset: vi.fn().mockResolvedValue({}),
    updatePassword: vi.fn().mockResolvedValue({}),
    invokeEdgeFunction: invokeEdgeFunctionMock,
  };
}

function renderWithProviders(ui: React.ReactElement, role: MemberRole, initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext.Provider value={createAuthValue(role)}>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('WorkspaceCampaignsPage', () => {
  beforeEach(() => {
    seedMockDb();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('filters campaigns by search query and status chip, and enforces viewer role gating', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/app/campaigns" element={<WorkspaceCampaignsPage />} />
      </Routes>,
      'viewer',
      ['/app/campaigns'],
    );

    expect(
      (await screen.findAllByText('Summit Booth Challenge')).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Spring Trivia Draft').length,
    ).toBeGreaterThan(0);

    // Viewer cannot create, duplicate, or archive
    expect(screen.queryByRole('button', { name: /new campaign/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /duplicate/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^archive$/i })).toBeNull();

    // Filter by Draft chip
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    expect(screen.queryByText('Summit Booth Challenge')).toBeNull();
    expect(
      screen.getAllByText('Spring Trivia Draft').length,
    ).toBeGreaterThan(0);

    // Reset to All and search
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByLabelText('Search campaigns'), {
      target: { value: 'Summit' },
    });
    expect(
      screen.getAllByText('Summit Booth Challenge').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Spring Trivia Draft')).toBeNull();
  });

  it('allows an editor to archive and restore campaigns', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/app/campaigns" element={<WorkspaceCampaignsPage />} />
      </Routes>,
      'editor',
      ['/app/campaigns'],
    );

    expect(await screen.findByRole('button', { name: /new campaign/i })).toBeInTheDocument();
    const archiveButtons = await screen.findAllByRole('button', {
      name: 'Archive',
    });
    const firstArchive = archiveButtons[0];
    expect(firstArchive).toBeDefined();
    fireEvent.click(firstArchive!);

    await waitFor(() => {
      expect(mockState.campaigns[0]?.status).toBe('archived');
    });
  });
});

describe('CampaignBuilderPage', () => {
  beforeEach(() => {
    seedMockDb();
    vi.clearAllMocks();
    invokeEdgeFunctionMock.mockImplementation(async (fnName: string, body: Record<string, unknown>) => {
      if (fnName === 'preview-token') {
        return {
          data: {
            token: 'signed-preview-token-123',
            expires_at: '2026-06-01T12:15:00.000Z',
            slug: 'summit-booth-abc123',
          },
          status: 200,
        };
      }
      if (fnName === 'publish-campaign') {
        const nextNo = mockState.versions.length + 1;
        const rollbackFrom = body.rollback_from_version_id as string | undefined;
        const sourceCfg = rollbackFrom
          ? mockState.versions.find((v) => v.id === rollbackFrom)?.config_json
          : body.config_json;
        const createdVersion: TableRow<'campaign_versions'> = {
          id: `ver-${nextNo}`,
          campaign_id: CAMPAIGN_1_ID,
          org_id: ORG_ID,
          version_no: nextNo,
          config_json: (sourceCfg ?? mockState.campaigns[0]?.draft_json ?? {}) as Json,
          published_by: 'user-1',
          published_at: `2026-02-01T10:0${nextNo}:00Z`,
          created_at: `2026-02-01T10:0${nextNo}:00Z`,
        };
        mockState.versions = [createdVersion, ...mockState.versions];
        if (mockState.campaigns[0]) {
          mockState.campaigns[0].current_version_id = createdVersion.id;
          mockState.campaigns[0].status = 'published';
        }
        return {
          data: {
            version_id: createdVersion.id,
            version_no: nextNo,
            published_at: createdVersion.published_at,
            slug: 'summit-booth-abc123',
          },
          status: 200,
        };
      }
      return { error: 'Unknown function', status: 404 };
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('supports ARIA tab switching, live contrast warning, consent version bump, autosave, publish, and immutable rollback', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/app/campaigns/:id" element={<CampaignBuilderPage />} />
      </Routes>,
      'editor',
      [`/app/campaigns/${CAMPAIGN_1_ID}`],
    );

    expect(await screen.findByRole('heading', { name: 'Summit Booth Challenge' })).toBeInTheDocument();

    // Preview iframe has accessible title and signed preview token
    await waitFor(() => {
      const iframe = screen.getByTitle(/Live campaign preview/i);
      expect(iframe.getAttribute('src')).toContain('preview=signed-preview-token-123');
    });

    // ARIA tabs pattern with arrow-key navigation
    const gameTab = screen.getByRole('tab', { name: 'Game' });
    gameTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Brand' })).toHaveFocus();

    // Enter low contrast accent -> live contrast warning appears
    const accentInput = await screen.findByLabelText('Accent colour');
    fireEvent.change(accentInput, { target: { value: '#808080' } });
    expect(await screen.findByText('Low colour contrast warning')).toBeInTheDocument();

    // Restore compliant accent
    fireEvent.change(accentInput, { target: { value: '#0071E3' } });
    expect(screen.queryByText('Low colour contrast warning')).toBeNull();

    // Switch to Lead form and edit consent text -> version auto-increments v1 -> v2
    await user.click(screen.getByRole('tab', { name: 'Lead form' }));
    expect(screen.getByText('Notice version v1')).toBeInTheDocument();
    const consentBox = screen.getByLabelText('Consent notice text');
    fireEvent.change(consentBox, {
      target: { value: 'Updated notice: details are used strictly for selected purposes.' },
    });
    expect(screen.getByText('Notice version v2')).toBeInTheDocument();

    // Debounced 800ms autosave updates draft_json and keeps v1 untouched
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 900));
    });
    await waitFor(() => {
      expect(mockState.updateDraftCalls.length).toBeGreaterThan(0);
    });
    expect(screen.getByText(/Saved at/)).toBeInTheDocument();
    expect(mockState.versions).toHaveLength(1);

    // Publish tab: QR alt text, copyable URL, publish confirmation -> v2 created
    await user.click(screen.getByRole('tab', { name: 'Publish' }));
    expect(screen.getByRole('img', { name: /QR code linking to player page/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Publish v2/i }));
    expect(await screen.findByRole('button', { name: 'Confirm publish' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm publish' }));

    await waitFor(() => {
      expect(mockState.versions).toHaveLength(2);
    });
    expect(mockState.versions[0]?.version_no).toBe(2);
    expect(mockState.versions[1]?.version_no).toBe(1);

    // Rollback to v1 creates a brand-new v3 instead of mutating v1
    const rollbackButtons = await screen.findAllByRole('button', {
      name: /Roll back/i,
    });
    const firstRollback = rollbackButtons[0];
    expect(firstRollback).toBeDefined();
    await user.click(firstRollback!);
    await user.click(
      await screen.findByRole('button', { name: 'Publish rollback version' }),
    );

    await waitFor(() => {
      expect(mockState.versions).toHaveLength(3);
    });
    expect(mockState.versions.map((v) => v.version_no)).toEqual([3, 2, 1]);
    expect(invokeEdgeFunctionMock).toHaveBeenCalledWith(
      'publish-campaign',
      expect.objectContaining({
        rollback_from_version_id: 'ver-1',
      }),
    );
  });

  it('prevents viewers from publishing or rolling back in the builder', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/app/campaigns/:id" element={<CampaignBuilderPage />} />
      </Routes>,
      'viewer',
      [`/app/campaigns/${CAMPAIGN_1_ID}`],
    );

    expect(await screen.findByRole('heading', { name: 'Summit Booth Challenge' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Publish' }));

    const publishButton = await screen.findByRole('button', {
      name: /Publish/i,
    });
    expect(publishButton).toBeDisabled();
    expect(
      screen.getByText('Only owners, admins, and editors can publish.'),
    ).toBeInTheDocument();
  });

  it('displays publish error and leaves versions unchanged when quota is exhausted', async () => {
    const user = userEvent.setup();
    invokeEdgeFunctionMock.mockImplementation(async (fnName: string) => {
      if (fnName === 'preview-token') {
        return {
          data: {
            token: 'signed-preview-token-123',
            expires_at: '2026-06-01T12:15:00.000Z',
            slug: 'summit-booth-abc123',
          },
          status: 200,
        };
      }
      if (fnName === 'publish-campaign') {
        return {
          error: 'Play quota exhausted for your current plan.',
          status: 403,
        };
      }
      return { error: 'Unknown', status: 404 };
    });

    renderWithProviders(
      <Routes>
        <Route path="/app/campaigns/:id" element={<CampaignBuilderPage />} />
      </Routes>,
      'editor',
      [`/app/campaigns/${CAMPAIGN_1_ID}`],
    );

    expect(await screen.findByRole('heading', { name: 'Summit Booth Challenge' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Publish' }));
    await user.click(screen.getByRole('button', { name: /Publish v2/i }));
    await user.click(await screen.findByRole('button', { name: 'Confirm publish' }));

    expect(
      await screen.findByText('Play quota exhausted for your current plan.'),
    ).toBeInTheDocument();
    expect(mockState.versions).toHaveLength(1);
  });
});

describe('PlayStagePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-demo-key');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('loads public latest.json without authentication and renders the batch-2 stage shell', async () => {
    const quizConfig = buildDefaultConfig('quiz', '#0071E3');
    const publicJson = {
      schema_version: 1,
      slug: 'summit-booth-abc123',
      version_no: 2,
      published_at: '2026-02-01T12:00:00Z',
      format: quizConfig.format,
      game_settings: quizConfig.game_settings,
      brand: quizConfig.brand,
      lead_form: quizConfig.lead_form,
      consent: quizConfig.consent,
      schedule: quizConfig.schedule,
      prizes_text: quizConfig.prizes_text,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => publicJson,
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/play/summit-booth-abc123']}>
        <Routes>
          <Route path="/play/:slug" element={<PlayStagePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(publicJson.brand.welcome_text),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Start Challenge/i }),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      'https://demo.supabase.co/storage/v1/object/public/published-assets/summit-booth-abc123/latest.json',
    );
  });

  it('loads draft preview via ?preview=<token>', async () => {
    const draftCfg = buildDefaultConfig('reaction_tap', '#1D1D1F');
    draftCfg.brand.welcome_text = 'Preview Draft Banner Ready';

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ config: draftCfg, signed_assets: {} }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/play/summit-booth-abc123?preview=tok123']}>
        <Routes>
          <Route path="/play/:slug" element={<PlayStagePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Draft preview')).toBeInTheDocument();
    expect(
      screen.getByText('Preview Draft Banner Ready'),
    ).toBeInTheDocument();
  });
});
