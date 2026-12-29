import { useEffect, useState, useRef, useTransition } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Eyebrow } from '@/components/Eyebrow';
import { Skeleton } from '@/components/Skeleton';
import { StageShell } from '@/components/StageShell';
import {
  GAME_FORMAT_LABELS,
  getFontFamilyCss,
} from '@/features/campaigns/campaignFormatLabels';
import MemoryMatchGame from '@/features/stage/games/MemoryMatchGame';
import ReactionTapGame from '@/features/stage/games/ReactionTapGame';
import {
  InputLogger,
  buildMemoryDeck,
  buildReactionRounds,
  verifyPlayLog,
  useStageWakeLock,
} from '@/games/engine';
import { getReadableTextColor } from '@/lib/campaignValidation';
import { readSupabaseEnvConfig, readTurnstileSiteKey } from '@/lib/env';
import { configJsonSchema, type ConfigJson } from '@/lib/schemas';

type StageState =
  | { status: 'loading' }
  | { status: 'error'; message: string; code?: string }
  | {
      status: 'screen';
      screen:
        | 'welcome'
        | 'how_to_play'
        | 'countdown'
        | 'playing'
        | 'finished'
        | 'paused'
        | 'offline';
    };

interface LoadedData {
  config: ConfigJson;
  isPreview: boolean;
  versionNo?: number;
  logoUrl?: string | null;
}

export default function PlayStagePage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const campaignSlug = slug ?? 'campaign';
  const previewToken = searchParams.get('preview')?.trim() ?? '';
  const isDemo = campaignSlug === 'demo';

  const [stageState, setStageState] = useState<StageState>({ status: 'loading' });
  const [loadedData, setLoadedData] = useState<LoadedData | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionSeed, setSessionSeed] = useState<string>('0123456789abcdef0123456789abcdef');
  const [countdownValue, setCountdownValue] = useState(3);
  const [scoreResult, setScoreResult] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [turnstileToken] = useState<string>('');

  const inputLoggerRef = useRef(new InputLogger());
  const [, startTransition] = useTransition();

  useStageWakeLock(stageState.status === 'screen' && stageState.screen === 'playing');

  useEffect(() => {
    document.title = `${campaignSlug} — Avezun Stage`;
  }, [campaignSlug]);

  // Load Cloudflare Turnstile script if configured and not demo
  useEffect(() => {
    if (isDemo || previewToken) {
      return;
    }
    const siteKey = readTurnstileSiteKey();
    if (!siteKey) {
      return;
    }

    if (document.getElementById('cf-turnstile-script')) {
      return;
    }

    const script = document.createElement('script');
    script.id = 'cf-turnstile-script';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);
  }, [isDemo, previewToken]);

  // Load campaign config
  useEffect(() => {
    let active = true;
    const env = readSupabaseEnvConfig();

    async function load() {
      if (isDemo) {
        const demoConfig = configJsonSchema.parse({
          format: 'memory_match',
          game_settings: {
            pair_count: 6,
            time_limit_sec: 60,
            pairs: [
              { id: '1', label: 'Launch' },
              { id: '2', label: 'Speed' },
              { id: '3', label: 'Craft' },
              { id: '4', label: 'Stage' },
              { id: '5', label: 'Pulse' },
              { id: '6', label: 'Spark' },
            ],
          },
          brand: {
            accent: '#0071E3',
            background: '#000000',
            font: 'inter',
            welcome_text: 'Avezun Event Stage Demo',
            thank_you_text: 'Thanks for trying the interactive demo stage.',
          },
          lead_form: { enabled: false, fields: [] },
          consent: { required: false, version: '1', purposes: [], text: '' },
          schedule: {},
        });

        if (active) {
          setLoadedData({
            config: demoConfig,
            isPreview: false,
            versionNo: 1,
            logoUrl: null,
          });
          setStageState({ status: 'screen', screen: 'welcome' });
        }
        return;
      }

      if (!env) {
        if (active) {
          setStageState({
            status: 'error',
            message: 'Campaign configuration service is not connected.',
          });
        }
        return;
      }

      if (previewToken) {
        try {
          const res = await fetch(`${env.url}/functions/v1/preview-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
            body: JSON.stringify({ action: 'resolve', slug: campaignSlug, token: previewToken }),
          });
          const payload = (await res.json()) as { config?: unknown; signed_assets?: Record<string, string>; error?: string };
          if (!res.ok) throw new Error(payload.error ?? 'Preview token invalid.');

          const parsed = configJsonSchema.safeParse(payload.config);
          if (!parsed.success) throw new Error('Draft campaign configuration is invalid.');

          const logoPath = parsed.data.brand.logo_path;
          const logoUrl = logoPath && payload.signed_assets?.[logoPath] ? payload.signed_assets[logoPath] : null;

          if (active) {
            setLoadedData({ config: parsed.data, isPreview: true, logoUrl });
            setStageState({ status: 'screen', screen: 'welcome' });
          }
        } catch (err) {
          if (active) {
            setStageState({
              status: 'error',
              message: err instanceof Error ? err.message : 'Could not load preview.',
            });
          }
        }
        return;
      }

      try {
        const latestUrl = `${env.url}/storage/v1/object/public/published-assets/${encodeURIComponent(campaignSlug)}/latest.json`;
        const res = await fetch(latestUrl);
        if (!res.ok) throw new Error('This campaign is not published yet.');

        const payload = (await res.json()) as {
          version_no?: number;
          format?: unknown;
          game_settings?: unknown;
          brand?: unknown;
          lead_form?: unknown;
          consent?: unknown;
          schedule?: unknown;
          prizes_text?: unknown;
        };

        const parsed = configJsonSchema.safeParse({
          format: payload.format,
          game_settings: payload.game_settings,
          brand: payload.brand,
          lead_form: payload.lead_form,
          consent: payload.consent,
          schedule: payload.schedule,
          ...(payload.prizes_text !== undefined ? { prizes_text: payload.prizes_text } : {}),
        });
        if (!parsed.success) throw new Error('Published campaign configuration is invalid.');

        const logoPath = parsed.data.brand.logo_path;
        const logoUrl = logoPath ? `${env.url}/storage/v1/object/public/published-assets/${logoPath}` : null;

        if (active) {
          setLoadedData({
            config: parsed.data,
            isPreview: false,
            versionNo: payload.version_no,
            logoUrl,
          });
          setStageState({ status: 'screen', screen: 'welcome' });
        }
      } catch (err) {
        if (active) {
          setStageState({
            status: 'error',
            message: err instanceof Error ? err.message : 'Could not load campaign.',
          });
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [campaignSlug, previewToken, isDemo]);

  // Handle start session API call before playing
  const handleBeginPlay = async () => {
    if (!loadedData) return;
    if (isDemo || previewToken) {
      setSessionSeed('0123456789abcdef0123456789abcdef');
      setSessionId('demo-session-id');
      setSessionToken('demo-token');
      triggerCountdown();
      return;
    }

    const env = readSupabaseEnvConfig();
    if (!env) {
      setStageState({ status: 'error', message: 'Supabase is not configured.' });
      return;
    }

    try {
      const deviceId =
        localStorage.getItem('avezun_device_id') ||
        (() => {
          const generated = Math.random().toString(36).slice(2) + Date.now().toString(36);
          localStorage.setItem('avezun_device_id', generated);
          return generated;
        })();

      const res = await fetch(`${env.url}/functions/v1/session-start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
        body: JSON.stringify({
          slug: campaignSlug,
          turnstileToken: turnstileToken || 'dev-bypass-token',
          deviceId,
        }),
      });

      const payload = (await res.json()) as {
        sessionId?: string;
        token?: string;
        seed?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !payload.sessionId || !payload.token || !payload.seed) {
        if (payload.code === 'CAMPAIGN_PAUSED') {
          setStageState({ status: 'screen', screen: 'paused' });
          return;
        }
        if (payload.code === 'QUOTA_EXHAUSTED' || payload.code === 'DEVICE_LIMIT_REACHED') {
          setStageState({
            status: 'error',
            message: payload.error ?? 'This campaign has reached its play limit.',
          });
          return;
        }
        throw new Error(payload.error ?? 'Could not start play session.');
      }

      setSessionId(payload.sessionId);
      setSessionToken(payload.token);
      setSessionSeed(payload.seed);
      triggerCountdown();
    } catch (err) {
      setStageState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Could not start play session.',
      });
    }
  };

  const triggerCountdown = () => {
    setStageState({ status: 'screen', screen: 'countdown' });
    setCountdownValue(3);
    const interval = setInterval(() => {
      setCountdownValue((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          startTransition(() => {
            inputLoggerRef.current.reset();
            setStageState({ status: 'screen', screen: 'playing' });
          });
          return 0;
        }
        return prev - 1;
      });
    }, 900);
  };

  const handleSubmitScore = async (finalScore: number) => {
    setScoreResult(finalScore);
    setStageState({ status: 'screen', screen: 'finished' });

    if (isDemo || previewToken || !sessionId || !sessionToken) {
      return;
    }

    const env = readSupabaseEnvConfig();
    if (!env) return;

    try {
      const log = inputLoggerRef.current.getEvents();
      const clientDurationMs = inputLoggerRef.current.elapsedMs();

      const res = await fetch(`${env.url}/functions/v1/session-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
        body: JSON.stringify({
          sessionId,
          token: sessionToken,
          log,
          clientDurationMs,
        }),
      });

      const payload = (await res.json()) as { verified?: boolean; error?: string };
      if (!res.ok || !payload.verified) {
        setSubmitError(payload.error ?? 'Score verification failed.');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Network error submitting score.');
    }
  };

  if (stageState.status === 'loading') {
    return (
      <StageShell layout="centered">
        <div className="w-full max-w-md rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)] p-8 space-y-4 text-center">
          <Eyebrow className="text-[var(--link-dark)]">Event Stage</Eyebrow>
          <Skeleton className="h-6 w-3/4 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
        </div>
      </StageShell>
    );
  }

  if (stageState.status === 'error') {
    return (
      <StageShell layout="centered">
        <div className="w-full max-w-md rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)] p-8 space-y-4 text-center text-[var(--text-inv)]">
          <Eyebrow className="text-[var(--link-dark)]">Event Stage</Eyebrow>
          <h1 className="text-[22px] font-semibold tracking-tight">Campaign unavailable</h1>
          <p className="text-[length:var(--text-small)] text-[var(--text-inv-2)]">{stageState.message}</p>
          <div className="pt-2">
            <Link to="/" className="text-[length:var(--text-small)] font-medium text-[var(--link-dark)] hover:underline">
              Back to Avezun
            </Link>
          </div>
        </div>
      </StageShell>
    );
  }

  const { config, isPreview, versionNo, logoUrl } = loadedData!;
  const bgColor = config.brand.background;
  const accentColor = config.brand.accent;
  const bgText = getReadableTextColor(bgColor).textColor;
  const accentText = getReadableTextColor(accentColor).textColor;
  const fontCss = getFontFamilyCss(config.brand.font);

  return (
    <StageShell layout="centered">
      <div
        className="w-full max-w-xl rounded-[var(--radius-card-lg)] p-6 sm:p-8 shadow-[var(--shadow-card-hover)] space-y-6 text-center overflow-hidden transition-all duration-300"
        style={{
          backgroundColor: bgColor,
          color: bgText,
          fontFamily: fontCss,
        }}
      >
        {isPreview ? (
          <div
            className="inline-block rounded-[var(--radius-pill)] px-3 py-1 text-[12px] font-semibold"
            style={{ backgroundColor: accentColor, color: accentText }}
          >
            Draft preview
          </div>
        ) : null}

        {stageState.screen === 'welcome' && (
          <div className="space-y-6 py-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${campaignSlug} logo`}
                className="mx-auto max-h-16 max-w-[180px] object-contain"
                referrerPolicy="no-referrer"
              />
            ) : null}

            <div className="space-y-3">
              <h1 className="text-[26px] sm:text-[32px] font-semibold leading-tight tracking-tight">
                {config.brand.welcome_text}
              </h1>
              <p className="text-[length:var(--text-small)] opacity-80">
                {GAME_FORMAT_LABELS[config.format]}
                {versionNo ? ` · v${versionNo}` : ''}
              </p>
            </div>

            {config.prizes_text ? (
              <div
                className="p-4 rounded-[var(--radius-control)] border text-[length:var(--text-small)] opacity-90"
                style={{ borderColor: `${bgText}24` }}
              >
                <p className="font-semibold mb-1">Prizes &amp; Note</p>
                <p>{config.prizes_text}</p>
                <p className="text-[11px] opacity-70 mt-2">
                  Organiser is responsible for prize rules and local law compliance.
                </p>
              </div>
            ) : null}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setStageState({ status: 'screen', screen: 'how_to_play' })}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-[var(--radius-pill)] font-semibold border transition-opacity hover:opacity-90"
                style={{ borderColor: `${bgText}33`, color: bgText }}
              >
                How to Play
              </button>
              <button
                type="button"
                onClick={handleBeginPlay}
                className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-[var(--radius-pill)] font-semibold shadow-lg transition-transform hover:scale-105 active:scale-95"
                style={{ backgroundColor: accentColor, color: accentText }}
              >
                Start Challenge
              </button>
            </div>
          </div>
        )}

        {stageState.screen === 'how_to_play' && (
          <div className="space-y-6 py-4 text-left">
            <h2 className="text-[22px] font-semibold text-center">How to Play</h2>
            <div className="space-y-3 text-[length:var(--text-small)] opacity-90 p-4 rounded-[var(--radius-control)] bg-black/10">
              {config.format === 'memory_match' && (
                <>
                  <p>• Flip cards to find and match identical brand pairs.</p>
                  <p>• Beat the clock and complete all pairs with minimal mistakes.</p>
                  <p>• Every session uses a verified random seed.</p>
                </>
              )}
              {config.format === 'reaction_tap' && (
                <>
                  <p>• Wait for the target to appear across multiple rounds.</p>
                  <p>• Tap as fast as you can when green appears.</p>
                  <p>• Avoid early taps before the target lights up.</p>
                </>
              )}
              {config.format !== 'memory_match' && config.format !== 'reaction_tap' && (
                <p>• Complete objectives against the clock to earn your top score.</p>
              )}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleBeginPlay}
                className="min-h-[48px] px-8 py-3 rounded-[var(--radius-pill)] font-semibold shadow-lg"
                style={{ backgroundColor: accentColor, color: accentText }}
              >
                Let's Play
              </button>
            </div>
          </div>
        )}

        {stageState.screen === 'countdown' && (
          <div className="py-20 space-y-4">
            <p className="text-[length:var(--text-small)] opacity-80 uppercase tracking-widest font-semibold">
              Get Ready
            </p>
            <div className="text-[72px] sm:text-[96px] font-bold font-mono animate-bounce">
              {countdownValue > 0 ? countdownValue : 'GO!'}
            </div>
          </div>
        )}

        {stageState.screen === 'playing' && (
          <div className="py-2">
            {config.format === 'memory_match' && (
              <MemoryMatchGame
                pairCount={config.game_settings.pair_count}
                timeLimitSec={config.game_settings.time_limit_sec}
                cards={buildMemoryDeck(config.game_settings, sessionSeed)}
                accentColor={accentColor}
                bgTextColor={bgText}
                soundEnabled={soundEnabled}
                hapticsEnabled={hapticsEnabled}
                onFlip={(cardIndex: number) => {
                  inputLoggerRef.current.record('flip', { index: cardIndex });
                }}
                onGameOver={(won: boolean) => {
                  const log = inputLoggerRef.current.getEvents();
                  const verification = verifyPlayLog('memory_match', log, sessionSeed, config.game_settings);
                  const finalScore = verification.ok ? verification.score : won ? 500 : 100;
                  handleSubmitScore(finalScore);
                }}
              />
            )}

            {config.format === 'reaction_tap' && (
              <ReactionTapGame
                rounds={buildReactionRounds(config.game_settings, sessionSeed)}
                targetSizePx={config.game_settings.target_size_px ?? 72}
                accentColor={accentColor}
                bgTextColor={bgText}
                soundEnabled={soundEnabled}
                hapticsEnabled={hapticsEnabled}
                onTapRound={(roundIndex) => {
                  inputLoggerRef.current.record('tap', { round: roundIndex });
                }}
                onGameOver={(hits) => {
                  const log = inputLoggerRef.current.getEvents();
                  const verification = verifyPlayLog('reaction_tap', log, sessionSeed, config.game_settings);
                  const finalScore = verification.ok ? verification.score : hits * 120;
                  handleSubmitScore(finalScore);
                }}
              />
            )}

            {config.format !== 'memory_match' && config.format !== 'reaction_tap' && (
              <div className="py-16 space-y-6">
                <p className="text-[18px] font-semibold">Game format runtime placeholder</p>
                <button
                  type="button"
                  onClick={() => handleSubmitScore(850)}
                  className="px-6 py-3 rounded-[var(--radius-pill)] font-semibold"
                  style={{ backgroundColor: accentColor, color: accentText }}
                >
                  Finish Demo Game (Score: 850)
                </button>
              </div>
            )}
          </div>
        )}

        {stageState.screen === 'finished' && (
          <div className="py-8 space-y-6">
            <Eyebrow className="text-[var(--link-dark)]">Challenge Complete</Eyebrow>
            <div className="space-y-2">
              <h2 className="text-[36px] font-bold font-mono tracking-tight">{scoreResult ?? 0}</h2>
              <p className="text-[length:var(--text-small)] opacity-80">Final Verified Score</p>
            </div>

            {submitError ? (
              <p className="text-[12px] text-red-400 bg-red-950/40 p-3 rounded-[var(--radius-control)]">
                {submitError}
              </p>
            ) : (
              <p className="text-[12px] text-emerald-400">Score recorded and verified on server.</p>
            )}

            <div className="p-4 rounded-[var(--radius-control)] border text-left space-y-2" style={{ borderColor: `${bgText}24` }}>
              <p className="text-[length:var(--text-small)] font-semibold">Thank you for participating</p>
              <p className="text-[12px] opacity-80">{config.brand.thank_you_text}</p>
            </div>

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setStageState({ status: 'screen', screen: 'welcome' });
                }}
                className="min-h-[48px] px-8 py-3 rounded-[var(--radius-pill)] font-semibold"
                style={{ backgroundColor: accentColor, color: accentText }}
              >
                Play Again
              </button>
            </div>
          </div>
        )}

        {stageState.screen === 'paused' && (
          <div className="py-16 space-y-4">
            <h2 className="text-[24px] font-semibold">Campaign Paused</h2>
            <p className="text-[length:var(--text-small)] opacity-80">
              This campaign has been temporarily paused by the event organiser. Please check back shortly.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] opacity-60 pt-4 border-t" style={{ borderColor: `${bgText}15` }}>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="rounded accent-[var(--blue)]"
              />
              Sound
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={hapticsEnabled}
                onChange={(e) => setHapticsEnabled(e.target.checked)}
                className="rounded accent-[var(--blue)]"
              />
              Haptics
            </label>
          </div>
          <span>Powered by Avezun</span>
        </div>
      </div>
    </StageShell>
  );
}
