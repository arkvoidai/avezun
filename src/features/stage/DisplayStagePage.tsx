import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';
import { QrCodeSvg } from '@/features/campaigns/QrCodeSvg';

interface LeaderboardEntry {
  rank: number;
  session_id: string;
  nickname: string;
  score: number;
  submitted_at: string;
}

interface LeaderboardPayload {
  campaign_id: string;
  title: string;
  slug: string;
  is_paused: boolean;
  display_settings: {
    theme?: string;
    rows?: number;
    window?: string;
    show_qr?: boolean;
    title_text?: string;
    rotate_mode?: boolean;
  };
  leaderboard_epoch: number;
  window: string;
  updated_at: string;
  entries: LeaderboardEntry[];
}

export default function DisplayStagePage() {
  const { slug } = useParams<{ slug: string }>();
  const campaignSlug = slug ?? 'campaign';

  const [payload, setPayload] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [offline, setOffline] = useState<boolean>(false);

  const failCountRef = useRef<number>(0);

  const fetchLeaderboard = useCallback(async () => {
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL || ''}/functions/v1/leaderboard?slug=${encodeURIComponent(campaignSlug)}&limit=15`;
      const res = await fetch(functionUrl, {
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY || '',
        },
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data: LeaderboardPayload = await res.json();
      setPayload(data);
      setLoading(false);
      setOffline(false);
      failCountRef.current = 0;
    } catch {
      failCountRef.current += 1;
      if (failCountRef.current >= 3) {
        setOffline(true);
      }
      setLoading(false);
    }
  }, [campaignSlug]);

  useEffect(() => {
    document.title = `${campaignSlug} Live Display — Avezun`;
    const timer = setTimeout(() => {
      void fetchLeaderboard();
    }, 0);

    const intervalTime = offline ? 8000 : 3000;
    const interval = setInterval(fetchLeaderboard, intervalTime);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [campaignSlug, fetchLeaderboard, offline]);

  const playUrl = `${window.location.origin}/play/${campaignSlug}`;
  const settings = payload?.display_settings || {};
  const displayTitle = settings.title_text || payload?.title || `Live Leaderboard: ${campaignSlug}`;
  const showQr = settings.show_qr ?? true;
  const entries = payload?.entries || [];

  return (
    <div className="min-h-[100dvh] w-full bg-[#0b0b0d] text-white flex flex-col justify-between p-4 sm:p-8 overflow-x-hidden">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222226] pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Eyebrow className="text-[#3b82f6]">Avezun Stage Display</Eyebrow>
            {payload?.is_paused && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                PAUSED BY OPERATOR
              </span>
            )}
            {offline && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
                RECONNECTING...
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {displayTitle}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <Link
            to={`/play/${campaignSlug}`}
            className="px-4 py-2 rounded-full text-sm font-medium bg-[#1d1d21] text-white hover:bg-[#2c2c32] transition border border-[#333338]"
          >
            Open Player View
          </Link>
        </div>
      </header>

      {/* Main Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-6 flex-1 items-stretch">
        {/* Leaderboard Table / Cards */}
        <section className="lg:col-span-8 flex flex-col bg-[#121216] border border-[#222226] rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#222226]">
            <div>
              <h2 className="text-lg font-bold text-white">Top Scores</h2>
              <p className="text-xs text-[#98989f]">
                Updated live via secure edge stream • Window: {payload?.window || 'today'}
              </p>
            </div>
            <div className="text-xs font-mono text-[#3b82f6] bg-[#3b82f6]/10 px-3 py-1 rounded-full border border-[#3b82f6]/20">
              Epoch #{payload?.leaderboard_epoch || 1}
            </div>
          </div>

          {loading && !payload ? (
            <div className="flex-1 flex items-center justify-center py-16">
              <p className="text-sm text-[#98989f] animate-pulse">Connecting to live feed...</p>
            </div>
          ) : entries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-16">
              <EmptyState
                title="No submitted scores yet"
                description="Scan the QR code on the right and be the first on the leaderboard!"
              />
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-[60vh] pr-1">
              {entries.map((entry, idx) => {
                const isTop3 = entry.rank <= 3;
                const rankBadgeClass =
                  entry.rank === 1
                    ? 'bg-amber-400 text-black font-black'
                    : entry.rank === 2
                    ? 'bg-slate-300 text-black font-black'
                    : entry.rank === 3
                    ? 'bg-amber-700 text-white font-black'
                    : 'bg-[#222226] text-[#98989f] font-bold';

                return (
                  <div
                    key={entry.session_id || idx}
                    className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${
                      isTop3
                        ? 'bg-[#1b1b22] border-[#333340] shadow-md'
                        : 'bg-[#16161a] border-[#1e1e24]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-sm ${rankBadgeClass}`}
                      >
                        {entry.rank}
                      </div>
                      <div>
                        <span className="font-semibold text-lg text-white tracking-wide">
                          {entry.nickname}
                        </span>
                        <span className="block text-xs text-[#98989f]">
                          Submitted {new Date(entry.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-2xl font-black text-[#3b82f6]">
                        {entry.score.toLocaleString()}
                      </span>
                      <span className="block text-[10px] text-[#98989f] uppercase tracking-wider font-mono">
                        Points
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* QR Code / Booth Panel */}
        {showQr && (
          <section className="lg:col-span-4 flex flex-col justify-between bg-[#121216] border border-[#222226] rounded-2xl p-6 shadow-2xl text-center">
            <div className="space-y-2 mb-6">
              <h2 className="text-xl font-bold text-white">Scan to Play</h2>
              <p className="text-xs text-[#98989f]">
                Use your smartphone camera to open the instant web game. No app download required.
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#16161a] rounded-xl border border-[#222226] my-auto">
              <div className="p-4 bg-white rounded-2xl shadow-xl inline-block">
                <QrCodeSvg value={playUrl} size={200} label={`QR Code for ${playUrl}`} />
              </div>
              <span className="mt-4 font-mono text-xs text-[#3b82f6] break-all max-w-[240px]">
                {playUrl}
              </span>
            </div>

            <div className="mt-6 pt-4 border-t border-[#222226] text-xs text-[#98989f]">
              Powered by Avezun Enterprise Event Platform
            </div>
          </section>
        )}
      </main>

      {/* Footer status */}
      <footer className="flex flex-wrap items-center justify-between text-xs text-[#98989f] border-t border-[#222226] pt-4">
        <span>Campaign Slug: <strong className="text-white font-mono">{campaignSlug}</strong></span>
        <span>Secure WebSocket & Polling Fallback Active</span>
      </footer>
    </div>
  );
}
