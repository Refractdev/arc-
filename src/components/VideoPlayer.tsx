import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ChevronLeft,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Server,
  RotateCcw,
  RotateCw,
  Captions,
  SlidersHorizontal,
  Link2,
  ListVideo,
  SkipForward,
  Lock,
  Unlock,
  PictureInPicture2,
  ArrowLeftRight,
  Copy,
  Check,
  Magnet,
  X,
  Airplay,
  Globe,
  Film,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AddonManifest,
  MediaItem,
  StreamSource,
  SubtitleTrack,
  AppSettings,
} from '../types';
import {
  buildWebStreamSources,
  fetchMetaDetails,
  fetchSubtitles,
  resolveStreams,
} from '../services/addonService';

interface VideoPlayerProps {
  item: MediaItem;
  addons: AddonManifest[];
  settings: AppSettings;
  season?: number;
  episode?: number;
  initialTime?: number;
  onClose: () => void;
  onUpdateProgress: (currentTime: number, duration: number) => void;
  onEpisodeChange?: (season: number, episode: number) => void;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  item,
  addons,
  settings,
  season,
  episode,
  initialTime = 0,
  onClose,
  onUpdateProgress,
  onEpisodeChange,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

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
  const [selectedSubUrl, setSelectedSubUrl] = useState<string>('');
  const [customUrlInput, setCustomUrlInput] = useState('');

  const [resolving, setResolving] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsUserPlay, setNeedsUserPlay] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playerToast, setPlayerToast] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(
    settings.defaultPlaybackSpeed || 1
  );
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>(
    settings.videoFit
  );
  const [subSize, setSubSize] = useState<AppSettings['subtitleSize']>(
    settings.subtitleSize
  );
  const [subStyle, setSubStyle] = useState<AppSettings['subtitleStyle']>(
    settings.subtitleStyle || 'default'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const [showControls, setShowControls] = useState(true);
  const [activePanel, setActivePanel] = useState<
    'none' | 'streams' | 'subtitles' | 'settings' | 'episodes'
  >('none');
  const [episodeSeasonTab, setEpisodeSeasonTab] = useState<number>(
    season || 1
  );

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setPlayerToast(msg);
    setTimeout(() => {
      setPlayerToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  useEffect(() => {
    setActiveSeasonNum(season);
    setActiveEpisodeNum(episode);
    if (season) setEpisodeSeasonTab(season);
  }, [season, episode]);

  useEffect(() => {
    let isMounted = true;
    setResolving(true);
    setError(null);
    setEmbedLoaded(false);
    setLogoFailed(false);

    const loadAll = async () => {
      let hydrated = item;
      const needsMeta =
        !item.moviedbId ||
        ((item.type === 'series' || item.type === 'anime') &&
          (!item.seasons || item.seasons.length === 0));

      if (needsMeta) {
        const detailed = await fetchMetaDetails(item.id, item.type, addons);
        if (detailed && isMounted) {
          hydrated = detailed;
        }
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

      fetchSubtitles(
        hydrated.imdbId || hydrated.id,
        hydrated.type,
        addons,
        targetSeason,
        targetEpisode
      )
        .then((subList) => {
          if (!isMounted) return;
          setSubtitles(subList);
          if (settings.audioLanguage && settings.audioLanguage !== 'all') {
            const preferredSub = subList.find((s) =>
              s.lang
                .toLowerCase()
                .startsWith(settings.audioLanguage.toLowerCase())
            );
            if (preferredSub) setSelectedSubUrl(preferredSub.url);
          }
        })
        .catch(() => {});

      const hasDirectDebridOrServer =
        (settings.debridProvider !== 'none' &&
          Boolean(settings.debridApiKey.trim())) ||
        Boolean(settings.streamingServerUrl.trim());

      const instantWeb = buildWebStreamSources(
        hydrated,
        targetSeason,
        targetEpisode
      );

      if (!hasDirectDebridOrServer && instantWeb.length > 0) {
        setStreams(instantWeb);
        setSelectedStreamIndex(0);
        setResolving(false);

        resolveStreams(hydrated, addons, settings, targetSeason, targetEpisode)
          .then((fullList) => {
            if (!isMounted || fullList.length === 0) return;
            const hasNewDirect = fullList.some(
              (s) => s.type === 'HLS' || s.type === 'MP4' || s.type === 'WEBM'
            );
            if (hasNewDirect) {
              setStreams(fullList);
              setSelectedStreamIndex(0);
            } else {
              setStreams((prev) => {
                const currentId = prev[selectedStreamIndex]?.id;
                const nextIdx = currentId
                  ? fullList.findIndex((s) => s.id === currentId)
                  : -1;
                if (nextIdx >= 0) setSelectedStreamIndex(nextIdx);
                return fullList;
              });
            }
          })
          .catch(() => {});
        return;
      }

      const streamList = await resolveStreams(
        hydrated,
        addons,
        settings,
        targetSeason,
        targetEpisode
      );

      if (!isMounted) return;
      setStreams(streamList);
      setSelectedStreamIndex(0);
      setResolving(false);
    };

    loadAll();

    return () => {
      isMounted = false;
    };
  }, [item.id, item.type, activeSeasonNum, activeEpisodeNum]);

  const playableStreams = useMemo(
    () => streams.filter((s) => s.type !== 'TORRENT'),
    [streams]
  );
  const directStreams = useMemo(
    () =>
      playableStreams.filter(
        (s) => s.type === 'HLS' || s.type === 'MP4' || s.type === 'WEBM'
      ),
    [playableStreams]
  );
  const webStreams = useMemo(
    () =>
      playableStreams.filter(
        (s) => s.type === 'EMBED' || s.type === 'YOUTUBE'
      ),
    [playableStreams]
  );
  const torrentStreams = useMemo(
    () => streams.filter((s) => s.type === 'TORRENT'),
    [streams]
  );

  const currentStream =
    playableStreams[selectedStreamIndex] || playableStreams[0];
  const isEmbedMode =
    currentStream?.type === 'EMBED' || currentStream?.type === 'YOUTUBE';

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

  // Direct HTML5/HLS playback setup
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentStream || isEmbedMode) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    setError(null);
    setNeedsUserPlay(false);
    setBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const attemptPlay = () => {
      if (initialTime > 5 && video.currentTime < 2) {
        video.currentTime = initialTime;
      }
      video
        .play()
        .then(() => setBuffering(false))
        .catch(() => {
          setNeedsUserPlay(true);
          setIsPlaying(false);
          setBuffering(false);
        });
    };

    const isHls =
      currentStream.type === 'HLS' ||
      currentStream.url.toLowerCase().includes('.m3u8');

    if (isHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = currentStream.url;
      video.load();
      attemptPlay();
    } else if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(currentStream.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => attemptPlay());
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          setBuffering(false);
          setError('Stream playback failed. Try switching source.');
        }
      });
    } else {
      video.src = currentStream.url;
      video.load();
      attemptPlay();
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentStream?.id, isEmbedMode]);

  useEffect(() => {
    if (!isEmbedMode || !currentStream) return;
    setEmbedLoaded(false);
    onUpdateProgress(initialTime > 0 ? initialTime : 30, 3600);
    const timer = setTimeout(() => setEmbedLoaded(true), 2200);
    return () => clearTimeout(timer);
  }, [currentStream?.id, isEmbedMode]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Escape') {
        if (activePanel !== 'none') {
          setActivePanel('none');
        } else {
          onClose();
        }
      } else if (!isEmbedMode && (e.key === ' ' || e.key === 'k')) {
        e.preventDefault();
        togglePlay();
      } else if (!isEmbedMode && e.key === 'ArrowLeft') {
        e.preventDefault();
        skipBy(-10);
      } else if (!isEmbedMode && e.key === 'ArrowRight') {
        e.preventDefault();
        skipBy(10);
      } else if (!isEmbedMode && e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePanel, isEmbedMode, isLocked, isMuted, duration]);

  const wakeControls = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if ((isPlaying || isEmbedMode) && activePanel === 'none') {
        setShowControls(false);
      }
    }, 3500);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    setCurrentTime(cur);
    if (dur > 0) {
      setDuration(dur);
      onUpdateProgress(cur, dur);
    }
  };

  const togglePlay = () => {
    if (isLocked) {
      wakeControls();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    setNeedsUserPlay(false);
    if (video.paused) {
      video.play().catch(() => setNeedsUserPlay(true));
    } else {
      video.pause();
    }
    wakeControls();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetTime = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
    }
  };

  const skipBy = (seconds: number) => {
    if (!videoRef.current) return;
    const next = Math.max(
      0,
      Math.min(duration || 99999, videoRef.current.currentTime + seconds)
    );
    videoRef.current.currentTime = next;
    setCurrentTime(next);
    wakeControls();
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleAirPlay = () => {
    const video = videoRef.current as HTMLVideoElement & {
      webkitShowPlaybackTargetPicker?: () => void;
    };
    if (video?.webkitShowPlaybackTargetPicker) {
      video.webkitShowPlaybackTargetPicker();
    } else {
      showToast('AirPlay available on Apple Safari / iOS devices');
    }
  };

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch {
      showToast('Picture-in-Picture unavailable');
    }
  };

  const toggleFullscreen = () => {
    const video = videoRef.current as HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
    };
    const container = containerRef.current;
    if (!container) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    } else if (container.requestFullscreen) {
      container
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {
          if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen();
        });
    } else if (video?.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  };

  const handleSwitchNextSource = () => {
    if (playableStreams.length <= 1) {
      setActivePanel('streams');
      return;
    }
    const nextIdx = (selectedStreamIndex + 1) % playableStreams.length;
    setSelectedStreamIndex(nextIdx);
    setError(null);
    showToast(`Switched source`);
    wakeControls();
  };

  const handleSelectEpisode = (sNum: number, eNum: number) => {
    setActiveSeasonNum(sNum);
    setActiveEpisodeNum(eNum);
    onEpisodeChange?.(sNum, eNum);
    setActivePanel('none');
  };

  const handleAddCustomStream = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customUrlInput.trim();
    if (!/^https?:\/\//i.test(url)) return;
    const isHls = url.toLowerCase().includes('.m3u8');
    const newStream: StreamSource = {
      id: `custom-${Date.now()}`,
      title: 'Custom Stream',
      name: 'Direct URL',
      url,
      addonName: 'Direct URL',
      quality: isHls ? 'HLS' : 'MP4',
      type: isHls ? 'HLS' : 'MP4',
    };
    setStreams((prev) => [newStream, ...prev]);
    setSelectedStreamIndex(0);
    setCustomUrlInput('');
    setActivePanel('none');
    showToast('Custom stream loaded');
  };

  const handleCopyMagnet = (stream: StreamSource) => {
    navigator.clipboard?.writeText(stream.url).catch(() => {});
    setCopiedId(stream.id);
    showToast('Magnet link copied');
    setTimeout(() => setCopiedId(null), 2200);
  };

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

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const episodeLabel =
    activeSeasonNum && activeEpisodeNum
      ? `S${activeSeasonNum} · E${activeEpisodeNum}${
          currentEpisodeObj?.title ? ` · ${currentEpisodeObj.title}` : ''
        }`
      : resolvedItem.runtime
        ? `${resolvedItem.year} · ${resolvedItem.runtime}`
        : String(resolvedItem.year);

  const showLoadingScreen =
    resolving || (!isEmbedMode && buffering && !isPlaying) || (isEmbedMode && !embedLoaded);

  const activeSeasonEpisodes =
    resolvedItem.seasons?.find((s) => s.seasonNumber === episodeSeasonTab)
      ?.episodes || [];

  const getQualityColor = (quality: string) => {
    if (quality === '4K') return 'var(--color-success)';
    if (quality === '1080p') return 'var(--color-accent)';
    if (quality === '720p') return 'var(--color-warning)';
    return 'var(--color-text-secondary)';
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={wakeControls}
      onTouchStart={wakeControls}
      onClick={togglePlay}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none"
      style={{
        backgroundColor: '#000000',
        color: '#FFFFFF',
      }}
    >
      {/* Playback Surface */}
      {isEmbedMode && currentStream ? (
        <iframe
          key={`${currentStream.id}-${currentStream.url}`}
          src={currentStream.url}
          title={resolvedItem.title}
          onLoad={() => setEmbedLoaded(true)}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0 absolute inset-0"
          style={{ backgroundColor: '#000000' }}
        />
      ) : (
        <video
          ref={videoRef}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => {
            if (videoRef.current) setDuration(videoRef.current.duration || 0);
          }}
          onCanPlay={() => setBuffering(false)}
          onWaiting={() => setBuffering(true)}
          onPlay={() => {
            setIsPlaying(true);
            setNeedsUserPlay(false);
            setBuffering(false);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            if (settings.autoPlayNext && nextEpisodeObj) {
              handleSelectEpisode(nextEpisodeObj.season, nextEpisodeObj.episode);
            }
          }}
          onError={() => {
            setBuffering(false);
            setError('Stream failed to load. Try switching source.');
          }}
          className={`absolute inset-0 w-full h-full cursor-pointer ${
            fitMode === 'cover' ? 'object-cover' : 'object-contain'
          } sub-size-${subSize} sub-style-${subStyle} sub-color-${settings.subtitleColor}`}
          playsInline
          crossOrigin="anonymous"
        >
          {selectedSubUrl && (
            <track
              kind="subtitles"
              src={selectedSubUrl}
              srcLang="en"
              label="Active Subtitle"
              default
            />
          )}
        </video>
      )}

      {/* Loading Screen */}
      {showLoadingScreen && !error && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center"
          style={{ backgroundColor: '#000000' }}
        >
          <div className="flex flex-col items-center text-center px-6 max-w-sm w-full">
            <h1
              className="text-2xl font-bold mb-2 tracking-tight text-white"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {resolvedItem.title}
            </h1>
            <p
              className="text-sm mb-6 text-zinc-400"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {episodeLabel}
            </p>
            <div className="w-40 h-[2px] bg-zinc-800 rounded-full overflow-hidden mb-4">
              <div className="w-full h-full bg-blue-500 animate-[pulse_1s_infinite]" />
            </div>
            <p className="text-xs text-zinc-500 font-medium">Preparing playback...</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center"
          style={{ backgroundColor: '#000000' }}
        >
          <p className="text-base font-medium max-w-md mb-4 text-red-500">
            {error}
          </p>
          <div className="flex gap-3">
            <button
              onClick={handleSwitchNextSource}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-sm font-semibold transition"
            >
              Switch Source
            </button>
            <button
              onClick={() => setActivePanel('streams')}
              className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full text-sm font-semibold transition"
            >
              All Sources
            </button>
          </div>
        </div>
      )}

      {/* Netflix / Apple TV Cinematic Overlay Container */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-0 z-20 flex flex-col justify-between pointer-events-none transition-opacity duration-300 ${
          isEmbedMode || showControls || activePanel !== 'none'
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        style={{
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.92) 100%)',
        }}
      >
        {/* Top Header Bar */}
        <div
          className="flex items-center justify-between px-6 pt-6"
          style={{ paddingTop: 'max(var(--safe-top), 24px)' }}
        >
          <div className="flex items-center gap-4">
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white text-sm font-medium border border-white/10 transition"
              aria-label="Back"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>Back</span>
            </button>

            {!isLocked && (
              <div>
                <h2 className="text-base font-semibold tracking-wide text-white">
                  {resolvedItem.title}
                </h2>
                <p className="text-xs text-zinc-400">
                  {activeSeasonNum && activeEpisodeNum
                    ? `Season ${activeSeasonNum} · Episode ${activeEpisodeNum}`
                    : resolvedItem.year}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {!isLocked && (
              <button
                onClick={toggleFullscreen}
                className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md flex items-center justify-center text-white border border-white/10 transition"
                aria-label="Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-5 h-5" />
                ) : (
                  <Maximize2 className="w-5 h-5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Center Transport Controls */}
        {!isEmbedMode && !isLocked && !resolving && !error && (
          <div className="flex items-center justify-center gap-10">
            <button
              onClick={() => skipBy(-10)}
              className="w-14 h-14 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-white transition active:scale-95"
              aria-label="Rewind 10 seconds"
            >
              <RotateCcw className="w-6 h-6" />
            </button>

            <button
              onClick={togglePlay}
              className="w-20 h-20 rounded-full bg-white hover:bg-zinc-200 flex items-center justify-center text-black transition active:scale-95 shadow-xl"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-8 h-8 fill-current" />
              ) : (
                <Play className="w-8 h-8 fill-current ml-1" />
              )}
            </button>

            <button
              onClick={() => skipBy(10)}
              className="w-14 h-14 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-white transition active:scale-95"
              aria-label="Forward 10 seconds"
            >
              <RotateCw className="w-6 h-6" />
            </button>
          </div>
        )}

        {/* Bottom Control Bar */}
        <div
          className="px-6 pb-6 flex flex-col gap-3"
          style={{ paddingBottom: 'max(var(--safe-bottom), 24px)' }}
        >
          {/* Timeline Scrubber */}
          {!isEmbedMode && !isLocked && (
            <div className="space-y-1.5">
              <div className="relative flex items-center h-4 group cursor-pointer">
                <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden group-hover:h-2 transition-all">
                  <div
                    className="h-full bg-red-600 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleSeek}
                  aria-label="Seek timeline"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400 font-medium tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          )}

          {/* Bottom Toolbar Buttons */}
          {!isLocked && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleMute}
                  className="flex items-center justify-center w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white border border-white/10 transition"
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>

                <button
                  onClick={() =>
                    setActivePanel(activePanel === 'streams' ? 'none' : 'streams')
                  }
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold border border-white/10 transition"
                >
                  <Server className="w-4 h-4 text-red-500" />
                  <span>
                    {currentStream ? `${currentStream.type} · ${currentStream.quality}` : 'Sources'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                {resolvedItem.seasons && resolvedItem.seasons.length > 0 && (
                  <button
                    onClick={() =>
                      setActivePanel(activePanel === 'episodes' ? 'none' : 'episodes')
                    }
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold border border-white/10 transition"
                  >
                    <ListVideo className="w-4 h-4" />
                    <span>Episodes</span>
                  </button>
                )}

                {!isEmbedMode && (
                  <button
                    onClick={() =>
                      setActivePanel(activePanel === 'subtitles' ? 'none' : 'subtitles')
                    }
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold border border-white/10 transition"
                  >
                    <Captions className="w-4 h-4" />
                    <span>Subtitles</span>
                  </button>
                )}

                <button
                  onClick={() =>
                    setActivePanel(activePanel === 'settings' ? 'none' : 'settings')
                  }
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold border border-white/10 transition"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Audio & Fit</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Toast Notification */}
      {playerToast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-zinc-900/90 text-white text-xs font-medium border border-white/10 shadow-2xl backdrop-blur-md">
          {playerToast}
        </div>
      )}

      {/* Drawer Panels / Modals (Netflix Style Clean Sheets) */}
      {activePanel !== 'none' && (
        <div
          onClick={() => setActivePanel('none')}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm"
        />
      )}

      {/* Sources Drawer */}
      {activePanel === 'streams' && (
        <div className="absolute bottom-0 left-0 right-0 md:max-w-xl md:mx-auto z-40 bg-zinc-950 border border-white/10 rounded-t-2xl p-6 shadow-2xl max-h-[75vh] flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h3 className="text-lg font-bold text-white">Select Stream Source</h3>
            <button
              onClick={() => setActivePanel('none')}
              className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="overflow-y-auto space-y-2 pr-1">
            {directStreams.map((stream, idx) => (
              <button
                key={stream.id}
                onClick={() => {
                  const pIdx = playableStreams.findIndex((p) => p.id === stream.id);
                  setSelectedStreamIndex(pIdx);
                  setActivePanel('none');
                  setError(null);
                }}
                className="w-full p-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 flex items-center justify-between text-left transition border border-white/5"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{stream.name || stream.title}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">{stream.addonName} · {stream.quality}</p>
                </div>
                {playableStreams[selectedStreamIndex]?.id === stream.id && (
                  <Check className="w-5 h-5 text-red-600" />
                )}
              </button>
            ))}
            {webStreams.map((stream) => (
              <button
                key={stream.id}
                onClick={() => {
                  const pIdx = playableStreams.findIndex((p) => p.id === stream.id);
                  setSelectedStreamIndex(pIdx);
                  setActivePanel('none');
                  setError(null);
                }}
                className="w-full p-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 flex items-center justify-between text-left transition border border-white/5"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{stream.name || stream.title}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">{stream.addonName} · {stream.quality}</p>
                </div>
                {playableStreams[selectedStreamIndex]?.id === stream.id && (
                  <Check className="w-5 h-5 text-red-600" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Episodes Drawer */}
      {activePanel === 'episodes' && resolvedItem.seasons && (
        <div className="absolute bottom-0 left-0 right-0 md:max-w-xl md:mx-auto z-40 bg-zinc-950 border border-white/10 rounded-t-2xl p-6 shadow-2xl max-h-[75vh] flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h3 className="text-lg font-bold text-white">Episodes</h3>
            <button
              onClick={() => setActivePanel('none')}
              className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-3 mb-2 no-scrollbar">
            {resolvedItem.seasons.map((s) => (
              <button
                key={s.seasonNumber}
                onClick={() => setEpisodeSeasonTab(s.seasonNumber)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  episodeSeasonTab === s.seasonNumber
                    ? 'bg-white text-black'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                Season {s.seasonNumber}
              </button>
            ))}
          </div>
          <div className="overflow-y-auto space-y-2 pr-1">
            {activeSeasonEpisodes.map((ep) => {
              const isCurrent =
                activeSeasonNum === episodeSeasonTab &&
                activeEpisodeNum === ep.episode;
              return (
                <button
                  key={`${ep.season}-${ep.episode}`}
                  onClick={() => handleSelectEpisode(episodeSeasonTab, ep.episode)}
                  className={`w-full p-3 rounded-xl flex items-center justify-between text-left transition border ${
                    isCurrent ? 'bg-zinc-800 border-red-600' : 'bg-zinc-900 border-white/5 hover:bg-zinc-800'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-sm font-semibold text-white">
                      {ep.episode}. {ep.title}
                    </p>
                    {ep.overview && (
                      <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">{ep.overview}</p>
                    )}
                  </div>
                  {isCurrent && <Check className="w-5 h-5 text-red-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtitles Drawer */}
      {activePanel === 'subtitles' && (
        <div className="absolute bottom-0 left-0 right-0 md:max-w-md md:mx-auto z-40 bg-zinc-950 border border-white/10 rounded-t-2xl p-6 shadow-2xl max-h-[65vh] flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h3 className="text-lg font-bold text-white">Subtitles</h3>
            <button
              onClick={() => setActivePanel('none')}
              className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="overflow-y-auto space-y-2 pr-1">
            <button
              onClick={() => {
                setSelectedSubUrl('');
                setActivePanel('none');
              }}
              className="w-full p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 flex items-center justify-between text-white font-medium text-sm transition"
            >
              <span>Off</span>
              {selectedSubUrl === '' && <Check className="w-5 h-5 text-red-600" />}
            </button>
            {subtitles.map((sub) => (
              <button
                key={sub.id}
                onClick={() => {
                  setSelectedSubUrl(sub.url);
                  setActivePanel('none');
                }}
                className="w-full p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 flex items-center justify-between text-white font-medium text-sm transition"
              >
                <span>{sub.label}</span>
                {selectedSubUrl === sub.url && <Check className="w-5 h-5 text-red-600" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Settings Drawer */}
      {activePanel === 'settings' && (
        <div className="absolute bottom-0 left-0 right-0 md:max-w-md md:mx-auto z-40 bg-zinc-950 border border-white/10 rounded-t-2xl p-6 shadow-2xl max-h-[65vh] flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h3 className="text-lg font-bold text-white">Playback Settings</h3>
            <button
              onClick={() => setActivePanel('none')}
              className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-5 overflow-y-auto">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Speed</p>
              <div className="flex gap-2">
                {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => setPlaybackRate(rate)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${
                      playbackRate === rate ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-850'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Aspect Fit</p>
              <div className="flex gap-2">
                {(['contain', 'cover'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setFitMode(mode)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold capitalize transition ${
                      fitMode === mode ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-850'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
