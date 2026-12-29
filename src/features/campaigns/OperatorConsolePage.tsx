import { useState, useEffect, useCallback, useTransition } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useOrg } from '@/features/auth/AuthContext';
import { supabase } from '@/lib/supabase';
import { QrCodeSvg } from '@/features/campaigns/QrCodeSvg';

interface PlaySessionRow {
  id: string;
  nickname: string;
  score: number;
  submitted_at: string;
  status: string;
  hidden: boolean;
}

interface CampaignRow {
  id: string;
  name: string;
  slug: string;
  is_paused: boolean;
  leaderboard_epoch: number;
  [key: string]: unknown;
}

export function OperatorConsolePage() {
  const { id } = useParams<{ id: string }>();
  const { organisation } = useOrg();
  const [campaign, setCampaign] = useState<CampaignRow | null>(null);
  const [sessions, setSessions] = useState<PlaySessionRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, startTransition] = useTransition();
  const [displayToken, setDisplayToken] = useState<string | null>(null);
  const [tokenExpires, setTokenExpires] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const { data: campData, error: campErr } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .single();

      if (campErr) throw campErr;
      setCampaign(campData);

      const { data: sessData, error: sessErr } = await supabase
        .from('play_sessions')
        .select('id, nickname, score, submitted_at, status, hidden')
        .eq('campaign_id', id)
        .eq('status', 'submitted')
        .order('submitted_at', { ascending: false })
        .limit(30);

      if (!sessErr && sessData) {
        setSessions(sessData);
      }
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    const interval = setInterval(loadData, 5000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [loadData]);

  // Supabase Realtime subscription
  useEffect(() => {
    if (!campaign || !organisation) return;
    const channelName = `org:${organisation.id}:campaign:${campaign.id}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'play_sessions', filter: `campaign_id=eq.${campaign.id}` },
        () => {
          void loadData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [campaign, organisation, loadData]);

  const handlePauseToggle = async () => {
    startTransition(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/operator-action`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            action: 'pause_toggle',
            campaign_id: id,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        setCampaign((prev) => (prev ? { ...prev, is_paused: json.is_paused } : null));
        showToast(json.is_paused ? 'Campaign paused successfully' : 'Campaign resumed');
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(`Error: ${message}`);
      }
    });
  };

  const handleHideScore = async (sessionId: string) => {
    startTransition(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/operator-action`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            action: 'hide_score',
            campaign_id: id,
            session_id: sessionId,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        await loadData();
        showToast(json.hidden ? 'Score hidden from leaderboard' : 'Score unhidden');
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(`Error: ${message}`);
      }
    });
  };

  const handleResetEpoch = async () => {
    if (!window.confirm('Reset leaderboard epoch? This clears the current board for a new event round.')) return;
    startTransition(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/operator-action`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            action: 'reset_epoch',
            campaign_id: id,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        setCampaign((prev) => (prev ? { ...prev, leaderboard_epoch: json.leaderboard_epoch } : null));
        await loadData();
        showToast('Leaderboard epoch reset successfully');
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(`Error: ${message}`);
      }
    });
  };

  const handleIssueDisplayToken = async () => {
    startTransition(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/display-token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ campaign_id: id }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        setDisplayToken(json.display_token);
        setTokenExpires(json.expires_at);
        showToast('Display token issued (valid for 12 hours)');
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(`Error: ${message}`);
      }
    });
  };

  if (loading) {
    return (
      <div className="p-8 max-w-7xl mx-auto text-center text-slate-500">
        Loading operator console...
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-8 max-w-7xl mx-auto text-center">
        <h1 className="text-xl font-bold text-slate-800">Campaign not found</h1>
        <Link to="/app/campaigns" className="text-blue-600 underline mt-4 inline-block">
          Return to campaigns
        </Link>
      </div>
    );
  }

  const displayUrl = `${window.location.origin}/display/${campaign.slug}`;
  const playUrl = `${window.location.origin}/play/${campaign.slug}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl text-sm font-medium animate-bounce">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Link to={`/app/campaigns/${id}`} className="text-xs text-blue-600 hover:underline">
                ← Back to Builder
              </Link>
              <span className="text-slate-300">•</span>
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-500">
                Operator Console
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {campaign.name}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handlePauseToggle}
              disabled={actionLoading}
              className={`px-5 py-3 rounded-xl font-semibold text-sm min-h-[48px] transition shadow-sm ${
                campaign.is_paused
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-rose-600 text-white hover:bg-rose-700'
              }`}
            >
              {campaign.is_paused ? 'Resume Campaign (Kill Switch Off)' : 'Pause Campaign (Kill Switch)'}
            </button>

            <button
              onClick={handleResetEpoch}
              disabled={actionLoading}
              className="px-4 py-3 rounded-xl font-semibold text-sm min-h-[48px] bg-slate-200 text-slate-700 hover:bg-slate-300 transition"
            >
              Reset Epoch (#{campaign.leaderboard_epoch || 1})
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Live Feed & Moderation */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Live Play Feed & Moderation</h2>
                <p className="text-xs text-slate-500">Latest submitted plays across the event booth.</p>
              </div>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold">
                Realtime Active
              </span>
            </div>

            {sessions.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No submitted plays recorded yet for this round.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
                {sessions.map((sess) => (
                  <div key={sess.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{sess.nickname}</span>
                        {sess.hidden && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] rounded font-medium">
                            HIDDEN
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(sess.submitted_at).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono font-bold text-lg text-blue-600">
                        {sess.score.toLocaleString()} pts
                      </span>
                      <button
                        onClick={() => handleHideScore(sess.id)}
                        disabled={actionLoading}
                        className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition ${
                          sess.hidden
                            ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        {sess.hidden ? 'Unhide' : 'Hide'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Display Links & QR Codes */}
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Big-Screen Display</h2>
              <p className="text-xs text-slate-500">Open the full screen leaderboard for booth TVs.</p>
            </div>

            <div className="space-y-3">
              <Link
                to={`/display/${campaign.slug}`}
                target="_blank"
                className="block w-full py-3 px-4 bg-slate-900 text-white rounded-xl text-center font-semibold text-sm hover:bg-slate-800 transition"
              >
                Open Big Screen Display ↗
              </Link>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center flex flex-col items-center">
                <QrCodeSvg value={displayUrl} size={160} label="Big Screen Display QR" />
                <span className="mt-3 font-mono text-[11px] text-slate-500 break-all">
                  {displayUrl}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Secure Display Token</h3>
              <p className="text-xs text-slate-500">
                Issue a cryptographically secure token for offline or restricted big-screen monitors.
              </p>
              <button
                onClick={handleIssueDisplayToken}
                disabled={actionLoading}
                className="w-full py-3 px-4 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition"
              >
                Issue 12-Hour Display Token
              </button>

              {displayToken && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2 text-xs">
                  <span className="font-semibold text-blue-900 block">Token Generated:</span>
                  <code className="bg-white p-2 rounded block font-mono text-blue-800 break-all select-all">
                    {displayToken}
                  </code>
                  <span className="text-[11px] text-blue-700 block">
                    Expires: {new Date(tokenExpires!).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Player Link QR */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <h3 className="text-sm font-bold text-slate-800">Player QR Code</h3>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 inline-block">
              <QrCodeSvg value={playUrl} size={140} label="Player Game QR" />
            </div>
            <span className="block font-mono text-[11px] text-slate-500 break-all">
              {playUrl}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
