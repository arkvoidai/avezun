import { useState, useEffect, useCallback, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Eyebrow } from '@/components/Eyebrow';

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  plan_key?: string;
  status?: string;
  created_at: string;
}

export function PlatformAdminPage() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  // Grant plan form state
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [planKey, setPlanKey] = useState('pro');
  const [whiteLabel, setWhiteLabel] = useState(false);
  const [customDomain, setCustomDomain] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAdminData = useCallback(async () => {
    try {
      const { data: adminCheck } = await supabase.rpc('is_platform_admin');
      if (!adminCheck) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      setIsAdmin(true);

      const { data: orgsData, error: orgErr } = await supabase
        .from('organisations')
        .select('*')
        .order('created_at', { ascending: false });

      if (orgErr) throw orgErr;
      setOrgs(orgsData || []);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Platform Admin Console — Avezun';
    const timer = setTimeout(() => {
      void loadAdminData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAdminData]);

  const handleGrantPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrgId) return;

    startTransition(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-grant-plan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            org_id: selectedOrgId,
            plan_key: planKey,
            white_label: whiteLabel,
            custom_domain: customDomain,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        showToast('Plan granted successfully with entitlements');
        await loadAdminData();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(`Error: ${message}`);
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-400 animate-pulse">Verifying platform admin access...</p>
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
        <div className="bg-slate-800 border border-slate-700 p-8 rounded-2xl max-w-md w-full text-center space-y-4">
          <h1 className="text-xl font-bold text-rose-400">Access Denied (403)</h1>
          <p className="text-sm text-slate-300">You do not have platform administrator privileges.</p>
          <button
            onClick={() => navigate('/app')}
            className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition"
          >
            Return to Workspace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white pb-16">
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-blue-600 text-white px-4 py-3 rounded-xl shadow-2xl text-sm font-medium animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="space-y-0.5">
            <Eyebrow className="text-blue-400">Avezun Master Control</Eyebrow>
            <h1 className="text-2xl font-bold text-white">Platform Administration Console</h1>
          </div>
          <button
            onClick={() => navigate('/app')}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-sm font-medium transition"
          >
            Exit to Workspace
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Grant Plan Section */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-6">
          <h2 className="text-lg font-bold text-white">Grant Plan & Entitlements</h2>
          <form onSubmit={handleGrantPlan} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label htmlFor="org-select" className="block text-xs font-semibold text-slate-400 mb-1">Organisation</label>
              <select
                id="org-select"
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                required
              >
                <option value="">Select organisation...</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name} ({o.slug})</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plan-select" className="block text-xs font-semibold text-slate-400 mb-1">Plan Template</label>
              <select
                id="plan-select"
                value={planKey}
                onChange={(e) => setPlanKey(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="free">Free Trial</option>
                <option value="starter">Starter Event (£299)</option>
                <option value="pro">Professional Agency (£799)</option>
                <option value="enterprise">Enterprise Custom (£1,999)</option>
                <option value="custom">Unlimited Custom</option>
              </select>
            </div>

            <div className="flex items-center gap-4 py-2">
              <label htmlFor="whitelabel-checkbox" className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  id="whitelabel-checkbox"
                  type="checkbox"
                  checked={whiteLabel}
                  onChange={(e) => setWhiteLabel(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-blue-600"
                />
                White-label
              </label>
              <label htmlFor="customdomain-checkbox" className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  id="customdomain-checkbox"
                  type="checkbox"
                  checked={customDomain}
                  onChange={(e) => setCustomDomain(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-blue-600"
                />
                Custom Domain
              </label>
            </div>

            <button
              type="submit"
              disabled={actionLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition shadow-sm"
            >
              Grant Entitlements
            </button>
          </form>
        </div>

        {/* Organisations Table */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Registered Organisations ({orgs.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-700 text-xs font-semibold text-slate-400 uppercase">
                  <th className="p-3">Name</th>
                  <th className="p-3">Slug</th>
                  <th className="p-3">Plan Key</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700 text-sm">
                {orgs.map((o) => (
                  <tr key={o.id}>
                    <td className="p-3 font-semibold text-white">{o.name}</td>
                    <td className="p-3 font-mono text-xs text-slate-400">{o.slug}</td>
                    <td className="p-3 uppercase font-mono text-xs text-blue-400">{o.plan_key || 'free'}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${o.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                        {o.status || 'active'}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-slate-400">{new Date(o.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
