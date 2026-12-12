export type MediaType = 'movie' | 'series' | 'anime';

export interface Episode {
  id?: string;
  season: number;
  episode: number;
  title: string;
  released?: string;
  overview?: string;
  thumbnail?: string;
  rating?: string;
  streamUrl?: string;
}

export interface Season {
  seasonNumber: number;
  episodes: Episode[];
}

export interface MediaItem {
  id: string;
  imdbId?: string;
  moviedbId?: number;
  title: string;
  type: MediaType;
  year: number;
  releaseInfo?: string;
  poster: string;
  background: string;
  logo?: string;
  description: string;
  genres: string[];
  rating?: number;
  runtime?: string;
  cast?: string[];
  director?: string;
  writer?: string;
  status?: string;
  country?: string;
  awards?: string;
  trailerYouTubeId?: string;
  seasons?: Season[];
  catalogSource?: string;
  featured?: boolean;
}

export interface SubtitleTrack {
  id: string;
  lang: string;
  url: string;
  label: string;
}

export interface StreamSource {
  id: string;
  title: string;
  name?: string;
  url: string;
  addonName: string;
  quality: string;
  type: 'HLS' | 'MP4' | 'WEBM';
  size?: string;
  seeders?: number;
  language?: string;
  infoHash?: string;
  fileIdx?: number;
  subtitles?: SubtitleTrack[];
}

export interface AddonCatalogDef {
  type: string;
  id: string;
  name: string;
  genres?: string[];
  extraSupported?: string[];
}

export interface AddonManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  transportUrl: string;
  logo?: string;
  resources: (string | { name: string; types?: string[]; idPrefixes?: string[] })[];
  types: string[];
  catalogs: AddonCatalogDef[];
  enabled: boolean;
  isOfficial?: boolean;
}

export interface CatalogSection {
  id: string;
  title: string;
  type: string;
  catalogId: string;
  addonName: string;
  addonUrl: string;
  items: MediaItem[];
}

export interface WatchHistoryItem {
  mediaId: string;
  mediaType: MediaType;
  title: string;
  poster: string;
  background?: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  genres?: string[];
  currentTime: number;
  duration: number;
  progress: number; // 0 to 100
  updatedAt: number;
}

export interface SearchHistoryEntry {
  query: string;
  searchedAt: number;
}

export interface UniverseCollection {
  id: string;
  name: string;
  subtitle: string;
  backdropUrl: string;
  accentTint: string;
  items: MediaItem[];
}

export interface LibraryEntry {
  mediaId: string;
  mediaType: MediaType;
  title: string;
  poster: string;
  background?: string;
  year: number;
  genres: string[];
  rating?: number;
  savedAt: number;
  favorite: boolean;
}

export type DebridProvider = 'none' | 'realdebrid' | 'torbox' | 'alldebrid' | 'premiumize';

export interface AppSettings {
  interfaceLanguage: 'en' | 'pt';
  defaultQuality: '4K' | '1080p' | '720p' | 'Auto';
  autoPlayNext: boolean;
  subtitleSize: 'small' | 'medium' | 'large' | 'xlarge';
  subtitleStyle: 'default' | 'raised' | 'depressed' | 'outline';
  subtitleColor: 'white' | 'yellow';
  videoFit: 'contain' | 'cover';
  defaultPlaybackSpeed: number;
  audioLanguage: string;
  subtitleLanguage: string;
  torrentioLanguage: string;
  debridProvider: DebridProvider;
  debridApiKey: string;
  streamingServerUrl: string;
}
