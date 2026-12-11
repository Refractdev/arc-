import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  Play,
  ChevronDown,
  X,
  ArrowUpDown,
  Compass,
  ChevronRight,
  TrendingUp,
  Settings as SettingsIcon,
} from 'lucide-react';
import { AddonManifest, MediaItem } from '../types';
import {
  CINEMETA_GENRES,
  fetchCatalogPage,
  getCatalogPageCachedSync,
  searchCatalogs,
} from '../services/addonService';
import { CINEMETA_URL, getSearchHistory } from '../services/storage';
import { MediaImage } from './MediaImage';
import { t, type InterfaceLanguage } from '../services/i18n';

interface DiscoverScreenProps {
  interfaceLanguage: InterfaceLanguage;
  addons: AddonManifest[];
  initialType?: 'all' | 'movie' | 'series' | 'anime';
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem) => void;
  onRecordSearch?: (query: string) => void;
  onOpenSettings?: () => void;
}

type CatalogMode = 'top' | 'imdbRating' | 'year';

const SORT_LABELS: Record<CatalogMode, string> = {
  top: 'Popular',
  imdbRating: 'Top Rated',
  year: 'New',
};

const SORT_ORDER: CatalogMode[] = ['top', 'imdbRating', 'year'];

/** Shown before the account has any search history. */
const FALLBACK_TOP_SEARCHES = [
  'The Odyssey',
  'Spider-Man',
  'Black Clover',
  'Pride and Prejudice',
  'The Dog Stars',
];

/** Two columns on phones, like Netflix's browse grid. */
const GENRE_TILES = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Sci-Fi',
  'Horror',
  'Thriller',
  'Romance',
  'Animation',
  'Crime',
];

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  interfaceLanguage,
  addons,
  initialType = 'all',
  onSelectItem,
  onPlayItem,
  onRecordSearch,
  onOpenSettings,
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
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const [results, setResults] = useState<MediaItem[]>([]);
  const genreArtwork = useRef<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isMobileList, setIsMobileList] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobileList(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    setContentType(initialType);
  }, [initialType]);

  // Search history powers "Top Searches"; refreshed whenever the field is focused.
  useEffect(() => {
    let alive = true;
    getSearchHistory()
      .then((entries) => {
        if (!alive) return;
        setRecentSearches(
          entries
            .map((entry) => entry.query)
            .filter(Boolean)
            .slice(0, 6)
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [searchFocused]);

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

    // Keep the existing grid visible while a filter refreshes; only show skeletons on first load.
    setLoading(results.length === 0);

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

  const topSearches = recentSearches.length
    ? recentSearches.slice(0, 5)
    : FALLBACK_TOP_SEARCHES;
  const genreArt = (index: number) => {
    if (genreArtwork.current[index]) return genreArtwork.current[index];
    const artwork = results[(index * 3) % Math.max(results.length, 1)]?.poster;
    if (artwork) genreArtwork.current[index] = artwork;
    return artwork;
  };
  const handleGenreTile = (genre: string) => {
    setSelectedGenre(genre);
    setSearchFocused(false);
    inputRef.current?.blur();
  };

  return (
    <div
      className="arc-tab-content arc-screen arc-discover-screen"
      data-browse-type={initialType}
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Top Header + Pill Search Bar */}
      <div
        className="max-w-7xl mx-auto pt-safe arc-discover-top"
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
            {t(interfaceLanguage, 'Discover')}
          </h1>
          <button type="button" onClick={onOpenSettings} aria-label={t(interfaceLanguage, 'Settings')} className="arc-settings-entry lg:hidden">
            <SettingsIcon className="w-5 h-5" />
          </button>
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
              ? '1px solid rgba(255, 255, 255, 0.55)'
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
            onBlur={() => {
              // Let taps on the search hub land before the hub closes.
              window.setTimeout(() => setSearchFocused(false), 120);
            }}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(interfaceLanguage, 'Search movies, shows, anime...')}
            className="w-full bg-transparent type-body focus:outline-none py-2.5"
            style={{ color: 'var(--color-text-primary)' }}
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full"
              aria-label={interfaceLanguage === 'pt' ? 'Limpar pesquisa' : 'Clear search'}
              style={{ color: 'var(--color-placeholder)' }}
            >
              <X className="w-4 h-4" />
            </button>
          ) : <span className="min-w-[44px]" aria-hidden="true" />}
        </div>
      </div>

      {/* Primary Type Pills + Genre Pills */}
      <div className="max-w-7xl mx-auto">
        {!query.trim() && (
          <div className="pb-2">
            <section aria-label={t(interfaceLanguage, 'Top Searches')} className="mt-1">
              <div
                className="flex items-end justify-between gap-3 mb-1"
                style={{
                  paddingLeft: 'var(--space-4)',
                  paddingRight: 'var(--space-4)',
                }}
              >
                <h2
                  className="arc-rail-title"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {t(interfaceLanguage, 'Top Searches')}
                </h2>
                <span
                  className="inline-flex items-center gap-1 type-caption2 mb-0.5"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  {recentSearches.length ? t(interfaceLanguage, 'Your history') : t(interfaceLanguage, 'Trending')}
                </span>
              </div>
              <ul>
                {topSearches.map((term, index) => (
                  <li key={term}>
                    <button
                      type="button"
                      onClick={() => setQuery(term)}
                      className="w-full flex items-center gap-3 min-h-[54px] text-left active:bg-white/5 transition-colors"
                      style={{
                        paddingLeft: 'var(--space-4)',
                        paddingRight: 'var(--space-4)',
                        borderBottom: '0.5px solid var(--color-separator)',
                      }}
                    >
                      <span
                        className="w-5 shrink-0 type-caption tabular-nums"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        {index + 1}
                      </span>
                      <span
                        className="flex-1 truncate type-subheadline font-medium"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {term}
                      </span>
                      <ChevronRight
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label={t(interfaceLanguage, 'Browse by Genre')} className="mt-7">
              <h2
                className="arc-rail-title mb-3"
                style={{
                  color: 'var(--color-text-primary)',
                  paddingLeft: 'var(--space-4)',
                }}
              >
                {t(interfaceLanguage, 'Browse by Genre')}
              </h2>
              <div
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5"
                style={{
                  paddingLeft: 'var(--space-4)',
                  paddingRight: 'var(--space-4)',
                }}
              >
                {GENRE_TILES.map((genre, index) => {
                  const art = genreArt(index);
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => handleGenreTile(genre)}
                      aria-pressed={selectedGenre === genre}
                      aria-label={`${interfaceLanguage === 'pt' ? 'Explorar' : 'Browse'} ${t(interfaceLanguage, genre)}`}
                      className="relative aspect-[16/9] overflow-hidden text-left arc-card-press focus:outline-none"
                      style={{
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-surface-2)',
                        border: selectedGenre === genre ? '1px solid var(--color-accent)' : '0.5px solid var(--color-separator)',
                      }}
                    >
                      {art && (
                        <img
                          src={art}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover opacity-60"
                          onError={(event) => {
                            event.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.78) 100%)',
                        }}
                      />
                      <span
                        className="absolute left-3 bottom-2 type-subheadline font-semibold"
                        style={{
                          color: '#fff',
                          textShadow: '0 1px 10px rgba(0,0,0,0.65)',
                        }}
                      >
                        {t(interfaceLanguage, genre)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <p
              className="type-caption mt-6"
              style={{
                color: 'var(--color-text-tertiary)',
                paddingLeft: 'var(--space-4)',
              }}
            >
              {interfaceLanguage === 'pt' ? 'Escreve para pesquisar em todos os addons instalados.' : 'Start typing to search across every installed addon.'}
            </p>
          </div>
        )}
        {(query.trim().length > 0 || !isMobileList) && <div
          className="arc-discover-choice-row flex items-center overflow-x-auto no-scrollbar gap-2 mb-1"
          style={{ paddingLeft: 'var(--space-4)', paddingRight: 'var(--space-4)' }}
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'series', label: 'TV Shows' },
              { id: 'anime', label: 'Anime' },
            ] as const
          ).map((typeOption) => {
            const active =
              contentType === typeOption.id && selectedCustomCatalog === 'cinemeta';
            return (
              <button
                key={typeOption.id}
                onClick={() => {
                  setSelectedCustomCatalog('cinemeta');
                  setContentType(typeOption.id);
                }}
                className="min-h-[44px] inline-flex items-center shrink-0"
              >
                <span
                  className={`arc-pill arc-pill-compact ${
                    active ? 'arc-pill-primary' : 'arc-pill-ghost'
                  }`}
                  style={{ minHeight: '36px', height: '36px' }}
                >
                  {t(interfaceLanguage, typeOption.label)}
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
        </div>}

        {/* Soft Category Pills */}
        {!query.trim() && catalogMode !== 'year' && isMobileList && initialType !== 'all' ? (
          <label className="arc-browse-genre-picker">
            <span>{selectedGenre === 'All' ? t(interfaceLanguage, 'All Genres') : t(interfaceLanguage, selectedGenre)}</span>
            <ChevronDown aria-hidden="true" />
            <select aria-label={t(interfaceLanguage, 'Browse by Genre')} value={selectedGenre} onChange={(event) => setSelectedGenre(event.target.value)}>
              {CINEMETA_GENRES.map((genre) => <option key={genre} value={genre}>{genre === 'All' ? t(interfaceLanguage, 'All Genres') : t(interfaceLanguage, genre)}</option>)}
            </select>
          </label>
        ) : !query.trim() && catalogMode !== 'year' && !isMobileList && (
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
                        ? '#f5f5f5'
                        : 'var(--color-surface-2)',
                      color: active
                        ? '#080808'
                        : 'var(--color-text-secondary)',
                    }}
                  >
                    {genre === 'All' ? t(interfaceLanguage, 'All Genres') : t(interfaceLanguage, genre)}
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
            className="arc-rail-title truncate"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {query.trim()
              ? `${interfaceLanguage === 'pt' ? 'Resultados para' : 'Results for'} "${query}"`
              : selectedGenre !== 'All'
                ? t(interfaceLanguage, selectedGenre)
                : t(interfaceLanguage, 'Recommended')}
          </h2>

          {!query.trim() && selectedCustomCatalog === 'cinemeta' && (
            <button
              onClick={cycleSortMode}
              className="min-h-[44px] inline-flex items-center shrink-0"
              aria-label={`${interfaceLanguage === 'pt' ? 'Ordenar por' : 'Sort by'} ${t(interfaceLanguage, SORT_LABELS[catalogMode])}`}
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
                <span>{t(interfaceLanguage, SORT_LABELS[catalogMode])}</span>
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
            className="mx-4 py-14 flex flex-col items-center text-center"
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
              {t(interfaceLanguage, 'No titles found')}
            </p>
            <p
              className="type-footnote mb-5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {interfaceLanguage === 'pt' ? 'Experimenta alterar a pesquisa, o tipo ou o género.' : 'Try adjusting your search query, type, or genre.'}
            </p>
            <button
              onClick={resetAllFilters}
              className="arc-pill arc-pill-primary arc-pill-compact"
            >
              {interfaceLanguage === 'pt' ? 'Limpar filtros' : 'Clear Filters'}
            </button>
          </div>
        ) : (
          <>
            {/* Rounded Soft Poster Grid */}
            <div
              className={`arc-search-results-grid${isMobileList && query.trim() ? ' is-search-list' : ''}`}
              style={{
                paddingLeft: 'var(--space-4)',
                paddingRight: 'var(--space-4)',
              }}
            >
              {results.map((item, idx) => (
                <article key={item.id} className="arc-search-result-card">
                  <button type="button" onClick={() => onSelectItem(item)} className="arc-search-result-main arc-card-press focus:outline-none" aria-label={item.title}>
                    <div className="arc-search-result-image" style={{ borderRadius: 'var(--radius-poster)', backgroundColor: 'var(--color-surface-1)', border: '0.5px solid var(--color-separator)' }}>
                      <MediaImage
                        mediaId={item.id}
                        mediaType={item.type}
                        src={isMobileList ? (item.background || item.poster) : (item.poster || item.background)}
                        fallbackSrc={isMobileList ? item.poster : item.background}
                        alt={item.title}
                        fallbackTitle={item.title}
                        fallbackSubtitle={item.year ? String(item.year) : undefined}
                        variant={isMobileList ? 'backdrop' : 'poster'}
                        priority={idx < 8 ? 'high' : 'auto'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h3 className="type-caption font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{item.title}</h3>
                    <p className="type-caption2 truncate tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>{item.year || ''}{item.rating ? ` · ★ ${item.rating.toFixed(1)}` : ''}</p>
                  </button>
                  <button type="button" className="arc-search-result-play" onClick={() => onPlayItem(item)} aria-label={`${t(interfaceLanguage, 'Play')} ${item.title}`}><Play aria-hidden="true" /></button>
                </article>
              ))}
            </div>

            {hasMore && !query.trim() && (
              <div className="mt-6 mb-4 flex justify-center">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="arc-pill arc-pill-ghost"
                >
                  <span>{t(interfaceLanguage, loadingMore ? 'Loading...' : 'Load More')}</span>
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

