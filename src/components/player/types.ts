export type SourceKind = 'hls' | 'file' | 'embed' | 'youtube';

export interface SurfaceCapabilities {
  seek: boolean;
  timeline: boolean;
  speed: boolean;
  volume: boolean;
  audioTracks: boolean;
  subtitles: boolean;
  qualityLevels: boolean;
  pip: boolean;
  airplay: boolean;
  gestures: boolean;
  progressSave: boolean;
}

export interface BrowserAudioTrack {
  id?: string;
  label?: string;
  language?: string;
  enabled: boolean;
}

export interface BrowserAudioTrackList extends ArrayLike<BrowserAudioTrack> {
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

export type VideoWithOptionalAudioTracks = HTMLVideoElement & {
  audioTracks?: BrowserAudioTrackList;
  webkitShowPlaybackTargetPicker?: () => void;
};

export type VideoWithOptionalNativeFullscreen = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

export interface WakeLockSentinelLike extends EventTarget {
  release(): Promise<void>;
  released: boolean;
}

export interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

export type NavigatorWithOptionalWakeLock = Navigator & {
  wakeLock?: WakeLockLike;
};

export type MediaSessionLike = MediaSession;

export type WindowWithAirPlayEvent = Window & {
  WebKitPlaybackTargetAvailabilityEvent?: new (...args: never[]) => Event;
};
