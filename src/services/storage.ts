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

export const DEFAULT_SETTINGS: AppSettings = {
  defaultQuality: '1080p',
  autoPlayNext: true,
  subtitleSize: 'medium',
  subtitleStyle: 'default',
  subtitleColor: 'white',
  videoFit: 'contain',
  defaultPlaybackSpeed: 1,
  audioLanguage: 'all',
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
      store.put({ key, items: items.slice(0, 40), updatedAt: Date.now() });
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
