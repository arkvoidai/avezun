import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';

interface ReportData {
  campaign_name: string;
  slug: string;
  client_name: string;
  generated_at: string;
  metrics: {
    total_plays: number;
    verified_plays: number;
    rejected_plays: number;
    unique_devices: number;
    average_score: number;
    median_score: number;
    completion_rate: number;
    leads_collected: number;
    consents_recorded: number;
  };
  plays_by_hour: Record<string, number>;
  plays_by_day: Record<string, number>;
  top_leaderboard: Array<{ rank: number; session_id: string; nickname: string; score: number; submitted_at: string }>;
}

export function CampaignReportPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportToken, setReportToken] = useState<string | null>(null);
  const [tokenExpires, setTokenExpires] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    async function loadReport() {
      if (!id) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const url = `${import.meta.env.VITE_SUPABASE_URL || ''}/functions/v1/report-data?campaign_id=${encodeURIComponent(id)}`;
        const res = await fetch(url, {
          headers: {
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY || '',
            'Authorization': `Bearer ${session?.access_token}`,
          },
        });
        if (!res.ok) throw new Error('Failed to load report data');
        const json = await res.json();
        setReport(json);
        document.title = `${json.campaign_name} Report — Avezun`;
      } catch (err: unknown) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    void loadReport();
  }, [id]);

  const handleGenerateLink = async (action: 'generate' | 'revoke') => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/report-link`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ campaign_id: id, action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed');

      if (action === 'revoke') {
        setReportToken(null);
        setTokenExpires(null);
        showToast('Report link revoked successfully');
      } else {
        setReportToken(json.report_token);
        setTokenExpires(json.expires_at);
        showToast('Shareable report link generated (valid 7 days)');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      showToast(`Error: ${message}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500 animate-pulse">Loading report aggregates...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-slate-50 p-12 text-center">
        <h1 className="text-xl font-bold text-slate-800">Report not found</h1>
        <Link to={`/app/campaigns/${id}`} className="text-blue-600 underline mt-4 inline-block">
          Return to campaign builder
        </Link>
      </div>
    );
  }

  const shareableUrl = reportToken ? `${window.location.origin}/r/${reportToken}` : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl text-sm font-medium animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-40 print:hidden">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to={`/app/campaigns/${id}`} className="text-xs text-blue-600 hover:underline">
              ← Back to Builder
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.print()}
              className="px-4 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
            >
              Print / Save PDF
            </button>
            <button
              onClick={() => handleGenerateLink(reportToken ? 'revoke' : 'generate')}
              className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition shadow-sm"
            >
              {reportToken ? 'Revoke Shared Link' : 'Create Shareable Link'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Report Container */}
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        {shareableUrl && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 space-y-2 print:hidden">
            <h2 className="text-sm font-bold text-blue-900">Active Shareable Link</h2>
            <code className="block bg-white p-3 rounded-xl border border-blue-200 text-xs font-mono text-blue-800 break-all select-all">
              {shareableUrl}
            </code>
            <p className="text-xs text-blue-700">Expires: {new Date(tokenExpires!).toLocaleString()}</p>
          </div>
        )}

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-12 space-y-8">
          <header className="border-b border-slate-200 pb-6 space-y-1">
            <Eyebrow className="text-blue-600">Avezun Event Analytics Report</Eyebrow>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{report.campaign_name}</h1>
            <p className="text-sm text-slate-500">Client: <strong className="text-slate-700">{report.client_name}</strong></p>
          </header>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <span className="block text-xs font-semibold text-slate-500 uppercase">Verified Plays</span>
              <span className="block font-mono text-3xl font-extrabold text-slate-900 mt-1">
                {report.metrics.verified_plays.toLocaleString()}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <span className="block text-xs font-semibold text-slate-500 uppercase">Completion Rate</span>
              <span className="block font-mono text-3xl font-extrabold text-blue-600 mt-1">
                {report.metrics.completion_rate}%
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <span className="block text-xs font-semibold text-slate-500 uppercase">Average Score</span>
              <span className="block font-mono text-3xl font-extrabold text-slate-900 mt-1">
                {report.metrics.average_score.toLocaleString()}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <span className="block text-xs font-semibold text-slate-500 uppercase">Leads Captured</span>
              <span className="block font-mono text-3xl font-extrabold text-slate-900 mt-1">
                {report.metrics.leads_collected.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Top Leaderboard</h2>
            {report.top_leaderboard.length === 0 ? (
              <EmptyState title="No submitted scores" description="Completed play sessions will appear here." />
            ) : (
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="p-4">Rank</th>
                      <th className="p-4">Nickname</th>
                      <th className="p-4 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {report.top_leaderboard.map((entry) => (
                      <tr key={entry.session_id || entry.rank}>
                        <td className="p-4 font-bold text-slate-700">#{entry.rank}</td>
                        <td className="p-4 font-semibold text-slate-900">{entry.nickname}</td>
                        <td className="p-4 font-mono font-bold text-blue-600 text-right">{entry.score.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <footer className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-400">
            <span>Report generated on {new Date(report.generated_at).toLocaleString()}</span>
            <span>Avezun Enterprise Event Platform</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
