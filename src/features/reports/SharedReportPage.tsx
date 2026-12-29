import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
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
  top_leaderboard: Array<{ rank: number; nickname: string; score: number; submitted_at: string }>;
}

export default function SharedReportPage() {
  const { token } = useParams<{ token: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadReport() {
      if (!token) return;
      try {
        const url = `${import.meta.env.VITE_SUPABASE_URL || ''}/functions/v1/report-data?token=${encodeURIComponent(token)}`;
        const res = await fetch(url, {
          headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY || '' },
        });
        if (!res.ok) throw new Error('Report link invalid, expired, or revoked.');
        const json = await res.json();
        setReport(json);
        document.title = `${json.campaign_name} Report — Avezun`;
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load report');
      } finally {
        setLoading(false);
      }
    }
    void loadReport();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500 animate-pulse">Loading shared event report...</p>
      </div>
    );
  }

  if (errorMsg || !report) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Report Unavailable</h1>
          <p className="text-sm text-slate-500">{errorMsg || 'This link may have expired or been revoked.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-slate-900 p-4 sm:p-12 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-12 space-y-8 print:shadow-none print:border-none">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <Eyebrow className="text-blue-600">Avezun Verified Event Report</Eyebrow>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{report.campaign_name}</h1>
            <p className="text-sm text-slate-500">Client: <strong className="text-slate-700">{report.client_name}</strong></p>
          </div>
          <button
            onClick={() => window.print()}
            className="px-5 py-2.5 bg-slate-900 text-white rounded-full text-sm font-semibold hover:bg-slate-800 transition print:hidden"
          >
            Download / Print PDF
          </button>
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

        {/* Top Leaderboard Preview */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Top Leaderboard</h2>
          {report.top_leaderboard.length === 0 ? (
            <EmptyState title="No scores recorded" description="No scores submitted for this report window." />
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
          <span>Avezun Enterprise Event Analytics</span>
        </footer>
      </div>
    </div>
  );
}
