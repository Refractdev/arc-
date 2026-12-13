/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { useCinemaRoomActions } from './components/CinemaRoomProvider';
import { t } from './services/i18n';

const HomeScreen = lazy(() => import('./components/HomeScreen').then((module) => ({ default: module.HomeScreen })));
const DiscoverScreen = lazy(() => import('./components/DiscoverScreen').then((module) => ({ default: module.DiscoverScreen })));
const BrowseScreen = lazy(() => import('./components/BrowseScreen').then((module) => ({ default: module.BrowseScreen })));
const LibraryScreen = lazy(() => import('./components/LibraryScreen').then((module) => ({ default: module.LibraryScreen })));
const SettingsScreen = lazy(() => import('./components/SettingsScreen').then((module) => ({ default: module.SettingsScreen })));
const DetailsModal = lazy(() => import('./components/DetailsModal').then((module) => ({ default: module.DetailsModal })));
const UniverseModal = lazy(() => import('./components/UniverseModal').then((module) => ({ default: module.UniverseModal })));
const VideoPlayer = lazy(() => import('./components/VideoPlayer').then((module) => ({ default: module.VideoPlayer })));
const CinemaRoomScreen = lazy(() => import('./components/CinemaRoomScreen').then((module) => ({ default: module.CinemaRoomScreen })));

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>(() =>
    new URLSearchParams(window.location.search).has('room') ? 'cinema' : 'home'
  );
  const [visitedTabs, setVisitedTabs] = useState<Set<NavTab>>(() => new Set([new URLSearchParams(window.location.search).has('room') ? 'cinema' : 'home']));
  const cinemaActions = useCinemaRoomActions();
  const [settingsReturnTab, setSettingsReturnTab] = useState<NavTab>('home');
  const tabScrollPositions = useRef<Record<NavTab, number>>({ home: 0, explore: 0, discover: 0, library: 0, cinema: 0, settings: 0 });
  const [exploreType, setExploreType] = useState<'all' | 'movie' | 'series'>('all');
  const [homeResetKey, setHomeResetKey] = useState(0);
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
  const [cinemaPlayerMode, setCinemaPlayerMode] = useState(false);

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
  const genreArtwork = useMemo(() => {
    const genres = ['Action', 'Adventure', 'Comedy', 'Drama', 'Sci-Fi', 'Horror', 'Thriller', 'Romance', 'Animation', 'Crime'];
    const items = [...featured, ...homeSections.flatMap((section) => section.items)];
    return Object.fromEntries(genres.map((genre) => {
      const aliases: Record<string, string[]> = {
        Action: ['action', 'action adventure'], Adventure: ['adventure', 'action adventure'],
        'Sci-Fi': ['sci fi', 'science fiction'], Animation: ['animation', 'animated'], Thriller: ['thriller', 'suspense'],
      };
      const expected = aliases[genre] || [genre.toLocaleLowerCase()];
      const match = items.find((item) => item.genres.some((itemGenre) => expected.includes(itemGenre.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())));
      return [genre, match];
    })) as Record<string, MediaItem | undefined>;
  }, [featured, homeSections]);
  const cinemaItems = useMemo(() => {
    const candidates = [...featured, ...homeSections.flatMap((section) => section.items)];
    return Array.from(new Map(candidates.map((item) => [`${item.type}:${item.id}`, item])).values());
  }, [featured, homeSections]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'success' | 'error';
  } | null>(null);
  const progressSaveRef = useRef(0);

  const switchTab = (tab: NavTab) => {
    setVisitedTabs((current) => current.has(tab) ? current : new Set(current).add(tab));
    if (tab === 'home') {
      tabScrollPositions.current.home = 0;
      setHomeResetKey((key) => key + 1);
    }
    if (tab === currentTab) {
      if (tab === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    tabScrollPositions.current[currentTab] = window.scrollY;
    if (tab === 'settings') setSettingsReturnTab(currentTab);
    setCurrentTab(tab);
    window.requestAnimationFrame(() => window.scrollTo(0, tabScrollPositions.current[tab] || 0));
  };

  useEffect(() => {
    document.documentElement.lang = settings.interfaceLanguage === 'pt' ? 'pt-PT' : 'en';
  }, [settings.interfaceLanguage]);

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

  // Desktop: a vertical wheel over a rail scrolls that rail sideways, like Netflix.
  // At either end the page keeps scrolling normally, so nothing gets trapped.
  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return;

    const handleWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null;
      const rail = target?.closest<HTMLElement>('.arc-rail');
      if (!rail) return;
      // Trackpads send pixel deltas. Leave those native so vertical gestures
      // keep scrolling the page and horizontal gestures keep moving the rail.
      if (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL) return;
      if (rail.scrollWidth <= rail.clientWidth + 4) return;

      const delta =
        Math.abs(event.deltaY) > Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      if (delta === 0) return;

      const atStart = rail.scrollLeft <= 0;
      const atEnd =
        rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      if ((delta < 0 && atStart) || (delta > 0 && atEnd)) return;

      event.preventDefault();
      rail.scrollLeft += delta;
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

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

  const handleToggleLibrary = async (item: MediaItem) => {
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

  const handleUpdateProgress = async (currentTime: number, duration: number, force = false) => {
    if (!playingItem || duration <= 0) return;
    // Persist progress at most every 10 seconds; timeupdate fires several times
    // per second and the player should not reload the full history on each tick.
    const now = Date.now();
    if (!force && now - progressSaveRef.current < 10_000 && currentTime < duration - 2) return;
    progressSaveRef.current = now;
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
    if (type === 'anime') {
      setDiscoverType(type);
      switchTab('discover');
      return;
    }
    setExploreType(type);
    switchTab('explore');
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
      className="min-h-[100dvh] antialiased selection:bg-white selection:text-black"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      <Navigation
        currentTab={currentTab}
        interfaceLanguage={settings.interfaceLanguage}
        installAction={<PWAInstallButton interfaceLanguage={settings.interfaceLanguage} />}
        onSearch={() => switchTab('discover')}
        onOpenSettings={() => switchTab('settings')}
        onTabChange={(tab) => {
          if (tab === 'discover') setDiscoverType('all');
          if (tab === 'explore') setExploreType('all');
          switchTab(tab);
        }}
      />

      <Suspense fallback={<div className="min-h-[45dvh]" aria-busy="true" aria-label={t(settings.interfaceLanguage, 'Loading...')} />}>
      <main>
        {visitedTabs.has('home') && <div className={currentTab === 'home' ? 'block arc-tab-content' : 'hidden'}>
          <HomeScreen
            interfaceLanguage={settings.interfaceLanguage}
            resetViewKey={homeResetKey}
            featured={featured}
            sections={homeSections}
            addons={addons.length > 0 ? addons : DEFAULT_ADDONS}
            loading={loadingHome}
            onSelectItem={setSelectedItem}
            onPlayItem={(item, season, episode) =>
              startPlayback(item, season, episode)
            }
            watchHistory={watchHistory}
            recommendations={recommendations}
            onSelectUniverse={setSelectedUniverse}
            onBrowseSection={handleBrowseSection}
            onRemoveHistory={handleRemoveHistory}
          />
        </div>}

        {visitedTabs.has('explore') && <div className={currentTab === 'explore' ? 'block arc-tab-content' : 'hidden'}>
          <BrowseScreen
            language={settings.interfaceLanguage}
            type={exploreType}
            onTypeChange={setExploreType}
            featured={featured}
            recommendations={recommendations?.items ?? []}
            sections={homeSections}
            history={watchHistory}
            library={library}
            onSelectItem={setSelectedItem}
            onPlayItem={(item, season, episode) => startPlayback(item, season, episode)}
            onToggleLibrary={handleToggleLibrary}
            onBrowseAll={(type) => {
              setDiscoverType(type);
              switchTab('discover');
            }}
          />
        </div>}

        {visitedTabs.has('discover') && <div className={currentTab === 'discover' ? 'block arc-tab-content' : 'hidden'}>
          <DiscoverScreen
            interfaceLanguage={settings.interfaceLanguage}
            addons={addons}
            genreArtwork={genreArtwork}
            initialType={discoverType}
            onSelectItem={setSelectedItem}
            onPlayItem={(item) => startPlayback(item)}
            onRecordSearch={handleRecordSearch}
            onOpenSettings={() => switchTab('settings')}
          />
        </div>}

        {visitedTabs.has('library') && <div className={currentTab === 'library' ? 'block arc-tab-content' : 'hidden'}>
            <LibraryScreen
              interfaceLanguage={settings.interfaceLanguage}
              library={library}
              watchHistory={watchHistory}
              onSelectItem={setSelectedItem}
              onPlayItem={(item, season, episode, initialTime) =>
                startPlayback(item, season, episode, initialTime)
              }
              onRemoveLibrary={handleRemoveLibrary}
              onRemoveHistory={handleRemoveHistory}
              onBrowseDiscover={() => switchTab('explore')}
              onOpenSettings={() => switchTab('settings')}
            />
        </div>}

        {visitedTabs.has('settings') && <div className={currentTab === 'settings' ? 'block arc-tab-content' : 'hidden'}>
            <SettingsScreen
              addons={addons}
              settings={settings}
              onInstallAddon={handleInstallAddon}
              onToggleAddon={handleToggleAddon}
              onRemoveAddon={handleRemoveAddon}
              onUpdateSettings={handleUpdateSettings}
              onUpdateTorrentioUrl={handleUpdateTorrentioUrl}
              onNotify={showToast}
              onBack={() => switchTab(settingsReturnTab)}
            />
        </div>}

        {visitedTabs.has('cinema') && <div className={currentTab === 'cinema' ? 'block arc-tab-content' : 'hidden'}>
          <CinemaRoomScreen
            language={settings.interfaceLanguage}
            items={cinemaItems}
            onPreparePlayer={(item, season, episode) => {
              setCinemaPlayerMode(true);
              startPlayback(item, season, episode, 0);
            }}
            onClosePlayer={() => {
              cinemaActions.setMediaReady(false);
              setPlayingItem(null);
              setCinemaPlayerMode(false);
            }}
          />
        </div>}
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
          interfaceLanguage={settings.interfaceLanguage}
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
          onWatchTogether={(item) => {
            setSelectedItem(null);
            switchTab('cinema');
          }}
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
          onClose={() => {
            progressSaveRef.current = 0;
            setPlayingItem(null);
            if (cinemaPlayerMode) cinemaActions.setMediaReady(false);
            setCinemaPlayerMode(false);
          }}
          onUpdateProgress={handleUpdateProgress}
          onEpisodeChange={(s, e) =>
            setPlayingItem((prev) =>
              prev ? { ...prev, season: s, episode: e, initialTime: 0 } : null
            )
          }
          cinemaEnabled={cinemaPlayerMode}
        />
      )}
      </Suspense>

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
