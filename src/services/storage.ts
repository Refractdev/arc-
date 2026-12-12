import {
  WatchHistoryItem,
  LibraryEntry,
  AddonManifest,
  MediaItem,
  AppSettings,
  DebridProvider,
} from '../types';

const DB_NAME = 'ArcStreamingDB';
const DB_VERSION = 2;
const STORE_HISTORY = 'history';
const STORE_LIBRARY = 'library';
const STORE_ADDONS = 'addons';
const STORE_CACHE = 'catalogCache';
const STORE_SETTINGS = 'settings';

export const CINEMETA_URL = 'https://v3-cinemeta.strem.io';
export const COTONET_MANIFEST_URL = 'https://cotonetnet-cotonet.hf.space/manifest.json';
export const FENIXFLIX_MANIFEST_URL = 'https://fenixflix.fenixhub.online/qualities=4k,1080p,720p,sd%7Caudio=dublado,legendado%7Ccatalogs=populares_movie,populares_series,sazonal_movie,episodios_novos%7Cfallback=1/manifest.json';
export const FROSTSTREAM_MANIFEST_URL = 'https://froststream.cc/manifest.json';

export const DEFAULT_SETTINGS: AppSettings = {
  interfaceLanguage: 'en',
  defaultQuality: '1080p',
  autoPlayNext: true,
  subtitleSize: 'medium',
  subtitleStyle: 'default',
  subtitleColor: 'white',
  videoFit: 'contain',
  defaultPlaybackSpeed: 1,
  audioLanguage: 'all',
  subtitleLanguage: 'pt',
  torrentioLanguage: 'all',
  debridProvider: 'none',
  debridApiKey: '',
  streamingServerUrl: '',
};

export function buildTorrentioManifestUrl(
  language: string = 'all',
  debridProvider: DebridProvider = 'none',
  debridApiKey: string = ''
): string {
  const parts: string[] = [];
  if (language && language !== 'all') {
    parts.push(`language=${encodeURIComponent(language)}`);
  }
  const cleanKey = debridApiKey.trim();
  if (debridProvider !== 'none' && cleanKey) {
    parts.push(`${debridProvider}=${encodeURIComponent(cleanKey)}`);
  }
  const configSegment = parts.length > 0 ? `/${parts.join('|')}` : '';
  return `https://torrentio.strem.fun${configSegment}/manifest.json`;
}

export const DEFAULT_ADDONS: AddonManifest[] = [
  {
    id: 'com.linvo.cinemeta',
    name: 'Cinemeta',
    version: '3.0.14',
    description: 'Official Stremio catalog for movies, series, and anime metadata.',
    transportUrl: `${CINEMETA_URL}/manifest.json`,
    resources: ['catalog', 'meta'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'top', name: 'Popular Movies', extraSupported: ['genre', 'search', 'skip'] },
      { type: 'series', id: 'top', name: 'Popular Series', extraSupported: ['genre', 'search', 'skip'] },
      { type: 'movie', id: 'imdbRating', name: 'Top Rated Movies', extraSupported: ['genre', 'skip'] },
      { type: 'series', id: 'imdbRating', name: 'Top Rated Series', extraSupported: ['genre', 'skip'] },
    ],
    enabled: true,
    isOfficial: true,
  },
  {
    id: 'com.stremio.torrentio.addon',
    name: 'Torrentio',
    version: '0.0.15',
    description: 'Multi-language torrent stream provider with optional Debrid & language priority in Settings.',
    transportUrl: 'https://torrentio.strem.fun/manifest.json',
    resources: ['stream'],
    types: ['movie', 'series'],
    catalogs: [],
    enabled: true,
    isOfficial: false,
  },
  {
    id: 'org.cotonet.addon',
    name: 'Cotonet',
    version: '7.4.0',
    description: 'Filmes e séries em português de Portugal.',
    transportUrl: COTONET_MANIFEST_URL,
    resources: ['catalog', 'meta', 'stream'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'cotonet_recentes', name: 'Cotonet — Mais Recentes' },
      { type: 'movie', id: 'cotonet_todos', name: 'Cotonet — Todos', extraSupported: ['search', 'genre'] },
      { type: 'series', id: 'cotonet_series_recentes', name: 'Cotonet Séries — Mais Recentes' },
      { type: 'series', id: 'cotonet_series_todas', name: 'Cotonet Séries — Todas', extraSupported: ['search', 'genre'] },
    ],
    enabled: true,
  },
  {
    id: 'com.fenixflix',
    name: 'FenixFlix',
    version: '1.3.3',
    description: 'Filmes, séries, novelas, doramas e animes dublados e legendados em português.',
    transportUrl: FENIXFLIX_MANIFEST_URL,
    logo: 'https://files.catbox.moe/mtoh35.png',
    resources: ['stream', 'catalog', { name: 'meta', types: ['movie', 'series', 'anime'] }],
    types: ['movie', 'series', 'anime'],
    catalogs: [
      { type: 'movie', id: 'populares_fenix', name: 'Filmes Populares' },
      { type: 'series', id: 'populares_fenix', name: 'Séries Populares' },
      { type: 'movie', id: 'sazonal_fenix', name: 'Datas Especiais' },
      { type: 'series', id: 'episodios_novos', name: 'Novos Episódios' },
    ],
    enabled: true,
  },
  {
    id: 'org.mrzed0.streaming',
    name: 'MrZed0.com VidKing',
    version: '1.2.0',
    description: 'Catálogos e streams de filmes e séries.',
    transportUrl: 'https://stemio.mrzed0.com/manifest.json',
    resources: ['stream', 'catalog'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'vidking_popular_movies', name: 'VidKing: Popular Movies' },
      { type: 'series', id: 'vidking_top_tv', name: 'VidKing: Top Rated TV' },
    ],
    enabled: true,
    isOfficial: false,
  },
  {
    id: 'com.froststream',
    name: 'FrostStream',
    version: '2.4.0',
    description: 'Portuguese-language movie and series streams, with additional live TV catalogs.',
    transportUrl: FROSTSTREAM_MANIFEST_URL,
    logo: 'https://i.imgur.com/yuG0ZIU.jpeg',
    resources: ['catalog', 'meta', 'stream'],
    types: ['movie', 'series', 'tv'],
    catalogs: [],
    enabled: false,
  },
  {
    id: 'pw.ers.netflix-catalog',
    name: 'Streaming Catalogs',
    version: '1.1.1',
    description: 'Catálogos de filmes e séries de Netflix, Apple TV+, Prime Video, Disney+ e HBO Max.',
    transportUrl: 'https://7a82163c306e-stremio-netflix-catalog-addon.baby-beamup.club/manifest.json',
    resources: ['catalog'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'nfx', name: 'Netflix' },
      { type: 'series', id: 'nfx', name: 'Netflix' },
      { type: 'movie', id: 'atp', name: 'Apple TV+' },
      { type: 'series', id: 'atp', name: 'Apple TV+' },
      { type: 'movie', id: 'amp', name: 'Prime Video' },
      { type: 'series', id: 'amp', name: 'Prime Video' },
      { type: 'movie', id: 'dnp', name: 'Disney+' },
      { type: 'series', id: 'dnp', name: 'Disney+' },
      { type: 'movie', id: 'hbm', name: 'HBO Max' },
      { type: 'series', id: 'hbm', name: 'HBO Max' },
    ],
    enabled: true,
  },
  {
    id: 'org.stremio.opensubtitlesv3',
    name: 'OpenSubtitles v3',
    version: '1.0.0',
    description: 'Provides subtitles in multiple languages for movies and series.',
    transportUrl: 'https://opensubtitles-v3.strem.io/manifest.json',
    resources: ['subtitles'],
    types: ['movie', 'series'],
    catalogs: [],
    enabled: true,
    isOfficial: true,
  },
];

export async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'mediaId' });
      }
      if (!db.objectStoreNames.contains(STORE_LIBRARY)) {
        db.createObjectStore(STORE_LIBRARY, { keyPath: 'mediaId' });
      }
      if (!db.objectStoreNames.contains(STORE_ADDONS)) {
        db.createObjectStore(STORE_ADDONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };
  });
}

// Watch History
export async function getWatchHistory(): Promise<WatchHistoryItem[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_HISTORY, 'readonly');
      const store = transaction.objectStore(STORE_HISTORY);
      const request = store.getAll();
      request.onsuccess = () => {
        const items = request.result as WatchHistoryItem[];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error reading watch history:', e);
    return [];
  }
}

export async function saveWatchHistory(item: WatchHistoryItem): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_HISTORY, 'readwrite');
      const store = transaction.objectStore(STORE_HISTORY);
      const request = store.put({ ...item, updatedAt: Date.now() });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error saving watch history:', e);
  }
}

export async function removeWatchHistoryItem(mediaId: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_HISTORY, 'readwrite');
      const store = transaction.objectStore(STORE_HISTORY);
      const request = store.delete(mediaId);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error removing watch history:', e);
  }
}

// Library & Watchlist
export async function getLibrary(): Promise<LibraryEntry[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_LIBRARY, 'readonly');
      const store = transaction.objectStore(STORE_LIBRARY);
      const request = store.getAll();
      request.onsuccess = () => {
        const entries = request.result as LibraryEntry[];
        entries.sort((a, b) => b.savedAt - a.savedAt);
        resolve(entries);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error reading library:', e);
    return [];
  }
}

export async function saveLibraryEntry(entry: LibraryEntry): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_LIBRARY, 'readwrite');
      const store = transaction.objectStore(STORE_LIBRARY);
      const request = store.put(entry);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error saving library entry:', e);
  }
}

export async function removeLibraryEntry(mediaId: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_LIBRARY, 'readwrite');
      const store = transaction.objectStore(STORE_LIBRARY);
      const request = store.delete(mediaId);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error removing library entry:', e);
  }
}

// Addons
export async function getAddons(): Promise<AddonManifest[]> {
  try {
    const db = await openDB();
    return new Promise(async (resolve, reject) => {
      const transaction = db.transaction(STORE_ADDONS, 'readonly');
      const store = transaction.objectStore(STORE_ADDONS);
      const request = store.getAll();
      request.onsuccess = async () => {
        let addons = request.result as AddonManifest[];
        if (!addons || addons.length === 0) {
          for (const def of DEFAULT_ADDONS) {
            await saveAddon(def);
          }
          addons = DEFAULT_ADDONS;
        } else {
          // Migrate legacy forced-Portuguese Torrentio entry to configurable Torrentio
          const legacyPt = addons.find((a) => a.id === 'com.torrentio.portuguese');
          if (legacyPt) {
            await removeAddon('com.torrentio.portuguese');
            addons = addons.filter((a) => a.id !== 'com.torrentio.portuguese');
          }
          const hasTorrentio = addons.some((a) => a.id.includes('torrentio'));
          if (!hasTorrentio) {
            const torrentioDef = DEFAULT_ADDONS.find((a) => a.id.includes('torrentio'));
            if (torrentioDef) {
              await saveAddon(torrentioDef);
              addons.push(torrentioDef);
            }
          }
          const hasFenixFlix = addons.some((a) => a.id === 'com.fenixflix');
          if (!hasFenixFlix) {
            const fenixFlix = DEFAULT_ADDONS.find((a) => a.id === 'com.fenixflix');
            if (fenixFlix) {
              await saveAddon(fenixFlix);
              addons.push(fenixFlix);
            }
          }
          const hasVidKing = addons.some((a) => a.id === 'org.mrzed0.streaming');
          if (!hasVidKing) {
            const vidKing = DEFAULT_ADDONS.find((a) => a.id === 'org.mrzed0.streaming');
            if (vidKing) { await saveAddon(vidKing); addons.push(vidKing); }
          }
          const unauthenticatedFrost = addons.find((a) => a.id === 'com.froststream' && a.transportUrl === FROSTSTREAM_MANIFEST_URL && a.enabled);
          if (unauthenticatedFrost) {
            const disabled = { ...unauthenticatedFrost, enabled: false };
            await saveAddon(disabled);
            addons = addons.map((a) => a.id === disabled.id ? disabled : a);
          }
          const hasCotonet = addons.some((a) => a.id === 'org.cotonet.addon' || a.transportUrl.includes('cotonetnet-cotonet.hf.space'));
          if (!hasCotonet) {
            const cotonet = DEFAULT_ADDONS.find((a) => a.id === 'org.cotonet.addon');
            if (cotonet) { await saveAddon(cotonet); addons.push(cotonet); }
          }
          const hasFrostStream = addons.some((a) => a.id === 'com.froststream');
          if (!hasFrostStream) {
            const frostStream = DEFAULT_ADDONS.find((a) => a.id === 'com.froststream');
            if (frostStream) {
              await saveAddon(frostStream);
              addons.push(frostStream);
            }
          } else {
            const currentFrostStream = addons.find((a) => a.id === 'com.froststream');
            const currentManifestUrl = currentFrostStream?.transportUrl || '';
            if (currentFrostStream && currentManifestUrl.includes('cloutteam.com')) {
              const currentIndex = addons.findIndex((a) => a.id === 'com.froststream');
              const updatedFrostStream = {
                ...currentFrostStream,
                ...DEFAULT_ADDONS.find((a) => a.id === 'com.froststream'),
              };
              await saveAddon(updatedFrostStream);
              addons[currentIndex] = updatedFrostStream;
            }
          }
          const streamingCatalogDef = DEFAULT_ADDONS.find((a) => a.id === 'pw.ers.netflix-catalog');
          const currentStreamingCatalogs = addons.find((a) => a.id === 'pw.ers.netflix-catalog');
          if (streamingCatalogDef && !currentStreamingCatalogs) {
            await saveAddon(streamingCatalogDef);
            addons.push(streamingCatalogDef);
          } else if (streamingCatalogDef && currentStreamingCatalogs && currentStreamingCatalogs.catalogs.length === 0) {
            const updatedStreamingCatalogs = {
              ...currentStreamingCatalogs,
              name: streamingCatalogDef.name,
              version: streamingCatalogDef.version,
              description: streamingCatalogDef.description,
              resources: streamingCatalogDef.resources,
              types: streamingCatalogDef.types,
              catalogs: streamingCatalogDef.catalogs,
            };
            await saveAddon(updatedStreamingCatalogs);
            addons[addons.findIndex((a) => a.id === 'pw.ers.netflix-catalog')] = updatedStreamingCatalogs;
          }
        }
        resolve(addons);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error reading addons:', e);
    return DEFAULT_ADDONS;
  }
}

export async function saveAddon(addon: AddonManifest): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_ADDONS, 'readwrite');
      const store = transaction.objectStore(STORE_ADDONS);
      const request = store.put(addon);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error saving addon:', e);
  }
}

export async function removeAddon(id: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_ADDONS, 'readwrite');
      const store = transaction.objectStore(STORE_ADDONS);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Error removing addon:', e);
  }
}

// Settings
export async function getSettings(): Promise<AppSettings> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_SETTINGS, 'readonly');
      const store = transaction.objectStore(STORE_SETTINGS);
      const request = store.get('app_settings');
      request.onsuccess = () => {
        const res = request.result;
        resolve(res ? { ...DEFAULT_SETTINGS, ...res.settings } : DEFAULT_SETTINGS);
      };
      request.onerror = () => resolve(DEFAULT_SETTINGS);
    });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_SETTINGS, 'readwrite');
      const store = transaction.objectStore(STORE_SETTINGS);
      store.put({ key: 'app_settings', settings });
      resolve();
    });
  } catch {
    // Ignore
  }
}

// Catalog Cache
interface CachedCatalogRecord {
  key: string;
  items: MediaItem[];
  updatedAt: number;
}

interface CachedArtworkRecord {
  key: string;
  artworkUrl?: string;
  items?: MediaItem[];
  updatedAt: number;
}

const artworkCacheKey = (id: string, type: string, variant: 'poster' | 'backdrop') =>
  `artwork:${type}:${variant}:${id}`;

export async function getCachedArtwork(id: string, type: string, variant: 'poster' | 'backdrop'): Promise<string | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const request = db.transaction(STORE_CACHE, 'readonly').objectStore(STORE_CACHE).get(artworkCacheKey(id, type, variant));
      request.onsuccess = () => resolve((request.result as CachedArtworkRecord | undefined)?.artworkUrl || null);
      request.onerror = () => resolve(null);
    });
  } catch { return null; }
}

export async function setCachedArtwork(id: string, type: string, variant: 'poster' | 'backdrop', artworkUrl: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE_CACHE, 'readwrite');
      const store = transaction.objectStore(STORE_CACHE);
      const key = artworkCacheKey(id, type, variant);
      const request = store.get(key);
      request.onsuccess = () => {
        store.put({ ...(request.result || {}), key, artworkUrl, updatedAt: Date.now() });
        resolve();
      };
      request.onerror = () => resolve();
    });
  } catch { /* Artwork remains available from its live URL. */ }
}

export async function getCachedCatalog(key: string): Promise<MediaItem[] | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_CACHE, 'readonly');
      const store = transaction.objectStore(STORE_CACHE);
      const request = store.get(key);
      request.onsuccess = () => {
        const record = request.result as CachedCatalogRecord | undefined;
        resolve(record ? record.items : null);
      };
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedCatalog(key: string, items: MediaItem[]): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_CACHE, 'readwrite');
      const store = transaction.objectStore(STORE_CACHE);
      store.put({ key, items, updatedAt: Date.now() });
      resolve();
    });
  } catch {
    // Ignore
  }
}

export async function clearCatalogCache(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_CACHE, 'readwrite');
      const store = transaction.objectStore(STORE_CACHE);
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

// Search History (stored in settings store for instant access without DB migration)
export async function getSearchHistory(): Promise<
  import('../types').SearchHistoryEntry[]
> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(STORE_SETTINGS, 'readonly');
      const store = transaction.objectStore(STORE_SETTINGS);
      const request = store.get('search_history');
      request.onsuccess = () => {
        const entries = request.result?.entries;
        resolve(Array.isArray(entries) ? entries : []);
      };
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function recordSearchQuery(
  rawQuery: string
): Promise<import('../types').SearchHistoryEntry[]> {
  const clean = rawQuery.trim();
  if (clean.length < 2) return getSearchHistory();

  try {
    const existing = await getSearchHistory();
    const filtered = existing.filter(
      (entry) => entry.query.toLowerCase() !== clean.toLowerCase()
    );
    const updated = [{ query: clean, searchedAt: Date.now() }, ...filtered].slice(
      0,
      12
    );

    const db = await openDB();
    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE_SETTINGS, 'readwrite');
      const store = transaction.objectStore(STORE_SETTINGS);
      store.put({ key: 'search_history', entries: updated });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
    return updated;
  } catch {
    return [];
  }
}

export async function clearSearchHistory(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE_SETTINGS, 'readwrite');
      const store = transaction.objectStore(STORE_SETTINGS);
      store.put({ key: 'search_history', entries: [] });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

/** Versioned, portable backup. Credentials never leave this device. */
export async function exportArcBackup(): Promise<void> {
  const db = await openDB();
  const stores = [STORE_LIBRARY, STORE_HISTORY, STORE_ADDONS, STORE_SETTINGS];
  const tx = db.transaction(stores, 'readonly');
  const readAll = (store: string) => new Promise<any[]>((resolve, reject) => {
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const [library, history, addons, rows] = await Promise.all(stores.map(readAll));
  const current = { ...DEFAULT_SETTINGS, ...(rows.find(row => row.key === 'app_settings')?.settings ?? {}) };
  const settings = Object.fromEntries(Object.keys(DEFAULT_SETTINGS)
    .filter(key => key !== 'debridApiKey')
    .map(key => [key, current[key]]));
  try {
    const server = new URL(String(settings.streamingServerUrl));
    if (server.username || server.password || !['http:', 'https:'].includes(server.protocol)) settings.streamingServerUrl = '';
  } catch { settings.streamingServerUrl = ''; }
  const portableAddons = addons.map((addon: AddonManifest) => {
    let transportUrl = addon.transportUrl;
    try {
      const parsed = new URL(transportUrl);
      if (parsed.username || parsed.password || !['https:', 'http:'].includes(parsed.protocol)) return null;
      let decoded = transportUrl;
      try { decoded = decodeURIComponent(transportUrl); } catch { /* Treat malformed URLs conservatively. */ }
      const sensitive = /(?:realdebrid|torbox|alldebrid|premiumize|api_?key|token|password)=/i.test(decoded);
      if (sensitive) {
        if (parsed.hostname === 'torrentio.strem.fun') transportUrl = 'https://torrentio.strem.fun/manifest.json';
        else return null;
      }
    } catch { return null; }
    // A manifest may contain account-specific URLs in its metadata. Export only what import needs.
    return { transportUrl, enabled: addon.enabled };
  }).filter(Boolean);
  const payload = { format: 'arc-backup', version: 1, exportedAt: Date.now(), library, history, addons: portableAddons, settings };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'arc-backup.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
