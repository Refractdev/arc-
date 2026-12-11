import { useEffect } from 'react';
import type { MediaItem } from '../../../types';

interface UseMediaSessionOptions {
  video: HTMLVideoElement | null;
  item: MediaItem;
  episodeLabel: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  onNextEpisode: () => void;
}

export function useMediaSession({
  video,
  item,
  episodeLabel,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  onNextEpisode,
}: UseMediaSessionOptions) {
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !video) return;

    try {
      session.metadata = new MediaMetadata({
        title: item.title,
        artist: episodeLabel,
        album: item.title,
        artwork: item.logo || item.poster ? [
          { src: item.logo || item.poster, sizes: '512x512', type: 'image/jpeg' },
        ] : [],
      });
    } catch {
      session.metadata = null;
    }

    const handlers: Record<string, MediaSessionActionHandler> = {
      play: () => { void video.play().catch(() => undefined); },
      pause: () => video.pause(),
      seekbackward: (details) => {
        video.currentTime = Math.max(0, video.currentTime - (details.seekOffset || 10));
      },
      seekforward: (details) => {
        video.currentTime = Math.min(video.duration || Infinity, video.currentTime + (details.seekOffset || 10));
      },
      seekto: (details) => {
        if (details.seekTime !== undefined) video.currentTime = details.seekTime;
      },
      nexttrack: onNextEpisode,
    };

    for (const [action, handler] of Object.entries(handlers)) {
      try {
        session.setActionHandler(action as MediaSessionAction, handler);
      } catch {
        // The action is optional on this browser/platform.
      }
    }
    return () => {
      for (const action of Object.keys(handlers)) {
        try { session.setActionHandler(action as MediaSessionAction, null); } catch { /* optional action */ }
      }
      session.playbackState = 'none';
      session.metadata = null;
    };
  }, [video, item.id, item.title, item.logo, item.poster, episodeLabel, onNextEpisode]);

  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !video) return;
    session.playbackState = isPlaying ? 'playing' : video.paused ? 'paused' : 'none';
    if (duration > 0 && Number.isFinite(duration)) {
      try {
        session.setPositionState({
          duration,
          position: Math.min(currentTime, duration),
          playbackRate,
        });
      } catch {
        // Some implementations reject position updates for live or unsupported media.
      }
    }
  }, [video, isPlaying, currentTime, duration, playbackRate]);
}
