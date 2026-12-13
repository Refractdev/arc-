import {
  MediaItem,
  MediaType,
  StreamSource,
  SubtitleTrack,
  AddonManifest,
  Season,
  Episode,
  CatalogSection,
  AppSettings,
  WatchHistoryItem,
  SearchHistoryEntry,
  LibraryEntry,
} from '../types';
import { CINEMETA_URL, getCachedCatalog, setCachedCatalog } from './storage';

export const CINEMETA_GENRES = [
  'All',
  'Action',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
];

export const FALLBACK_MEDIA: MediaItem[] = [
  {
    id: 'tt15398776',
    imdbId: 'tt15398776',
    moviedbId: 872585,
    title: 'Oppenheimer',
    type: 'movie',
    year: 2023,
    poster: 'https://images.metahub.space/poster/medium/tt15398776/img',
    background: 'https://images.metahub.space/background/large/tt15398776/img',
    logo: 'https://images.metahub.space/logo/medium/tt15398776/img',
    description:
      'The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb during World War II.',
    genres: ['Biography', 'Drama', 'History'],
    rating: 8.9,
    runtime: '3h 0min',
    cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
    director: 'Christopher Nolan',
    trailerYouTubeId: 'uYPbbksJxIg',
    catalogSource: 'Cinemeta',
    featured: true,
  },
  {
    id: 'tt0903747',
    imdbId: 'tt0903747',
    moviedbId: 1396,
    title: 'Breaking Bad',
    type: 'series',
    year: 2008,
    poster: 'https://images.metahub.space/poster/medium/tt0903747/img',
    background: 'https://images.metahub.space/background/large/tt0903747/img',
    logo: 'https://images.metahub.space/logo/medium/tt0903747/img',
    description:
      'A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student.',
    genres: ['Crime', 'Drama', 'Thriller'],
    rating: 9.5,
    runtime: '49m',
    cast: ['Bryan Cranston', 'Aaron Paul', 'Anna Gunn'],
    director: 'Vince Gilligan',
    trailerYouTubeId: 'VFkjBy2b50Q',
    catalogSource: 'Cinemeta',
    featured: true,
    seasons: [
      {
        seasonNumber: 1,
        episodes: [
          {
            season: 1,
            episode: 1,
            title: 'Pilot',
            overview:
              'Diagnosed with terminal lung cancer, chemistry teacher Walter White teams up with former student Jesse Pinkman.',
            thumbnail: 'https://episodes.metahub.space/tt0903747/1/1/w780.jpg',
          },
          {
            season: 1,
            episode: 2,
            title: "Cat's in the Bag...",
            overview:
              'Walt and Jesse attempt to dispose of two bodies in the desert.',
            thumbnail: 'https://episodes.metahub.space/tt0903747/1/2/w780.jpg',
          },
        ],
      },
    ],
  },
  {
    id: 'tt9362722',
    imdbId: 'tt9362722',
    moviedbId: 569094,
    title: 'Spider-Man: Across the Spider-Verse',
    type: 'anime',
    year: 2023,
    poster: 'https://images.metahub.space/poster/medium/tt9362722/img',
    background: 'https://images.metahub.space/background/large/tt9362722/img',
    logo: 'https://images.metahub.space/logo/medium/tt9362722/img',
    description:
      'Miles Morales catapults across the Multiverse, where he encounters a team of Spider-People charged with protecting its very existence.',
    genres: ['Animation', 'Action', 'Adventure', 'Sci-Fi'],
    rating: 8.7,
    runtime: '2h 20min',
    cast: ['Shameik Moore', 'Hailee Steinfeld', 'Oscar Isaac'],
    director: 'Joaquim Dos Santos',
    trailerYouTubeId: 'cqGjhVJWtEg',
    catalogSource: 'Cinemeta',
    featured: true,
  },
  {
    id: 'tt0816692',
    imdbId: 'tt0816692',
    moviedbId: 157336,
    title: 'Interstellar',
    type: 'movie',
    year: 2014,
    poster: 'https://images.metahub.space/poster/medium/tt0816692/img',
    background: 'https://images.metahub.space/background/large/tt0816692/img',
    logo: 'https://images.metahub.space/logo/medium/tt0816692/img',
    description:
      'When Earth becomes uninhabitable in the future, a farmer and ex-NASA pilot is tasked to pilot a spacecraft to find a new planet for humans.',
    genres: ['Adventure', 'Drama', 'Sci-Fi'],
    rating: 8.7,
    runtime: '2h 49min',
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'],
    director: 'Christopher Nolan',
    trailerYouTubeId: 'zSWdZVtXT7E',
    catalogSource: 'Cinemeta',
  },
  {
    id: 'tt1877830',
    imdbId: 'tt1877830',
    moviedbId: 414906,
    title: 'The Batman',
    type: 'movie',
    year: 2022,
    poster: 'https://images.metahub.space/poster/medium/tt1877830/img',
    background: 'https://images.metahub.space/background/large/tt1877830/img',
    logo: 'https://images.metahub.space/logo/medium/tt1877830/img',
    description:
      "When a sadistic serial killer begins murdering key political figures in Gotham, Batman is forced to investigate the city's hidden corruption.",
    genres: ['Action', 'Crime', 'Drama'],
    rating: 7.8,
    runtime: '2h 56min',
    cast: ['Robert Pattinson', 'Zoë Kravitz', 'Paul Dano'],
    director: 'Matt Reeves',
    trailerYouTubeId: 'mqqft2x_Aa4',
    catalogSource: 'Cinemeta',
  },
  {
    id: 'tt2560140',
    imdbId: 'tt2560140',
    moviedbId: 1429,
    title: 'Attack on Titan',
    type: 'anime',
    year: 2013,
    poster: 'https://images.metahub.space/poster/medium/tt2560140/img',
    background: 'https://images.metahub.space/background/large/tt2560140/img',
    logo: 'https://images.metahub.space/logo/medium/tt2560140/img',
    description:
      'After his hometown is destroyed and his mother is killed, young Eren Jaeger vows to cleanse the earth of the giant humanoid Titans.',
    genres: ['Animation', 'Action', 'Adventure', 'Fantasy'],
    rating: 9.1,
    runtime: '24m',
    cast: ['Yuki Kaji', 'Yui Ishikawa'],
    director: 'Tetsuro Araki',
    trailerYouTubeId: 'M_OauHnAFc',
    catalogSource: 'Cinemeta',
  },
];

const CACHE_TTL_MS = 10 * 60 * 1000;

const memoryCatalogCache = new Map<string, { items: MediaItem[]; ts: number }>();
const memoryMetaCache = new Map<string, { item: MediaItem; ts: number }>();
const memoryStreamsCache = new Map<string, { streams: StreamSource[]; ts: number }>();
const activeStreamRequests = new Map<string, {
  partial: StreamSource[];
  listeners: Set<(streams: StreamSource[]) => void>;
  promise: Promise<StreamSource[]>;
}>();

const memorySubtitlesCache = new Map<string, { tracks: SubtitleTrack[]; ts: number }>();
let memoryHomeCache: {
  key: string;
  data: { featured: MediaItem[]; sections: CatalogSection[] };
  ts: number;
} | null = null;

export function clearMemoryCaches(): void {
  memoryCatalogCache.clear();
  memoryMetaCache.clear();
  memoryStreamsCache.clear();
  memorySubtitlesCache.clear();
  memoryHomeCache = null;
}

function getBaseUrl(transportUrl: string): string {
  return transportUrl.replace(/\/manifest\.json\/?$/, '').replace(/\/$/, '');
}

function parseYear(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const match = raw.match(/\d{4}/);
    if (match) return parseInt(match[0], 10);
  }
  // A made-up fallback year is worse than a missing one, especially for upcoming titles.
  return 0;
}

function parsePeopleList(raw: unknown): string | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) {
    const names = raw
      .map((entry) =>
        typeof entry === 'string'
          ? entry.trim()
          : entry && typeof entry === 'object' && 'name' in entry
            ? String((entry as { name?: unknown }).name || '').trim()
            : ''
      )
      .filter(Boolean);
    return names.length > 0 ? names.join(', ') : undefined;
  }
  if (typeof raw === 'string') return raw.trim() || undefined;
  return undefined;
}

function parseCastList(m: Record<string, unknown>): string[] | undefined {
  const seen = new Set<string>();
  const addName = (val: unknown) => {
    const name = typeof val === 'string' ? val.trim() : '';
    if (name && !seen.has(name)) seen.add(name);
  };

  const inspectArray = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === 'string') {
        addName(item);
      } else if (item && typeof item === 'object' && 'name' in item) {
        addName((item as { name?: unknown }).name);
      }
    }
  };

  if (typeof m.cast === 'string') {
    m.cast.split(',').forEach(addName);
  } else {
    inspectArray(m.cast);
  }

  inspectArray(m.credits_cast);
  inspectArray(m.actors);

  if (Array.isArray(m.links)) {
    for (const link of m.links as Record<string, unknown>[]) {
      const cat = String(link?.category || '').toLowerCase();
      if (cat === 'cast' || cat === 'actor' || cat === 'actors') {
        addName(link.name);
      }
    }
  }

  const list = Array.from(seen);
  return list.length > 0 ? list : undefined;
}

function mapRawMetaToMediaItem(
  m: Record<string, unknown>,
  fallbackType: string,
  sourceName: string
): MediaItem {
  const id = String(m.id || m.imdb_id || '');
  const rawType = String(m.type || fallbackType);
  const genres = Array.isArray(m.genres)
    ? (m.genres as string[])
    : Array.isArray(m.genre)
      ? (m.genre as string[])
      : [];

  const isAnime =
    rawType === 'anime' ||
    (genres.includes('Animation') &&
      (m.country === 'Japan' || String(m.country || '').includes('Japan')));

  const resolvedType: MediaType = isAnime
    ? 'anime'
    : rawType === 'series'
      ? 'series'
      : 'movie';

  const imdbId = id.startsWith('tt') ? id : undefined;
  const moviedbId =
    typeof m.moviedb_id === 'number'
      ? m.moviedb_id
      : typeof m.moviedb_id === 'string' && /^\d+$/.test(m.moviedb_id)
        ? parseInt(m.moviedb_id, 10)
        : undefined;

  const rawPoster =
    (m.poster as string) ||
    (imdbId ? `https://images.metahub.space/poster/small/${imdbId}/img` : '');
  const poster = rawPoster;

  const rawBackground =
    (m.background as string) ||
    (imdbId ? `https://images.metahub.space/background/large/${imdbId}/img` : poster);
  const background = rawBackground.replace('/background/medium/', '/background/large/');

  const logo =
    (m.logo as string) ||
    (imdbId ? `https://images.metahub.space/logo/medium/${imdbId}/img` : undefined);

  const trailerStreams = m.trailerStreams as { ytId?: string }[] | undefined;
  const trailers = m.trailers as { source?: string; type?: string }[] | undefined;
  const trailerYouTubeId =
    trailerStreams?.[0]?.ytId || trailers?.[0]?.source || undefined;

  let seasons: Season[] | undefined;
  if (Array.isArray(m.videos) && m.videos.length > 0) {
    const seasonMap = new Map<number, Episode[]>();
    for (const v of m.videos as Record<string, unknown>[]) {
      const seasonNum = typeof v.season === 'number' ? v.season : 1;
      const epNum =
        typeof v.episode === 'number'
          ? v.episode
          : typeof v.number === 'number'
            ? v.number
            : 1;
      if (seasonNum === 0) continue;

      const epThumb =
        (v.thumbnail as string) ||
        (imdbId
          ? `https://episodes.metahub.space/${imdbId}/${seasonNum}/${epNum}/w780.jpg`
          : background);

      const episodeObj: Episode = {
        id: (v.id as string) || `${id}:${seasonNum}:${epNum}`,
        season: seasonNum,
        episode: epNum,
        title: (v.name as string) || (v.title as string) || `Episode ${epNum}`,
        released: v.firstAired
          ? String(v.firstAired).slice(0, 10)
          : v.released
            ? String(v.released).slice(0, 10)
            : undefined,
        overview: (v.overview as string) || (v.description as string) || undefined,
        thumbnail: epThumb,
        rating: v.rating ? String(v.rating) : undefined,
      };

      const existing = seasonMap.get(seasonNum) || [];
      existing.push(episodeObj);
      seasonMap.set(seasonNum, existing);
    }

    seasons = Array.from(seasonMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([seasonNumber, episodes]) => ({
        seasonNumber,
        episodes: episodes.sort((a, b) => a.episode - b.episode),
      }));
  }

  return {
    id,
    imdbId,
    moviedbId,
    title: String(m.name || m.title || 'Untitled'),
    type: resolvedType,
    year: parseYear(m.year || m.releaseInfo),
    releaseInfo: m.releaseInfo ? String(m.releaseInfo) : undefined,
    poster,
    background,
    logo,
    description: String(m.description || ''),
    genres,
    rating: m.imdbRating ? parseFloat(String(m.imdbRating)) : undefined,
    runtime: m.runtime ? String(m.runtime) : undefined,
    cast: parseCastList(m),
    director: parsePeopleList(m.director),
    writer: parsePeopleList(m.writer),
    status: m.status ? String(m.status) : undefined,
    country: m.country ? String(m.country) : undefined,
    awards: m.awards ? String(m.awards) : undefined,
    trailerYouTubeId,
    seasons,
    catalogSource: sourceName,
  };
}

function buildCatalogUrl(
  baseUrl: string,
  type: string,
  catalogId: string,
  options?: { genre?: string; search?: string; skip?: number }
): string {
  const extras: string[] = [];
  if (options?.genre && options.genre !== 'All') {
    extras.push(`genre=${encodeURIComponent(options.genre)}`);
  }
  if (options?.search && options.search.trim()) {
    extras.push(`search=${encodeURIComponent(options.search.trim())}`);
  }
  if (options?.skip && options.skip > 0) {
    extras.push(`skip=${options.skip}`);
  }
  const extraPath = extras.length > 0 ? `/${extras.join('&')}` : '';
  return `${baseUrl}/catalog/${encodeURIComponent(type)}/${encodeURIComponent(catalogId)}${extraPath}.json`;
}

async function fetchCatalogFromNetwork(
  url: string,
  cacheKey: string,
  type: string,
  options?: { genre?: string; search?: string; skip?: number; sourceName?: string }
): Promise<MediaItem[] | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.metas)) {
        const items = data.metas
          .filter((m: Record<string, unknown>) => m && (m.id || m.imdb_id))
          .map((m: Record<string, unknown>) =>
            mapRawMetaToMediaItem(m, type, options?.sourceName || 'Cinemeta')
          );

        if (items.length > 0) {
          memoryCatalogCache.set(cacheKey, { items, ts: Date.now() });
          if (!options?.skip && !options?.search) {
            setCachedCatalog(cacheKey, items);
          }
        }
        return items;
      }
    }
  } catch (err) {
    console.warn(`Catalog fetch warning for ${url}:`, err);
  }
  return null;
}

export async function fetchCatalogPage(
  baseUrl: string,
  type: string,
  catalogId: string,
  options?: { genre?: string; search?: string; skip?: number; sourceName?: string }
): Promise<MediaItem[]> {
  const url = buildCatalogUrl(baseUrl, type, catalogId, options);
  const cacheKey = url;

  // 1. Instant 0ms in-memory hit
  const mem = memoryCatalogCache.get(cacheKey);
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS && mem.items.length > 0) {
    return mem.items;
  }

  // 2. Stale-while-revalidate from IndexedDB (< 5ms)
  // Streaming Catalogs' older IndexedDB entries were capped at 40 items.
  // Always ask it for the current provider list instead of returning that partial cache.
  if (!options?.skip && !options?.search && options?.sourceName !== 'Streaming Catalogs') {
    const cached = await getCachedCatalog(cacheKey);
    if (cached && cached.length > 0) {
      memoryCatalogCache.set(cacheKey, { items: cached, ts: Date.now() });
      void fetchCatalogFromNetwork(url, cacheKey, type, options);
      return cached;
    }
  }

  // 3. Fast network fetch (3.5s max)
  const fresh = await fetchCatalogFromNetwork(url, cacheKey, type, options);
  if (fresh && fresh.length > 0) {
    return fresh;
  }

  // 4. Instant offline/timeout fallback
  if (!options?.skip && (!options?.sourceName || options.sourceName === 'Cinemeta')) {
    return FALLBACK_MEDIA.filter((item) => {
      if (
        type !== 'all' &&
        item.type !== type &&
        !(type === 'series' && item.type === 'anime')
      ) {
        return false;
      }
      if (
        options?.genre &&
        options.genre !== 'All' &&
        !item.genres.includes(options.genre)
      ) {
        return false;
      }
      if (options?.search) {
        const q = options.search.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }

  return [];
}

export async function fetchServiceCatalogs(addon: AddonManifest, serviceId: string): Promise<MediaItem[]> {
  const catalogs = (addon.catalogs || []).filter((catalog) => catalog.id === serviceId);
  const pages = await Promise.all(catalogs.map((catalog) => fetchCatalogPage(
    getBaseUrl(addon.transportUrl), catalog.type, catalog.id, { sourceName: addon.name }
  )));
  const unique = new Map<string, MediaItem>();
  pages.flat().forEach((item) => unique.set(item.id, item));
  return Array.from(unique.values());
}

export function getCatalogPageCachedSync(
  baseUrl: string,
  type: string,
  catalogId: string,
  options?: { genre?: string; search?: string; skip?: number }
): MediaItem[] | null {
  const url = buildCatalogUrl(baseUrl, type, catalogId, options);
  const mem = memoryCatalogCache.get(url);
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS && mem.items.length > 0) {
    return mem.items;
  }
  return null;
}

export async function fetchHomeSections(
  enabledAddons: AddonManifest[],
  onPartial?: (data: { featured: MediaItem[]; sections: CatalogSection[] }) => void
): Promise<{
  featured: MediaItem[];
  sections: CatalogSection[];
}> {
  const cacheKey = enabledAddons
    .filter((a) => a.enabled)
    .map((a) => `${a.id}:${a.transportUrl}`)
    .join('|');

  const hasStreamingCatalogAddon = enabledAddons.some(
    (addon) => addon.enabled && addon.id === 'pw.ers.netflix-catalog'
  );
  const cachedStreamingCatalogs = memoryHomeCache?.data.sections.some(
    (section) => section.addonName.toLowerCase().includes('streaming catalogs') && section.items.length > 0
  );
  if (
    memoryHomeCache &&
    memoryHomeCache.key === cacheKey &&
    Date.now() - memoryHomeCache.ts < CACHE_TTL_MS &&
    (!hasStreamingCatalogAddon || cachedStreamingCatalogs)
  ) {
    return memoryHomeCache.data;
  }

  const cinemetaAddon = enabledAddons.find(
    (a) => a.id === 'com.linvo.cinemeta' || a.transportUrl.includes('cinemeta')
  );
  const cinemetaBase = cinemetaAddon
    ? getBaseUrl(cinemetaAddon.transportUrl)
    : CINEMETA_URL;
  const cinemetaEnabled = cinemetaAddon ? cinemetaAddon.enabled : true;

  const customCatalogAddons = enabledAddons.filter(
    (a) =>
      a.enabled &&
      !a.isOfficial &&
      a.catalogs &&
      a.catalogs.length > 0
  );

  let trendingMovies: MediaItem[] = [];
  let popularSeries: MediaItem[] = [];
  let topRatedMovies: MediaItem[] = [];
  let animationSeries: MediaItem[] = [];
  let actionMovies: MediaItem[] = [];
  const customMap = new Map<
    string,
    { addon: AddonManifest; cat: AddonManifest['catalogs'][number]; base: string; items: MediaItem[] }
  >();

  const buildSnapshot = (): { featured: MediaItem[]; sections: CatalogSection[] } => {
    const sections: CatalogSection[] = [];
    const heroCandidates = [
      ...trendingMovies.slice(0, 4),
      ...popularSeries.slice(0, 3),
      ...animationSeries.slice(0, 2),
    ].filter((item) => (item.background || item.poster) && item.title);

    const featured =
      heroCandidates.length > 0 ? heroCandidates : FALLBACK_MEDIA.slice(0, 4);

    if (trendingMovies.length > 0) {
      sections.push({
        id: 'cinemeta-trending-movies',
        title: 'Popular Movies',
        type: 'movie',
        catalogId: 'top',
        addonName: 'Cinemeta',
        addonUrl: cinemetaBase,
        items: trendingMovies.slice(0, 24),
      });
    }

    if (popularSeries.length > 0) {
      sections.push({
        id: 'cinemeta-popular-series',
        title: 'Trending TV Shows',
        type: 'series',
        catalogId: 'top',
        addonName: 'Cinemeta',
        addonUrl: cinemetaBase,
        items: popularSeries.slice(0, 24),
      });
    }

    if (animationSeries.length > 0) {
      sections.push({
        id: 'cinemeta-anime-animation',
        title: 'Anime & Animation',
        type: 'anime',
        catalogId: 'top',
        addonName: 'Cinemeta',
        addonUrl: cinemetaBase,
        items: animationSeries.slice(0, 24),
      });
    }

    if (actionMovies.length > 0) {
      sections.push({
        id: 'cinemeta-action-movies',
        title: 'Action & Adventure',
        type: 'movie',
        catalogId: 'top',
        addonName: 'Cinemeta',
        addonUrl: cinemetaBase,
        items: actionMovies.slice(0, 24),
      });
    }

    if (topRatedMovies.length > 0) {
      sections.push({
        id: 'cinemeta-top-rated',
        title: 'Critically Acclaimed',
        type: 'movie',
        catalogId: 'imdbRating',
        addonName: 'Cinemeta',
        addonUrl: cinemetaBase,
        items: topRatedMovies.slice(0, 24),
      });
    }

    for (const { addon, cat, base, items } of customMap.values()) {
      if (items.length > 0) {
        sections.push({
          id: `${addon.id}-${cat.type}-${cat.id}`,
          title: `${cat.name} · ${addon.name}`,
          type: cat.type,
          catalogId: cat.id,
          addonName: addon.name,
          addonUrl: base,
          // Streaming Catalogs already returns its full catalog response here.
          // Keep every item so the service screens are not artificially capped at 24.
          items,
        });
      }
    }

    return { featured, sections };
  };

  let notifiedCore = false;
  const emitPartial = () => {
    if (!onPartial) return;
    if (trendingMovies.length > 0 || popularSeries.length > 0) {
      notifiedCore = true;
      onPartial(buildSnapshot());
    }
  };

  const tasks: Promise<void>[] = [];

  if (cinemetaEnabled) {
    tasks.push(
      fetchCatalogPage(cinemetaBase, 'movie', 'top', { sourceName: 'Cinemeta' }).then((items) => {
        trendingMovies = items;
        emitPartial();
      }),
      fetchCatalogPage(cinemetaBase, 'series', 'top', { sourceName: 'Cinemeta' }).then((items) => {
        popularSeries = items;
        emitPartial();
      }),
      fetchCatalogPage(cinemetaBase, 'series', 'top', {
        genre: 'Animation',
        sourceName: 'Cinemeta',
      }).then((items) => {
        animationSeries = items;
        if (notifiedCore) emitPartial();
      }),
      fetchCatalogPage(cinemetaBase, 'movie', 'top', {
        genre: 'Action',
        sourceName: 'Cinemeta',
      }).then((items) => {
        actionMovies = items;
        if (notifiedCore) emitPartial();
      }),
      fetchCatalogPage(cinemetaBase, 'movie', 'imdbRating', { sourceName: 'Cinemeta' }).then((items) => {
        topRatedMovies = items;
        if (notifiedCore) emitPartial();
      })
    );
  }

  for (const addon of customCatalogAddons) {
    const base = getBaseUrl(addon.transportUrl);
    const catalogsToLoad = addon.id === 'pw.ers.netflix-catalog'
      ? addon.catalogs
      : addon.catalogs.slice(0, 2);
    for (const cat of catalogsToLoad) {
      const key = `${addon.id}:${cat.type}:${cat.id}`;
      tasks.push(
        fetchCatalogPage(base, cat.type, cat.id, { sourceName: addon.name }).then((items) => {
          customMap.set(key, { addon, cat, base, items });
          if (notifiedCore) emitPartial();
        })
      );
    }
  }

  await Promise.all(tasks);

  const finalData = buildSnapshot();
  memoryHomeCache = { key: cacheKey, data: finalData, ts: Date.now() };
  return finalData;
}

export async function searchCatalogs(
  query: string,
  typeFilter: 'all' | 'movie' | 'series' | 'anime',
  enabledAddons: AddonManifest[]
): Promise<MediaItem[]> {
  const cinemetaAddon = enabledAddons.find(
    (a) => a.id === 'com.linvo.cinemeta' || a.transportUrl.includes('cinemeta')
  );
  const cinemetaBase = cinemetaAddon
    ? getBaseUrl(cinemetaAddon.transportUrl)
    : CINEMETA_URL;

  const queries: Promise<MediaItem[]>[] = [];

  if (typeFilter === 'all' || typeFilter === 'movie') {
    queries.push(
      fetchCatalogPage(cinemetaBase, 'movie', 'top', {
        search: query,
        sourceName: 'Cinemeta',
      })
    );
  }
  if (typeFilter === 'all' || typeFilter === 'series' || typeFilter === 'anime') {
    queries.push(
      fetchCatalogPage(cinemetaBase, 'series', 'top', {
        search: query,
        sourceName: 'Cinemeta',
      })
    );
  }

  for (const addon of enabledAddons) {
    if (!addon.enabled || addon.isOfficial) continue;
    const base = getBaseUrl(addon.transportUrl);
    for (const cat of addon.catalogs || []) {
      const supportsSearch =
        !cat.extraSupported || cat.extraSupported.includes('search');
      if (supportsSearch && (typeFilter === 'all' || cat.type === typeFilter)) {
        queries.push(
          fetchCatalogPage(base, cat.type, cat.id, {
            search: query,
            sourceName: addon.name,
          })
        );
      }
    }
  }

  const resultsNested = await Promise.all(queries);
  const merged = new Map<string, MediaItem>();

  for (const list of resultsNested) {
    for (const item of list) {
      if (
        typeFilter === 'anime' &&
        item.type !== 'anime' &&
        !item.genres.includes('Animation')
      ) {
        continue;
      }
      if (!merged.has(item.id)) {
        merged.set(item.id, item);
      }
    }
  }

  const normalizeSearchText = (value: string) => value
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];
  const queryTerms = normalizedQuery.split(/\s+/);

  return Array.from(merged.values()).filter((item) =>
    queryTerms.every((term) => normalizeSearchText(`${item.title} ${item.description || ''}`).includes(term))
  );
}

export async function fetchMetaDetails(
  id: string,
  type: string,
  enabledAddons?: AddonManifest[]
): Promise<MediaItem | null> {
  const queryType = type === 'anime' ? 'series' : type;
  const metaCacheKey = `${queryType}:${id}`;

  const mem = memoryMetaCache.get(metaCacheKey);
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS) {
    return mem.item;
  }

  const candidateUrls: { url: string; source: string }[] = [
    {
      url: `${CINEMETA_URL}/meta/${encodeURIComponent(queryType)}/${encodeURIComponent(id)}.json`,
      source: 'Cinemeta',
    },
  ];

  if (type === 'anime') {
    candidateUrls.push({
      url: `${CINEMETA_URL}/meta/movie/${encodeURIComponent(id)}.json`,
      source: 'Cinemeta',
    });
  }

  if (enabledAddons) {
    for (const addon of enabledAddons) {
      if (!addon.enabled || addon.isOfficial) continue;
      const hasMeta = addon.resources.some((r) =>
        typeof r === 'string' ? r === 'meta' : r.name === 'meta'
      );
      if (hasMeta && addon.types.includes(queryType)) {
        const base = getBaseUrl(addon.transportUrl);
        candidateUrls.push({
          url: `${base}/meta/${encodeURIComponent(queryType)}/${encodeURIComponent(id)}.json`,
          source: addon.name,
        });
      }
    }
  }

  const results = await Promise.all(
    candidateUrls.map(async (candidate) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(candidate.url, { signal: controller.signal });
        clearTimeout(timeout);

        if (res.ok) {
          const data = await res.json();
          if (data && data.meta) {
            return mapRawMetaToMediaItem(data.meta, queryType, candidate.source);
          }
        }
      } catch {
        // Ignore single candidate failure
      }
      return null;
    })
  );

  const resolved = results.find((r): r is MediaItem => r !== null);
  if (resolved) {
    memoryMetaCache.set(metaCacheKey, { item: resolved, ts: Date.now() });
    return resolved;
  }

  return FALLBACK_MEDIA.find((m) => m.id === id) || null;
}

export async function fetchRelatedMedia(item: MediaItem): Promise<MediaItem[]> {
  const queryType = item.type === 'anime' ? 'series' : item.type;
  const primaryGenre = item.genres[0] || 'Action';
  const items = await fetchCatalogPage(CINEMETA_URL, queryType, 'top', {
    genre: primaryGenre,
    sourceName: 'Cinemeta',
  });
  return items.filter((m) => m.id !== item.id).slice(0, 12);
}

const memoryRecoCache = new Map<
  string,
  { reason: string; items: MediaItem[]; ts: number }
>();

export async function fetchPersonalizedRecommendations(
  watchHistory: WatchHistoryItem[],
  searchHistory: SearchHistoryEntry[],
  library: LibraryEntry[],
  enabledAddons: AddonManifest[]
): Promise<{ reason: string; items: MediaItem[] } | null> {
  if (
    watchHistory.length === 0 &&
    searchHistory.length === 0 &&
    library.length === 0
  ) {
    return null;
  }

  const sig = [
    watchHistory.slice(0, 5).map((h) => h.mediaId).join(','),
    searchHistory.slice(0, 3).map((s) => s.query.toLowerCase()).join(','),
    library.slice(0, 8).map((l) => `${l.mediaId}:${l.favorite ? 'liked' : 'saved'}:${l.genres.join(',')}`).join(','),
  ].join('|');

  const cached = memoryRecoCache.get(sig);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { reason: cached.reason, items: cached.items };
  }

  const watchedIds = new Set(watchHistory.map((h) => h.mediaId));
  const genreWeights = new Map<string, number>();
  let movieWeight = 0;
  let seriesWeight = 0;

  // 1. Weigh recent watched items (fetch genres on-demand if missing)
  const recentWatches = watchHistory.slice(0, 5);
  const missingGenreWatches = recentWatches.filter(
    (h) => !h.genres || h.genres.length === 0
  );

  if (missingGenreWatches.length > 0) {
    await Promise.all(
      missingGenreWatches.slice(0, 2).map(async (h) => {
        const meta = await fetchMetaDetails(h.mediaId, h.mediaType, enabledAddons);
        if (meta?.genres?.length) {
          h.genres = meta.genres;
        }
      })
    );
  }

  recentWatches.forEach((h, idx) => {
    const recencyWeight = Math.max(1, 5 - idx);
    if (h.mediaType === 'movie') movieWeight += recencyWeight;
    else seriesWeight += recencyWeight;
    (h.genres || []).forEach((g) => {
      genreWeights.set(g, (genreWeights.get(g) || 0) + recencyWeight * 2);
    });
  });

  // 2. Weigh saved/favorite library entries
  library.slice(0, 8).forEach((entry) => {
    const boost = entry.favorite ? 2.5 : 1.2;
    if (entry.mediaType === 'movie') movieWeight += boost;
    else seriesWeight += boost;
    (entry.genres || []).forEach((g) => {
      genreWeights.set(g, (genreWeights.get(g) || 0) + boost);
    });
  });

  // 3. Query top recent searches in parallel
  const recentQueries = searchHistory.slice(0, 2).map((s) => s.query);
  const searchBuckets = await Promise.all(
    recentQueries.map((q) => searchCatalogs(q, 'all', enabledAddons))
  );

  // Also absorb top genres from top search hits
  searchBuckets.forEach((hits) => {
    hits.slice(0, 3).forEach((hit) => {
      (hit.genres || []).forEach((g) => {
        genreWeights.set(g, (genreWeights.get(g) || 0) + 1.5);
      });
    });
  });

  const topGenres = Array.from(genreWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g)
    .filter((g) => g && g !== 'All')
    .slice(0, 2);

  if (topGenres.length === 0) {
    topGenres.push('Action', 'Sci-Fi');
  }

  const primaryType = seriesWeight > movieWeight ? 'series' : 'movie';
  const secondaryType = primaryType === 'series' ? 'movie' : 'series';

  const genreBuckets = await Promise.all([
    fetchCatalogPage(CINEMETA_URL, primaryType, 'imdbRating', {
      genre: topGenres[0],
      sourceName: 'Cinemeta',
    }),
    fetchCatalogPage(CINEMETA_URL, secondaryType, 'top', {
      genre: topGenres[1] || topGenres[0],
      sourceName: 'Cinemeta',
    }),
  ]);

  const seen = new Set<string>();
  const combined: MediaItem[] = [];

  const pushCandidate = (m: MediaItem) => {
    if (!m || !m.id || watchedIds.has(m.id) || seen.has(m.id)) return;
    seen.add(m.id);
    combined.push(m);
  };

  // Interleave search-driven and watch/genre-driven recommendations
  const searchFlat = searchBuckets.flatMap((b) => b.slice(0, 6));
  const genreFlat = [
    ...(genreBuckets[0] || []).slice(0, 12),
    ...(genreBuckets[1] || []).slice(0, 10),
  ];

  const maxLen = Math.max(searchFlat.length, genreFlat.length);
  for (let i = 0; i < maxLen && combined.length < 24; i++) {
    if (searchFlat[i]) pushCandidate(searchFlat[i]);
    if (genreFlat[i]) pushCandidate(genreFlat[i]);
  }

  if (combined.length === 0) return null;

  let reason = 'Tailored to your taste';
  const hasFavorites = library.some((entry) => entry.favorite);
  if (hasFavorites && searchHistory.length > 0) {
    reason = 'Based on your searches & favorites';
  } else if (watchHistory.length > 0 && searchHistory.length > 0) {
    reason = 'Based on your watches & searches';
  } else if (hasFavorites) {
    reason = 'Inspired by what you liked';
  } else if (watchHistory.length > 0) {
    reason = `Because you watched ${watchHistory[0].title}`;
  } else if (searchHistory.length > 0) {
    reason = `Based on "${searchHistory[0].query}"`;
  } else if (library.length > 0) {
    reason = 'Inspired by your Library';
  }

  memoryRecoCache.set(sig, { reason, items: combined, ts: Date.now() });
  return { reason, items: combined };
}

function inferStreamType(
  url: string,
  title = '',
  hints?: { notWebReady?: boolean; filename?: string }
): 'HLS' | 'MP4' | 'WEBM' | null {
  const lower = url.toLowerCase();
  const titleLower = `${title} ${hints?.filename || ''}`.toLowerCase();
  if (lower.includes('.m3u8') || titleLower.includes('hls')) return 'HLS';
  if (lower.includes('.webm')) return 'WEBM';
  if (lower.includes('.mp4') || lower.includes('.m4v') || hints?.notWebReady) {
    return 'MP4';
  }
  return null;
}

function inferQuality(title = ''): string {
  const t = title.toUpperCase();
  if (t.includes('2160') || t.includes('4K') || t.includes('UHD')) return '4K';
  if (t.includes('1080')) return '1080p';
  if (t.includes('720')) return '720p';
  if (t.includes('480')) return '480p';
  return 'HD';
}

function parseTorrentMetadata(rawTitle: string): {
  seeders?: number;
  size?: string;
  cleanTitle: string;
} {
  const seedMatch = rawTitle.match(/👤\s*(\d+)/);
  const sizeMatch = rawTitle.match(/💾\s*([\d.]+\s*[GMK]B)/i);
  const lines = rawTitle.split('\n').filter(Boolean);
  const cleanTitle = lines[0]?.trim() || 'Stream';
  return {
    seeders: seedMatch ? parseInt(seedMatch[1], 10) : undefined,
    size: sizeMatch ? sizeMatch[1] : undefined,
    cleanTitle,
  };
}

export async function resolveStreams(
  item: MediaItem,
  enabledAddons: AddonManifest[],
  settings?: AppSettings,
  season?: number,
  episode?: number,
  onProgress?: (streams: StreamSource[]) => void,
  reload = false
): Promise<StreamSource[]> {
  const queryType = item.type === 'anime' ? 'series' : item.type;
  const imdbId = item.imdbId || (item.id.startsWith('tt') ? item.id : undefined);
  const targetId = imdbId || item.id;
  const isSeriesEpisode =
    queryType === 'series' && season !== undefined && episode !== undefined;
  const videoId = isSeriesEpisode ? `${targetId}:${season}:${episode}` : targetId;
  const addonSignature = enabledAddons
    .filter((addon) => addon.enabled)
    .map((addon) => `${addon.id}:${addon.transportUrl}`)
    .sort()
    .join('|');
  const streamCacheKey = `${queryType}:${videoId}:${addonSignature}:${settings?.streamingServerUrl || ''}:${settings?.debridProvider || 'none'}:${settings?.defaultQuality || '1080p'}:${settings?.audioLanguage || 'all'}`;

  if (reload) memoryStreamsCache.delete(streamCacheKey);
  const mem = memoryStreamsCache.get(streamCacheKey);
  if (!reload && mem && Date.now() - mem.ts < 120_000) {
    onProgress?.(mem.streams);
    return mem.streams;
  }

  const key = reload ? `${streamCacheKey}|retry` : streamCacheKey;
  const existing = activeStreamRequests.get(key);
  if (existing) {
    if (onProgress) {
      existing.listeners.add(onProgress);
      if (existing.partial.length) onProgress(existing.partial);
    }
    return existing.promise.finally(() => { if (onProgress) existing.listeners.delete(onProgress); });
  }
  const entry = {
    partial: [] as StreamSource[],
    listeners: new Set(onProgress ? [onProgress] : []),
    promise: Promise.resolve([] as StreamSource[]),
  };
  const publish = (partial: StreamSource[]) => {
    entry.partial = partial;
    for (const listener of entry.listeners) listener(partial);
  };
  entry.promise = collectStreams(enabledAddons, settings, queryType, videoId, publish, reload)
    .then((streams) => {
      if (streams.length && (reload || !activeStreamRequests.has(streamCacheKey + '|retry'))) {
        if (memoryStreamsCache.size >= 100) {
          const oldest = memoryStreamsCache.keys().next().value;
          if (oldest !== undefined) memoryStreamsCache.delete(oldest);
        }
        memoryStreamsCache.set(streamCacheKey, { streams, ts: Date.now() });
      }
      return streams;
    })
    .finally(() => { activeStreamRequests.delete(key); entry.listeners.clear(); });
  activeStreamRequests.set(key, entry);
  return entry.promise;
}

async function collectStreams(
  enabledAddons: AddonManifest[],
  settings: AppSettings | undefined,
  queryType: string,
  videoId: string,
  publish: (streams: StreamSource[]) => void,
  reload: boolean,
): Promise<StreamSource[]> {
  const directStreams: StreamSource[] = [];
  const serverBase =
    settings?.streamingServerUrl.trim().replace(/\/+$/, '') ||
    'http://127.0.0.1:11470';

  const streamAddons = enabledAddons.filter((addon) => addon.enabled && addon.resources.some((resource) => {
    if (typeof resource === 'string') {
      return resource === 'stream' && (!addon.types.length || addon.types.includes(queryType));
    }
    const types = resource.types ?? addon.types;
    return resource.name === 'stream' &&
      (!types.length || types.includes(queryType)) &&
      (!resource.idPrefixes || resource.idPrefixes.some((prefix) => videoId.startsWith(prefix)));
  }));

  const rankStreams = (streams: StreamSource[]) => {
    const preferred = settings?.defaultQuality || '1080p';
    const qualityRank = (quality: string) => {
      if (quality === '4K') return 4;
      if (quality === '1080p') return 3;
      if (quality === '720p') return 2;
      if (quality === '480p') return 1;
      return 0;
    };
    const seen = new Set<string>();
    const audio = settings?.audioLanguage;
    const matchesAudio = (stream: StreamSource) => {
      const text = `${stream.name} ${stream.title}`;
      if (audio === 'pt') return /portugu|dublado|\bPT(?:-BR|-PT)?\b/i.test(text);
      if (audio === 'en') return /english|\bENG\b/i.test(text);
      if (audio === 'es') return /spanish|español|castellano/i.test(text);
      return false;
    };
    const ranked = streams.filter((stream) => {
      const key = stream.infoHash ? `${stream.infoHash}:${stream.fileIdx ?? -1}` : stream.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    ranked.sort((a, b) => {
      const direct = Number(Boolean(a.infoHash)) - Number(Boolean(b.infoHash));
      if (direct) return direct;
      const language = Number(matchesAudio(b)) - Number(matchesAudio(a));
      if (language) return language;
      if (preferred === 'Auto') {
        const seedDiff = (b.seeders || 0) - (a.seeders || 0);
        if (seedDiff !== 0) return seedDiff;
        return qualityRank(b.quality) - qualityRank(a.quality);
      }
      const aPref = a.quality === preferred ? 1 : 0;
      const bPref = b.quality === preferred ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      return (b.seeders || 0) - (a.seeders || 0);
    });
    return [...ranked.filter((stream) => !stream.infoHash), ...ranked.filter((stream) => stream.infoHash).slice(0, 15)];
  };

  await Promise.all(
    streamAddons.map(async (addon) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const base = getBaseUrl(addon.transportUrl);
        const url = `${base}/stream/${encodeURIComponent(queryType)}/${encodeURIComponent(videoId)}.json`;
        const res = await fetch(url, { signal: controller.signal, cache: reload ? 'reload' : 'default' });

        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.streams)) {
          data.streams.forEach((s: Record<string, unknown>, idx: number) => {
            const rawTitle = String(s.title || s.name || `${addon.name} Stream`);
            const headerName = s.name ? String(s.name).replace(/\n/g, ' · ') : addon.name;
            const quality = inferQuality(`${headerName} ${rawTitle}`);
            const meta = parseTorrentMetadata(rawTitle);
            const streamSubtitles = Array.isArray(s.subtitles)
              ? (s.subtitles as Record<string, unknown>[])
                  .filter((sub) => typeof sub.url === 'string' && /^https?:\/\//i.test(String(sub.url)))
                  .map((sub, subIdx) => ({
                    id: String(sub.id || `${addon.id}-${idx}-${subIdx}`),
                    lang: String(sub.lang || 'en'),
                    url: String(sub.url),
                    label: String(sub.lang || 'Subtitle').toUpperCase(),
                  }))
              : undefined;

            if (typeof s.url === 'string' && /^https?:\/\//i.test(s.url)) {
              const behaviorHints = s.behaviorHints && typeof s.behaviorHints === 'object'
                ? s.behaviorHints as { notWebReady?: boolean; filename?: string }
                : undefined;
              // Some addons (including FenixFlix) return signed, extensionless MP4
              // URLs and mark them notWebReady. They are still playable by the
              // browser's native video element; dropping them here hid every source.
              const streamType = inferStreamType(s.url, rawTitle, behaviorHints);
              if (!streamType) return;
              directStreams.push({
                id: `${addon.id}-url-${idx}`,
                title: meta.cleanTitle,
                name: headerName,
                url: s.url,
                addonName: addon.name,
                quality,
                type: streamType,
                size: meta.size,
                seeders: meta.seeders,
                subtitles: streamSubtitles,
              });
            } else if (typeof s.infoHash === 'string' && s.infoHash.length > 10) {
              const infoHash = s.infoHash;
              // Stremio uses -1 when an addon does not specify a file index;
              // the streaming server then selects the largest media file.
              const fileIdx = typeof s.fileIdx === 'number' ? s.fileIdx : -1;

              directStreams.push({
                id: `${addon.id}-srv-${idx}`,
                title: meta.cleanTitle,
                name: headerName,
                url: `${serverBase}/${infoHash}/${fileIdx}`,
                addonName: addon.name,
                quality,
                type: 'MP4',
                size: meta.size,
                seeders: meta.seeders,
                infoHash,
                fileIdx,
                subtitles: streamSubtitles,
              });
            }
          });
        }
      } catch {
        // Stream addon failed
      } finally {
        clearTimeout(timeout);
        // Publish each provider's results immediately. Slow addons continue in
        // the background while the player can already start the first source.
        if (directStreams.length > 0) publish(rankStreams(directStreams));
      }
    })
  );

  // Rank all direct and torrent-backed sources for automatic playback.
  return rankStreams(directStreams);
}

export async function fetchSubtitles(
  id: string,
  type: string,
  enabledAddons: AddonManifest[],
  season?: number,
  episode?: number
): Promise<SubtitleTrack[]> {
  const queryType = type === 'anime' ? 'series' : type;
  const videoId =
    queryType === 'series' && season !== undefined && episode !== undefined
      ? `${id}:${season}:${episode}`
      : id;

  const subCacheKey = `${queryType}:${videoId}`;
  const mem = memorySubtitlesCache.get(subCacheKey);
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS) {
    return mem.tracks;
  }

  const subAddons = enabledAddons.filter((addon) => {
    if (!addon.enabled) return false;
    return addon.resources.some((r) =>
      typeof r === 'string' ? r === 'subtitles' : r.name === 'subtitles'
    );
  });

  const tracks: SubtitleTrack[] = [];

  await Promise.all(
    subAddons.map(async (addon) => {
      try {
        const base = getBaseUrl(addon.transportUrl);
        const url = `${base}/subtitles/${encodeURIComponent(queryType)}/${encodeURIComponent(videoId)}.json`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.subtitles)) {
          for (const sub of data.subtitles.slice(0, 14)) {
            if (typeof sub.url === 'string' && /^https?:\/\//i.test(sub.url)) {
              tracks.push({
                id: String(sub.id || `${addon.id}-${tracks.length}`),
                lang: String(sub.lang || sub.language || 'en'),
                url: sub.url,
                label: `${String(sub.lang || sub.language || 'Unknown').toUpperCase()} (${addon.name})`,
              });
            }
          }
        }
      } catch {
        // Subtitles failed
      }
    })
  );

  memorySubtitlesCache.set(subCacheKey, { tracks, ts: Date.now() });
  return tracks;
}

export async function parseAddonManifest(url: string): Promise<AddonManifest> {
  let targetUrl = url.trim();
  if (targetUrl.startsWith('stremio://')) {
    targetUrl = targetUrl.replace(/^stremio:\/\//i, 'https://');
  }
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }
  if (!targetUrl.endsWith('/manifest.json')) {
    targetUrl = targetUrl.replace(/\/+$/, '') + '/manifest.json';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  const res = await fetch(targetUrl, { signal: controller.signal });
  clearTimeout(timeout);

  if (!res.ok) {
    throw new Error(`Failed to fetch manifest (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (
    !data ||
    typeof data !== 'object' ||
    !data.id ||
    !data.name ||
    !Array.isArray(data.resources)
  ) {
    throw new Error('Invalid Stremio Addon manifest format.');
  }

  return {
    id: String(data.id),
    name: String(data.name),
    version: String(data.version || '1.0.0'),
    description: String(data.description || 'Stremio compatible addon.'),
    transportUrl: targetUrl,
    logo: typeof data.logo === 'string' ? data.logo : undefined,
    resources: data.resources,
    types: Array.isArray(data.types) ? data.types : ['movie', 'series'],
    catalogs: Array.isArray(data.catalogs) ? data.catalogs : [],
    enabled: true,
    isOfficial: false,
  };
}
