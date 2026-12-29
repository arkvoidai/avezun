import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export function useStageWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return;
    const wakeLock = (
      navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }
    ).wakeLock;

    if (!wakeLock || typeof wakeLock.request !== 'function') {
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    async function acquire() {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        sentinel = await wakeLock!.request('screen');
      } catch {
        // Wake Lock not permitted in iframe/battery saver mode
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    }

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [active]);
}
