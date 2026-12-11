import { useEffect } from 'react';
import type { NavigatorWithOptionalWakeLock, WakeLockSentinelLike } from '../types';

export function useWakeLock(isPlaying: boolean) {
  useEffect(() => {
    const wakeLock = (navigator as NavigatorWithOptionalWakeLock).wakeLock;
    if (!wakeLock || !isPlaying) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let disposed = false;
    const request = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      try {
        sentinel = await wakeLock.request('screen');
      } catch {
        sentinel = null;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void request();
      }
    };

    void request();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (sentinel && !sentinel.released) void sentinel.release().catch(() => undefined);
    };
  }, [isPlaying]);
}
