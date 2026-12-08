import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Plus,
  Check,
  ChevronRight,
  ChevronLeft,
  Info,
  Star,
  MoreHorizontal,
  Trash2,
  Film,
} from 'lucide-react';
import {
  MediaItem,
  WatchHistoryItem,
  CatalogSection,
  UniverseCollection,
} from '../types';
import { UNIVERSES } from '../data/universes';
import { ArcLogo } from './ArcLogo';
import { MediaImage } from './MediaImage';
import { PWAInstallButton } from './PWAInstallBanner';

interface HomeScreenProps {
  featured: MediaItem[];
  sections: CatalogSection[];
  loading: boolean;
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem, season?: number, episode?: number) => void;
  watchHistory: WatchHistoryItem[];
  recommendations?: { reason: string; items: MediaItem[] } | null;
  onSelectUniverse?: (universe: UniverseCollection) => void;
  onToggleLibraryQuick: (item: MediaItem) => void;
  isItemSaved: (id: string) => boolean;
  onBrowseSection: (type: 'all' | 'movie' | 'series' | 'anime') => void;
  onOpenSettings: () => void;
  onRemoveHistory?: (mediaId: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  featured,
  sections,
  loading,
  onSelectItem,
  onPlayItem,
  watchHistory,
  recommendations,
  onSelectUniverse,
  onToggleLibraryQuick,
  isItemSaved,
  onBrowseSection,
  onRemoveHistory,
}) => {
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [logoFailed, setLogoFailed] = useState<Record<string, boolean>>({});
  const [openHistoryMenuId, setOpenHistoryMenuId] = useState<string | null>(null);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const isHeroInteractingRef = useRef(false);

  const heroItems = useMemo(() => {
    if (featured.length > 0) return featured;
    return sections.flatMap((s) => s.items).slice(0, 5);
  }, [featured, sections]);

  const scrollToHeroIndex = (idx: number, smooth = true) => {
    const track = heroTrackRef.current;
    if (!track || heroItems.length === 0) return;
    const clamped = ((idx % heroItems.length) + heroItems.length) % heroItems.length;
    setFeaturedIndex(clamped);
    track.scrollTo({
      left: clamped * track.clientWidth,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  useEffect(() => {
    if (heroItems.length <= 1) return;
    const timer = window.setInterval(() => {
      if (isHeroInteractingRef.current) return;
      const track = heroTrackRef.current;
      if (!track) return;
      const current = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      const next = (current + 1) % heroItems.length;
      setFeaturedIndex(next);
      track.scrollTo({
        left: next * track.clientWidth,
        behavior: 'smooth',
      });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [heroItems.length]);

  useEffect(() => {
    if (featuredIndex >= heroItems.length && heroItems.length > 0) {
      scrollToHeroIndex(0, false);
    }
  }, [heroItems.length, featuredIndex]);

  const handleHeroScroll = () => {
    const track = heroTrackRef.current;
    if (!track || track.clientWidth <= 0) return;
    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    if (nextIdx !== featuredIndex && nextIdx >= 0 && nextIdx < heroItems.length) {
      setFeaturedIndex(nextIdx);
    }
  };

  const topTenItems = useMemo(() => {
    const seen = new Set<string>();
    const list: MediaItem[] = [];
    for (let i = 0; i < 10; i++) {
      for (const sec of sections) {
        const item = sec.items[i];
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
          if (list.length >= 10) return list;
        }
      }
    }
    return list;
  }, [sections]);

  const handlePrevHero = () => {
    if (heroItems.length === 0) return;
    scrollToHeroIndex(featuredIndex - 1, true);
  };

  const handleNextHero = () => {
    if (heroItems.length === 0) return;
    scrollToHeroIndex(featuredIndex + 1, true);
  };

  const toMediaItemFromHistory = (item: WatchHistoryItem): MediaItem => ({
    id: item.mediaId,
    imdbId: item.mediaId.startsWith('tt') ? item.mediaId : undefined,
    title: item.title,
    type: item.mediaType,
    year: new Date().getFullYear(),
    poster: item.poster,
    background: item.background || item.poster,
    description: '',
    genres: [],
  });

  return (
    <div
      className="arc-tab-content min-h-screen"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Full-Bleed Swipeable Hero Carousel */}
      {loading && heroItems.length === 0 ? (
        <div
          className="w-full arc-shimmer"
          style={{ minHeight: '56vh', height: '58vh' }}
        />
      ) : heroItems.length > 0 ? (
        <section
          aria-label="Featured Titles"
          className="relative w-full overflow-hidden group"
          style={{
            minHeight: '56vh',
            height: '62vh',
            maxHeight: '680px',
            backgroundColor: 'var(--color-bg)',
          }}
        >
          {/* Native Touch Scroll-Snap Track */}
          <div
            ref={heroTrackRef}
            onScroll={handleHeroScroll}
            onTouchStart={() => {
              isHeroInteractingRef.current = true;
            }}
            onTouchEnd={() => {
              window.setTimeout(() => {
                isHeroInteractingRef.current = false;
              }, 1200);
            }}
            onMouseEnter={() => {
              isHeroInteractingRef.current = true;
            }}
            onMouseLeave={() => {
              isHeroInteractingRef.current = false;
            }}
            className="w-full h-full flex overflow-x-auto no-scrollbar snap-x snap-mandatory"
            style={{
              scrollSnapType: 'x mandatory',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {heroItems.map((item) => {
              const saved = isItemSaved(item.id);
              return (
                <div
                  key={`hero-slide-${item.id}`}
                  className="relative w-full h-full flex-shrink-0 snap-center overflow-hidden"
                >
                  <MediaImage
                    src={item.background || item.poster}
                    fallbackSrc={item.poster}
                    alt={item.title}
                    variant="backdrop"
                    priority="high"
                    className="w-full h-full object-cover object-center"
                  />

                  {/* Hero Gradient Scrim */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.6) 70%, #000 100%)',
                    }}
                  />

                  {/* Hero Content (Anchored Bottom-Left, 20px horizontal padding; tap title/backdrop for details) */}
                  <div
                    onClick={() => onSelectItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectItem(item);
                      }
                    }}
                    aria-label={`View details for ${item.title}`}
                    className="absolute inset-x-0 bottom-0 pt-20 pb-9 z-10 max-w-7xl mx-auto cursor-pointer focus:outline-none"
                    style={{
                      paddingLeft: 'var(--space-5)',
                      paddingRight: 'var(--space-5)',
                    }}
                  >
                    <div className="flex flex-col items-start text-left max-w-lg">
                      {/* Official Logo or Typographic Title */}
                      {item.logo && !logoFailed[item.id] ? (
                        <div className="mb-2 max-w-[180px] max-h-16">
                          <img
                            src={item.logo}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setLogoFailed((prev) => ({
                                ...prev,
                                [item.id]: true,
                              }))
                            }
                            className="max-w-[180px] max-h-16 w-auto object-contain"
                          />
                        </div>
                      ) : (
                        <h1
                          className="type-title2 font-bold mb-1.5 text-balance"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {item.title}
                        </h1>
                      )}

                      {/* Metadata Row */}
                      <div
                        className="flex flex-wrap items-center gap-1.5 type-caption tabular-nums mb-3.5"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        <span className="capitalize">{item.type}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.year}</span>
                        {item.genres.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.genres.slice(0, 2).join(', ')}</span>
                          </>
                        )}
                        {item.rating && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Star
                                className="w-3 h-3"
                                style={{
                                  color: 'var(--color-warning)',
                                  fill: 'var(--color-warning)',
                                }}
                              />
                              <span>{item.rating.toFixed(1)}</span>
                            </span>
                          </>
                        )}
                      </div>

                      {/* Compact Single-Row CTA: [Play] [My List] */}
                      <div
                        className="flex items-center gap-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onPlayItem(item)}
                          className="arc-pill arc-pill-primary arc-pill-compact"
                          style={{ minHeight: '40px', padding: '0 20px' }}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Play</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleLibraryQuick(item)}
                          className="arc-pill arc-pill-secondary arc-pill-compact"
                          style={{ minHeight: '40px', padding: '0 18px' }}
                        >
                          {saved ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                          <span>{saved ? 'In List' : 'My List'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Top Overlay Header */}
          <div
            className="md:hidden absolute top-0 left-0 right-0 z-20 flex items-center justify-between pt-safe pointer-events-none"
            style={{
              paddingLeft: 'var(--space-5)',
              paddingRight: 'var(--space-5)',
              paddingTop: 'max(var(--safe-top), var(--space-3))',
            }}
          >
            <div className="pointer-events-auto">
              <ArcLogo size="md" />
            </div>
            <div className="pointer-events-auto">
              <PWAInstallButton />
            </div>
          </div>

          {/* Desktop Carousel Arrows */}
          {heroItems.length > 1 && (
            <>
              <button
                onClick={handlePrevHero}
                className="hidden md:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                style={{
                  backgroundColor: 'var(--color-pill-secondary-bg)',
                  color: 'var(--color-text-primary)',
                }}
                aria-label="Previous title"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={handleNextHero}
                className="hidden md:flex absolute right-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                style={{
                  backgroundColor: 'var(--color-pill-secondary-bg)',
                  color: 'var(--color-text-primary)',
                }}
                aria-label="Next title"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Carousel Dots (5px diameter, 6px gap, bottom-centered) */}
          {heroItems.length > 1 && (
            <div
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center"
              style={{ gap: '6px' }}
            >
              {heroItems.map((item, idx) => {
                const active = idx === featuredIndex;
                return (
                  <button
                    key={item.id}
                    onClick={() => scrollToHeroIndex(idx, true)}
                    aria-label={`Slide ${idx + 1}`}
                    className="flex items-center justify-center min-w-[20px] min-h-[24px]"
                  >
                    <span
                      className="block rounded-full transition-all"
                      style={{
                        height: '5px',
                        width: active ? '16px' : '5px',
                        backgroundColor: active
                          ? 'var(--color-text-primary)'
                          : 'var(--color-tab-inactive)',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Main Content Rails */}
      <div
        className="max-w-7xl mx-auto"
        style={{
          paddingTop: 'var(--space-5)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-6)',
        }}
      >
        {/* Continue Watching Rail */}
        {watchHistory.length > 0 && (
          <section aria-label="Continue Watching">
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="type-body font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Continue Watching
              </h2>
              <button
                onClick={() => onBrowseSection('all')}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                <span>See All</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
                gap: 'var(--space-3)',
              }}
            >
              {watchHistory.map((item) => {
                const menuOpen = openHistoryMenuId === item.mediaId;
                return (
                  <div
                    key={item.mediaId}
                    className="relative flex-shrink-0 w-[160px] sm:w-[210px] md:w-[240px] snap-start"
                  >
                    <div
                      className="relative aspect-video overflow-hidden arc-card-press"
                      style={{
                        borderRadius: 'var(--radius-poster)',
                        backgroundColor: 'var(--color-surface-1)',
                        border: '0.5px solid var(--color-separator)',
                      }}
                    >
                      <button
                        onClick={() =>
                          onPlayItem(
                            toMediaItemFromHistory(item),
                            item.season,
                            item.episode
                          )
                        }
                        className="w-full h-full block text-left"
                        aria-label={`Continue ${item.title}`}
                      >
                        <MediaImage
                          src={item.background || item.poster}
                          fallbackSrc={item.poster}
                          alt={item.title}
                          fallbackTitle={item.title}
                          priority="high"
                          className="w-full h-full object-cover"
                        />
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.2) 55%, transparent 100%)',
                          }}
                        />
                        <div className="absolute bottom-2 left-2.5 right-2.5">
                          <span
                            className="block type-caption2"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            Continue
                          </span>
                          <p
                            className="type-caption font-semibold truncate"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {item.title}
                          </p>
                        </div>
                        <div
                          className="absolute bottom-0 left-0 right-0 h-[3px]"
                          style={{ backgroundColor: 'var(--color-separator-strong)' }}
                        >
                          <div
                            className="h-full"
                            style={{
                              width: `${item.progress}%`,
                              backgroundColor: 'var(--color-accent)',
                            }}
                          />
                        </div>
                      </button>

                      {/* 3-Dot Quick Action Menu */}
                      <button
                        onClick={() =>
                          setOpenHistoryMenuId(menuOpen ? null : item.mediaId)
                        }
                        aria-label={`Options for ${item.title}`}
                        className="absolute top-1 right-1 w-11 h-11 flex items-center justify-center"
                      >
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center"
                          style={{
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </span>
                      </button>
                    </div>

                    {menuOpen && (
                      <div
                        className="absolute right-0 top-12 z-30 w-44 p-1.5"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          border: '0.5px solid var(--color-separator-strong)',
                          borderRadius: 'var(--radius-sm)',
                          boxShadow: 'var(--shadow-md)',
                        }}
                      >
                        <button
                          onClick={() => {
                            setOpenHistoryMenuId(null);
                            onSelectItem(toMediaItemFromHistory(item));
                          }}
                          className="w-full min-h-[44px] px-3 flex items-center gap-2 type-footnote text-left rounded-[var(--radius-xs)]"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          <Info className="w-4 h-4" />
                          <span>Details</span>
                        </button>
                        {onRemoveHistory && (
                          <button
                            onClick={() => {
                              setOpenHistoryMenuId(null);
                              onRemoveHistory(item.mediaId);
                            }}
                            className="w-full min-h-[44px] px-3 flex items-center gap-2 type-footnote text-left rounded-[var(--radius-xs)]"
                            style={{ color: 'var(--color-error)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Personalized Recommendations Rail (Watches + Searches + Library) */}
        {recommendations && recommendations.items.length > 0 && (
          <section aria-label="Recommended for You">
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <div>
                <h2
                  className="type-body font-semibold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Recommended for You
                </h2>
                <p
                  className="type-caption2 truncate max-w-[260px] sm:max-w-md"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {recommendations.reason}
                </p>
              </div>
              <button
                onClick={() => onBrowseSection('all')}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                <span>See All</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
                gap: 'var(--space-3)',
              }}
            >
              {recommendations.items.map((item, idx) => (
                <button
                  key={`reco-${item.id}`}
                  onClick={() => onSelectItem(item)}
                  className="flex-shrink-0 w-[112px] sm:w-[136px] md:w-[156px] text-left snap-start arc-card-press focus:outline-none"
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
                      src={item.poster}
                      fallbackSrc={item.background}
                      alt={item.title}
                      fallbackTitle={item.title}
                      fallbackSubtitle={String(item.year)}
                      priority={idx < 5 ? 'high' : 'auto'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h3
                    className="type-caption font-medium truncate"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {item.title}
                  </h3>
                  <p
                    className="type-caption2 truncate tabular-nums"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {item.year}
                    {item.rating ? ` · ★ ${item.rating.toFixed(1)}` : ''}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Cinematic Universes Showcase (Marvel, DC, Star Wars, Wizarding World, etc.) */}
        {onSelectUniverse && (
          <section aria-label="Explore Universes">
            <div
              className="flex items-center justify-between mb-2.5"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="type-body font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Explore Universes
              </h2>
              <button
                onClick={() => onSelectUniverse(UNIVERSES[0])}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                <span>See All</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
                gap: 'var(--space-3)',
              }}
            >
              {UNIVERSES.map((universe, idx) => (
                <button
                  key={universe.id}
                  onClick={() => onSelectUniverse(universe)}
                  className="relative flex-shrink-0 w-[160px] sm:w-[196px] aspect-video overflow-hidden text-left snap-start arc-card-press focus:outline-none"
                  style={{
                    borderRadius: 'var(--radius-poster)',
                    backgroundColor: 'var(--color-surface-1)',
                    border: '0.5px solid var(--color-separator-strong)',
                  }}
                >
                  <MediaImage
                    src={universe.backdropUrl}
                    alt={universe.name}
                    variant="backdrop"
                    priority={idx < 4 ? 'high' : 'auto'}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `linear-gradient(135deg, ${universe.accentTint} 0%, rgba(0,0,0,0.72) 100%)`,
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 flex flex-col justify-end">
                    <span
                      className="type-subheadline font-bold leading-tight truncate"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {universe.name}
                    </span>
                    <span
                      className="type-caption2 truncate mt-0.5 tabular-nums"
                      style={{ color: 'rgba(255, 255, 255, 0.72)' }}
                    >
                      {universe.items.length} Titles
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Top 10 Rail */}
        {topTenItems.length > 0 && (
          <section aria-label="Top 10">
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="type-body font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Top 10 Today
              </h2>
              <button
                onClick={() => onBrowseSection('all')}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                <span>See All</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
                gap: 'var(--space-4)',
              }}
            >
              {topTenItems.map((item, idx) => (
                <button
                  key={`top10-${item.id}`}
                  onClick={() => onSelectItem(item)}
                  className="flex-shrink-0 text-left snap-start arc-card-press focus:outline-none"
                >
                  <div className="relative pl-6 sm:pl-7">
                    <span
                      aria-hidden="true"
                      className="rank-stroke-num text-[64px] leading-none tabular-nums select-none pointer-events-none absolute left-0 bottom-0 z-10"
                    >
                      {idx + 1}
                    </span>
                    <div
                      className="relative w-[100px] sm:w-[124px] md:w-[144px] aspect-[2/3] overflow-hidden"
                      style={{
                        borderRadius: 'var(--radius-poster)',
                        backgroundColor: 'var(--color-surface-1)',
                        border: '0.5px solid var(--color-separator)',
                      }}
                    >
                      <MediaImage
                        src={item.poster}
                        fallbackSrc={item.background}
                        alt={item.title}
                        fallbackTitle={item.title}
                        fallbackSubtitle={String(item.year)}
                        priority={idx < 5 ? 'high' : 'auto'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <p
                    className="pl-6 sm:pl-7 mt-1.5 type-caption2 truncate max-w-[128px] sm:max-w-[152px]"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {item.genres[0] || item.type}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Loading Shimmer Skeletons (Zero spinners) */}
        {loading && sections.length === 0 && (
          <div
            style={{
              paddingLeft: 'var(--space-4)',
              paddingRight: 'var(--space-4)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-6)',
            }}
          >
            {[1, 2, 3].map((row) => (
              <div key={row}>
                <div
                  className="h-5 w-40 mb-3 arc-shimmer"
                  style={{ borderRadius: 'var(--radius-xs)' }}
                />
                <div className="flex overflow-hidden gap-3">
                  {[1, 2, 3, 4, 5, 6].map((card) => (
                    <div
                      key={card}
                      className="w-[110px] sm:w-[136px] md:w-[156px] aspect-[2/3] shrink-0 arc-shimmer"
                      style={{ borderRadius: 'var(--radius-poster)' }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State when no catalogs are enabled */}
        {!loading && sections.length === 0 && (
          <div
            className="mx-4 p-8 flex flex-col items-center text-center"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-lg)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            <Film
              className="w-8 h-8 mb-3"
              style={{ color: 'var(--color-text-tertiary)' }}
            />
            <p
              className="type-subheadline font-medium mb-4"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              No catalogs loaded. Browse Discover or check your addons in Settings.
            </p>
            <button
              onClick={() => onBrowseSection('all')}
              className="arc-pill arc-pill-primary arc-pill-compact"
            >
              Open Discover
            </button>
          </div>
        )}

        {/* Catalog Rails */}
        {sections.map((section) => (
          <section key={section.id} aria-label={section.title}>
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="type-body font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {section.title}
              </h2>
              <button
                onClick={() =>
                  onBrowseSection(
                    section.id.includes('anime')
                      ? 'anime'
                      : section.type === 'series'
                        ? 'series'
                        : 'movie'
                  )
                }
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                <span>See All</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
                gap: 'var(--space-3)',
              }}
            >
              {section.items.map((item) => (
                <button
                  key={`${section.id}-${item.id}`}
                  onClick={() => onSelectItem(item)}
                  className="flex-shrink-0 w-[112px] sm:w-[136px] md:w-[156px] text-left snap-start arc-card-press focus:outline-none"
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
                      src={item.poster}
                      fallbackSrc={item.background}
                      alt={item.title}
                      fallbackTitle={item.title}
                      fallbackSubtitle={String(item.year)}
                      priority="high"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h3
                    className="type-caption font-medium truncate"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {item.title}
                  </h3>
                  <p
                    className="type-caption2 truncate tabular-nums"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {item.year}
                    {item.rating ? ` · ★ ${item.rating.toFixed(1)}` : ''}
                  </p>
                </button>
              ))}
            </div>
          </section>
        ))}

        {/* Bottom Safe Spacer for Mobile Tab Bar */}
        <div className="md:hidden tab-bar-spacer" aria-hidden="true" />
      </div>
    </div>
  );
};
