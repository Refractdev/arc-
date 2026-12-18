import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  Check,
  Film,
  X,
  ArrowUpRight,
  MessageCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AddonManifest,
  MediaItem,
  StreamSource,
  SubtitleTrack,
  AppSettings,
} from '../../types';
import {
  fetchMetaDetails,
  fetchSubtitles,
  resolveStreams,
} from '../../services/addonService';
import { lockBodyScroll, unlockBodyScroll } from '../../services/scrollLock';
import { NativeSurface } from './surfaces/NativeSurface';
import { EmbedSurface } from './surfaces/EmbedSurface';
import { usePlayerState } from './hooks/usePlayerState';
import { useHls } from './hooks/useHls';
import { useIdleControls } from './hooks/useIdleControls';
import { useGestures } from './hooks/useGestures';
import { useMediaSession } from './hooks/useMediaSession';
import { useWakeLock } from './hooks/useWakeLock';
import { useProgressSave } from './hooks/useProgressSave';
import { NativeControls, PlayerPanel } from './controls/NativeControls';
import { MobileControls } from './controls/MobileControls';
import { PlayerSheet } from './sheets/PlayerSheet';
import { LoadingScreen } from './screens/LoadingScreen';
import { PauseScreen } from './screens/PauseScreen';
import { NextEpisodeCard } from './screens/NextEpisodeCard';
import { EndScreen } from './screens/EndScreen';
import type { BrowserAudioTrack, SourceKind, SurfaceCapabilities, VideoWithOptionalAudioTracks, VideoWithOptionalNativeFullscreen } from './types';
import { t } from '../../services/i18n';
import { DEFAULT_ADDONS } from '../../services/storage';
import { useCinemaRoom } from '../CinemaRoomProvider';
import { getSharedPositionMs } from '../../services/cinemaRoom';

const isPortugueseAudioTrack = (track: { label: string; language: string }) => {
  const language = track.language.toLowerCase().replace(/_/g, '-');
  const label = track.label.toLowerCase();
  return /^(pt|por|pob)(-|$)/.test(language) || /portugu[eê]s|portuguese|brazilian portuguese/.test(label);
};

const sourceProviderPriority = (name: string) => {
  const provider = name.toLowerCase();
  if (provider.includes('froststream')) return 3;
  if (provider.includes('fenixflix') || provider.includes('fenix')) return 2;
  if (provider.includes('torrentio')) return 1;
  if (provider.includes('cotonet')) return 1;
  return 0;
};

const prioritizePlaybackSources = (streams: StreamSource[]) =>
  [...streams].sort((a, b) => {
    const capability = (type: StreamSource['type']) => type === 'HLS' ? 3 : type === 'MP4' ? 2 : 1;
    const supported = capability(b.type) - capability(a.type);
    if (supported) return supported;
    return sourceProviderPriority(b.addonName) - sourceProviderPriority(a.addonName);
  });

export interface VideoPlayerProps {
  item: MediaItem;
  addons: AddonManifest[];
  settings: AppSettings;
  season?: number;
  episode?: number;
  initialTime?: number;
  onClose: () => void;
  onUpdateProgress: (currentTime: number, duration: number, force?: boolean) => void;
  onEpisodeChange?: (season: number, episode: number) => void;
  cinemaEnabled?: boolean;
}

function toWebVtt(subtitleText: string): string {
  const cleanText = subtitleText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return /^\s*WEBVTT(?:\s|$)/i.test(cleanText)
    ? cleanText
    : `WEBVTT\n\n${cleanText}`;
}

export const PlayerShell: React.FC<VideoPlayerProps> = ({
  item,
  addons,
  settings,
  season,
  episode,
  initialTime = 0,
  onClose,
  onUpdateProgress,
  onEpisodeChange,
  cinemaEnabled = false,
}) => {
  const cinema = useCinemaRoom();
  const cinemaRef = useRef(cinema);
  cinemaRef.current = cinema;
  const remoteSyncRef = useRef(false);
  const appliedCinemaRevisionRef = useRef(-1);
  const remoteSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cinemaStartTimerRef = useRef<number | null>(null);
  const cinemaCountdownTimerRef = useRef<number | null>(null);
  const [cinemaWhisperOpen, setCinemaWhisperOpen] = useState(false);
  const [cinemaWhisperText, setCinemaWhisperText] = useState('');
  const [cinemaCountdown, setCinemaCountdown] = useState<number | null>(null);
  const isIOS = typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isIPhone = typeof navigator !== 'undefined' && /iPhone|iPod/.test(navigator.userAgent);
  const isMobileDevice = typeof navigator !== 'undefined' &&
    (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches
  );
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobileViewport(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [showRotateHint, setShowRotateHint] = useState(false);
  useEffect(() => {
    if (!isMobileViewport || !window.matchMedia('(orientation: portrait)').matches) return;
    const storageKey = 'arc-mobile-player-rotate-hint-shown';
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, '1');
    setShowRotateHint(true);
    const timeout = window.setTimeout(() => setShowRotateHint(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [isMobileViewport]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const failedStreamIdsRef = useRef<Set<string>>(new Set());
  const activeStreamIdRef = useRef<string | null>(null);
  const sourceStallTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const allSourcesResolvedRef = useRef(false);
  const rotationPendingRef = useRef(false);
  const hasPublishedPlayableSourceRef = useRef(false);
  const subtitleTrackRef = useRef<HTMLTrackElement>(null);

  const [resolvedItem, setResolvedItem] = useState<MediaItem>(item);
  const [activeSeasonNum, setActiveSeasonNum] = useState<number | undefined>(
    season
  );
  const [activeEpisodeNum, setActiveEpisodeNum] = useState<number | undefined>(
    episode
  );

  const [streams, setStreams] = useState<StreamSource[]>([]);
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>([]);
  const [selectedStreamIndex, setSelectedStreamIndex] = useState(0);
  const [audioSourceMode, setAudioSourceMode] = useState<'automatic' | 'dubbed'>(settings.interfaceLanguage === 'pt' ? 'dubbed' : 'automatic');
  const [selectedSubUrl, setSelectedSubUrl] = useState<string>('');
  const [renderedSubtitleUrl, setRenderedSubtitleUrl] = useState('');
  const [subtitleLoading, setSubtitleLoading] = useState(false);

  const {
    state: playbackState,
    dispatch: dispatchPlayback,
    isPlaying,
    resolving,
    buffering,
  } = usePlayerState();
  const [retryNonce, setRetryNonce] = useState(0);
  const error = playbackState.error;
  const [playerToast, setPlayerToast] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>(
    settings.videoFit
  );
  const [subSize, setSubSize] = useState<AppSettings['subtitleSize']>(
    settings.subtitleSize
  );
  const [subStyle, setSubStyle] = useState<string>(
    settings.subtitleStyle || 'default'
  );
  const [subtitleColor, setSubtitleColor] = useState<AppSettings['subtitleColor']>(settings.subtitleColor);
  const sourceTimeoutSeconds = 8;
  const [autoNextCancelled, setAutoNextCancelled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [airPlayAvailable, setAirPlayAvailable] = useState(false);
  const [hlsRevision, setHlsRevision] = useState(0);
  const [nativeTracksRevision, setNativeTracksRevision] = useState(0);
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [subtitleOffset, setSubtitleOffset] = useState(0);
  const [showPauseOverlay, setShowPauseOverlay] = useState(false);
  const [showResumePill, setShowResumePill] = useState(false);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [activePanel, setActivePanel] = useState<PlayerPanel>('none');
  const [episodeSeasonTab, setEpisodeSeasonTab] = useState<number>(
    season || 1
  );
  const cueOriginalTimesRef = useRef(new WeakMap<TextTrackCue, { startTime: number; endTime: number }>());
  const lastTimeUpdateRef = useRef(0);
  const watchedEndMarkedRef = useRef(false);

  useEffect(() => {
    lockBodyScroll();
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      unlockBodyScroll();
    };
  }, []);

  const showToast = (msg: string) => {
    setPlayerToast(msg);
    setTimeout(() => {
      setPlayerToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  useEffect(() => {
    if (!selectedSubUrl) {
      setRenderedSubtitleUrl('');
      setSubtitleLoading(false);
      return;
    }

    const controller = new AbortController();
    let objectUrl = '';
    const isWebVttUrl = (() => {
      try {
        return new URL(selectedSubUrl).pathname.toLowerCase().endsWith('.vtt');
      } catch {
        return false;
      }
    })();

    setRenderedSubtitleUrl('');
    setSubtitleLoading(true);

    if (isWebVttUrl) {
      setRenderedSubtitleUrl(selectedSubUrl);
      setSubtitleLoading(false);
      return () => controller.abort();
    }

    fetch(selectedSubUrl, { signal: controller.signal, credentials: 'omit' })
      .then((response) => {
        if (!response.ok) throw new Error(`Subtitle request failed (${response.status})`);
        return response.text();
      })
      .then((subtitleText) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(
          new Blob([toWebVtt(subtitleText)], { type: 'text/vtt;charset=utf-8' })
        );
        setRenderedSubtitleUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) showToast('Could not load this subtitle');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSubtitleLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedSubUrl]);

  useEffect(() => {
    const trackElement = subtitleTrackRef.current;
    if (!trackElement || !renderedSubtitleUrl) return;
    const showTrack = () => {
      trackElement.track.mode = selectedSubUrl ? 'showing' : 'disabled';
    };
    trackElement.addEventListener('load', showTrack);
    if (trackElement.readyState === 2) showTrack();
    return () => trackElement.removeEventListener('load', showTrack);
  }, [renderedSubtitleUrl, selectedSubUrl]);

  useEffect(() => {
    setActiveSeasonNum(season);
    setActiveEpisodeNum(episode);
    if (season) setEpisodeSeasonTab(season);
  }, [season, episode]);

  useEffect(() => {
    let isMounted = true;
    dispatchPlayback({ type: 'RESOLVE_STARTED' });
    setSubtitles([]);
    setSelectedSubUrl('');
    setStreams([]);
    activeStreamIdRef.current = null;
    allSourcesResolvedRef.current = false;
    rotationPendingRef.current = false;
    hasPublishedPlayableSourceRef.current = false;
    failedStreamIdsRef.current.clear();

    const loadAll = async () => {
      let hydrated = item;
      const needsMeta =
        !item.moviedbId ||
        ((item.type === 'series' || item.type === 'anime') &&
          (!item.seasons || item.seasons.length === 0));
      // Metadata and subtitles are useful, but neither should hold up stream
      // discovery. Start metadata in parallel and only wait for it when an
      // episode number cannot be determined from the selected episode.
      const metaPromise = needsMeta
        ? fetchMetaDetails(item.id, item.type, addons).catch(() => null)
        : Promise.resolve(null);
      const hasExplicitEpisode =
        (item.type !== 'series' && item.type !== 'anime') ||
        ((activeSeasonNum ?? season) !== undefined && (activeEpisodeNum ?? episode) !== undefined);
      if (!hasExplicitEpisode && needsMeta) {
        hydrated = (await metaPromise) || item;
      }
      if (!isMounted) return;
      setResolvedItem(hydrated);

      const targetSeason =
        activeSeasonNum ??
        (hydrated.seasons && hydrated.seasons.length > 0
          ? hydrated.seasons[0].seasonNumber
          : undefined);
      const targetEpisode =
        activeEpisodeNum ??
        (hydrated.seasons && hydrated.seasons.length > 0
          ? hydrated.seasons[0].episodes[0]?.episode
          : undefined);

      if (targetSeason !== activeSeasonNum) setActiveSeasonNum(targetSeason);
      if (targetEpisode !== activeEpisodeNum) setActiveEpisodeNum(targetEpisode);
      if (targetSeason) setEpisodeSeasonTab(targetSeason);

      const portugueseOnly = settings.interfaceLanguage === 'pt' || audioSourceMode === 'dubbed';
      const fenixFlix = addons.find((addon) => addon.id === 'com.fenixflix')
        || DEFAULT_ADDONS.find((addon) => addon.id === 'com.fenixflix');
      const cotonet = addons.find((addon) => addon.id === 'org.cotonet.addon' || addon.transportUrl.includes('cotonetnet-cotonet.hf.space'))
        || DEFAULT_ADDONS.find((addon) => addon.id === 'org.cotonet.addon');
      const frostStream = addons.find((addon) => addon.id === 'com.froststream')
        || DEFAULT_ADDONS.find((addon) => addon.id === 'com.froststream');
      const torrentio = addons.filter((addon) => addon.enabled && addon.id.toLowerCase().includes('torrentio'));
      const streamAddons = portugueseOnly
        ? [frostStream, fenixFlix, cotonet, ...torrentio]
            .filter((addon): addon is NonNullable<typeof addon> => Boolean(addon))
            .map((addon) => ({ ...addon, enabled: true }))
        : addons;
      const subtitlesPromise = fetchSubtitles(
        hydrated.imdbId || hydrated.id,
        hydrated.type,
        addons,
        targetSeason,
        targetEpisode
      ).catch(() => [] as SubtitleTrack[]);
      const publishPartialStreams = (partialStreams: StreamSource[]) => {
        if (!isMounted || partialStreams.length === 0) return;
        const partialList = prioritizePlaybackSources(partialStreams);
        setStreams(partialList);
        if (rotationPendingRef.current) {
          const nextIndex = partialList.findIndex((stream) => !failedStreamIdsRef.current.has(stream.id));
          if (nextIndex >= 0) {
            rotationPendingRef.current = false;
            setSelectedStreamIndex(nextIndex);
          }
        } else if (activeStreamIdRef.current) {
          const activeIndex = partialList.findIndex((stream) => stream.id === activeStreamIdRef.current);
          if (activeIndex >= 0) setSelectedStreamIndex(activeIndex);
        }
        if (!hasPublishedPlayableSourceRef.current && partialList.some((stream) => ['HLS', 'MP4', 'WEBM'].includes(stream.type))) {
          hasPublishedPlayableSourceRef.current = true;
          dispatchPlayback({ type: 'RESOLVE_COMPLETED', hasSource: true });
        }
      };
      let resolvedStreams = await resolveStreams(
        hydrated,
        streamAddons,
        settings,
        targetSeason,
        targetEpisode,
        publishPartialStreams
      ).catch(() => [] as StreamSource[]);

      // If the Portuguese providers are temporarily unavailable for this title,
      // keep playback useful by searching the user's other enabled providers too.
      if (portugueseOnly && resolvedStreams.length === 0) {
        const fallbackAddons = addons.filter((addon) => addon.enabled);
        if (fallbackAddons.length > 0) {
          setPlayerToast('Sem fonte em português; a procurar outras fontes…');
          resolvedStreams = await resolveStreams(
            hydrated,
            fallbackAddons,
            settings,
            targetSeason,
            targetEpisode,
            publishPartialStreams
          ).catch(() => [] as StreamSource[]);
        }
      }
      allSourcesResolvedRef.current = true;

      const detailed = await metaPromise;
      if (detailed) hydrated = detailed;

      if (!isMounted) return;
      setResolvedItem(hydrated);
      const streamList = prioritizePlaybackSources(resolvedStreams);
      const streamSubtitleList = streamList.flatMap((stream) => stream.subtitles || []);
      setSubtitles(streamSubtitleList);
      setStreams(streamList);
      const activeStreamId = activeStreamIdRef.current;
      const activeIndex = rotationPendingRef.current
        ? streamList.findIndex((stream) => !failedStreamIdsRef.current.has(stream.id))
        : activeStreamId
        ? streamList.findIndex((stream) => stream.id === activeStreamId)
        : -1;
      const rotationFailed = rotationPendingRef.current && activeIndex < 0;
      if (rotationPendingRef.current && activeIndex >= 0) rotationPendingRef.current = false;
      if (rotationFailed) {
        rotationPendingRef.current = false;
        dispatchPlayback({
          type: 'FAIL',
          message: 'Arc tentou as fontes disponíveis, mas nenhuma conseguiu iniciar. Tenta outra fonte.',
        });
      } else {
        setSelectedStreamIndex(activeIndex >= 0 ? activeIndex : 0);
      }
      if (activeIndex < 0 && !rotationFailed) {
        dispatchPlayback({
          type: 'RESOLVE_COMPLETED',
          hasSource: streamList.some(
            (stream) => stream.type === 'HLS' || stream.type === 'MP4' || stream.type === 'WEBM'
          ),
        });
      }

      // Subtitle providers are independent from video providers. Their lookup
      // should not delay the source list or trigger a false no-source error.
      void subtitlesPromise.then((subtitleList) => {
        if (!isMounted) return;
        const allSubtitleTracks = Array.from(
          new Map(
            [...streamSubtitleList, ...subtitleList].map((track) => [track.url, track])
          ).values()
        );
        setSubtitles(allSubtitleTracks);
        if (settings.subtitleLanguage && settings.subtitleLanguage !== 'all') {
          const languageAliases: Record<string, string[]> = {
            en: ['en', 'eng'],
            pt: ['pt', 'por', 'pob'],
            es: ['es', 'spa'],
            fr: ['fr', 'fra', 'fre'],
          };
          const aliases = languageAliases[settings.subtitleLanguage.toLowerCase()] || [
            settings.subtitleLanguage.toLowerCase(),
          ];
          const preferredSub = allSubtitleTracks.find((track) =>
            aliases.some((alias) => track.lang.toLowerCase().startsWith(alias))
          );
          if (preferredSub) setSelectedSubUrl(preferredSub.url);
        }
      });
    };

    loadAll();

    return () => {
      isMounted = false;
    };
  }, [item.id, item.type, activeSeasonNum, activeEpisodeNum, retryNonce, audioSourceMode, settings.interfaceLanguage, settings.audioLanguage, settings.subtitleLanguage, settings.defaultQuality, settings.streamingServerUrl, settings.debridProvider, settings.torrentioLanguage, dispatchPlayback]);

  const chooseAudioSourceMode = (mode: 'automatic' | 'dubbed') => {
    if (mode === audioSourceMode) return;
    setAudioSourceMode(mode);
    setSelectedAudioId('');
    setSelectedStreamIndex(0);
    setPlayerToast(mode === 'dubbed' ? 'A procurar versão dublada…' : 'A procurar outras versões…');
  };

  const choosePortugueseAudio = () => {
    // Portuguese audio is an addon choice in this app: resolve FenixFlix so
    // dubbed streams are available even when the current source has no tracks.
    chooseAudioSourceMode('dubbed');
    setActivePanel('none');
  };

  const playableStreams = useMemo(
    () => streams.filter((s) => s.type === 'HLS' || s.type === 'MP4' || s.type === 'WEBM'),
    [streams]
  );
  const currentStream =
    playableStreams[selectedStreamIndex] || playableStreams[0];
  const selectedSubtitle = subtitles.find((track) => track.url === selectedSubUrl);
  const noPlayableStreams = !resolving && !currentStream;

  const attemptNextSource = useCallback((fromStartupTimeout = false) => {
    if (!currentStream || failedStreamIdsRef.current.has(currentStream.id)) return;
    const activeVideoUrl = videoRef.current?.currentSrc;
    if (
      !fromStartupTimeout &&
      activeVideoUrl &&
      currentStream.type !== 'HLS' &&
      new URL(activeVideoUrl, window.location.href).href !==
        new URL(currentStream.url, window.location.href).href
    ) {
      return;
    }
    failedStreamIdsRef.current.add(currentStream.id);
    const nextIndex = playableStreams.findIndex(
      (stream) => !failedStreamIdsRef.current.has(stream.id)
    );
    if (nextIndex >= 0) {
      setSelectedStreamIndex(nextIndex);
      return;
    }
    if (!allSourcesResolvedRef.current) {
      rotationPendingRef.current = true;
      return;
    }
    dispatchPlayback({
      type: 'FAIL',
      message:
      playableStreams.some((stream) => stream.infoHash)
        ? 'Arc tried the available streams, but none could start. Check the Stremio Streaming Server and try again.'
        : 'This title could not be played from any available source.',
    });
  }, [currentStream?.id, currentStream?.type, currentStream?.url, playableStreams, selectedStreamIndex, dispatchPlayback]);

  const clearSourceStallTimeout = useCallback(() => {
    if (sourceStallTimeoutRef.current) {
      clearTimeout(sourceStallTimeoutRef.current);
      sourceStallTimeoutRef.current = null;
    }
  }, []);

  const watchForStalledSource = useCallback((allowPausedStart = false) => {
    clearSourceStallTimeout();
    const video = videoRef.current;
    const streamId = currentStream?.id;
    if (!video || !streamId) return;
    const startTime = video.currentTime;
    const timeoutMs = sourceTimeoutSeconds * 1000;
    sourceStallTimeoutRef.current = setTimeout(() => {
      if (
        activeStreamIdRef.current !== streamId ||
        (!allowPausedStart && video.paused) ||
        video.currentTime > startTime + 0.4
      ) {
        return;
      }
      attemptNextSource(true);
    }, timeoutMs);
  }, [attemptNextSource, clearSourceStallTimeout, currentStream?.id, sourceTimeoutSeconds]);

  const currentEpisodeObj = useMemo(() => {
    if (!resolvedItem.seasons || !activeSeasonNum || !activeEpisodeNum)
      return null;
    return (
      resolvedItem.seasons
        .find((s) => s.seasonNumber === activeSeasonNum)
        ?.episodes.find((e) => e.episode === activeEpisodeNum) || null
    );
  }, [resolvedItem.seasons, activeSeasonNum, activeEpisodeNum]);

  const nextEpisodeObj = useMemo(() => {
    if (!resolvedItem.seasons || !activeSeasonNum || !activeEpisodeNum)
      return null;
    const seasonObj = resolvedItem.seasons.find(
      (s) => s.seasonNumber === activeSeasonNum
    );
    if (!seasonObj) return null;
    const nextInSeason = seasonObj.episodes.find(
      (e) => e.episode === activeEpisodeNum + 1
    );
    if (nextInSeason)
      return { season: activeSeasonNum, episode: nextInSeason.episode };
    const nextSeason = resolvedItem.seasons.find(
      (s) => s.seasonNumber === activeSeasonNum + 1
    );
    if (nextSeason && nextSeason.episodes.length > 0) {
      return {
        season: nextSeason.seasonNumber,
        episode: nextSeason.episodes[0].episode,
      };
    }
    return null;
  }, [resolvedItem.seasons, activeSeasonNum, activeEpisodeNum]);

  const onSourceStarted = useCallback(() => {
    activeStreamIdRef.current = currentStream?.id || null;
    clearSourceStallTimeout();
    setCurrentTime(0);
    setDuration(0);
    dispatchPlayback({ type: 'SOURCE_STARTED' });
    watchForStalledSource(true);
  }, [clearSourceStallTimeout, currentStream?.id, dispatchPlayback, watchForStalledSource]);
  const onPlayRejected = useCallback(() => {
    clearSourceStallTimeout();
    dispatchPlayback({ type: 'PAUSE' });
  }, [clearSourceStallTimeout, dispatchPlayback]);
  const onSourceFailure = useCallback(() => {
    clearSourceStallTimeout();
    attemptNextSource();
  }, [attemptNextSource]);
  const hlsRef = useHls({
    videoRef,
    stream: currentStream,
    initialTime,
    onSourceStarted,
    onPlayRejected,
    onSourceFailure,
    onHlsUpdate: () => setHlsRevision((value) => value + 1),
    autoPlay: !cinemaEnabled,
  });
  useEffect(() => {
    if (!currentStream) {
      activeStreamIdRef.current = null;
      clearSourceStallTimeout();
    }
  }, [currentStream?.id]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = 1;
  }, [currentStream?.id]);

  const sendCinemaAction = useCallback((action: 'play' | 'pause' | 'seek', localSeconds: number) => {
    if (!cinemaEnabled || remoteSyncRef.current) return;
    const sharedMs = Math.max(0, (localSeconds - cinemaRef.current.localOffsetSeconds) * 1000);
    void cinemaRef.current.sendAction(action, Math.round(sharedMs)).catch(() => undefined);
  }, [cinemaEnabled]);

  useEffect(() => {
    if (!cinemaEnabled || !cinema.room) return;
    const { room: roomInfo, playback } = cinema.room;
    if (appliedCinemaRevisionRef.current === playback.revision) return;
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
    if (cinemaStartTimerRef.current) window.clearTimeout(cinemaStartTimerRef.current);
    if (cinemaCountdownTimerRef.current) window.clearInterval(cinemaCountdownTimerRef.current);
    appliedCinemaRevisionRef.current = playback.revision;
    const startAtMs = playback.start_at ? Date.parse(playback.start_at) : null;
    const targetSharedMs = getSharedPositionMs(playback, cinema.serverNowMs);
    const targetLocalSeconds = Math.max(0, targetSharedMs / 1000 + cinema.localOffsetSeconds);
    remoteSyncRef.current = true;
    if (remoteSyncTimerRef.current) clearTimeout(remoteSyncTimerRef.current);
    const clearRemoteGuard = () => {
      if (remoteSyncTimerRef.current) clearTimeout(remoteSyncTimerRef.current);
      remoteSyncTimerRef.current = setTimeout(() => { remoteSyncRef.current = false; }, 500);
    };

    if (roomInfo.status === 'lobby' || !playback.is_playing) {
      video.pause();
      video.playbackRate = 1;
      if (roomInfo.status === 'lobby') setCinemaCountdown(null);
      clearRemoteGuard();
      return;
    }

    const waitMs = startAtMs ? Math.max(0, startAtMs - cinema.serverNowMs) : 0;
    const countdownDeadline = performance.now() + waitMs;
    setCinemaCountdown(waitMs > 0 ? Math.ceil(waitMs / 1000) : null);
    video.currentTime = targetLocalSeconds;
    video.pause();
    cinemaCountdownTimerRef.current = waitMs > 0 ? window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((countdownDeadline - performance.now()) / 1000));
      setCinemaCountdown(remaining > 0 ? remaining : null);
    }, 200) : null;
    cinemaStartTimerRef.current = window.setTimeout(() => {
      setCinemaCountdown(null);
      remoteSyncRef.current = true;
      void video.play().catch(() => {
        cinemaRef.current.setMediaReady(false);
      });
      clearRemoteGuard();
    }, waitMs);
  }, [cinemaEnabled, cinema.room?.room.id, cinema.room?.room.status, cinema.room?.playback.revision, cinema.localOffsetSeconds, playbackState.phase]);

  useEffect(() => {
    if (!cinemaEnabled) return;
    const driftTimer = window.setInterval(() => {
      const currentCinema = cinemaRef.current;
      const video = videoRef.current;
      const activeRoom = currentCinema.room;
      if (!video || video.readyState < HTMLMediaElement.HAVE_METADATA || !activeRoom || activeRoom.room.status !== 'playing') return;
      const playback = activeRoom.playback;
      if (!playback.is_playing) { video.playbackRate = 1; return; }
      const expectedShared = getSharedPositionMs(playback, currentCinema.serverNowMs) / 1000;
      const expectedLocal = expectedShared + currentCinema.localOffsetSeconds;
      const driftSeconds = video.currentTime - expectedLocal;
      const driftMs = Math.abs(driftSeconds) * 1000;
      if (driftMs < 250) { video.playbackRate = 1; return; }
      if (driftMs <= 1500) {
        // Tiny invisible correction only; playback-speed controls remain hidden.
        video.playbackRate = driftSeconds > 0 ? 0.97 : 1.03;
        return;
      }
      remoteSyncRef.current = true;
      video.currentTime = Math.max(0, expectedLocal);
      video.playbackRate = 1;
      if (remoteSyncTimerRef.current) clearTimeout(remoteSyncTimerRef.current);
      remoteSyncTimerRef.current = setTimeout(() => { remoteSyncRef.current = false; }, 500);
    }, 4000);
    return () => window.clearInterval(driftTimer);
  }, [cinemaEnabled]);

  useEffect(() => () => {
    if (remoteSyncTimerRef.current) clearTimeout(remoteSyncTimerRef.current);
    if (cinemaStartTimerRef.current) clearTimeout(cinemaStartTimerRef.current);
    if (cinemaCountdownTimerRef.current) clearInterval(cinemaCountdownTimerRef.current);
  }, []);

  const idleControls = useIdleControls({
    isPlaying,
    isLocked,
    sheetOpen: activePanel !== 'none',
  });
  const showControls = idleControls.visible;

  const handleSelectEpisode = useCallback((sNum: number, eNum: number) => {
    setActiveSeasonNum(sNum);
    setActiveEpisodeNum(eNum);
    onEpisodeChange?.(sNum, eNum);
    if (cinemaEnabled && !remoteSyncRef.current) void cinemaRef.current.sendAction('episode', 0, sNum, eNum).catch(() => undefined);
    setActivePanel('none');
    setNextCountdown(null);
    setAutoNextCancelled(false);
  }, [onEpisodeChange, cinemaEnabled]);

  useEffect(() => {
    const remoteEpisode = cinema.room?.room.episode;
    if (!cinemaEnabled || !remoteEpisode || (remoteEpisode.season === activeSeasonNum && remoteEpisode.episode === activeEpisodeNum)) return;
    remoteSyncRef.current = true;
    handleSelectEpisode(remoteEpisode.season, remoteEpisode.episode);
    if (remoteSyncTimerRef.current) clearTimeout(remoteSyncTimerRef.current);
    remoteSyncTimerRef.current = setTimeout(() => { remoteSyncRef.current = false; }, 500);
  }, [cinemaEnabled, cinema.room?.room.episode?.season, cinema.room?.room.episode?.episode, activeSeasonNum, activeEpisodeNum, handleSelectEpisode]);

  const onNextEpisode = useCallback(() => {
    if (nextEpisodeObj) handleSelectEpisode(nextEpisodeObj.season, nextEpisodeObj.episode);
  }, [handleSelectEpisode, nextEpisodeObj]);

  const persistCurrentProgress = useCallback((force = true) => {
    const video = videoRef.current;
    if (video && Number.isFinite(video.duration) && video.duration > 0) {
      const currentTime = video.duration - video.currentTime <= 60
        ? video.duration
        : video.currentTime;
      onUpdateProgress(currentTime, video.duration, force);
    }
  }, [onUpdateProgress]);

  const handleClosePlayer = useCallback(() => {
    persistCurrentProgress(true);
    onClose();
  }, [onClose, persistCurrentProgress]);

  const togglePlay = useCallback(() => {
    if (isLocked) {
      idleControls.tapWhileLocked();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
    idleControls.wake();
  }, [idleControls, isLocked]);

  const seekTo = useCallback((time: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(time)) return;
    video.currentTime = Math.max(0, Math.min(duration || time, time));
    setCurrentTime(video.currentTime);
    sendCinemaAction('seek', video.currentTime);
  }, [duration, sendCinemaAction]);

  const skipBy = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    seekTo(video.currentTime + seconds);
    idleControls.wake();
  }, [idleControls, seekTo]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      if (video.volume === 0 && !isIOS) video.volume = volume > 0 ? volume : 1;
      video.muted = false;
    } else {
      video.muted = true;
    }
    setIsMuted(video.muted);
  }, [isIOS, volume]);

  const changeVolume = useCallback((value: number) => {
    const video = videoRef.current;
    if (!video) return;
    const nextVolume = Math.max(0, Math.min(1, value));
    video.volume = nextVolume;
    video.muted = nextVolume === 0;
    setVolume(nextVolume);
    setIsMuted(video.muted);
  }, []);

  const syncVolumeState = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setIsMuted(video.muted || video.volume === 0);
    if (!isIOS && Number.isFinite(video.volume)) setVolume(video.volume);
  }, [isIOS]);

  const handleAirPlay = useCallback(() => {
    (videoRef.current as VideoWithOptionalAudioTracks | null)?.webkitShowPlaybackTargetPicker?.();
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled || !video.requestPictureInPicture) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      showToast('Picture in Picture is unavailable');
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    const video = videoRef.current as VideoWithOptionalNativeFullscreen | null;
    if (isIPhone) {
      try {
        if (video?.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
          return;
        }
        if (video?.requestFullscreen) {
          await video.requestFullscreen();
          return;
        }
        showToast('Fullscreen is unavailable in this browser');
      } catch {
        showToast('Fullscreen is unavailable in this browser');
      }
      return;
    }
    if (!container) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (container.requestFullscreen) await container.requestFullscreen();
    } catch {
      showToast('Fullscreen is unavailable in this browser');
    }
  }, [isIPhone]);

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    clearSourceStallTimeout();
    const now = performance.now();
    if (now - lastTimeUpdateRef.current < 250) return;
    lastTimeUpdateRef.current = now;
    setCurrentTime(video.currentTime);
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
  }, []);

  const handleSeekStart = useCallback(() => {
    setIsDraggingSeek(true);
    setPreviewTime(videoRef.current?.currentTime || currentTime);
  }, [currentTime]);
  const handleSeekPreview = useCallback((time: number) => setPreviewTime(time), []);
  const handleSeekCommit = useCallback(() => {
    if (!isDraggingSeek) return;
    seekTo(previewTime);
    setIsDraggingSeek(false);
  }, [isDraggingSeek, previewTime, seekTo]);

  const onSingleTap = useCallback(() => {
    if (isMobileDevice || isMobileViewport) idleControls.toggle();
    else togglePlay();
  }, [idleControls, isMobileDevice, isMobileViewport, togglePlay]);
  const changeFitMode = useCallback((mode: 'contain' | 'cover') => {
    setFitMode(mode);
    showToast(mode === 'cover' ? 'Zoom to fill' : 'Fit to screen');
  }, []);
  const gestures = useGestures({
    onSingleTap,
    onSeekBy: skipBy,
    fitMode,
    onFitModeChange: changeFitMode,
  });

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
    if (activePanel !== 'none' && event.key === 'Escape') {
      setActivePanel('none');
      return;
    }
    if (isLocked) {
      idleControls.tapWhileLocked();
      return;
    }
    const key = event.key.toLowerCase();
    if (event.key === 'Escape') handleClosePlayer();
    else if (event.key === ' ' || key === 'k') { event.preventDefault(); togglePlay(); }
    else if (key === 'j' || event.key === 'ArrowLeft') { event.preventDefault(); skipBy(-10); }
    else if (key === 'l' || event.key === 'ArrowRight') { event.preventDefault(); skipBy(10); }
    else if (!isIOS && event.key === 'ArrowUp') { event.preventDefault(); changeVolume((videoRef.current?.volume || volume) + 0.05); }
    else if (!isIOS && event.key === 'ArrowDown') { event.preventDefault(); changeVolume((videoRef.current?.volume || volume) - 0.05); }
    else if (key === 'm') toggleMute();
    else if (key === 'f') void toggleFullscreen();
    else if (key === 'c') setActivePanel((panel) => panel === 'audio-subtitles' ? 'none' : 'audio-subtitles');
    else if (key === 'n') onNextEpisode();
  }, [activePanel, changeVolume, handleClosePlayer, idleControls, isIOS, isLocked, onNextEpisode, skipBy, toggleFullscreen, toggleMute, togglePlay, volume]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (!isPlaying) { setShowPauseOverlay(false); return; }
    setShowPauseOverlay(false);
  }, [isPlaying]);
  useEffect(() => {
    if (isPlaying || playbackState.phase !== 'paused') return;
    const timer = setTimeout(() => setShowPauseOverlay(true), 5000);
    return () => clearTimeout(timer);
  }, [isPlaying, playbackState.phase]);

  useEffect(() => {
    if (initialTime <= 5 || !currentStream) return;
    setShowResumePill(true);
    const timer = setTimeout(() => setShowResumePill(false), 10000);
    return () => clearTimeout(timer);
  }, [initialTime, currentStream?.id]);

  useEffect(() => {
    if (!isPlaying || !nextEpisodeObj || duration - currentTime > 30) {
      if (duration - currentTime > 30) setNextCountdown(null);
      return;
    }
    if (!settings.autoPlayNext || autoNextCancelled || nextCountdown !== null) return;
    setNextCountdown(5);
  }, [autoNextCancelled, currentTime, duration, isPlaying, nextEpisodeObj, nextCountdown, settings.autoPlayNext]);
  useEffect(() => {
    if (nextCountdown === null || !isPlaying) return;
    if (nextCountdown <= 0) { onNextEpisode(); return; }
    const timer = setTimeout(() => setNextCountdown((value) => value === null ? null : value - 1), 1000);
    return () => clearTimeout(timer);
  }, [nextCountdown, isPlaying, onNextEpisode]);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    syncVolumeState();
    setNativeTracksRevision((value) => value + 1);
  }, [syncVolumeState]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const episodeLabel =
    activeSeasonNum && activeEpisodeNum
      ? `S${activeSeasonNum} · E${activeEpisodeNum}${
          currentEpisodeObj?.title ? ` · ${currentEpisodeObj.title}` : ''
        }`
      : resolvedItem.runtime
        ? `${resolvedItem.year > 0 ? `${resolvedItem.year} · ` : ''}${resolvedItem.runtime}`
        : resolvedItem.year > 0 ? String(resolvedItem.year) : '';

  const activeSeasonEpisodes = resolvedItem.seasons?.find((s) => s.seasonNumber === episodeSeasonTab)?.episodes || [];
  const episodeKey = `${resolvedItem.id}:${activeSeasonNum ?? ''}:${activeEpisodeNum ?? ''}`;
  const sourceKind: SourceKind = currentStream?.type === 'HLS' || Boolean(currentStream?.url.toLowerCase().includes('.m3u8'))
    ? 'hls'
    : 'file';
  const isHlsSource = sourceKind === 'hls';
  const canChooseQuality = Boolean(isHlsSource && hlsRef.current && hlsRef.current.levels.length > 0);
  const currentLevel = hlsRef.current && hlsRef.current.currentLevel >= 0
    ? hlsRef.current.levels[hlsRef.current.currentLevel]
    : hlsRef.current && hlsRef.current.nextLevel >= 0
      ? hlsRef.current.levels[hlsRef.current.nextLevel]
      : undefined;
  const qualityLabel = currentLevel?.height
    ? (hlsRef.current?.currentLevel === -1 ? `Auto (${currentLevel.height}p)` : `${currentLevel.height}p`)
    : 'Auto';
  const videoWithTracks = videoRef.current as VideoWithOptionalAudioTracks | null;
  const hlsAudioTracks = hlsRef.current?.audioTracks || [];
  const audioTrackOptions = hlsAudioTracks.length
    ? hlsAudioTracks.map((track, index) => {
        const option = { id: `hls:${index}`, label: track.name || track.lang || `Audio ${index + 1}`, language: track.lang || '' };
        return isPortugueseAudioTrack(option) ? { ...option, label: t(settings.interfaceLanguage, 'Portuguese') } : option;
      })
    : Array.from({ length: videoWithTracks?.audioTracks?.length || 0 }, (_, index) => {
        const track = videoWithTracks?.audioTracks?.[index];
        const option = { id: `native:${track?.id || index}`, label: track?.label || track?.language || `Audio ${index + 1}`, language: track?.language || '' };
        return isPortugueseAudioTrack(option) ? { ...option, label: t(settings.interfaceLanguage, 'Portuguese') } : option;
      });
  const hlsSubtitleTracks = hlsRef.current?.subtitleTracks || [];
  const nativeTextTracks = Array.from({ length: videoRef.current?.textTracks?.length || 0 }, (_, index) => ({
    track: videoRef.current?.textTracks[index],
    index,
  })).filter(({ track }) => track && track !== subtitleTrackRef.current?.track && track.kind !== 'metadata');
  const bufferedAhead = (() => {
    const video = videoRef.current;
    if (!video) return 0;
    for (let index = 0; index < video.buffered.length; index++) {
      if (video.currentTime >= video.buffered.start(index) && video.currentTime <= video.buffered.end(index)) {
        return Math.max(0, video.buffered.end(index) - video.currentTime);
      }
    }
    return 0;
  })();
  const bandwidthEstimate = hlsRef.current?.bandwidthEstimate;
  const networkLabel = [
    Number.isFinite(bandwidthEstimate) && bandwidthEstimate! > 0 ? `${(bandwidthEstimate! / 1_000_000).toFixed(1)} Mbps` : '',
    bufferedAhead > 0 ? `+${Math.round(bufferedAhead)}s` : '',
  ].filter(Boolean).join(' · ');
  const bufferedPercent = duration > 0 && videoRef.current?.buffered.length
    ? Math.min(100, (videoRef.current.buffered.end(videoRef.current.buffered.length - 1) / duration) * 100)
    : 0;
  const canAirplay = airPlayAvailable && Boolean(videoWithTracks?.webkitShowPlaybackTargetPicker);
  const canPiP = Boolean(videoRef.current && document.pictureInPictureEnabled && videoRef.current.requestPictureInPicture);
  const canFullscreen = isIPhone
    ? Boolean((videoWithTracks as VideoWithOptionalNativeFullscreen | null)?.webkitEnterFullscreen || videoWithTracks?.requestFullscreen)
    : Boolean(containerRef.current?.requestFullscreen);
  const capabilities: SurfaceCapabilities = {
    seek: true,
    timeline: true,
    speed: false,
    volume: !isIOS,
    audioTracks: audioTrackOptions.length > 0,
    subtitles: Boolean(subtitles.length || hlsSubtitleTracks.length || nativeTextTracks.length),
    qualityLevels: canChooseQuality,
    pip: canPiP,
    airplay: canAirplay,
    gestures: true,
    progressSave: true,
  };
  const showLoadingScreen = resolving || playbackState.phase === 'loading' || (buffering && !isPlaying);

  useProgressSave({
    isPlaying,
    currentTime,
    duration,
    episodeKey,
    saveProgress: onUpdateProgress,
  });
  useWakeLock(isPlaying);
  useMediaSession({
    video: videoRef.current,
    item: resolvedItem,
    episodeLabel,
    isPlaying,
    currentTime,
    duration,
    playbackRate: 1,
    onNextEpisode,
  });

  useEffect(() => {
    const video = videoRef.current as VideoWithOptionalAudioTracks | null;
    if (!video) return;
    const onAvailability = (event: Event) => {
      const availability = (event as Event & { availability?: string }).availability;
      setAirPlayAvailable(availability === 'available');
    };
    video.addEventListener('webkitplaybacktargetavailabilitychanged', onAvailability);
    return () => video.removeEventListener('webkitplaybacktargetavailabilitychanged', onAvailability);
  }, [currentStream?.id]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFullscreenChange);
    const video = videoRef.current as VideoWithOptionalNativeFullscreen | null;
    const onNativeFullscreenStart = () => setIsFullscreen(true);
    const onNativeFullscreenEnd = () => setIsFullscreen(false);
    video?.addEventListener('webkitbeginfullscreen', onNativeFullscreenStart);
    video?.addEventListener('webkitendfullscreen', onNativeFullscreenEnd);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      video?.removeEventListener('webkitbeginfullscreen', onNativeFullscreenStart);
      video?.removeEventListener('webkitendfullscreen', onNativeFullscreenEnd);
    };
  }, []);

  useEffect(() => {
    if (!selectedSubUrl) return;
    const track = subtitleTrackRef.current?.track;
    const cues = track?.cues;
    if (!cues) return;
    for (let index = 0; index < cues.length; index++) {
      const cue = cues[index];
      let original = cueOriginalTimesRef.current.get(cue);
      if (!original) {
        original = { startTime: cue.startTime, endTime: cue.endTime };
        cueOriginalTimesRef.current.set(cue, original);
      }
      cue.startTime = Math.max(0, original.startTime + subtitleOffset);
      cue.endTime = Math.max(cue.startTime + 0.1, original.endTime + subtitleOffset);
    }
  }, [selectedSubUrl, subtitleOffset, renderedSubtitleUrl]);

  const chooseAudioTrack = (id: string) => {
    if (id.startsWith('hls:')) {
      const index = Number(id.slice(4));
      if (Number.isInteger(index) && hlsRef.current) hlsRef.current.audioTrack = index;
    } else if (id.startsWith('native:')) {
      const list = videoWithTracks?.audioTracks;
      if (list) {
        const targetIndex = audioTrackOptions.findIndex((track) => track.id === id);
        for (let index = 0; index < list.length; index++) list[index].enabled = index === targetIndex;
      }
    }
    setSelectedAudioId(id);
    setHlsRevision((value) => value + 1);
  };

  useEffect(() => {
    if (settings.interfaceLanguage !== 'pt' && audioSourceMode !== 'dubbed') return;
    const index = audioTrackOptions.findIndex(isPortugueseAudioTrack);
    const track = audioTrackOptions[index];
    if (!track) return;
    if (track.id.startsWith('hls:') && hlsRef.current) {
      const hlsIndex = Number(track.id.slice(4));
      if (hlsRef.current.audioTrack !== hlsIndex) hlsRef.current.audioTrack = hlsIndex;
    } else if (track.id.startsWith('native:') && videoWithTracks?.audioTracks) {
      const nativeIndex = audioTrackOptions.findIndex((option) => option.id === track.id);
      for (let audioIndex = 0; audioIndex < videoWithTracks.audioTracks.length; audioIndex++) {
        videoWithTracks.audioTracks[audioIndex].enabled = audioIndex === nativeIndex;
      }
    }
    if (selectedAudioId !== track.id) setSelectedAudioId(track.id);
  }, [audioSourceMode, hlsRevision, nativeTracksRevision, selectedAudioId, settings.interfaceLanguage]);

  const disableSubtitles = () => {
    setSelectedSubUrl('');
    if (hlsRef.current && hlsRef.current.subtitleTracks.length > 0) hlsRef.current.subtitleTrack = -1;
    const textTracks = videoRef.current?.textTracks;
    if (textTracks) for (let index = 0; index < textTracks.length; index++) textTracks[index].mode = 'disabled';
  };

  const selectHlsSubtitle = (index: number) => {
    setSelectedSubUrl('');
    if (hlsRef.current) hlsRef.current.subtitleTrack = index;
    const textTracks = videoRef.current?.textTracks;
    if (textTracks) for (let trackIndex = 0; trackIndex < textTracks.length; trackIndex++) textTracks[trackIndex].mode = 'disabled';
    setHlsRevision((value) => value + 1);
  };

  const selectNativeSubtitle = (index: number) => {
    setSelectedSubUrl('');
    const textTracks = videoRef.current?.textTracks;
    if (textTracks) {
      for (let trackIndex = 0; trackIndex < textTracks.length; trackIndex++) {
        textTracks[trackIndex].mode = trackIndex === index ? 'showing' : 'disabled';
      }
    }
  };

  const selectExternalSubtitle = (url: string) => {
    const textTracks = videoRef.current?.textTracks;
    if (textTracks) for (let index = 0; index < textTracks.length; index++) textTracks[index].mode = 'disabled';
    if (hlsRef.current && hlsRef.current.subtitleTracks.length > 0) hlsRef.current.subtitleTrack = -1;
    setSelectedSubUrl(url);
  };

  const adjustSubtitleOffset = (delta: number) => {
    setSubtitleOffset((value) => Math.max(-15, Math.min(15, value + delta)));
  };

  const chooseQuality = (level: number) => {
    if (!hlsRef.current) return;
    hlsRef.current.currentLevel = level;
    setHlsRevision((value) => value + 1);
    setActivePanel('none');
  };

  const chooseSource = (index: number) => {
    if (index === selectedStreamIndex) { setActivePanel('none'); return; }
    failedStreamIdsRef.current.clear();
    setSelectedStreamIndex(index);
    setActivePanel('none');
    setNextCountdown(null);
  };

  const resumeFromStart = () => {
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      setCurrentTime(0);
      void video.play().catch(() => undefined);
    }
    setShowResumePill(false);
  };

  const handleShellClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (gestures.shouldIgnoreClick()) return;
    const target = event.target as HTMLElement;
    if (target.closest('button, input, [role="dialog"], .arc-cinema-overlay, .arc-player-sheet-layer, .arc-player-next-card, .arc-player-end-screen')) return;
    if (isMobileDevice || isMobileViewport) idleControls.toggle();
    else togglePlay();
  };

  const subtitleActiveId = selectedSubUrl
    ? 'external:' + selectedSubUrl
    : hlsRef.current && hlsRef.current.subtitleTrack >= 0
      ? 'hls:' + hlsRef.current.subtitleTrack
      : nativeTextTracks.find(({ track }) => track?.mode === 'showing')
        ? 'native:' + nativeTextTracks.find(({ track }) => track?.mode === 'showing')?.index
        : 'off';
  const currentHlsAudioIndex = hlsRef.current?.audioTrack;
  const audioActiveId = selectedAudioId || (hlsAudioTracks.length && typeof currentHlsAudioIndex === 'number' && currentHlsAudioIndex >= 0
    ? 'hls:' + currentHlsAudioIndex
    : (() => {
        const list = videoWithTracks?.audioTracks;
        if (!list) return '';
        const index = Array.from({ length: list.length }, (_, i) => i).find((i) => list[i]?.enabled);
        return index === undefined ? '' : audioTrackOptions[index]?.id || '';
      })());
  const levels = canChooseQuality
    ? hlsRef.current!.levels.map((level, index) => ({ index, height: level.height, bitrate: level.bitrate }))
        .filter((level) => level.height && level.height > 0)
        .sort((a, b) => a.height! - b.height!)
    : [];
  const nextEpisodeVisible = Boolean(nextEpisodeObj && ((duration > 0 && duration - currentTime <= 30) || playbackState.phase === 'ended'));
  // Episode feeds do not expose intro chapter markers yet; jump past a standard 90-second intro.
  const skipIntroAvailable = Boolean(resolvedItem.type !== 'movie' && currentTime < 90 && playbackState.phase !== 'ended');
  const skipIntro = () => seekTo(90);
  const retryPlayback = () => {
    failedStreamIdsRef.current.clear();
    dispatchPlayback({ type: 'RESOLVE_STARTED' });
    setRetryNonce((value) => value + 1);
  };
  const nextEpisodeData = nextEpisodeObj
    ? resolvedItem.seasons?.find((seasonItem) => seasonItem.seasonNumber === nextEpisodeObj.season)?.episodes.find((episodeItem) => episodeItem.episode === nextEpisodeObj.episode)
    : undefined;
  const controlsProps = {
    title: resolvedItem.title,
    episodeLabel,
    language: settings.interfaceLanguage,
    isPlaying,
    controlsVisible: showControls || activePanel !== 'none',
    isIOS,
    isMuted,
    volume,
    locked: isLocked,
    unlockVisible: idleControls.unlockVisible,
    fullscreen: isFullscreen,
    canFullscreen,
    canAirplay: capabilities.airplay,
    canPiP: capabilities.pip,
    networkLabel,
    qualityLabel,
    canChooseQuality: capabilities.qualityLevels,
    currentTime,
    duration,
    previewTime,
    isDragging: isDraggingSeek,
    bufferedPercent,
    cinemaEnabled,
    cinemaReactionPositions: cinemaEnabled ? cinema.reactions.map((reaction) => reaction.position_ms) : [],
    nextEpisodeAvailable: nextEpisodeVisible,
    skipIntroAvailable,
    episodesAvailable: Boolean(resolvedItem.seasons?.some((seasonItem) => seasonItem.episodes.length)),
    audioSubtitlesAvailable: Boolean(audioTrackOptions.length > 1 || subtitles.length || hlsSubtitleTracks.length || nativeTextTracks.length),
    sourceCount: playableStreams.length,
    onTogglePlay: togglePlay,
    onBack: handleClosePlayer,
    onSeekBy: skipBy,
    onSeekStart: handleSeekStart,
    onSeekPreview: handleSeekPreview,
    onSeekCommit: handleSeekCommit,
    onMute: toggleMute,
    onVolume: changeVolume,
    onOpenPanel: setActivePanel,
    onAirplay: handleAirPlay,
    onPiP: () => void togglePiP(),
    onFullscreen: () => void toggleFullscreen(),
    onLock: () => setIsLocked(true),
    onLockedTap: idleControls.tapWhileLocked,
    onUnlock: () => { setIsLocked(false); idleControls.wake(); },
    onNextEpisode,
    onSkipIntro: skipIntro,
    onCinemaReaction: (emoji: string) => void cinema.sendReaction(emoji, cinema.sharedPositionMs).catch(() => undefined),
    onCinemaWhisper: () => setCinemaWhisperOpen((open) => !open),
    formatTime,
  };
  const handleContainerTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!(isMobileDevice || isMobileViewport) || target.closest('button, input, [role="dialog"], .arc-player-sheet-layer')) idleControls.wake();
    if (isLocked) idleControls.tapWhileLocked();
    gestures.onTouchStart(event);
  };

  return (
    <div
      ref={containerRef}
      className={`arc-player arc-player-shell fixed inset-0 z-50 overflow-hidden select-none${isMobileDevice ? ' is-mobile-device' : ''}${isFullscreen ? ' is-fullscreen' : ''}${cinemaEnabled ? ' is-cinema-mode' : ''}`}
      style={{ backgroundColor: '#000000', color: '#FFFFFF', '--player-accent': '#E50914' } as React.CSSProperties}
      onMouseMove={idleControls.wake}
      onTouchStart={handleContainerTouchStart}
      onTouchMove={gestures.onTouchMove}
      onTouchEnd={gestures.onTouchEnd}
      onClick={handleShellClick}
    >
      <NativeSurface
        videoRef={videoRef}
        fitMode={fitMode}
        subSize={subSize}
        subStyle={subStyle}
        subtitleColor={subtitleColor}
        selectedSubtitle={selectedSubtitle}
        renderedSubtitleUrl={renderedSubtitleUrl}
        subtitleTrackRef={subtitleTrackRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={() => {
          clearSourceStallTimeout();
          dispatchPlayback({ type: 'CAN_PLAY' });
          if (cinemaEnabled) { cinema.setMediaReady(true); cinema.setBuffering(false); }
        }}
        onWaiting={() => {
          dispatchPlayback({ type: 'WAIT' });
          if (cinemaEnabled) cinema.setBuffering(true);
          watchForStalledSource();
        }}
        onVolumeChange={syncVolumeState}
        onPlay={() => {
          clearSourceStallTimeout();
          dispatchPlayback({ type: 'PLAY' });
          if (cinemaEnabled) sendCinemaAction('play', videoRef.current?.currentTime || 0);
          watchForStalledSource();
        }}
        onPause={() => {
          const video = videoRef.current;
          if (
            !video ||
            video.readyState < HTMLMediaElement.HAVE_METADATA ||
            playbackState.phase === 'loading' ||
            playbackState.phase === 'resolving'
          ) return;
          clearSourceStallTimeout();
          dispatchPlayback({ type: 'PAUSE' });
          if (cinemaEnabled) sendCinemaAction('pause', video.currentTime);
          persistCurrentProgress(true);
        }}
        onEnded={() => {
          dispatchPlayback({ type: 'END' });
          persistCurrentProgress(true);
          if (cinemaEnabled) void cinema.finishScreening().catch(() => undefined);
          if (settings.autoPlayNext && nextEpisodeObj) onNextEpisode();
        }}
        onError={onSourceFailure}
      />

      {cinemaEnabled && cinema.room && (
        <div className="arc-cinema-overlay">
          {cinemaCountdown !== null && cinemaCountdown > 0 && <div className="arc-cinema-countdown" aria-live="polite">{cinemaCountdown}</div>}
          {cinema.room.playback.intermission_until && <div className="arc-cinema-intermission-pill"><span>🍿</span>{t(settings.interfaceLanguage, 'Intermission')} · {Math.max(0, Math.ceil((Date.parse(cinema.room.playback.intermission_until) - cinema.serverNowMs) / 1000))}s</div>}
          {cinema.reactions.filter((reaction) => Math.abs(reaction.position_ms - cinema.sharedPositionMs) < 900).slice(-2).map((reaction) => <div className="arc-cinema-ghost" key={`ghost:${reaction.id}`}>{reaction.emoji}</div>)}
          {cinema.whispers.slice(-1).map((whisper) => <div className="arc-cinema-whisper-caption" key={whisper.id}><small>{whisper.displayName}</small>{whisper.text}</div>)}
          {!isMobileViewport && !showLoadingScreen && showControls && <div className="arc-cinema-quick-actions">
            {['❤️', '😂', '😮', '👏'].map((emoji) => <button type="button" key={emoji} aria-label={`${emoji} reaction`} onClick={() => void cinema.sendReaction(emoji, cinema.sharedPositionMs).catch(() => undefined)}>{emoji}</button>)}
            <button type="button" aria-label={t(settings.interfaceLanguage, 'Whisper')} onClick={() => setCinemaWhisperOpen((open) => !open)}><MessageCircle aria-hidden="true" size={17} /></button>
          </div>}
          {cinemaWhisperOpen && <form className="arc-cinema-whisper-composer" onSubmit={(event) => { event.preventDefault(); void cinema.sendWhisper(cinemaWhisperText).then(() => setCinemaWhisperText('')); }}>
            <input value={cinemaWhisperText} onChange={(event) => setCinemaWhisperText(event.target.value.slice(0, 120))} placeholder={t(settings.interfaceLanguage, 'Whisper')} aria-label={t(settings.interfaceLanguage, 'Whisper')} autoFocus />
            <button type="submit" aria-label={t(settings.interfaceLanguage, 'Send')} disabled={!cinemaWhisperText.trim()}><ArrowUpRight size={17} /></button>
          </form>}
        </div>
      )}

      {!showLoadingScreen && !isMobileDevice && (
        <button type="button" aria-label={t(settings.interfaceLanguage, 'Back')} className="arc-player-exit-button" onClick={handleClosePlayer}>
          <ChevronLeft aria-hidden="true" />
        </button>
      )}
      {showLoadingScreen && !error && (
        <LoadingScreen
          title={resolvedItem.title}
          episodeLabel={episodeLabel}
          logo={resolvedItem.logo}
          onBack={handleClosePlayer}
          onEpisodes={resolvedItem.seasons?.length ? () => setActivePanel('episodes') : undefined}
        />
      )}
      {playbackState.phase === 'buffering' && isPlaying && (
          <div className="arc-player-buffer-spinner" role="status" aria-label={t(settings.interfaceLanguage, 'Buffering')}><span /></div>
      )}
      {noPlayableStreams && !error && !resolving && (
        <div className="arc-player-message-screen">
          <Film aria-hidden="true" />
          <h2>{t(settings.interfaceLanguage, 'No playable sources found')}</h2>
          <p>{t(settings.interfaceLanguage, 'Arc could not find a playable video source for this title.')}</p>
          <div className="arc-player-message-actions">
            <button type="button" className="arc-player-pill arc-player-pill-primary" onClick={retryPlayback}>{t(settings.interfaceLanguage, 'Try again')}</button>
            <button type="button" className="arc-player-pill" onClick={handleClosePlayer}>{t(settings.interfaceLanguage, 'Close player')}</button>
          </div>
        </div>
      )}
      {error && (
        <div className="arc-player-message-screen">
          <p className="arc-player-error-text">{error}</p>
          <div className="arc-player-message-actions">
            <button type="button" className="arc-player-pill arc-player-pill-primary" onClick={retryPlayback}>{t(settings.interfaceLanguage, 'Try again')}</button>
            <button type="button" className="arc-player-pill" onClick={handleClosePlayer}>{t(settings.interfaceLanguage, 'Close player')}</button>
          </div>
        </div>
      )}

      {!error && !noPlayableStreams && (
        <>
          {!showLoadingScreen && (isMobileViewport
            ? <MobileControls {...controlsProps} />
            : <NativeControls {...controlsProps} />)}
          {showPauseOverlay && !isMobileViewport && playbackState.phase === 'paused' && duration > 0 && !isLocked && (
            <PauseScreen
              title={resolvedItem.title}
              episodeLabel={episodeLabel}
              synopsis={currentEpisodeObj?.overview || resolvedItem.description}
            />
          )}
          {showResumePill && !isMobileViewport && initialTime > 5 && (
            <div className="arc-player-resume-pill" role="status">
              <span>Resumed from {formatTime(initialTime)}</span>
              <button type="button" onClick={resumeFromStart}>Start over</button>
              <button type="button" aria-label="Dismiss resume option" onClick={() => setShowResumePill(false)}><X aria-hidden="true" /></button>
            </div>
          )}
          {nextEpisodeVisible && nextEpisodeObj && nextEpisodeData && (
            <NextEpisodeCard
              season={nextEpisodeObj.season}
              episode={nextEpisodeData}
              countdown={nextCountdown}
              onPlay={onNextEpisode}
              onCancel={() => {
                setNextCountdown(null);
                setAutoNextCancelled(true);
              }}
            />
          )}
          {playbackState.phase === 'ended' && !nextEpisodeObj && (
            <EndScreen
              title={resolvedItem.title}
              onWatchAgain={() => {
                const video = videoRef.current;
                if (video) {
                  video.currentTime = 0;
                  dispatchPlayback({ type: 'PLAY' });
                  void video.play().catch(() => undefined);
                }
              }}
              onBack={handleClosePlayer}
            />
          )}
        </>
      )}

      {activePanel === 'sources' && (
        <PlayerSheet title={t(settings.interfaceLanguage, 'Sources')} onClose={() => setActivePanel('none')}>
          <p className="arc-player-sheet-description">{t(settings.interfaceLanguage, 'Choose another available source. Playback stays in the Arc player.')}</p>
          <div className="arc-player-source-list">
            {playableStreams.map((stream, index) => (
              <button
                type="button"
                key={stream.id}
                aria-pressed={index === selectedStreamIndex}
                className={'arc-player-source-row ' + (index === selectedStreamIndex ? 'is-selected' : '')}
                onClick={() => chooseSource(index)}
              >
                <span className="arc-player-source-order">{index + 1}</span>
                <span className="arc-player-source-copy">
                  <strong>{stream.title || stream.name || 'Source ' + (index + 1)}</strong>
                  <small>{stream.infoHash ? 'Torrent · ' + (stream.seeders ?? 0) + ' seeders' : stream.addonName + ' · ' + (stream.quality || 'Auto')}</small>
                </span>
                <span className="arc-player-source-badge">Full controls</span>
                {index === selectedStreamIndex && <Check aria-label="Current source" />}
              </button>
            ))}
          </div>
        </PlayerSheet>
      )}

      {activePanel === 'more' && (
        <PlayerSheet title={t(settings.interfaceLanguage, 'More player options')} onClose={() => setActivePanel('none')} className="arc-mobile-playback-sheet">
          <div className="arc-player-option-list">
            {playableStreams.length > 1 && <button type="button" onClick={() => setActivePanel('sources')}><span>{t(settings.interfaceLanguage, 'Source')}</span><small>{playableStreams.length}</small><ArrowLeftRight aria-hidden="true" /></button>}
            {canChooseQuality && <button type="button" onClick={() => setActivePanel('quality')}><span>{t(settings.interfaceLanguage, 'Video quality')}</span><small>{qualityLabel}</small></button>}
            {Boolean(audioTrackOptions.length > 1 || subtitles.length || hlsSubtitleTracks.length || nativeTextTracks.length) && <button type="button" onClick={() => setActivePanel('audio-subtitles')}><span>{t(settings.interfaceLanguage, 'Audio & Subtitles')}</span></button>}
            {resolvedItem.seasons?.some((season) => season.episodes.length) && <button type="button" onClick={() => setActivePanel('episodes')}><span>{t(settings.interfaceLanguage, 'Episodes')}</span></button>}
            {canAirplay && <button type="button" onClick={() => { setActivePanel('none'); handleAirPlay(); }}><span>AirPlay</span></button>}
            {canPiP && <button type="button" onClick={() => void togglePiP()}><span>{t(settings.interfaceLanguage, 'Picture in picture')}</span></button>}
            {canFullscreen && <button type="button" onClick={() => void toggleFullscreen()}><span>{t(settings.interfaceLanguage, isFullscreen ? 'Exit fullscreen' : 'Fullscreen')}</span></button>}
            <button type="button" onClick={() => { setActivePanel('none'); toggleMute(); }}><span>{t(settings.interfaceLanguage, isMuted ? 'Unmute' : 'Mute')}</span></button>
            <button type="button" onClick={() => { setActivePanel('none'); setIsLocked(true); }}><span>{t(settings.interfaceLanguage, 'Lock player controls')}</span></button>
            {networkLabel && <p className="arc-mobile-playback-connection">{networkLabel}</p>}
          </div>
        </PlayerSheet>
      )}

      {activePanel === 'quality' && canChooseQuality && (
        <PlayerSheet title="Video quality" onClose={() => setActivePanel('none')}>
          <div className="arc-player-option-list">
            <button type="button" className={hlsRef.current?.currentLevel === -1 ? 'is-selected' : ''} onClick={() => chooseQuality(-1)}>
              <span>Auto{currentLevel?.height ? ' (' + currentLevel.height + 'p)' : ''}</span>
              {hlsRef.current?.currentLevel === -1 && <Check aria-hidden="true" />}
            </button>
            {levels.map((level) => (
              <button type="button" key={level.index} className={hlsRef.current?.currentLevel === level.index ? 'is-selected' : ''} onClick={() => chooseQuality(level.index)}>
                <span>{level.height}p</span>
                <small>{Math.round((level.bitrate || 0) / 1000)} kbps</small>
                {hlsRef.current?.currentLevel === level.index && <Check aria-hidden="true" />}
              </button>
            ))}
          </div>
        </PlayerSheet>
      )}

      {activePanel === 'audio-subtitles' && (
        <PlayerSheet title={t(settings.interfaceLanguage, 'Audio & Subtitles')} onClose={() => setActivePanel('none')}>
          <div className="arc-player-audio-columns">
            <section aria-label={t(settings.interfaceLanguage, 'Audio version')}>
              <h3>{settings.interfaceLanguage === 'pt' ? 'Versão' : 'Version'}</h3>
              {settings.interfaceLanguage !== 'pt' && <button type="button" className={audioSourceMode === 'automatic' ? 'is-selected' : ''} onClick={() => chooseAudioSourceMode('automatic')}>
                <span>{t(settings.interfaceLanguage, 'Automatic')}</span>{audioSourceMode === 'automatic' && <Check aria-hidden="true" />}
              </button>}
            </section>
            <section aria-label={t(settings.interfaceLanguage, 'Audio tracks')}>
              <h3>{t(settings.interfaceLanguage, 'Audio')}</h3>
              <button type="button" className={audioSourceMode === 'dubbed' ? 'is-selected' : ''} onClick={choosePortugueseAudio}>
                <span>{t(settings.interfaceLanguage, 'Portuguese dubbed')}<small>FenixFlix · FrostStream</small></span>
                {audioSourceMode === 'dubbed' && <Check aria-hidden="true" />}
              </button>
              {audioTrackOptions.map((track) => (
                <button type="button" key={track.id} className={audioActiveId === track.id ? 'is-selected' : ''} onClick={() => chooseAudioTrack(track.id)}>
                  <span>{track.label}{track.language ? <small>{track.language}</small> : null}</span>
                  {audioActiveId === track.id && <Check aria-hidden="true" />}
                </button>
              ))}
              {audioTrackOptions.length === 0 && <p className="arc-player-empty-option">{t(settings.interfaceLanguage, 'Audio track selection is not available for this source.')}</p>}
            </section>
            <section aria-label={t(settings.interfaceLanguage, 'Subtitle tracks')}>
              <h3>{t(settings.interfaceLanguage, 'Subtitles')}</h3>
              <button type="button" className={subtitleActiveId === 'off' ? 'is-selected' : ''} onClick={disableSubtitles}>
                <span>{t(settings.interfaceLanguage, 'Off')}</span>{subtitleActiveId === 'off' && <Check aria-hidden="true" />}
              </button>
              {hlsSubtitleTracks.map((track, index) => (
                <button type="button" key={'hls-sub-' + track.id} className={subtitleActiveId === 'hls:' + track.id ? 'is-selected' : ''} onClick={() => selectHlsSubtitle(index)}>
                  <span>{track.name || track.lang || 'Subtitle ' + (index + 1)}</span>
                  {subtitleActiveId === 'hls:' + track.id && <Check aria-hidden="true" />}
                </button>
              ))}
              {nativeTextTracks.map(({ track, index }) => track && (
                <button type="button" key={'native-sub-' + index} className={subtitleActiveId === 'native:' + index ? 'is-selected' : ''} onClick={() => selectNativeSubtitle(index)}>
                  <span>{track.label || track.language || 'Subtitle ' + (index + 1)}</span>
                  {subtitleActiveId === 'native:' + index && <Check aria-hidden="true" />}
                </button>
              ))}
              {subtitles.map((track) => (
                <button type="button" key={'external-' + track.url} className={subtitleActiveId === 'external:' + track.url ? 'is-selected' : ''} onClick={() => selectExternalSubtitle(track.url)}>
                  <span>{track.label}</span>
                  {subtitleActiveId === 'external:' + track.url && <Check aria-hidden="true" />}
                </button>
              ))}
              {subtitleLoading && <p className="arc-player-empty-option">Loading subtitles…</p>}
              {!subtitleLoading && subtitles.length === 0 && hlsSubtitleTracks.length === 0 && nativeTextTracks.length === 0 && <p className="arc-player-empty-option">No subtitles found for this title.</p>}
            </section>
          </div>
          <section className="arc-player-subtitle-settings" aria-label="Subtitle appearance">
            <h3>Subtitle appearance</h3>
            <div className="arc-player-setting-line">
              <span>Size</span>
              {([['small', 'S'], ['medium', 'M'], ['large', 'L'], ['xlarge', 'XL']] as const).map(([size, label]) => (
                <button type="button" key={size} aria-pressed={subSize === size} onClick={() => setSubSize(size)}>{label}</button>
              ))}
            </div>
            <div className="arc-player-setting-line">
              <span>Style</span>
              {(['default', 'outline', 'shadow', 'box'] as const).map((style) => (
                <button type="button" key={style} aria-pressed={subStyle === style} onClick={() => setSubStyle(style)}>{style}</button>
              ))}
            </div>
            <div className="arc-player-setting-line">
              <span>Colour</span>
              {(['white', 'yellow'] as const).map((color) => (
                <button type="button" key={color} aria-pressed={subtitleColor === color} onClick={() => setSubtitleColor(color)}>{color}</button>
              ))}
            </div>
            <div className="arc-player-subtitle-preview" aria-label="Live subtitle preview">Subtitle preview</div>
            <div className="arc-player-setting-line">
              <span>Sync · {subtitleOffset.toFixed(1)}s</span>
              <button type="button" aria-label="Subtitle earlier by half a second" onClick={() => adjustSubtitleOffset(-0.5)}>−0.5s</button>
              <button type="button" aria-label="Subtitle later by half a second" onClick={() => adjustSubtitleOffset(0.5)}>+0.5s</button>
            </div>
          </section>
        </PlayerSheet>
      )}

      {activePanel === 'episodes' && (
        <PlayerSheet title="Episodes" onClose={() => setActivePanel('none')}>
          <div className="arc-player-season-tabs">
            {resolvedItem.seasons?.map((seasonItem) => (
              <button type="button" key={seasonItem.seasonNumber} aria-pressed={episodeSeasonTab === seasonItem.seasonNumber} onClick={() => setEpisodeSeasonTab(seasonItem.seasonNumber)}>
                Season {seasonItem.seasonNumber}
              </button>
            ))}
          </div>
          <div className="arc-player-episode-list">
            {activeSeasonEpisodes.map((ep) => {
              const isCurrent = activeSeasonNum === episodeSeasonTab && activeEpisodeNum === ep.episode;
              const progress = isCurrent && duration > 0 ? Math.min(100, currentTime / duration * 100) : 0;
              return (
                <button type="button" key={ep.season + ':' + ep.episode} className={'arc-player-episode-row ' + (isCurrent ? 'is-current' : '')} onClick={() => handleSelectEpisode(episodeSeasonTab, ep.episode)}>
                  {ep.thumbnail ? <img src={ep.thumbnail} alt="" /> : <span className="arc-player-episode-placeholder">{ep.episode}</span>}
                  <span className="arc-player-episode-copy">
                    <strong><span>{ep.episode}.</span> {ep.title}</strong>
                    {ep.overview && <small>{ep.overview}</small>}
                    {isCurrent && duration > 0 && <span className="arc-player-episode-progress"><i style={{ width: progress + '%' }} /></span>}
                  </span>
                  {isCurrent && <Check aria-label="Current episode" />}
                </button>
              );
            })}
          </div>
        </PlayerSheet>
      )}

      {playerToast && <div className="arc-player-toast" role="status" aria-live="polite">{playerToast}</div>}
      {showRotateHint && isMobileViewport && <div className="arc-mobile-rotate-hint" role="status">{t(settings.interfaceLanguage, 'Rotate for a bigger picture')}</div>}
    </div>
  );
};

