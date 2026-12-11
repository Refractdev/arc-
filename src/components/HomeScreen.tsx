import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  ChevronRight,
  ChevronLeft,
  Info,
  Star,
  MoreHorizontal,
  Trash2,
  Film,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MediaItem,
  WatchHistoryItem,
  CatalogSection,
  AddonManifest,
  UniverseCollection,
} from '../types';
import { UNIVERSES } from '../data/universes';
import { MediaImage } from './MediaImage';
import { t, type InterfaceLanguage } from '../services/i18n';
import { fetchServiceCatalogs } from '../services/addonService';
import { loadYouTubeIframeAPI, type YouTubePlayerInstance } from '../services/youtubeApi';

const STREAMING_SERVICES = [
  { id: 'nfx', name: 'Netflix', logo: '/streaming-logos/netflix.svg', logoFilter: '' },
  { id: 'atp', name: 'Apple TV+', logo: '/streaming-logos/apple-tv.svg', logoFilter: 'brightness(0) invert(1)' },
  { id: 'amp', name: 'Prime Video', logo: '/streaming-logos/prime-video.svg', logoFilter: '' },
  { id: 'dnp', name: 'Disney+', logo: '/streaming-logos/disney-plus.svg', logoFilter: 'brightness(0) invert(1)' },
  { id: 'hbm', name: 'HBO Max', logo: '/streaming-logos/hbo-max.svg', logoFilter: 'brightness(0) invert(1)' },
] as const;

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

interface HomeScreenProps {
  interfaceLanguage: InterfaceLanguage;
  resetViewKey: number;
  featured: MediaItem[];
  sections: CatalogSection[];
  addons: AddonManifest[];
  loading: boolean;
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem, season?: number, episode?: number) => void;
  watchHistory: WatchHistoryItem[];
  recommendations?: { reason: string; items: MediaItem[] } | null;
  onSelectUniverse?: (universe: UniverseCollection) => void;
  onBrowseSection: (type: 'all' | 'movie' | 'series' | 'anime') => void;
  onRemoveHistory?: (mediaId: string) => void;
  overlaysOpen?: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  interfaceLanguage,
  resetViewKey,
  featured,
  sections,
  addons,
  loading,
  onSelectItem,
  onPlayItem,
  watchHistory,
  recommendations,
  onSelectUniverse,
  onBrowseSection,
  onRemoveHistory,
  overlaysOpen = false,
}) => {
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [logoFailed, setLogoFailed] = useState<Record<string, boolean>>({});
  const [openHistoryMenuId, setOpenHistoryMenuId] = useState<string | null>(null);
  const [selectedStreamingService, setSelectedStreamingService] = useState<string | null>(null);
  const [fallbackServiceItems, setFallbackServiceItems] = useState<Record<string, MediaItem[]>>({});
  const [loadingServiceId, setLoadingServiceId] = useState<string | null>(null);
  const [serviceRetry, setServiceRetry] = useState(0);
  const [heroVisible, setHeroVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(document.visibilityState === 'visible');
  const [heroTrailerPlaying, setHeroTrailerPlaying] = useState(false);
  const [heroTrailerMuted, setHeroTrailerMuted] = useState(true);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const heroTrailerHostRef = useRef<HTMLDivElement>(null);
  const heroTrailerPlayerRef = useRef<YouTubePlayerInstance | null>(null);
  const isHeroInteractingRef = useRef(false);
  const today = new Date();
  const rotationKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;

  useEffect(() => {
    setSelectedStreamingService(null);
    setOpenHistoryMenuId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [resetViewKey]);

  useEffect(() => {
    if (!selectedStreamingService) return;
    const hasServiceItems = sections.some((section) =>
      section.catalogId === selectedStreamingService &&
      section.addonName.toLowerCase().includes('streaming catalogs') &&
      section.items.length > 0
    );
    if (hasServiceItems) {
      setLoadingServiceId((current) => current === selectedStreamingService ? null : current);
      return;
    }

    const provider = addons.find((addon) => addon.enabled && (
      addon.id === 'pw.ers.netflix-catalog' || addon.name.toLowerCase().includes('streaming catalogs')
    ));
    if (!provider) return;

    let active = true;
    const serviceId = selectedStreamingService;
    setLoadingServiceId(serviceId);
    fetchServiceCatalogs(provider, serviceId)
      .then((items) => {
        if (active && items.length > 0) {
          setFallbackServiceItems((current) => ({ ...current, [serviceId]: items }));
        }
      })
      .catch((error) => console.warn('Could not load the selected streaming catalog:', error))
      .finally(() => {
        if (active) setLoadingServiceId((current) => current === serviceId ? null : current);
      });

    return () => { active = false; };
  }, [addons, sections, selectedStreamingService, serviceRetry]);

  const heroItems = useMemo(() => {
    const base = featured.length > 0 ? featured : sections.flatMap((s) => s.items).slice(0, 5);
    const suggested = recommendations?.items.slice(0, 2) ?? [];
    const suggestedIds = new Set(suggested.map((item) => item.id));
    const items = suggested.length
      ? [...suggested, ...base.filter((item) => !suggestedIds.has(item.id))].slice(0, 7)
      : base;

    // Keep the lineup steady for the day, then give the hero a fresh order tomorrow.
    return [...items].sort((left, right) =>
      stableHash(`${rotationKey}:${left.id}`) - stableHash(`${rotationKey}:${right.id}`)
    );
  }, [featured, sections, recommendations, rotationKey]);

  const visibleSections = sections;

  useEffect(() => {
    const node = heroTrackRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [heroItems.length]);

  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    const videoId = heroItems[featuredIndex]?.trailerYouTubeId;
    setHeroTrailerPlaying(false);
    setHeroTrailerMuted(true);
    // Keep the mobile billboard calm and legible; the title artwork stays visible
    // instead of being cropped by an autoplaying 16:9 trailer.
    if (!videoId || window.matchMedia('(max-width: 767px)').matches || !heroVisible || !pageVisible || overlaysOpen || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !heroTrailerHostRef.current) return;
    let cancelled = false;
    let createdPlayer: YouTubePlayerInstance | null = null;
    void loadYouTubeIframeAPI().then((YT) => {
      if (cancelled || !YT?.Player || !heroTrailerHostRef.current) return;
      try {
        createdPlayer = new YT.Player(heroTrailerHostRef.current, {
          videoId,
          playerVars: { autoplay: 1, mute: 1, controls: 0, modestbranding: 1, playsinline: 1, loop: 1, playlist: videoId, rel: 0, iv_load_policy: 3, disablekb: 1 },
          events: {
            onReady: (event: { target: YouTubePlayerInstance }) => { event.target.mute(); event.target.playVideo(); },
            onStateChange: (event: { data: number }) => setHeroTrailerPlaying(event.data === 1),
            onError: () => { setHeroTrailerPlaying(false); createdPlayer?.destroy(); createdPlayer = null; },
          },
        });
        heroTrailerPlayerRef.current = createdPlayer;
      } catch { setHeroTrailerPlaying(false); }
    });
    return () => {
      cancelled = true;
      try { createdPlayer?.destroy(); } catch { /* Player may already be removed. */ }
      if (heroTrailerPlayerRef.current === createdPlayer) heroTrailerPlayerRef.current = null;
      setHeroTrailerPlaying(false);
    };
  }, [featuredIndex, heroItems, heroVisible, overlaysOpen, pageVisible]);

  const toggleHeroTrailerSound = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const player = heroTrailerPlayerRef.current;
    if (!player) return;
    if (heroTrailerMuted) player.unMute(); else player.mute();
    setHeroTrailerMuted((muted) => !muted);
  };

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
    // A phone carousel should stay still while the user reads or scrolls. Swiping
    // and the visible page indicators remain available as explicit controls.
    if (heroItems.length <= 1 || window.matchMedia('(max-width: 767px)').matches) return;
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

  if (selectedStreamingService) {
    const service = STREAMING_SERVICES.find((entry) => entry.id === selectedStreamingService);
    const serviceSections = sections.filter(
      (section) =>
        section.catalogId === selectedStreamingService &&
        section.addonName.toLowerCase().includes('streaming catalogs')
    );
    const serviceItems = Array.from(
      new Map([
        ...serviceSections.flatMap((section) => section.items),
        ...(fallbackServiceItems[selectedStreamingService] || []),
      ].map((item) => [item.id, item])).values()
    );
    const serviceItemsByType = [
      { type: 'movie', label: interfaceLanguage === 'pt' ? 'Filmes' : 'Movies' },
      { type: 'series', label: interfaceLanguage === 'pt' ? 'Séries' : 'Series' },
      { type: 'other', label: interfaceLanguage === 'pt' ? 'Outros títulos' : 'Other titles' },
    ].map((group) => ({
      ...group,
      items: serviceItems.filter((item) => group.type === 'other'
        ? item.type !== 'movie' && item.type !== 'series'
        : item.type === group.type),
    }));
    const displayedServiceItemCount = serviceItemsByType.reduce((count, group) => count + group.items.length, 0);

    return (
      <div className="arc-tab-content arc-screen" style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text-primary)' }}>
        <div className="max-w-7xl mx-auto px-4 pt-6 md:px-10 md:pt-10">
          <button
            type="button"
            onClick={() => setSelectedStreamingService(null)}
            className="min-h-[44px] inline-flex items-center gap-2 type-subheadline font-medium mb-5"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <ChevronLeft className="w-5 h-5" />
            {interfaceLanguage === 'pt' ? 'Voltar à Home' : 'Back to Home'}
          </button>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="type-caption2 uppercase tracking-[0.18em] mb-1" style={{ color: 'var(--color-text-tertiary)' }}>
                {interfaceLanguage === 'pt' ? 'Catálogos' : 'Catalogs'}
              </p>
              <h1 className="sr-only">{service?.name || selectedStreamingService}</h1>
              {service && (
                <span className="flex h-12 w-fit max-w-[260px] items-center rounded-sm bg-transparent md:h-16">
                  <img
                    src={service.logo}
                    alt={service.name}
                    className="max-h-full max-w-full object-contain object-left"
                    style={{ filter: service.logoFilter }}
                  />
                </span>
              )}
            </div>
            <span className="type-caption shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
              {displayedServiceItemCount} {interfaceLanguage === 'pt' ? 'títulos' : 'titles'}
            </span>
          </div>

          {(loading || loadingServiceId === selectedStreamingService) && serviceItems.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <div key={n} className="aspect-[2/3] arc-shimmer" style={{ borderRadius: 'var(--radius-poster)' }} />)}
            </div>
          ) : serviceItems.length > 0 ? (
            <div className="space-y-8 pb-10">
              {serviceItemsByType.map((group) => group.items.length > 0 && (
                <section key={group.type} aria-label={group.label}>
                  <div className="flex items-baseline justify-between mb-3">
                    <h2 className="type-title3 font-semibold">{group.label}</h2>
                    <span className="type-caption2" style={{ color: 'var(--color-text-secondary)' }}>
                      {group.items.length} {interfaceLanguage === 'pt' ? 'títulos' : 'titles'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 md:gap-4">
                    {group.items.map((item) => (
                      <button key={item.id} type="button" onClick={() => onSelectItem(item)} className="text-left min-w-0">
                        <div className="aspect-[2/3] overflow-hidden mb-2" style={{ borderRadius: 'var(--radius-poster)', backgroundColor: 'var(--color-surface-1)' }}>
                          <MediaImage src={item.poster} fallbackSrc={item.background} mediaId={item.id} mediaType={item.type} alt={item.title} fallbackTitle={item.title} fallbackSubtitle={item.year > 0 ? String(item.year) : undefined} className="w-full h-full object-cover" />
                        </div>
                        <p className="type-caption font-medium truncate">{item.title}</p>
                        {item.year > 0 && <p className="type-caption2" style={{ color: 'var(--color-text-secondary)' }}>{item.year}</p>}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 py-12">
              <p className="type-body" style={{ color: 'var(--color-text-secondary)' }}>
                {interfaceLanguage === 'pt' ? 'Não foi possível carregar este catálogo. Verifica a ligação e tenta novamente.' : 'This catalog could not load. Check your connection and try again.'}
              </p>
              <button
                type="button"
                className="min-h-[44px] rounded-full border border-white/20 px-4 type-caption font-semibold text-white"
                onClick={() => setServiceRetry((current) => current + 1)}
              >
                {interfaceLanguage === 'pt' ? 'Tentar novamente' : 'Try again'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="arc-tab-content arc-screen arc-home-shell relative"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {heroItems[featuredIndex] && <div aria-hidden="true" className="arc-home-ambient" style={{ backgroundImage: `url("${heroItems[featuredIndex].background || heroItems[featuredIndex].poster}")` }} />}

      {/* Inset, swipeable hero on phones; cinematic billboard on desktop */}
      {loading && heroItems.length === 0 ? (
        <div
          className="w-full arc-shimmer"
          style={{ minHeight: '56dvh', height: '58dvh' }}
        />
      ) : heroItems.length > 0 ? (
        <section
          aria-label="Featured Titles"
          className="arc-hero relative overflow-hidden group"
          style={{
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
            {heroItems.map((item, index) => {
              return (
                <div
                  key={`hero-slide-${item.id}`}
                  className="arc-hero-slide relative w-full h-full flex-shrink-0 snap-center overflow-hidden"
                >
                  <MediaImage
                    src={item.background || item.poster}
                    fallbackSrc={item.poster}
                    mediaId={item.id}
                    mediaType={item.type}
                    alt={item.title}
                    variant="backdrop"
                    priority="high"
                    className="hidden md:block w-full h-full object-cover object-center"
                  />
                  <MediaImage
                    src={item.poster || item.background}
                    fallbackSrc={item.background}
                    mediaId={item.id}
                    mediaType={item.type}
                    alt={item.title}
                    variant="backdrop"
                    priority="high"
                    className="block md:hidden w-full h-full object-cover object-[center_24%]"
                  />
                  {item.trailerYouTubeId && index === featuredIndex && <div className={`arc-home-trailer-frame${heroTrailerPlaying ? ' is-playing' : ''}`} aria-hidden="true"><div ref={heroTrailerHostRef} className="arc-home-trailer-host" /></div>}

                  {item.trailerYouTubeId && index === featuredIndex && <button type="button" className="arc-hero-trailer-mute" aria-label={t(interfaceLanguage, heroTrailerMuted ? 'Turn on sound' : 'Mute')} onClick={toggleHeroTrailerSound}>{heroTrailerMuted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}</button>}

                  {/* Hero Gradient Scrim */}
                  <div
                    className="arc-hero-scrim absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.28) 44%, transparent 76%), linear-gradient(to bottom, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.04) 18%, rgba(0,0,0,0.46) 52%, rgba(0,0,0,0.9) 80%, #080808 100%)',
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
                    className="arc-hero-content absolute inset-x-0 bottom-0 pt-20 pb-12 md:pb-16 z-10 max-w-7xl mx-auto cursor-pointer focus:outline-none"
                    style={{
                      paddingLeft: 'clamp(24px, 6vw, 80px)',
                      paddingRight: 'clamp(24px, 6vw, 80px)',
                    }}
                  >
                    <div className="flex flex-col items-start text-left max-w-3xl">
                      {/* Official Logo or Typographic Title */}
                      {item.logo && !logoFailed[item.id] ? (
                        <div className="mb-4 max-w-[min(78vw,560px)] max-h-36 md:max-h-52">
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
                            className="max-w-[min(78vw,560px)] max-h-36 md:max-h-52 w-auto object-contain object-left"
                          />
                        </div>
                      ) : (
                        <h1 className="arc-hero-title">{item.title}</h1>
                      )}

                      {/* Metadata Row */}
                      <div
                        className="flex flex-wrap items-center gap-1.5 type-caption tabular-nums mb-3.5"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        <span className="capitalize">{item.type}</span>
                        {item.year > 0 && <><span aria-hidden="true">·</span><span>{item.year}</span></>}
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

                      {item.description && <p className="arc-hero-description">{item.description}</p>}

                      {/* One primary action and one detail action */}
                      <div
                        className="flex items-center gap-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onPlayItem(item)}
                          className="arc-pill arc-pill-primary arc-pill-compact"
                          style={{ minHeight: '44px', padding: '0 22px' }}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Play</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectItem(item)}
                          className="arc-pill arc-pill-ghost arc-pill-compact"
                          style={{ minHeight: '44px', padding: '0 16px' }}
                        >
                          <Info className="w-4 h-4" />
                          <span>{t(interfaceLanguage, 'More Info')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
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
              className="arc-carousel-dots absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center"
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
                      className={`block rounded-full transition-all${active ? ' is-active' : ''}`}
                      style={{
                        height: '4px',
                        width: active ? '20px' : '4px',
                        backgroundColor: active
                          ? 'var(--color-text-primary)'
                          : 'rgba(255,255,255,0.32)',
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
          gap: 0,
        }}
      >
        {/* Continue Watching Rail */}
        {watchHistory.length > 0 && (
          <section aria-label={t(interfaceLanguage, 'Continue Watching')}>
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="arc-rail-title"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {t(interfaceLanguage, 'Continue Watching')}
              </h2>
              <button
                onClick={() => onBrowseSection('all')}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                <span>{t(interfaceLanguage, 'See All')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="arc-rail no-scrollbar"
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
                    className="relative arc-rail-card-wide snap-start"
                  >
                    <div
                      className="relative aspect-video overflow-hidden arc-card-press arc-hover-lift"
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
                        aria-label={`${interfaceLanguage === 'pt' ? 'Continuar' : 'Continue'} ${item.title}`}
                      >
                        <MediaImage
                          src={item.background || item.poster}
                          fallbackSrc={item.poster}
                          mediaId={item.mediaId}
                          mediaType={item.mediaType}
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
                            {interfaceLanguage === 'pt' ? 'Continuar' : 'Continue'}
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
          <section aria-label={t(interfaceLanguage, 'Recommended for You')}>
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <div>
                <h2
                  className="arc-rail-title"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {t(interfaceLanguage, 'Recommended for You')}
                </h2>
                <p
                  className="type-caption2 truncate max-w-[260px] sm:max-w-md"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t(interfaceLanguage, recommendations.reason)}
                </p>
              </div>
              <button
                onClick={() => onBrowseSection('all')}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                <span>{t(interfaceLanguage, 'See All')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="arc-rail no-scrollbar"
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
                  className="arc-rail-card text-left snap-start arc-card-press focus:outline-none"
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
                      src={item.poster}
                      fallbackSrc={item.background}
                      mediaId={item.id}
                      mediaType={item.type}
                      alt={item.title}
                      fallbackTitle={item.title}
                          fallbackSubtitle={item.year > 0 ? String(item.year) : undefined}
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
                    {item.year > 0 ? item.year : ''}
                    {item.rating ? ` · ★ ${item.rating.toFixed(1)}` : ''}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Streaming services catalog */}
        <section aria-label={interfaceLanguage === 'pt' ? 'Aplicações de streaming' : 'Streaming services'}>
          <div
            className="flex items-center justify-between mb-2.5"
            style={{ paddingLeft: 'var(--space-4)', paddingRight: 'var(--space-4)' }}
          >
            <div>
              <h2 className="arc-rail-title" style={{ color: 'var(--color-text-primary)' }}>
                {interfaceLanguage === 'pt' ? 'Explorar serviços' : 'Explore streaming services'}
              </h2>
              <p className="type-caption2 mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
                {interfaceLanguage === 'pt' ? 'Os catálogos estão organizados por aplicação' : 'Browse catalogs by service'}
              </p>
            </div>
          </div>
          <div className="arc-rail no-scrollbar" style={{ paddingLeft: 'var(--space-4)', paddingRight: 'var(--space-4)', gap: 'var(--space-3)' }}>
            {STREAMING_SERVICES.map((service) => {
              const loadedItems = sections
                .filter((section) => section.catalogId === service.id && section.addonName.toLowerCase().includes('streaming catalogs'))
                .flatMap((section) => section.items);
              const count = new Set([...loadedItems, ...(fallbackServiceItems[service.id] || [])].map((item) => item.id)).size;
              const serviceIsLoading = loading || loadingServiceId === service.id;
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setSelectedStreamingService(service.id)}
                  aria-label={`${interfaceLanguage === 'pt' ? 'Abrir catálogo de' : 'Open'} ${service.name}`}
                  className="relative isolate flex-shrink-0 w-[156px] sm:w-[190px] md:w-[220px] aspect-[1.55/1] overflow-hidden text-center arc-card-press arc-hover-lift focus:outline-none"
                  style={{ borderRadius: 'var(--radius-poster)', background: '#111', border: '0.5px solid var(--color-separator-strong)' }}
                >
                  <img
                    src={service.logo}
                    alt={`${service.name} logo`}
                    className="absolute inset-0 h-full w-full object-contain px-5 pt-4 pb-8"
                    style={{ filter: service.logoFilter }}
                    loading="lazy"
                  />
                  <span className="type-caption2 absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 to-transparent px-2 pb-2 pt-5 text-white">
                    {count > 0
                      ? `${count} ${interfaceLanguage === 'pt' ? 'títulos' : 'titles'}`
                      : serviceIsLoading
                        ? (interfaceLanguage === 'pt' ? 'A carregar…' : 'Loading…')
                        : (interfaceLanguage === 'pt' ? 'Abrir catálogo' : 'Open catalog')}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cinematic Universes Showcase (Marvel, DC, Star Wars, Wizarding World, etc.) */}
        {onSelectUniverse && (
          <section aria-label={t(interfaceLanguage, 'Explore Universes')}>
            <div
              className="flex items-center justify-between mb-2.5"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="arc-rail-title"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {t(interfaceLanguage, 'Explore Universes')}
              </h2>
              <button
                onClick={() => onSelectUniverse(UNIVERSES[0])}
                className="min-h-[44px] inline-flex items-center gap-1 type-footnote font-medium"
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                <span>{t(interfaceLanguage, 'See All')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="arc-rail no-scrollbar"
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
                  className="relative arc-rail-card-wide aspect-video overflow-hidden text-left snap-start arc-card-press arc-hover-lift focus:outline-none"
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
            className="mx-4 py-14 flex flex-col items-center text-center"
          >
            <Film
              className="w-8 h-8 mb-3"
              style={{ color: 'var(--color-text-tertiary)' }}
            />
            <p
              className="type-subheadline font-medium mb-4"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(interfaceLanguage, 'No catalogs loaded. Browse Discover or check your addons in Settings.')}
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
        {visibleSections
          .filter((section) => !section.addonName.toLowerCase().includes('streaming catalogs'))
          .map((section) => (
          <section key={section.id} aria-label={t(interfaceLanguage, section.title)}>
            <div
              className="flex items-center justify-between mb-2"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              <h2
                className="arc-rail-title"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {t(interfaceLanguage, section.title)}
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
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                <span>{t(interfaceLanguage, 'See All')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="arc-rail no-scrollbar"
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
                  className="arc-rail-card text-left snap-start arc-card-press focus:outline-none"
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
                      src={item.poster}
                      fallbackSrc={item.background}
                      mediaId={item.id}
                      mediaType={item.type}
                      alt={item.title}
                      fallbackTitle={item.title}
                          fallbackSubtitle={item.year > 0 ? String(item.year) : undefined}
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
                    {item.year > 0 ? item.year : ''}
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
