/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  MediaItem,
  LibraryEntry,
  WatchHistoryItem,
  AddonManifest,
  CatalogSection,
  AppSettings,
  SearchHistoryEntry,
  UniverseCollection,
} from './types';
import {
  getLibrary,
  saveLibraryEntry,
  removeLibraryEntry,
  getWatchHistory,
  saveWatchHistory,
  removeWatchHistoryItem,
  getSearchHistory,
  recordSearchQuery,
  getAddons,
  saveAddon,
  removeAddon,
  getSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  DEFAULT_ADDONS,
} from './services/storage';
import {
  fetchHomeSections,
  fetchPersonalizedRecommendations,
} from './services/addonService';
import { Navigation, NavTab } from './components/Navigation';
import { HomeScreen } from './components/HomeScreen';
import { DiscoverScreen } from './components/DiscoverScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { DetailsModal } from './components/DetailsModal';
import { UniverseModal } from './components/UniverseModal';
import { VideoPlayer } from './components/VideoPlayer';
import { OfflineIndicator } from './components/PWAInstallBanner';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('home');
  const [discoverType, setDiscoverType] = useState<
    'all' | 'movie' | 'series' | 'anime'
  >('all');

  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [selectedUniverse, setSelectedUniverse] =
    useState<UniverseCollection | null>(null);
  const [playingItem, setPlayingItem] = useState<{
    item: MediaItem;
    season?: number;
    episode?: number;
    initialTime?: number;
  } | null>(null);

  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [recommendations, setRecommendations] = useState<{
    reason: string;
    items: MediaItem[];
  } | null>(null);
  const [addons, setAddons] = useState<AddonManifest[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [featured, setFeatured] = useState<MediaItem[]>([]);
  const [homeSections, setHomeSections] = useState<CatalogSection[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'success' | 'error';
  } | null>(null);

  const showToast = (
    message: string,
    variant: 'success' | 'error' = 'success'
  ) => {
    setToast({ message, variant });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let isMounted = true;

    const applyHomeSnapshot = (snapshot: {
      featured: MediaItem[];
      sections: CatalogSection[];
    }) => {
      if (!isMounted) return;
      if (snapshot.featured.length > 0) setFeatured(snapshot.featured);
      if (snapshot.sections.length > 0) {
        setHomeSections(snapshot.sections);
        setLoadingHome(false);
      }
    };

    const init = async () => {
      try {
        // Kick off default home fetch at t=0ms in parallel with local IndexedDB reads
        const defaultHomePromise = fetchHomeSections(
          DEFAULT_ADDONS,
          applyHomeSnapshot
        );

        const [libData, histData, searchData, addonData, settingsData] =
          await Promise.all([
            getLibrary(),
            getWatchHistory(),
            getSearchHistory(),
            getAddons(),
            getSettings(),
          ]);
        if (!isMounted) return;
        setLibrary(libData);
        setWatchHistory(histData);
        setSearchHistory(searchData);
        setAddons(addonData);
        setSettings(settingsData);

        const defaultKey = DEFAULT_ADDONS.filter((a) => a.enabled)
          .map((a) => `${a.id}:${a.transportUrl}`)
          .join('|');
        const userKey = addonData
          .filter((a) => a.enabled)
          .map((a) => `${a.id}:${a.transportUrl}`)
          .join('|');

        const homeData =
          userKey === defaultKey
            ? await defaultHomePromise
            : await fetchHomeSections(addonData, applyHomeSnapshot);

        if (!isMounted) return;
        setFeatured(homeData.featured);
        setHomeSections(homeData.sections);
        setLoadingHome(false);
      } catch (e) {
        console.error('Error initializing arc:', e);
        if (isMounted) setLoadingHome(false);
      }
    };
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (
      watchHistory.length === 0 &&
      searchHistory.length === 0 &&
      library.length === 0
    ) {
      setRecommendations(null);
      return;
    }

    const activeAddons = addons.length > 0 ? addons : DEFAULT_ADDONS;
    fetchPersonalizedRecommendations(
      watchHistory,
      searchHistory,
      library,
      activeAddons
    )
      .then((res) => {
        if (isMounted) setRecommendations(res);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [watchHistory, searchHistory, library, addons]);

  const handleRecordSearch = async (query: string) => {
    const updated = await recordSearchQuery(query);
    if (updated.length > 0) {
      setSearchHistory(updated);
    }
  };

  const refreshHomeFromAddons = async (updatedAddons: AddonManifest[]) => {
    setLoadingHome(true);
    const homeData = await fetchHomeSections(updatedAddons, (snapshot) => {
      if (snapshot.featured.length > 0) setFeatured(snapshot.featured);
      if (snapshot.sections.length > 0) {
        setHomeSections(snapshot.sections);
        setLoadingHome(false);
      }
    });
    setFeatured(homeData.featured);
    setHomeSections(homeData.sections);
    setLoadingHome(false);
  };

  const isItemSaved = (id: string) => library.some((l) => l.mediaId === id);

  const handleToggleLibrary = async (item: MediaItem, favorite: boolean) => {
    const existing = library.find((l) => l.mediaId === item.id);
    if (existing && existing.favorite === favorite) {
      await removeLibraryEntry(item.id);
    } else {
      const entry: LibraryEntry = {
        mediaId: item.id,
        mediaType: item.type,
        title: item.title,
        poster: item.poster,
        background: item.background,
        year: item.year,
        genres: item.genres,
        rating: item.rating,
        savedAt: existing ? existing.savedAt : Date.now(),
        favorite,
      };
      await saveLibraryEntry(entry);
    }
    const updated = await getLibrary();
    setLibrary(updated);
  };

  const handleToggleLibraryQuick = async (item: MediaItem) => {
    const existing = library.find((l) => l.mediaId === item.id);
    if (existing) {
      await removeLibraryEntry(item.id);
    } else {
      const entry: LibraryEntry = {
        mediaId: item.id,
        mediaType: item.type,
        title: item.title,
        poster: item.poster,
        background: item.background,
        year: item.year,
        genres: item.genres,
        rating: item.rating,
        savedAt: Date.now(),
        favorite: false,
      };
      await saveLibraryEntry(entry);
    }
    const updated = await getLibrary();
    setLibrary(updated);
  };

  const handleRemoveLibrary = async (mediaId: string) => {
    await removeLibraryEntry(mediaId);
    const updated = await getLibrary();
    setLibrary(updated);
  };

  const handleRemoveHistory = async (mediaId: string) => {
    await removeWatchHistoryItem(mediaId);
    const updated = await getWatchHistory();
    setWatchHistory(updated);
  };

  const handleUpdateProgress = async (currentTime: number, duration: number) => {
    if (!playingItem || duration <= 0) return;
    const { item, season, episode } = playingItem;
    const progress = Math.min(100, Math.max(0, (currentTime / duration) * 100));

    const epObj =
      season && episode
        ? item.seasons
            ?.find((s) => s.seasonNumber === season)
            ?.episodes.find((e) => e.episode === episode)
        : undefined;

    const historyItem: WatchHistoryItem = {
      mediaId: item.id,
      mediaType: item.type,
      title: item.title,
      poster: item.poster,
      background: item.background,
      season,
      episode,
      episodeTitle:
        epObj?.title || (season && episode ? `Episode ${episode}` : undefined),
      genres: item.genres,
      currentTime,
      duration,
      progress,
      updatedAt: Date.now(),
    };

    await saveWatchHistory(historyItem);
    const updated = await getWatchHistory();
    setWatchHistory(updated);
  };

  const handleInstallAddon = async (manifest: AddonManifest) => {
    await saveAddon(manifest);
    const updated = await getAddons();
    setAddons(updated);
    await refreshHomeFromAddons(updated);
  };

  const handleToggleAddon = async (id: string, enabled: boolean) => {
    const target = addons.find((a) => a.id === id);
    if (target) {
      await saveAddon({ ...target, enabled });
      const updated = await getAddons();
      setAddons(updated);
      await refreshHomeFromAddons(updated);
    }
  };

  const handleRemoveAddon = async (id: string) => {
    await removeAddon(id);
    const updated = await getAddons();
    setAddons(updated);
    await refreshHomeFromAddons(updated);
  };

  const handleUpdateTorrentioUrl = async (manifestUrl: string) => {
    const torrentio = addons.find((a) => a.id.includes('torrentio'));
    if (torrentio) {
      await saveAddon({ ...torrentio, transportUrl: manifestUrl });
      const updated = await getAddons();
      setAddons(updated);
    }
  };

  const handleUpdateSettings = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    await saveSettings(newSettings);
  };

  const handleBrowseSection = (
    type: 'all' | 'movie' | 'series' | 'anime'
  ) => {
    setDiscoverType(type);
    setCurrentTab('discover');
  };

  const startPlayback = (
    item: MediaItem,
    season?: number,
    episode?: number,
    initialTime?: number
  ) => {
    const hist = watchHistory.find((h) => h.mediaId === item.id);
    const resolvedSeason = season ?? hist?.season;
    const resolvedEpisode = episode ?? hist?.episode;
    const resumeAt =
      initialTime ??
      (hist &&
      (!resolvedSeason ||
        (hist.season === resolvedSeason && hist.episode === resolvedEpisode))
        ? hist.currentTime
        : 0);
    setPlayingItem({
      item,
      season: resolvedSeason,
      episode: resolvedEpisode,
      initialTime: resumeAt,
    });
  };

  return (
    <div
      className="min-h-screen antialiased selection:bg-white selection:text-black"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      <Navigation
        currentTab={currentTab}
        onTabChange={(tab) => {
          if (tab === 'discover') setDiscoverType('all');
          setCurrentTab(tab);
        }}
      />

      <main>
        <div className={currentTab === 'home' ? 'block arc-tab-content' : 'hidden'}>
          <HomeScreen
            featured={featured}
            sections={homeSections}
            loading={loadingHome}
            onSelectItem={setSelectedItem}
            onPlayItem={(item, season, episode) =>
              startPlayback(item, season, episode)
            }
            watchHistory={watchHistory}
            recommendations={recommendations}
            onSelectUniverse={setSelectedUniverse}
            onToggleLibraryQuick={handleToggleLibraryQuick}
            isItemSaved={isItemSaved}
            onBrowseSection={handleBrowseSection}
            onOpenSettings={() => setCurrentTab('settings')}
            onRemoveHistory={handleRemoveHistory}
          />
        </div>

        <div className={currentTab === 'discover' ? 'block arc-tab-content' : 'hidden'}>
          <DiscoverScreen
            addons={addons}
            initialType={discoverType}
            onSelectItem={setSelectedItem}
            onPlayItem={(item) => startPlayback(item)}
            onRecordSearch={handleRecordSearch}
          />
        </div>

        {currentTab === 'library' && (
          <div className="arc-tab-content">
            <LibraryScreen
              library={library}
              watchHistory={watchHistory}
              onSelectItem={setSelectedItem}
              onPlayItem={(item, season, episode, initialTime) =>
                startPlayback(item, season, episode, initialTime)
              }
              onRemoveLibrary={handleRemoveLibrary}
              onRemoveHistory={handleRemoveHistory}
              onBrowseDiscover={() => setCurrentTab('discover')}
            />
          </div>
        )}

        {currentTab === 'settings' && (
          <div className="arc-tab-content">
            <SettingsScreen
              addons={addons}
              settings={settings}
              onInstallAddon={handleInstallAddon}
              onToggleAddon={handleToggleAddon}
              onRemoveAddon={handleRemoveAddon}
              onUpdateSettings={handleUpdateSettings}
              onUpdateTorrentioUrl={handleUpdateTorrentioUrl}
              onNotify={showToast}
            />
          </div>
        )}
      </main>

      {selectedUniverse && (
        <UniverseModal
          universe={selectedUniverse}
          onClose={() => setSelectedUniverse(null)}
          onSelectUniverse={setSelectedUniverse}
          onSelectItem={(item) => {
            setSelectedUniverse(null);
            setSelectedItem(item);
          }}
        />
      )}

      {selectedItem && (
        <DetailsModal
          item={selectedItem}
          addons={addons}
          watchHistory={watchHistory}
          onClose={() => setSelectedItem(null)}
          onSelectItem={setSelectedItem}
          onPlay={(item, season, episode) => {
            setSelectedItem(null);
            startPlayback(item, season, episode);
          }}
          libraryEntry={library.find((l) => l.mediaId === selectedItem.id)}
          onToggleLibrary={handleToggleLibrary}
        />
      )}

      {playingItem && (
        <VideoPlayer
          item={playingItem.item}
          addons={addons}
          settings={settings}
          season={playingItem.season}
          episode={playingItem.episode}
          initialTime={playingItem.initialTime}
          onClose={() => setPlayingItem(null)}
          onUpdateProgress={handleUpdateProgress}
          onEpisodeChange={(s, e) =>
            setPlayingItem((prev) =>
              prev ? { ...prev, season: s, episode: e, initialTime: 0 } : null
            )
          }
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 flex items-center gap-2 type-footnote font-medium whitespace-nowrap arc-toast-enter bottom-[calc(64px+var(--safe-bottom))] md:bottom-6"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            color:
              toast.variant === 'error'
                ? 'var(--color-error)'
                : 'var(--color-text-primary)',
            borderRadius: 'var(--radius-pill)',
            border: '0.5px solid var(--color-separator-strong)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor:
                toast.variant === 'error'
                  ? 'var(--color-error)'
                  : 'var(--color-success)',
            }}
          />
          <span>{toast.message}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
