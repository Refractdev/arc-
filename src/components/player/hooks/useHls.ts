import { useEffect, useRef } from 'react';
import Hls from 'hls.js';
import type { StreamSource } from '../../../types';

interface UseHlsOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  stream: StreamSource | undefined;
  initialTime: number;
  onSourceStarted: () => void;
  onPlayRejected: () => void;
  onSourceFailure: () => void;
  onHlsUpdate: () => void;
  autoPlay?: boolean;
}

export function useHls({
  videoRef,
  stream,
  initialTime,
  onSourceStarted,
  onPlayRejected,
  onSourceFailure,
  onHlsUpdate,
  autoPlay = true,
}: UseHlsOptions) {
  const hlsRef = useRef<Hls | null>(null);
  const autoPlayRef = useRef(autoPlay);
  autoPlayRef.current = autoPlay;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) {
      hlsRef.current?.destroy();
      hlsRef.current = null;
      return;
    }

    onSourceStarted();
    hlsRef.current?.destroy();
    hlsRef.current = null;

    let sourceReady = false;
    let playbackAttempted = false;
    let disposed = false;
    const attemptPlay = () => {
      if (disposed || playbackAttempted || !sourceReady || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
      playbackAttempted = true;
      if (Number.isFinite(initialTime) && initialTime > 5 && video.currentTime < 2 && Number.isFinite(video.duration) && video.duration > 1) {
        try {
          video.currentTime = Math.min(initialTime, video.duration - 1);
        } catch {
          // A source can change state between metadata and this seek.
        }
      }
      if (!autoPlayRef.current) return;
      void video.play().catch((error: unknown) => {
        const name = error instanceof Error ? error.name : '';
        if (name === 'NotAllowedError') onPlayRejected();
        else if (name !== 'AbortError') onSourceFailure();
      });
    };
    video.addEventListener('loadedmetadata', attemptPlay);
    const isHls = stream.type === 'HLS' || stream.url.toLowerCase().includes('.m3u8');

    if (isHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      sourceReady = true;
      video.src = stream.url;
      video.load();
      attemptPlay();
    } else if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      let attemptedRecovery = false;
      hls.loadSource(stream.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        onHlsUpdate();
        sourceReady = true;
        attemptPlay();
      });
      hls.on(Hls.Events.LEVELS_UPDATED, onHlsUpdate);
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, onHlsUpdate);
      hls.on(Hls.Events.LEVEL_SWITCHED, onHlsUpdate);
      hls.on(Hls.Events.FRAG_BUFFERED, onHlsUpdate);
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (!attemptedRecovery && data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          attemptedRecovery = true;
          hls.startLoad();
          return;
        }
        if (!attemptedRecovery && data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          attemptedRecovery = true;
          hls.recoverMediaError();
          return;
        }
        onSourceFailure();
      });
    } else {
      sourceReady = true;
      video.src = stream.url;
      video.load();
      attemptPlay();
    }

    return () => {
      disposed = true;
      video.removeEventListener('loadedmetadata', attemptPlay);
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [stream?.id]);

  return hlsRef;
}
