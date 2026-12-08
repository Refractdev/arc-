import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  Mic,
  X,
  ArrowUpDown,
  Compass,
} from 'lucide-react';
import { AddonManifest, MediaItem } from '../types';
import {
  CINEMETA_GENRES,
  fetchCatalogPage,
  getCatalogPageCachedSync,
  searchCatalogs,
} from '../services/addonService';
import { CINEMETA_URL } from '../services/storage';
import { MediaImage } from './MediaImage';
import { ArcLogo } from './ArcLogo';

interface DiscoverScreenProps {
  addons: AddonManifest[];
  initialType?: 'all' | 'movie' | 'series' | 'anime';
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem) => void;
  onRecordSearch?: (query: string) => void;
}

type CatalogMode = 'top' | 'imdbRating' | 'year';

const SORT_LABELS: Record<CatalogMode, string> = {
  top: 'Popular',
  imdbRating: 'Top Rated',
  year: 'New',
};

const SORT_ORDER: CatalogMode[] = ['top', 'imdbRating', 'year'];

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  addons,
  initialType = 'all',
  onSelectItem,
  onRecordSearch,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [query, setQuery] = useState('');
  const [contentType, setContentType] = useState<
    'all' | 'movie' | 'series' | 'anime'
  >(initialType);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('top');
  const [selectedCustomCatalog, setSelectedCustomCatalog] =
    useState<string>('cinemeta');
  const [isListening, setIsListening] = useState(false);

  const [results, setResults] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    setContentType(initialType);
  }, [initialType]);

  const customCatalogs = addons.flatMap((addon) =>
    addon.enabled && !addon.isOfficial
      ? (addon.catalogs || []).map((cat) => ({
          key: `${addon.id}::${cat.type}::${cat.id}`,
          label: `${cat.name} (${addon.name})`,
          baseUrl: addon.transportUrl.replace(/\/manifest\.json\/?$/, ''),
          type: cat.type,
          catalogId: cat.id,
          addonName: addon.name,
        }))
      : []
  );

  useEffect(() => {
    let isMounted = true;
    setHasMore(true);

    const effectiveGenreSync =
      contentType === 'anime' && selectedGenre === 'All'
        ? 'Animation'
        : catalogMode === 'year' && selectedGenre === 'All'
          ? '2025'
          : selectedGenre;

    if (!query.trim() && selectedCustomCatalog === 'cinemeta') {
      if (contentType === 'all') {
        const syncMovies = getCatalogPageCachedSync(CINEMETA_URL, 'movie', catalogMode, {
          genre: effectiveGenreSync,
        });
        const syncSeries = getCatalogPageCachedSync(CINEMETA_URL, 'series', catalogMode, {
          genre: effectiveGenreSync,
        });
        if (syncMovies && syncSeries) {
          const interleaved: MediaItem[] = [];
          const maxLen = Math.max(syncMovies.length, syncSeries.length);
          for (let i = 0; i < maxLen; i++) {
            if (syncMovies[i]) interleaved.push(syncMovies[i]);
            if (syncSeries[i]) interleaved.push(syncSeries[i]);
          }
          setResults(interleaved);
          setHasMore(syncMovies.length >= 20 || syncSeries.length >= 20);
          setLoading(false);
          return () => {
            isMounted = false;
          };
        }
      } else {
        const targetType = contentType === 'anime' ? 'series' : contentType;
        const syncItems = getCatalogPageCachedSync(CINEMETA_URL, targetType, catalogMode, {
          genre: effectiveGenreSync,
        });
        if (syncItems) {
          setResults(syncItems);
          setHasMore(syncItems.length >= 20);
          setLoading(false);
          return () => {
            isMounted = false;
          };
        }
      }
    }

    setLoading(true);

    const loadCatalog = async () => {
      try {
        if (query.trim().length > 0) {
          const cleanQuery = query.trim();
          const items = await searchCatalogs(cleanQuery, contentType, addons);
          if (isMounted) {
            if (cleanQuery.length >= 2 && items.length > 0) {
              onRecordSearch?.(cleanQuery);
            }
            setResults(items);
            setHasMore(false);
            setLoading(false);
          }
          return;
        }

        if (selectedCustomCatalog !== 'cinemeta') {
          const custom = customCatalogs.find(
            (c) => c.key === selectedCustomCatalog
          );
          if (custom) {
            const items = await fetchCatalogPage(
              custom.baseUrl,
              custom.type,
              custom.catalogId,
              {
                genre: selectedGenre,
                sourceName: custom.addonName,
              }
            );
            if (isMounted) {
              setResults(items);
              setHasMore(items.length >= 20);
              setLoading(false);
            }
            return;
          }
        }

        const effectiveGenre =
          contentType === 'anime' && selectedGenre === 'All'
            ? 'Animation'
            : catalogMode === 'year' && selectedGenre === 'All'
              ? '2025'
              : selectedGenre;

        if (contentType === 'all') {
          const [movies, series] = await Promise.all([
            fetchCatalogPage(CINEMETA_URL, 'movie', catalogMode, {
              genre: effectiveGenre,
              sourceName: 'Cinemeta',
            }),
            fetchCatalogPage(CINEMETA_URL, 'series', catalogMode, {
              genre: effectiveGenre,
              sourceName: 'Cinemeta',
            }),
          ]);
          const interleaved: MediaItem[] = [];
          const maxLen = Math.max(movies.length, series.length);
          for (let i = 0; i < maxLen; i++) {
            if (movies[i]) interleaved.push(movies[i]);
            if (series[i]) interleaved.push(series[i]);
          }
          if (isMounted) {
            setResults(interleaved);
            setHasMore(movies.length >= 20 || series.length >= 20);
            setLoading(false);
          }
        } else {
          const targetType = contentType === 'anime' ? 'series' : contentType;
          const items = await fetchCatalogPage(
            CINEMETA_URL,
            targetType,
            catalogMode,
            {
              genre: effectiveGenre,
              sourceName: 'Cinemeta',
            }
          );
          if (isMounted) {
            setResults(items);
            setHasMore(items.length >= 20);
            setLoading(false);
          }
        }
      } catch {
        if (isMounted) setLoading(false);
      }
    };

    if (query.trim()) {
      const timer = setTimeout(loadCatalog, 240);
      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    }

    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, [query, contentType, selectedGenre, catalogMode, selectedCustomCatalog]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore || query.trim()) return;
    setLoadingMore(true);

    const skip = results.length;
    const effectiveGenre =
      contentType === 'anime' && selectedGenre === 'All'
        ? 'Animation'
        : catalogMode === 'year' && selectedGenre === 'All'
          ? '2025'
          : selectedGenre;

    const targetType =
      contentType === 'anime'
        ? 'series'
        : contentType === 'all'
          ? 'movie'
          : contentType;

    const more = await fetchCatalogPage(CINEMETA_URL, targetType, catalogMode, {
      genre: effectiveGenre,
      skip,
      sourceName: 'Cinemeta',
    });

    if (more.length === 0) {
      setHasMore(false);
    } else {
      const existingIds = new Set(results.map((r) => r.id));
      const uniqueNew = more.filter((m) => !existingIds.has(m.id));
      setResults((prev) => [...prev, ...uniqueNew]);
      setHasMore(more.length >= 20);
    }
    setLoadingMore(false);
  };

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      inputRef.current?.focus();
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = navigator.language || 'en-US';
      rec.interimResults = false;
      setIsListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript;
        if (transcript) setQuery(transcript);
      };
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
      inputRef.current?.focus();
    }
  };

  const cycleSortMode = () => {
    const nextIdx = (SORT_ORDER.indexOf(catalogMode) + 1) % SORT_ORDER.length;
    setCatalogMode(SORT_ORDER[nextIdx]);
  };

  const resetAllFilters = () => {
    setQuery('');
    setContentType('all');
    setSelectedGenre('All');
    setCatalogMode('top');
    setSelectedCustomCatalog('cinemeta');
  };

  return (
    <div
      className="arc-tab-content min-h-screen"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Top Header + Pill Search Bar */}
      <div
        className="max-w-7xl mx-auto pt-safe"
        style={{
          paddingLeft: 'var(--space-4)',
          paddingRight: 'var(--space-4)',
          paddingTop: 'max(var(--safe-top), var(--space-4))',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h1
            className="type-large-title font-bold"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Discover
          </h1>
          <div className="md:hidden">
            <ArcLogo size="sm" showWordmark={false} />
          </div>
        </div>

        {/* Soft Pill Search Input */}
        <div
          className="flex items-center max-w-2xl mb-3 transition-colors"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderRadius: 'var(--radius-pill)',
            padding: '0 16px',
            minHeight: '46px',
            border: searchFocused
              ? '1px solid var(--color-accent)'
              : '0.5px solid var(--color-separator)',
          }}
        >
          <Search
            className="w-4 h-4 shrink-0 mr-2.5"
            style={{ color: 'var(--color-placeholder)' }}
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, shows, anime..."
            className="w-full bg-transparent type-body focus:outline-none py-2.5"
            style={{ color: 'var(--color-text-primary)' }}
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full"
              aria-label="Clear search"
              style={{ color: 'var(--color-placeholder)' }}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleVoiceSearch}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full"
              aria-label="Voice search"
              style={{
                color: isListening
                  ? 'var(--color-accent)'
                  : 'var(--color-placeholder)',
              }}
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Type Pills + Genre Pills */}
      <div className="max-w-7xl mx-auto">
        <div
          className="flex items-center overflow-x-auto no-scrollbar gap-2 mb-1"
          style={{
            paddingLeft: 'var(--space-4)',
            paddingRight: 'var(--space-4)',
          }}
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'series', label: 'TV Shows' },
              { id: 'anime', label: 'Anime' },
            ] as const
          ).map((t) => {
            const active =
              contentType === t.id && selectedCustomCatalog === 'cinemeta';
            return (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedCustomCatalog('cinemeta');
                  setContentType(t.id);
                }}
                className="min-h-[44px] inline-flex items-center shrink-0"
              >
                <span
                  className={`arc-pill arc-pill-compact ${
                    active ? 'arc-pill-primary' : 'arc-pill-ghost'
                  }`}
                  style={{ minHeight: '36px', height: '36px' }}
                >
                  {t.label}
                </span>
              </button>
            );
          })}

          {!query.trim() &&
            customCatalogs.map((cat) => {
              const active = selectedCustomCatalog === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => setSelectedCustomCatalog(cat.key)}
                  className="min-h-[44px] inline-flex items-center shrink-0"
                >
                  <span
                    className={`arc-pill arc-pill-compact ${
                      active ? 'arc-pill-primary' : 'arc-pill-ghost'
                    }`}
                    style={{ minHeight: '36px', height: '36px' }}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
        </div>

        {/* Soft Category Pills */}
        {!query.trim() && catalogMode !== 'year' && (
          <div
            className="flex overflow-x-auto no-scrollbar gap-2 mb-3"
            style={{
              paddingLeft: 'var(--space-4)',
              paddingRight: 'var(--space-4)',
            }}
          >
            {CINEMETA_GENRES.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  className="min-h-[44px] inline-flex items-center shrink-0"
                >
                  <span
                    className={`arc-pill arc-pill-compact ${
                      active ? 'arc-pill-primary' : 'arc-pill-secondary'
                    }`}
                    style={{
                      minHeight: '32px',
                      height: '32px',
                      padding: '0 14px',
                      backdropFilter: 'none',
                      WebkitBackdropFilter: 'none',
                      backgroundColor: active
                        ? 'var(--color-accent)'
                        : 'var(--color-surface-2)',
                      color: active
                        ? 'var(--color-text-primary)'
                        : 'var(--color-text-secondary)',
                    }}
                  >
                    {genre === 'All' ? 'All Genres' : genre}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Section Heading + Clean Sort Pill */}
        <div
          className="flex items-center justify-between gap-3 mb-2 mt-1"
          style={{
            paddingLeft: 'var(--space-4)',
            paddingRight: 'var(--space-4)',
          }}
        >
          <h2
            className="type-body font-semibold truncate"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {query.trim()
              ? `Results for "${query}"`
              : selectedGenre !== 'All'
                ? selectedGenre
                : 'Recommended'}
          </h2>

          {!query.trim() && selectedCustomCatalog === 'cinemeta' && (
            <button
              onClick={cycleSortMode}
              className="min-h-[44px] inline-flex items-center shrink-0"
              aria-label={`Sort by ${SORT_LABELS[catalogMode]}`}
            >
              <span
                className="arc-pill arc-pill-compact arc-pill-ghost"
                style={{
                  minHeight: '32px',
                  height: '32px',
                  padding: '0 12px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{SORT_LABELS[catalogMode]}</span>
              </span>
            </button>
          )}
        </div>

        {/* Results / Shimmer Skeleton / Empty State */}
        {loading ? (
          <div
            className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3"
            style={{
              paddingLeft: 'var(--space-4)',
              paddingRight: 'var(--space-4)',
            }}
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="space-y-1.5">
                <div
                  className="aspect-[2/3] arc-shimmer"
                  style={{ borderRadius: 'var(--radius-poster)' }}
                />
                <div
                  className="h-3 w-3/4 arc-shimmer"
                  style={{ borderRadius: 'var(--radius-pill)' }}
                />
              </div>
            ))}
          </div>
        ) : results.length === 0 ? (
          <div
            className="mx-4 p-10 flex flex-col items-center text-center"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-lg)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <Compass className="w-6 h-6" />
            </div>
            <p
              className="type-subheadline font-semibold mb-1"
              style={{ color: 'var(--color-text-primary)' }}
            >
              No titles found
            </p>
            <p
              className="type-footnote mb-5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Try adjusting your search query, type, or genre.
            </p>
            <button
              onClick={resetAllFilters}
              className="arc-pill arc-pill-primary arc-pill-compact"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            {/* Rounded Soft Poster Grid */}
            <div
              className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3"
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              {results.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  className="text-left arc-card-press focus:outline-none"
                  aria-label={item.title}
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
                      priority={idx < 12 ? 'high' : 'auto'}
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

            {hasMore && !query.trim() && (
              <div className="mt-6 mb-4 flex justify-center">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="arc-pill arc-pill-ghost"
                >
                  <span>{loadingMore ? 'Loading...' : 'Load More'}</span>
                </button>
              </div>
            )}
          </>
        )}

        <div className="md:hidden tab-bar-spacer" aria-hidden="true" />
      </div>
    </div>
  );
};
