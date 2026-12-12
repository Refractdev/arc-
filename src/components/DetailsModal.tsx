import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Plus,
  Check,
  User,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Share2,
  UsersRound,
} from 'lucide-react';
import {
  MediaItem,
  LibraryEntry,
  AddonManifest,
  WatchHistoryItem,
} from '../types';
import { fetchMetaDetails, fetchRelatedMedia } from '../services/addonService';
import { lockBodyScroll, unlockBodyScroll } from '../services/scrollLock';
import { loadYouTubeIframeAPI, type YouTubePlayerInstance } from '../services/youtubeApi';
import { MediaImage } from './MediaImage';
import { t, type InterfaceLanguage } from '../services/i18n';

interface DetailsModalProps {
  interfaceLanguage: InterfaceLanguage;
  item: MediaItem;
  addons: AddonManifest[];
  watchHistory: WatchHistoryItem[];
  onClose: () => void;
  onSelectItem: (item: MediaItem) => void;
  onPlay: (item: MediaItem, season?: number, episode?: number) => void;
  libraryEntry?: LibraryEntry;
  onToggleLibrary: (item: MediaItem) => void;
  onWatchTogether?: (item: MediaItem, season?: number, episode?: number) => void;
}

const INITIAL_EPISODES_VISIBLE = 6;

export const DetailsModal: React.FC<DetailsModalProps> = ({
  interfaceLanguage,
  item,
  addons,
  watchHistory,
  onClose,
  onSelectItem,
  onPlay,
  libraryEntry,
  onToggleLibrary,
  onWatchTogether,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dragStartYRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [fullItem, setFullItem] = useState<MediaItem>(item);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [related, setRelated] = useState<MediaItem[]>([]);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [trailerActive, setTrailerActive] = useState(false);
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const [trailerMuted, setTrailerMuted] = useState(true);
  const [activeDetailsTab, setActiveDetailsTab] = useState<'episodes' | 'related'>(item.type === 'movie' ? 'related' : 'episodes');
  const [shareLabel, setShareLabel] = useState(t(interfaceLanguage, 'Share'));
  const trailerHostRef = useRef<HTMLDivElement>(null);
  const trailerPlayerRef = useRef<YouTubePlayerInstance | null>(null);

  const itemHistory = useMemo(
    () => watchHistory.find((h) => h.mediaId === fullItem.id),
    [watchHistory, fullItem.id]
  );

  // Lock background page scroll while modal is open
  useEffect(() => {
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const historyForItem = watchHistory.find((h) => h.mediaId === item.id);
    const hasBasicDetails =
      Boolean(item.description) &&
      (item.type === 'movie' || (item.seasons && item.seasons.length > 0)) &&
      Boolean(item.cast && item.cast.length > 0);

    setFullItem(item);
    setLoadingMeta(!hasBasicDetails);
    setLogoError(false);
    setSynopsisExpanded(false);
    setShowAllEpisodes(false);
    setActiveDetailsTab(item.type === 'movie' ? 'related' : 'episodes');

    if (item.seasons && item.seasons.length > 0) {
      const hasHistorySeason =
        historyForItem?.season &&
        item.seasons.some((s) => s.seasonNumber === historyForItem.season);
      setSelectedSeasonNum(
        hasHistorySeason && historyForItem?.season
          ? historyForItem.season
          : item.seasons[0].seasonNumber
      );
    } else {
      setSelectedSeasonNum(historyForItem?.season || 1);
    }

    scrollContainerRef.current?.scrollTo({ top: 0 });

    fetchMetaDetails(item.id, item.type, addons)
      .then((detailed) => {
        if (!isMounted) return;
        if (detailed) {
          setFullItem(detailed);
          if (detailed.seasons && detailed.seasons.length > 0) {
            const hasHistorySeason =
              historyForItem?.season &&
              detailed.seasons.some((s) => s.seasonNumber === historyForItem.season);
            setSelectedSeasonNum(
              hasHistorySeason && historyForItem?.season
                ? historyForItem.season
                : detailed.seasons[0].seasonNumber
            );
          }
        }
        setLoadingMeta(false);
      })
      .catch(() => {
        if (isMounted) setLoadingMeta(false);
      });

    fetchRelatedMedia(item)
      .then((relatedList) => {
        if (isMounted) setRelated(relatedList);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [item.id, item.type]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Netflix behaviour: the trailer starts alone, muted, a couple of seconds
  // after the title page opens. Autoplay is skipped when motion is reduced.
  useEffect(() => {
    setTrailerActive(false);
    setTrailerPlaying(false);
    setTrailerMuted(true);
    if (!fullItem.trailerYouTubeId) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setTimeout(() => setTrailerActive(true), 2800);
    return () => window.clearTimeout(timer);
  }, [fullItem.id, fullItem.trailerYouTubeId]);

  // The YouTube API reports trailers that forbid embedding. When that happens
  // the player is removed and the still backdrop stays, instead of a broken box.
  useEffect(() => {
    if (!trailerActive || !fullItem.trailerYouTubeId) return;
    if (!trailerHostRef.current) return;

    let cancelled = false;
    void loadYouTubeIframeAPI().then((YT) => {
      if (cancelled || !YT?.Player || !trailerHostRef.current) return;
      trailerPlayerRef.current = new YT.Player(trailerHostRef.current, {
        videoId: fullItem.trailerYouTubeId,
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          modestbranding: 1,
          playsinline: 1,
          loop: 1,
          playlist: fullItem.trailerYouTubeId,
          rel: 0,
          iv_load_policy: 3,
          disablekb: 1,
        },
        events: {
          onReady: (event: { target: YouTubePlayerInstance }) => {
            event.target.mute();
            event.target.playVideo();
          },
          onStateChange: (event: { data: number }) => {
            setTrailerPlaying(event.data === 1);
          },
          onError: () => setTrailerActive(false),
        },
      });
    });

    return () => {
      cancelled = true;
      try {
        trailerPlayerRef.current?.destroy();
      } catch {
        // The iframe may already be gone.
      }
      trailerPlayerRef.current = null;
    };
  }, [trailerActive, fullItem.trailerYouTubeId]);

  const isSaved = !!libraryEntry;
  const isSeriesLike =
    fullItem.type === 'series' ||
    fullItem.type === 'anime' ||
    Boolean(fullItem.seasons && fullItem.seasons.length > 0);

  const activeSeason = useMemo(
    () =>
      fullItem.seasons?.find((s) => s.seasonNumber === selectedSeasonNum) ||
      fullItem.seasons?.[0],
    [fullItem.seasons, selectedSeasonNum]
  );

  const visibleEpisodes = useMemo(() => {
    if (!activeSeason) return [];
    const episodes = activeSeason.episodes;
    if (showAllEpisodes || episodes.length <= INITIAL_EPISODES_VISIBLE) {
      return episodes;
    }

    let limit = INITIAL_EPISODES_VISIBLE;
    if (itemHistory?.season === activeSeason.seasonNumber && itemHistory.episode) {
      const idx = episodes.findIndex((ep) => ep.episode === itemHistory.episode);
      if (idx >= limit) {
        limit = idx + 2;
      }
    }
    return episodes.slice(0, limit);
  }, [activeSeason, showAllEpisodes, itemHistory]);

  const crewAndCast = useMemo(() => {
    const entries: { key: string; name: string; role?: string; isCrew?: boolean }[] = [];
    const seenNames = new Set<string>();

    const addEntry = (rawName: string, role?: string, isCrew = false) => {
      const clean = rawName.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (seenNames.has(lower)) return;
      seenNames.add(lower);
      entries.push({ key: `${role || 'cast'}-${clean}`, name: clean, role, isCrew });
    };

    if (fullItem.director) {
      fullItem.director
        .split(',')
        .slice(0, 2)
        .forEach((name) => addEntry(name, 'Director', true));
    }

    if (fullItem.writer) {
      fullItem.writer
        .split(',')
        .slice(0, 2)
        .forEach((name) =>
          addEntry(name, isSeriesLike ? 'Creator' : 'Writer', true)
        );
    }

    if (fullItem.cast) {
      fullItem.cast.slice(0, 15).forEach((actor) => addEntry(actor));
    }

    return entries;
  }, [fullItem.director, fullItem.writer, fullItem.cast, isSeriesLike]);

  const playSeason =
    itemHistory?.season || activeSeason?.seasonNumber || undefined;
  const playEpisode =
    itemHistory?.episode || activeSeason?.episodes[0]?.episode || undefined;

  const handleShare = async () => {
    const payload = {
      title: fullItem.title,
      text: `${fullItem.title} on arc`,
      url: fullItem.imdbId ? `https://www.imdb.com/title/${fullItem.imdbId}/` : undefined,
    };
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
      await navigator.clipboard.writeText(payload.url || payload.title);
      setShareLabel('Copied');
      window.setTimeout(() => setShareLabel(t(interfaceLanguage, 'Share')), 1600);
    } catch {
      // Dismissed the share sheet: nothing to do.
    }
  };

  // Browsers, especially Safari on iPhone, block video that starts itself with
  // sound. The preview therefore starts muted, but this explicit action runs
  // within a real user tap and can reliably turn sound on.
  const toggleTrailerSound = () => {
    const next = !trailerMuted;
    setTrailerMuted(next);
    const player = trailerPlayerRef.current;
    if (player) {
      if (next) {
        player.mute();
      } else {
        player.unMute();
        player.setVolume(100);
        player.playVideo();
      }
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className="arc-details-scroll fixed inset-0 z-50 overflow-y-auto overflow-x-hidden overscroll-contain"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.92)',
        WebkitOverflowScrolling: 'touch',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={fullItem.title}
    >
      <div
        className={`arc-sheet-enter arc-details-panel ${isSeriesLike ? 'is-series' : 'is-movie'} relative w-full mx-auto min-h-[100dvh] flex flex-col`}
        style={{
          backgroundColor: 'var(--color-bg)',
          color: 'var(--color-text-primary)',
          boxShadow: 'var(--shadow-lg)',
          transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
          transition:
            dragStartYRef.current === null
              ? 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
        }}
        onTouchStart={(e) => {
          if ((scrollContainerRef.current?.scrollTop ?? 0) > 0) return;
          dragStartYRef.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (dragStartYRef.current === null) return;
          const delta = e.touches[0].clientY - dragStartYRef.current;
          if (delta > 0) setDragOffset(Math.min(360, delta * 0.75));
        }}
        onTouchEnd={() => {
          if (dragStartYRef.current === null) return;
          dragStartYRef.current = null;
          if (dragOffset > 110) {
            onClose();
          } else {
            setDragOffset(0);
          }
        }}
      >
        {/* Hero: backdrop, then the trailer starts on its own, muted */}
        <div
          className="arc-details-hero relative w-full shrink-0 overflow-hidden"
          style={{ backgroundColor: 'var(--color-surface-1)' }}
        >
          <MediaImage
            src={fullItem.background || fullItem.poster}
            fallbackSrc={fullItem.poster}
            mediaId={fullItem.id}
            mediaType={fullItem.type}
            alt={fullItem.title}
            variant="backdrop"
            priority="high"
            className="w-full h-full object-cover"
          />

          {trailerActive && fullItem.trailerYouTubeId && (
            <div
              className="arc-details-trailer-wrap"
              aria-hidden="true"
            >
              <div
                className={`arc-trailer-frame${
                  trailerPlaying ? '' : ' is-hidden'
                }`}
              >
                <div ref={trailerHostRef} className="w-full h-full" />
              </div>
            </div>
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 arc-details-scrim"
          />

          {/* Top bar */}
          <div
            className="absolute inset-x-0 top-0 z-30 flex items-start justify-between px-4"
            style={{ paddingTop: '12px' }}
          >
            <button
              onClick={onClose}
              className="arc-details-close arc-card-press"
              aria-label={interfaceLanguage === 'pt' ? 'Fechar detalhes' : 'Close details'}
            >
              <X className="w-5 h-5" />
            </button>
            {trailerPlaying && (
              <button
                onClick={toggleTrailerSound}
                className="arc-details-close arc-details-trailer-sound arc-card-press"
                aria-label={t(interfaceLanguage, trailerMuted ? 'Turn on sound' : 'Mute')}
                title={t(interfaceLanguage, trailerMuted ? 'Turn on sound' : 'Mute')}
              >
                {trailerMuted ? (
                  <VolumeX className="w-[18px] h-[18px]" />
                ) : (
                  <Volume2 className="w-[18px] h-[18px]" />
                )}
                <span>{t(interfaceLanguage, trailerMuted ? 'Turn on sound' : 'Mute')}</span>
              </button>
            )}
          </div>

          {/* Logo, facts and actions sit over the artwork */}
          <div className="arc-details-hero-content absolute inset-x-0 bottom-0 z-20 px-5 pb-3">
            {fullItem.logo && !logoError ? (
              <img
                src={fullItem.logo}
                alt={fullItem.title}
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="max-h-[88px] md:max-h-[120px] max-w-full w-auto object-contain mb-3"
                style={{ filter: 'drop-shadow(0 2px 18px rgba(0,0,0,0.65))' }}
              />
            ) : (
              <h1
                className="text-[32px] md:text-[44px] leading-[0.95] font-black tracking-[-0.03em] mb-3 text-balance"
                style={{
                  color: '#fff',
                  textShadow: '0 2px 22px rgba(0,0,0,0.8)',
                  maxWidth: '16ch',
                }}
              >
                {fullItem.title}
              </h1>
            )}

            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 type-footnote mb-4"
              style={{ color: 'rgba(255,255,255,0.84)' }}
            >
              {(fullItem.releaseInfo || fullItem.year) && <span className="tabular-nums">
                {(fullItem.releaseInfo || String(fullItem.year)).replace(
                  /[\s\-–—]+$/,
                  ''
                )}
              </span>}
              {fullItem.rating && (
                <span className="arc-meta-box tabular-nums">
                  {fullItem.rating.toFixed(1)}
                </span>
              )}
              {fullItem.seasons && fullItem.seasons.length > 0
                ? <span>{`${fullItem.seasons.length} Season${fullItem.seasons.length > 1 ? 's' : ''}`}</span>
                : fullItem.runtime ? <span>{fullItem.runtime}</span> : null}
            </div>

            <div className="md:flex md:items-center md:gap-4">
              <button
                type="button"
                onClick={() => onPlay(fullItem, playSeason, playEpisode)}
                className="arc-details-play arc-card-press"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {itemHistory
                    ? itemHistory.season
                      ? `Resume S${itemHistory.season} E${itemHistory.episode}`
                      : 'Resume'
                    : t(interfaceLanguage, 'Play')}
                </span>
              </button>

              <div className="flex items-center gap-6 mt-1 md:gap-7 md:mt-0">
                {onWatchTogether && <button type="button" onClick={() => onWatchTogether(fullItem, playSeason, playEpisode)} className="arc-details-action arc-card-press min-w-[72px]">
                  <UsersRound className="w-[22px] h-[22px]" />
                  <span>{t(interfaceLanguage, 'Watch together')}</span>
                </button>}
                <button
                  type="button"
                  onClick={() => onToggleLibrary(fullItem)}
                  className="arc-details-action arc-card-press min-w-[72px]"
                >
                  {isSaved ? (
                    <Check className="w-[22px] h-[22px]" style={{ color: 'var(--color-accent)' }} />
                  ) : (
                    <Plus className="w-[22px] h-[22px]" />
                  )}
                  <span>{isSaved ? t(interfaceLanguage, 'In My List') : t(interfaceLanguage, 'My List')}</span>
                </button>

                {typeof navigator !== 'undefined' && (typeof navigator.share === 'function' || typeof navigator.clipboard?.writeText === 'function') && <button
                  type="button"
                  onClick={handleShare}
                  className="arc-details-action arc-card-press min-w-[72px]"
                >
                  <Share2 className="w-[22px] h-[22px]" />
                  <span>{shareLabel}</span>
                </button>}
              </div>
            </div>

            {trailerPlaying && trailerMuted && (
              <button
                type="button"
                onClick={toggleTrailerSound}
                className="arc-details-sound-prompt arc-card-press"
                aria-label={t(interfaceLanguage, 'Turn on trailer sound')}
              >
                <Volume2 className="w-[18px] h-[18px]" />
                <span>{t(interfaceLanguage, 'Turn on sound')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div
          className="arc-details-body relative z-10 flex flex-col"
          style={{
            paddingLeft: 'var(--space-5)',
            paddingRight: 'var(--space-5)',
            paddingTop: 'var(--space-5)',
            paddingBottom: 'calc(var(--space-10) + var(--safe-bottom))',
            gap: 'var(--space-6)',
          }}
        >
          <section className="arc-details-mobile-summary" aria-label={fullItem.title}>
            {fullItem.logo && !logoError ? <img src={fullItem.logo} alt={fullItem.title} onError={() => setLogoError(true)} /> : <h1>{fullItem.title}</h1>}
            <div className="arc-details-mobile-meta">
              {(fullItem.releaseInfo || fullItem.year) && <span>{(fullItem.releaseInfo || String(fullItem.year)).replace(/[\s\-–—]+$/, '')}</span>}
              {fullItem.rating != null && <span>{fullItem.rating.toFixed(1)}</span>}
              {fullItem.genres.length > 0 && <span>{fullItem.genres.slice(0, 2).join(', ')}</span>}
              {fullItem.seasons?.length ? <span>{`${fullItem.seasons.length} ${fullItem.seasons.length === 1 ? 'Season' : 'Seasons'}`}</span> : fullItem.runtime ? <span>{fullItem.runtime}</span> : null}
            </div>
            {fullItem.description && <div className="arc-details-mobile-description">
              <p className={synopsisExpanded ? '' : 'line-clamp-3'}>{fullItem.description}</p>
              {fullItem.description.length > 140 && <button type="button" onClick={() => setSynopsisExpanded((prev) => !prev)}>{synopsisExpanded ? (interfaceLanguage === 'pt' ? 'Menos' : 'Less') : (interfaceLanguage === 'pt' ? 'Mais' : 'More')}</button>}
            </div>}
            <button type="button" onClick={() => onPlay(fullItem, playSeason, playEpisode)} className="arc-details-play arc-card-press"><Play className="w-5 h-5 fill-current" /><span>{itemHistory ? (itemHistory.season ? `Resume S${itemHistory.season} E${itemHistory.episode}` : 'Resume') : t(interfaceLanguage, 'Play')}</span></button>
            <div className="arc-details-mobile-actions">
              {onWatchTogether && <button type="button" onClick={() => onWatchTogether(fullItem, playSeason, playEpisode)}><span><UsersRound /></span>{t(interfaceLanguage, 'Watch together')}</button>}
              <button type="button" onClick={() => onToggleLibrary(fullItem)}>
                <span>{isSaved ? <Check style={{ color: 'var(--color-accent)' }} /> : <Plus />}</span>
                {isSaved ? t(interfaceLanguage, 'In My List') : t(interfaceLanguage, 'My List')}
              </button>
              {typeof navigator !== 'undefined' && (typeof navigator.share === 'function' || typeof navigator.clipboard?.writeText === 'function') && (
                <button type="button" onClick={handleShare}><span><Share2 /></span>{shareLabel}</button>
              )}
            </div>
          </section>

          {/* Synopsis */}
          {loadingMeta && !fullItem.description ? (
            <div className="arc-details-synopsis space-y-2 max-w-2xl">
              <div
                className="h-4 w-full arc-shimmer"
                style={{ borderRadius: 'var(--radius-xs)' }}
              />
              <div
                className="h-4 w-5/6 arc-shimmer"
                style={{ borderRadius: 'var(--radius-xs)' }}
              />
            </div>
          ) : fullItem.description ? (
            <div className="arc-details-synopsis">
              <p
                className={`type-subheadline leading-relaxed max-w-3xl ${
                  synopsisExpanded ? '' : 'line-clamp-3'
                }`}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {fullItem.description}
              </p>
              {(fullItem.description?.length || 0) > 140 && (
                <button
                  onClick={() => setSynopsisExpanded((prev) => !prev)}
                  className="mt-1.5 min-h-[32px] type-footnote font-semibold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {synopsisExpanded ? 'Less' : 'More'}
                </button>
              )}
            </div>
          ) : null}

          {/* Cast & Crew — positioned right below Synopsis so it is never buried under long episode lists */}
          {loadingMeta && crewAndCast.length === 0 ? (
            <section className="arc-details-cast" aria-label="Cast and Crew">
              <div
                className="h-5 w-28 mb-3 arc-shimmer"
                style={{ borderRadius: 'var(--radius-xs)' }}
              />
              <div className="flex gap-4 overflow-hidden">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="flex flex-col items-center w-20 shrink-0 gap-2">
                    <div className="w-14 h-14 rounded-full arc-shimmer" />
                    <div
                      className="h-3 w-14 arc-shimmer"
                      style={{ borderRadius: 'var(--radius-xs)' }}
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : crewAndCast.length > 0 ? (
            <section className="arc-details-cast" aria-label="Cast and Crew">
              <h2
                className="type-title3 font-semibold mb-3"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {interfaceLanguage === 'pt' ? 'Elenco e equipa' : 'Cast & Crew'}
              </h2>
              <div className="flex overflow-x-auto no-scrollbar gap-3.5 -mx-5 px-5 pb-1">
                {crewAndCast.map((person) => {
                  const initials = person.name
                    .split(' ')
                    .filter(Boolean)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <div
                      key={person.key}
                      className="flex flex-col items-center text-center w-[76px] shrink-0"
                    >
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center mb-1.5 type-subheadline font-semibold"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          border: '0.5px solid var(--color-separator-strong)',
                          color: person.isCrew
                            ? 'var(--color-text-secondary)'
                            : 'var(--color-text-primary)',
                        }}
                      >
                        {person.isCrew ? (
                          <User className="w-5 h-5" />
                        ) : (
                          initials || <User className="w-5 h-5" />
                        )}
                      </div>
                      <span
                        className="type-caption font-medium line-clamp-2 leading-tight"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {person.name}
                      </span>
                      {person.role && (
                        <span
                          className="type-caption2 mt-0.5"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        >
                          {person.role}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {isSeriesLike && (
            <div className="arc-details-tabs" role="tablist" aria-label={interfaceLanguage === 'pt' ? 'Conteúdo do título' : 'Title content'}>
              <button type="button" role="tab" aria-selected={activeDetailsTab === 'episodes'} className={activeDetailsTab === 'episodes' ? 'is-active' : ''} onClick={() => setActiveDetailsTab('episodes')}>{t(interfaceLanguage, 'Episodes')}</button>
              <button type="button" role="tab" aria-selected={activeDetailsTab === 'related'} className={activeDetailsTab === 'related' ? 'is-active' : ''} onClick={() => setActiveDetailsTab('related')}>{t(interfaceLanguage, 'More Like This')}</button>
            </div>
          )}

          {/* The manifest metadata model has no trailer collection, so only the one existing preview is shown above. */}
          {activeDetailsTab === 'episodes' && <>
          {/* Episodes Section (TV Series & Anime) */}
          {loadingMeta &&
          (!fullItem.seasons || fullItem.seasons.length === 0) &&
          isSeriesLike ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-9 w-24 arc-shimmer"
                    style={{ borderRadius: 'var(--radius-pill)' }}
                  />
                ))}
              </div>
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-20 w-full arc-shimmer"
                  style={{ borderRadius: 'var(--radius-md)' }}
                />
              ))}
            </div>
          ) : fullItem.seasons && fullItem.seasons.length > 0 && activeSeason ? (
            <section aria-label="Episodes">
              <div className="flex items-baseline justify-between gap-3 mb-3">
                <h2
                  className="type-title3 font-semibold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {t(interfaceLanguage, 'Episodes')}
                </h2>
                <span
                  className="type-footnote tabular-nums"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {activeSeason.episodes.length}{' '}
                  {interfaceLanguage === 'pt' ? (activeSeason.episodes.length === 1 ? 'episódio' : 'episódios') : (activeSeason.episodes.length === 1 ? 'Episode' : 'Episodes')}
                </span>
              </div>

              {/* Season picker: a native select keeps iOS and desktop familiar */}
              {fullItem.seasons.length > 1 && (
                <div className="arc-season-select-wrap mb-4">
                  <select
                    value={selectedSeasonNum}
                    onChange={(e) => {
                      setSelectedSeasonNum(Number(e.target.value));
                      setShowAllEpisodes(false);
                    }}
                    aria-label="Select season"
                    className="arc-season-select"
                  >
                    {fullItem.seasons.map((s) => (
                      <option key={s.seasonNumber} value={s.seasonNumber}>
                        {interfaceLanguage === 'pt' ? `Temporada ${s.seasonNumber}` : `Season ${s.seasonNumber}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Episode Cards */}
              <div className="space-y-2.5">
                {visibleEpisodes.map((ep) => {
                  const isCurrentEpisode =
                    itemHistory?.season === activeSeason.seasonNumber &&
                    itemHistory?.episode === ep.episode;

                  return (
                    <button
                      key={`${ep.season}-${ep.episode}`}
                      onClick={() =>
                        onPlay(fullItem, activeSeason.seasonNumber, ep.episode)
                      }
                      className="w-full text-left py-2.5 flex items-center gap-3 arc-card-press"
                      style={{
                        backgroundColor: 'transparent',
                        borderRadius: 'var(--radius-xs)',
                        borderBottom: '1px solid var(--color-separator)',
                      }}
                    >
                      <div
                        className="relative w-[112px] sm:w-[148px] aspect-video overflow-hidden shrink-0"
                        style={{
                          borderRadius: 'var(--radius-xs)',
                          backgroundColor: 'var(--color-surface-2)',
                        }}
                      >
                        <MediaImage
                          src={ep.thumbnail || fullItem.background || fullItem.poster}
                          fallbackSrc={fullItem.background || fullItem.poster}
                          mediaId={fullItem.id}
                          mediaType={fullItem.type}
                          variant="backdrop"
                          alt={ep.title}
                          fallbackTitle={`E${ep.episode}`}
                          className="w-full h-full object-cover"
                        />
                        {isCurrentEpisode && itemHistory && (
                          <div
                            className="absolute bottom-0 left-0 right-0 h-[3px]"
                            style={{
                              backgroundColor: 'var(--color-separator-strong)',
                            }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${itemHistory.progress}%`,
                                backgroundColor: 'var(--color-accent)',
                              }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <h3
                            className="type-subheadline font-semibold truncate tabular-nums"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {ep.episode}. {ep.title}
                          </h3>
                          {ep.released && (
                            <span
                              className="type-caption2 shrink-0 tabular-nums"
                              style={{ color: 'var(--color-text-tertiary)' }}
                            >
                              {ep.released}
                            </span>
                          )}
                        </div>
                        {ep.overview ? (
                          <p
                            className="type-caption line-clamp-2 leading-snug"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            {ep.overview}
                          </p>
                        ) : (
                          <p
                            className="type-caption"
                            style={{ color: 'var(--color-text-tertiary)' }}
                          >
                            {interfaceLanguage === 'pt' ? `Temporada ${activeSeason.seasonNumber} · Episódio ${ep.episode}` : `Season ${activeSeason.seasonNumber} · Episode ${ep.episode}`}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeSeason.episodes.length > INITIAL_EPISODES_VISIBLE &&
                (visibleEpisodes.length < activeSeason.episodes.length ||
                  showAllEpisodes) && (
                  <button
                    onClick={() => setShowAllEpisodes((prev) => !prev)}
                    className="arc-pill arc-pill-ghost arc-pill-compact w-full mt-3"
                  >
                    {showAllEpisodes ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>{interfaceLanguage === 'pt' ? 'Mostrar menos episódios' : 'Show Fewer Episodes'}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>
                          {interfaceLanguage === 'pt' ? `Mostrar os ${activeSeason.episodes.length} episódios` : `Show All ${activeSeason.episodes.length} Episodes`}
                        </span>
                      </>
                    )}
                  </button>
                )}
            </section>
          ) : null}
          </>}

          {/* More Like This: a 3-up grid, like the Netflix title page */}
          {activeDetailsTab === 'related' && related.length > 0 && (
            <section className="arc-details-related" aria-label={interfaceLanguage === 'pt' ? 'Mais como este' : 'More Like This'}>
              <h2
                className="type-title3 font-semibold mb-3"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {interfaceLanguage === 'pt' ? 'Mais como este' : 'More Like This'}
              </h2>
              <div className="arc-details-related-grid grid grid-cols-3 gap-x-2.5 gap-y-4">
                {related.slice(0, 6).map((rel) => (
                  <button
                    key={rel.id}
                    onClick={() => onSelectItem(rel)}
                    className="text-left arc-card-press focus:outline-none"
                  >
                    <div
                      className="aspect-[2/3] overflow-hidden mb-1.5 arc-hover-lift"
                      style={{
                        borderRadius: 'var(--radius-poster)',
                        backgroundColor: 'var(--color-surface-1)',
                        border: '0.5px solid var(--color-separator)',
                      }}
                    >
                      <MediaImage
                        src={rel.poster}
                        fallbackSrc={rel.background}
                        mediaId={rel.id}
                        mediaType={rel.type}
                        alt={rel.title}
                        fallbackTitle={rel.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {rel.rating && <p className="type-caption2 tabular-nums mb-0.5" style={{ color: 'var(--color-text-secondary)' }}>{rel.rating.toFixed(1)}</p>}
                    <h3
                      className="type-caption font-medium line-clamp-2 leading-tight"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {rel.title}
                    </h3>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* About: what Netflix keeps at the bottom of the title page */}
          {activeDetailsTab === 'related' && (fullItem.director ||
            fullItem.writer ||
            (fullItem.cast && fullItem.cast.length > 0) ||
            fullItem.genres.length > 0) && (
            <section className="arc-details-about" aria-label="About">
              <h2
                className="type-title3 font-semibold mb-3"
                style={{ color: 'var(--color-text-primary)' }}
              >
                About {fullItem.title}
              </h2>
              <dl className="space-y-2.5 type-footnote">
                {fullItem.director && (
                  <div className="flex gap-2">
                    <dt style={{ color: 'var(--color-text-tertiary)' }}>
                      Director
                    </dt>
                    <dd style={{ color: 'var(--color-text-secondary)' }}>
                      {fullItem.director}
                    </dd>
                  </div>
                )}
                {fullItem.writer && (
                  <div className="flex gap-2">
                    <dt style={{ color: 'var(--color-text-tertiary)' }}>
                      {isSeriesLike ? 'Creator' : 'Writer'}
                    </dt>
                    <dd style={{ color: 'var(--color-text-secondary)' }}>
                      {fullItem.writer}
                    </dd>
                  </div>
                )}
                {fullItem.cast && fullItem.cast.length > 0 && (
                  <div className="flex gap-2">
                    <dt className="shrink-0" style={{ color: 'var(--color-text-tertiary)' }}>
                      Cast
                    </dt>
                    <dd style={{ color: 'var(--color-text-secondary)' }}>
                      {fullItem.cast.slice(0, 6).join(', ')}
                    </dd>
                  </div>
                )}
                {fullItem.genres.length > 0 && (
                  <div className="flex gap-2">
                    <dt style={{ color: 'var(--color-text-tertiary)' }}>
                      Genres
                    </dt>
                    <dd style={{ color: 'var(--color-text-secondary)' }}>
                      {fullItem.genres.join(', ')}
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          )}
        </div>
      </div>

    </div>
  );
};
