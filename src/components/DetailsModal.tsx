import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Plus,
  Check,
  Heart,
  Youtube,
  Star,
  User,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  MediaItem,
  LibraryEntry,
  AddonManifest,
  WatchHistoryItem,
} from '../types';
import { fetchMetaDetails, fetchRelatedMedia } from '../services/addonService';
import { MediaImage } from './MediaImage';

interface DetailsModalProps {
  item: MediaItem;
  addons: AddonManifest[];
  watchHistory: WatchHistoryItem[];
  onClose: () => void;
  onSelectItem: (item: MediaItem) => void;
  onPlay: (item: MediaItem, season?: number, episode?: number) => void;
  libraryEntry?: LibraryEntry;
  onToggleLibrary: (item: MediaItem, favorite: boolean) => void;
}

const INITIAL_EPISODES_VISIBLE = 6;

export const DetailsModal: React.FC<DetailsModalProps> = ({
  item,
  addons,
  watchHistory,
  onClose,
  onSelectItem,
  onPlay,
  libraryEntry,
  onToggleLibrary,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [fullItem, setFullItem] = useState<MediaItem>(item);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [related, setRelated] = useState<MediaItem[]>([]);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [showTrailerModal, setShowTrailerModal] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const itemHistory = useMemo(
    () => watchHistory.find((h) => h.mediaId === fullItem.id),
    [watchHistory, fullItem.id]
  );

  // Lock background page scroll while modal is open
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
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
        if (showTrailerModal) {
          setShowTrailerModal(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showTrailerModal, onClose]);

  const isSaved = !!libraryEntry;
  const isFavorite = libraryEntry?.favorite || false;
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

  const matchScore = fullItem.rating
    ? Math.min(99, Math.round(fullItem.rating * 10))
    : null;

  const playSeason =
    itemHistory?.season || activeSeason?.seasonNumber || undefined;
  const playEpisode =
    itemHistory?.episode || activeSeason?.episodes[0]?.episode || undefined;

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain md:py-8 md:px-4"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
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
      {/* Mobile Floating Close Button (outside transformed sheet so fixed stays pinned) */}
      <button
        onClick={onClose}
        className="md:hidden fixed right-3 z-50 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full backdrop-blur-xl arc-card-press"
        style={{
          top: 'max(var(--safe-top), 12px)',
          backgroundColor: 'var(--color-pill-secondary-bg)',
          color: 'var(--color-text-primary)',
          border: '0.5px solid var(--color-separator-strong)',
        }}
        aria-label="Close details"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="arc-sheet-enter relative w-full max-w-4xl mx-auto min-h-screen md:min-h-0 flex flex-col md:overflow-hidden md:rounded-[var(--radius-xl)]"
        style={{
          backgroundColor: 'var(--color-bg)',
          color: 'var(--color-text-primary)',
          border: '0.5px solid var(--color-separator)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Drag Handle (Mobile Sheet Affordance) */}
        <div className="md:hidden absolute top-2.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div
            className="rounded-full"
            style={{
              width: '36px',
              height: '4px',
              backgroundColor: 'var(--color-text-tertiary)',
            }}
          />
        </div>

        {/* Desktop Close Button */}
        <button
          onClick={onClose}
          className="hidden md:flex absolute top-4 right-4 z-30 min-w-[44px] min-h-[44px] items-center justify-center rounded-full backdrop-blur-xl arc-card-press"
          style={{
            backgroundColor: 'var(--color-pill-secondary-bg)',
            color: 'var(--color-text-primary)',
            border: '0.5px solid var(--color-separator-strong)',
          }}
          aria-label="Close details"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Backdrop + Gradient */}
        <div
          className="relative w-full overflow-hidden shrink-0"
          style={{
            height: '36vh',
            minHeight: '240px',
            maxHeight: '360px',
            backgroundColor: 'var(--color-surface-1)',
          }}
        >
          <MediaImage
            src={fullItem.background || fullItem.poster}
            fallbackSrc={fullItem.poster}
            alt={fullItem.title}
            variant="backdrop"
            priority="high"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0.65) 72%, #000 100%)',
            }}
          />
        </div>

        {/* Body Content */}
        <div
          className="flex flex-col -mt-12 relative z-10"
          style={{
            paddingLeft: 'var(--space-5)',
            paddingRight: 'var(--space-5)',
            paddingBottom: 'calc(var(--space-10) + var(--safe-bottom))',
            gap: 'var(--space-6)',
          }}
        >
          {/* Header Block */}
          <div>
            {fullItem.logo && !logoError ? (
              <div className="mb-3 max-w-[220px] max-h-16">
                <img
                  src={fullItem.logo}
                  alt={fullItem.title}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="max-h-16 w-auto object-contain"
                />
              </div>
            ) : (
              <h1
                className="type-title1 font-bold mb-2 text-balance"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {fullItem.title}
              </h1>
            )}

            {/* Match Score + Rating + Optional Status */}
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              {matchScore && (
                <span
                  className="arc-pill arc-pill-ghost type-caption tabular-nums"
                  style={{
                    minHeight: '26px',
                    padding: '3px 10px',
                    fontSize: '12px',
                    color: 'var(--color-success)',
                    borderColor: 'var(--color-separator-strong)',
                  }}
                >
                  {matchScore}% Match
                </span>
              )}
              {fullItem.rating && (
                <span
                  className="arc-pill arc-pill-ghost type-caption tabular-nums"
                  style={{
                    minHeight: '26px',
                    padding: '3px 10px',
                    fontSize: '12px',
                  }}
                >
                  <Star
                    className="w-3 h-3"
                    style={{
                      color: 'var(--color-warning)',
                      fill: 'var(--color-warning)',
                    }}
                  />
                  <span>{fullItem.rating.toFixed(1)}</span>
                </span>
              )}
              {fullItem.status && (
                <span
                  className="arc-pill arc-pill-ghost type-caption"
                  style={{
                    minHeight: '26px',
                    padding: '3px 10px',
                    fontSize: '12px',
                    color: 'var(--color-text-secondary)',
                    borderColor: 'var(--color-separator-strong)',
                  }}
                >
                  {fullItem.status}
                </span>
              )}
            </div>

            {/* Metadata Line */}
            <p
              className="type-footnote tabular-nums mb-4"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {[
                fullItem.releaseInfo || fullItem.year,
                fullItem.seasons && fullItem.seasons.length > 0
                  ? `${fullItem.seasons.length} Season${
                      fullItem.seasons.length > 1 ? 's' : ''
                    }`
                  : fullItem.runtime,
                ...fullItem.genres.slice(0, 3),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>

            {/* CTA Row */}
            <div className="flex flex-wrap items-center gap-2.5 mb-4">
              <button
                onClick={() => onPlay(fullItem, playSeason, playEpisode)}
                className="arc-pill arc-pill-primary flex-1 sm:flex-none"
              >
                <Play className="w-[18px] h-[18px] fill-current" />
                <span>
                  {itemHistory
                    ? itemHistory.season
                      ? `Resume S${itemHistory.season} E${itemHistory.episode}`
                      : 'Resume'
                    : 'Play'}
                </span>
              </button>

              <button
                onClick={() => onToggleLibrary(fullItem, isFavorite)}
                className="arc-pill arc-pill-secondary"
              >
                {isSaved ? (
                  <Check className="w-[18px] h-[18px]" />
                ) : (
                  <Plus className="w-[18px] h-[18px]" />
                )}
                <span>{isSaved ? 'In List' : 'My List'}</span>
              </button>

              <button
                onClick={() => onToggleLibrary(fullItem, !isFavorite)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shrink-0 arc-card-press"
                style={{
                  backgroundColor: 'var(--color-pill-secondary-bg)',
                  color: 'var(--color-text-primary)',
                }}
                aria-label={isFavorite ? 'Remove Favorite' : 'Favorite'}
              >
                <Heart
                  className="w-[18px] h-[18px]"
                  style={{
                    color: isFavorite
                      ? 'var(--color-error)'
                      : 'var(--color-text-primary)',
                    fill: isFavorite ? 'var(--color-error)' : 'none',
                  }}
                />
              </button>

              {fullItem.trailerYouTubeId && (
                <button
                  onClick={() => setShowTrailerModal(true)}
                  className="arc-pill arc-pill-ghost"
                >
                  <Youtube className="w-[18px] h-[18px]" />
                  <span>Trailer</span>
                </button>
              )}
            </div>

            {/* Synopsis */}
            {loadingMeta && !fullItem.description ? (
              <div className="space-y-2 max-w-2xl">
                <div
                  className="h-4 w-full arc-shimmer"
                  style={{ borderRadius: 'var(--radius-xs)' }}
                />
                <div
                  className="h-4 w-5/6 arc-shimmer"
                  style={{ borderRadius: 'var(--radius-xs)' }}
                />
              </div>
            ) : (
              <div>
                <p
                  className={`type-subheadline leading-relaxed max-w-3xl ${
                    synopsisExpanded ? '' : 'line-clamp-3'
                  }`}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {fullItem.description || 'No synopsis available for this title.'}
                </p>
                {(fullItem.description?.length || 0) > 140 && (
                  <button
                    onClick={() => setSynopsisExpanded((prev) => !prev)}
                    className="mt-2 arc-pill arc-pill-ghost arc-pill-compact"
                  >
                    {synopsisExpanded ? 'Less' : 'More'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Cast & Crew — positioned right below Synopsis so it is never buried under long episode lists */}
          {loadingMeta && crewAndCast.length === 0 ? (
            <section aria-label="Cast and Crew">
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
            <section aria-label="Cast and Crew">
              <h2
                className="type-title3 font-semibold mb-3"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Cast & Crew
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
                  Episodes
                </h2>
                <span
                  className="type-footnote tabular-nums"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {activeSeason.episodes.length}{' '}
                  {activeSeason.episodes.length === 1 ? 'Episode' : 'Episodes'}
                </span>
              </div>

              {/* Horizontal Scrollable Season Pills */}
              {fullItem.seasons.length > 1 && (
                <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-5 px-5 mb-4">
                  {fullItem.seasons.map((s) => {
                    const active = selectedSeasonNum === s.seasonNumber;
                    return (
                      <button
                        key={s.seasonNumber}
                        onClick={() => {
                          setSelectedSeasonNum(s.seasonNumber);
                          setShowAllEpisodes(false);
                        }}
                        className={`arc-pill arc-pill-compact ${
                          active ? 'arc-pill-primary' : 'arc-pill-secondary'
                        }`}
                      >
                        Season {s.seasonNumber}
                      </button>
                    );
                  })}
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
                      className="w-full text-left p-2.5 flex items-center gap-3 arc-card-press"
                      style={{
                        backgroundColor: 'var(--color-surface-1)',
                        borderRadius: 'var(--radius-md)',
                        border: isCurrentEpisode
                          ? '1px solid var(--color-accent)'
                          : '0.5px solid var(--color-separator)',
                      }}
                    >
                      <div
                        className="relative w-[104px] sm:w-[136px] aspect-video overflow-hidden shrink-0"
                        style={{
                          borderRadius: 'var(--radius-poster)',
                          backgroundColor: 'var(--color-surface-2)',
                        }}
                      >
                        <MediaImage
                          src={ep.thumbnail || fullItem.background || fullItem.poster}
                          fallbackSrc={fullItem.background || fullItem.poster}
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
                            Season {activeSeason.seasonNumber} · Episode {ep.episode}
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
                        <span>Show Fewer Episodes</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>
                          Show All {activeSeason.episodes.length} Episodes
                        </span>
                      </>
                    )}
                  </button>
                )}
            </section>
          ) : null}

          {/* More Like This Rail */}
          {related.length > 0 && (
            <section aria-label="More Like This">
              <h2
                className="type-title3 font-semibold mb-3"
                style={{ color: 'var(--color-text-primary)' }}
              >
                More Like This
              </h2>
              <div className="flex overflow-x-auto no-scrollbar gap-3 -mx-5 px-5 pb-1">
                {related.map((rel) => (
                  <button
                    key={rel.id}
                    onClick={() => onSelectItem(rel)}
                    className="flex-shrink-0 w-[108px] sm:w-[128px] text-left arc-card-press focus:outline-none"
                  >
                    <div
                      className="aspect-[2/3] overflow-hidden mb-1.5"
                      style={{
                        borderRadius: 'var(--radius-poster)',
                        backgroundColor: 'var(--color-surface-1)',
                        border: '0.5px solid var(--color-separator)',
                      }}
                    >
                      <MediaImage
                        src={rel.poster}
                        fallbackSrc={rel.background}
                        alt={rel.title}
                        fallbackTitle={rel.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h3
                      className="type-caption font-medium truncate"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {rel.title}
                    </h3>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* YouTube Trailer Modal */}
      {showTrailerModal && fullItem.trailerYouTubeId && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.92)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowTrailerModal(false);
            }
          }}
        >
          <div
            className="relative w-full max-w-4xl aspect-video overflow-hidden"
            style={{
              backgroundColor: 'var(--color-bg)',
              borderRadius: 'var(--radius-lg)',
              border: '0.5px solid var(--color-separator-strong)',
            }}
          >
            <button
              onClick={() => setShowTrailerModal(false)}
              className="absolute top-3 right-3 z-20 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center backdrop-blur-xl arc-card-press"
              style={{
                backgroundColor: 'var(--color-pill-secondary-bg)',
                color: 'var(--color-text-primary)',
              }}
              aria-label="Close trailer"
            >
              <X className="w-5 h-5" />
            </button>
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${fullItem.trailerYouTubeId}?autoplay=1&playsinline=1`}
              title={`${fullItem.title} Trailer`}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
};
