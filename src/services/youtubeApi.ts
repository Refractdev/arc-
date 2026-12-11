export interface YouTubePlayerInstance {
  mute: () => void;
  unMute: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (volume: number) => void;
  destroy: () => void;
}

export interface YouTubeNamespace {
  Player: new (
    element: HTMLElement,
    options: Record<string, unknown>
  ) => YouTubePlayerInstance;
}

let ytApiPromise: Promise<YouTubeNamespace | null> | null = null;

export function loadYouTubeIframeAPI(): Promise<YouTubeNamespace | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);

  const win = window as Window & {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  };

  if (win.YT?.Player) {
    return Promise.resolve(win.YT);
  }

  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise((resolve) => {
    const previousReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve(win.YT ?? null);
    };

    let script = document.getElementById('yt-iframe-api') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'yt-iframe-api';
      script.src = 'https://www.youtube.com/iframe_api';
      script.addEventListener(
        'error',
        () => {
          ytApiPromise = null;
          resolve(null);
        },
        { once: true }
      );
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}
