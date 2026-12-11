import { useEffect, useRef } from 'react';

interface UseProgressSaveOptions {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  episodeKey: string;
  saveProgress: (currentTime: number, duration: number, force?: boolean) => void;
  intervalMs?: number;
}

export function useProgressSave({
  isPlaying,
  currentTime,
  duration,
  episodeKey,
  saveProgress,
  intervalMs = 5000,
}: UseProgressSaveOptions) {
  const latestRef = useRef({ currentTime, duration, saveProgress });
  const watchedMarkedRef = useRef(false);
  latestRef.current = { currentTime, duration, saveProgress };

  useEffect(() => {
    watchedMarkedRef.current = false;
  }, [episodeKey]);

  useEffect(() => {
    if (!isPlaying) return;
    const save = () => {
      const latest = latestRef.current;
      if (!Number.isFinite(latest.duration) || latest.duration <= 0) return;
      if (latest.duration - latest.currentTime <= 60 && !watchedMarkedRef.current) {
        watchedMarkedRef.current = true;
        latest.saveProgress(latest.duration, latest.duration, true);
        return;
      }
      latest.saveProgress(latest.currentTime, latest.duration, true);
    };
    const interval = setInterval(save, intervalMs);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') save();
    };
    const onPageHide = () => save();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [episodeKey, intervalMs, isPlaying]);
}
