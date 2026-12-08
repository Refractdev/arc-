import React, { useEffect, useState } from 'react';
import {
  Play,
  Captions,
  Server,
  Puzzle,
  Plus,
  Trash2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Info,
  Download,
  Gauge,
  Globe,
  KeyRound,
  HardDrive,
  Maximize2,
  Palette,
  Type,
  Sparkles,
  Check,
  AlertCircle,
  Share,
  PlusSquare,
  X,
} from 'lucide-react';
import { AddonManifest, AppSettings, DebridProvider } from '../types';
import {
  clearMemoryCaches,
  parseAddonManifest,
} from '../services/addonService';
import {
  buildTorrentioManifestUrl,
  clearCatalogCache,
} from '../services/storage';
import { ArcLogo } from './ArcLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface SettingsScreenProps {
  addons: AddonManifest[];
  settings: AppSettings;
  onInstallAddon: (manifest: AddonManifest) => void;
  onToggleAddon: (id: string, enabled: boolean) => void;
  onRemoveAddon: (id: string) => void;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onUpdateTorrentioUrl: (manifestUrl: string) => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
}

const LANGUAGE_OPTIONS = [
  { id: 'all', label: 'All Languages' },
  { id: 'portuguese', label: 'Portuguese' },
  { id: 'english', label: 'English' },
  { id: 'spanish', label: 'Spanish' },
  { id: 'french', label: 'French' },
  { id: 'german', label: 'German' },
  { id: 'italian', label: 'Italian' },
];

const DEBRID_OPTIONS: { id: DebridProvider; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'realdebrid', label: 'Real-Debrid' },
  { id: 'torbox', label: 'TorBox' },
  { id: 'alldebrid', label: 'AllDebrid' },
  { id: 'premiumize', label: 'Premiumize' },
];

const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
  <h2
    className="type-footnote font-normal uppercase tracking-wide pt-2 pb-1.5 px-4"
    style={{ color: 'var(--color-text-secondary)' }}
  >
    {title}
  </h2>
);

const RowDivider: React.FC = () => (
  <div
    className="ml-[56px]"
    style={{
      height: '0.5px',
      backgroundColor: 'var(--color-separator-strong)',
    }}
  />
);

const IconBadge: React.FC<{
  bg: string;
  children: React.ReactNode;
}> = ({ bg, children }) => (
  <div
    className="w-7 h-7 flex items-center justify-center shrink-0"
    style={{
      backgroundColor: bg,
      borderRadius: 'var(--radius-xs)',
      color: 'var(--color-text-primary)',
    }}
  >
    {children}
  </div>
);

const IOSToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className="min-w-[44px] min-h-[44px] flex items-center justify-end focus:outline-none"
  >
    <span
      className="relative inline-block w-[51px] h-[31px] rounded-full transition-colors duration-200"
      style={{
        backgroundColor: checked
          ? 'var(--color-accent)'
          : 'var(--color-surface-3)',
      }}
    >
      <span
        className="absolute top-[2px] left-[2px] w-[27px] h-[27px] rounded-full transition-transform duration-200"
        style={{
          backgroundColor: 'var(--color-text-primary)',
          boxShadow: 'var(--shadow-sm)',
          transform: checked ? 'translateX(20px)' : 'translateX(0)',
        }}
      />
    </span>
  </button>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  addons,
  settings,
  onInstallAddon,
  onToggleAddon,
  onRemoveAddon,
  onUpdateSettings,
  onUpdateTorrentioUrl,
  onNotify,
}) => {
  // Addon installer
  const [manifestUrl, setManifestUrl] = useState('');
  const [installingAddon, setInstallingAddon] = useState(false);
  const [addonError, setAddonError] = useState<string | null>(null);
  const [expandedAddonId, setExpandedAddonId] = useState<string | null>(null);

  // Source credentials / URL inputs
  const [debridKey, setDebridKey] = useState(settings.debridApiKey || '');
  const [serverUrl, setServerUrl] = useState(settings.streamingServerUrl || '');
  const [sourceDirty, setSourceDirty] = useState(false);

  // App section states
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  // PWA install state
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(standalone);
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const notify = (msg: string, variant: 'success' | 'error' = 'success') => {
    onNotify?.(msg, variant);
  };

  const handleInstallAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manifestUrl.trim() || installingAddon) return;

    setInstallingAddon(true);
    setAddonError(null);

    try {
      const manifest = await parseAddonManifest(manifestUrl);
      onInstallAddon(manifest);
      setManifestUrl('');
      notify(`Installed ${manifest.name} v${manifest.version}`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to parse addon manifest URL.';
      setAddonError(msg);
      notify(msg, 'error');
    } finally {
      setInstallingAddon(false);
    }
  };

  const applyTorrentioConfig = (
    nextLanguage: string,
    nextProvider: DebridProvider,
    nextKey: string,
    nextServer: string
  ) => {
    const updated: AppSettings = {
      ...settings,
      torrentioLanguage: nextLanguage,
      debridProvider: nextProvider,
      debridApiKey: nextKey.trim(),
      streamingServerUrl: nextServer.trim(),
    };
    onUpdateSettings(updated);
    onUpdateTorrentioUrl(
      buildTorrentioManifestUrl(nextLanguage, nextProvider, nextKey)
    );
    setSourceDirty(false);
  };

  const handleSaveSourceInputs = (e: React.FormEvent) => {
    e.preventDefault();
    applyTorrentioConfig(
      settings.torrentioLanguage || 'all',
      settings.debridProvider || 'none',
      debridKey,
      serverUrl
    );
    notify('Source configuration saved');
  };

  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    clearMemoryCaches();
    await clearCatalogCache();
    setClearingCache(false);
    setCacheCleared(true);
    notify('Catalog cache cleared');
    setTimeout(() => setCacheCleared(false), 2500);
  };

  const handlePWAInstallAction = async () => {
    if (isStandalone) return;
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsStandalone(true);
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const getResourceNames = (addon: AddonManifest): string[] =>
    addon.resources.map((r) => (typeof r === 'string' ? r : r.name));

  return (
    <div
      className="pt-safe md:pt-8 px-4 md:px-8 max-w-3xl mx-auto min-h-screen"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pt-4 md:pt-0 mb-1">
        <h1 className="type-large-title font-bold">Settings</h1>
        <div className="md:hidden">
          <ArcLogo size="sm" showWordmark={false} />
        </div>
      </div>
      <p
        className="type-footnote mb-6"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        Playback, captions, stream engines, and installed addons.
      </p>

      <div className="space-y-6">
        {/* 1. PLAYBACK */}
        <section>
          <SectionHeader title="Playback" />
          <div
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            {/* Default Quality */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-accent)">
                  <Sparkles className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Default Quality</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Default Quality"
                  value={settings.defaultQuality}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      defaultQuality: e.target
                        .value as AppSettings['defaultQuality'],
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="4K">4K</option>
                  <option value="1080p">1080p</option>
                  <option value="720p">720p</option>
                  <option value="Auto">Auto</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Preferred Subtitle Language */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <Globe className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Subtitle Language</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Preferred Subtitle Language"
                  value={settings.audioLanguage}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      audioLanguage: e.target.value,
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="all">Manual</option>
                  <option value="en">English</option>
                  <option value="pt">Portuguese</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Auto-play Next */}
            <div className="min-h-[44px] px-4 py-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-success)">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </IconBadge>
                <span className="type-body truncate">Auto-play Next</span>
              </div>
              <IOSToggle
                checked={settings.autoPlayNext}
                onChange={(next) =>
                  onUpdateSettings({ ...settings, autoPlayNext: next })
                }
                label="Auto-play Next Episode"
              />
            </div>

            <RowDivider />

            {/* Default Playback Speed */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <Gauge className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Playback Speed</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Default Playback Speed"
                  value={String(settings.defaultPlaybackSpeed ?? 1)}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      defaultPlaybackSpeed: parseFloat(e.target.value),
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline tabular-nums focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="0.75">0.75x</option>
                  <option value="1">1x</option>
                  <option value="1.25">1.25x</option>
                  <option value="1.5">1.5x</option>
                  <option value="2">2x</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Default Video Fit */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <Maximize2 className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Aspect Fit</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Default Video Fit"
                  value={settings.videoFit}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      videoFit: e.target.value as AppSettings['videoFit'],
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline capitalize focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="contain">Contain</option>
                  <option value="cover">Cover</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. SUBTITLES */}
        <section>
          <SectionHeader title="Subtitles" />
          <div
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            {/* Subtitle Size */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-accent)">
                  <Type className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Size</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Subtitle Size"
                  value={settings.subtitleSize}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitleSize: e.target
                        .value as AppSettings['subtitleSize'],
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="small">S</option>
                  <option value="medium">M</option>
                  <option value="large">L</option>
                  <option value="xlarge">XL</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Subtitle Style */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <Captions className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Style</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Subtitle Style"
                  value={settings.subtitleStyle || 'default'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitleStyle: e.target
                        .value as AppSettings['subtitleStyle'],
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="default">Default</option>
                  <option value="raised">Raised</option>
                  <option value="depressed">Depressed</option>
                  <option value="outline">Outline</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Subtitle Color */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-warning)">
                  <Palette
                    className="w-4 h-4"
                    style={{ color: 'var(--color-bg)' }}
                  />
                </IconBadge>
                <span className="type-body truncate">Color</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Subtitle Color"
                  value={settings.subtitleColor}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitleColor: e.target
                        .value as AppSettings['subtitleColor'],
                    })
                  }
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <option value="white">White</option>
                  <option value="yellow">Yellow</option>
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. SOURCES & ADDONS */}
        <section>
          <SectionHeader title="Sources & Addons" />
          <form
            onSubmit={handleSaveSourceInputs}
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            {/* Torrentio Language Config */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-accent)">
                  <Globe className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Torrentio Language</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Torrentio Language"
                  value={settings.torrentioLanguage || 'all'}
                  onChange={(e) => {
                    applyTorrentioConfig(
                      e.target.value,
                      settings.debridProvider || 'none',
                      debridKey,
                      serverUrl
                    );
                    notify('Torrentio language updated');
                  }}
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            <RowDivider />

            {/* Debrid Service */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <Server className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Debrid Service</span>
              </div>
              <div className="relative flex items-center shrink-0">
                <select
                  aria-label="Debrid Service"
                  value={settings.debridProvider || 'none'}
                  onChange={(e) => {
                    const nextProvider = e.target.value as DebridProvider;
                    applyTorrentioConfig(
                      settings.torrentioLanguage || 'all',
                      nextProvider,
                      debridKey,
                      serverUrl
                    );
                    notify('Debrid provider updated');
                  }}
                  className="appearance-none bg-transparent pr-5 py-2 text-right type-subheadline focus:outline-none cursor-pointer"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {DEBRID_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronRight
                  className="w-4 h-4 pointer-events-none -ml-4"
                  style={{ color: 'var(--color-text-tertiary)' }}
                />
              </div>
            </div>

            {/* Debrid API Key */}
            {settings.debridProvider !== 'none' && (
              <>
                <RowDivider />
                <div className="min-h-[44px] px-4 py-2 flex items-center gap-3">
                  <IconBadge bg="var(--color-surface-3)">
                    <KeyRound className="w-4 h-4" />
                  </IconBadge>
                  <label
                    htmlFor="arc-debrid-key"
                    className="type-body shrink-0"
                  >
                    API Key
                  </label>
                  <input
                    id="arc-debrid-key"
                    type="password"
                    value={debridKey}
                    onChange={(e) => {
                      setDebridKey(e.target.value);
                      setSourceDirty(true);
                    }}
                    placeholder="Paste API token"
                    className="flex-1 min-w-0 min-h-[36px] bg-transparent text-right type-subheadline focus:outline-none"
                    style={{ color: 'var(--color-text-primary)' }}
                  />
                </div>
              </>
            )}

            <RowDivider />

            {/* Custom Stremio Streaming Server URL */}
            <div className="min-h-[44px] px-4 py-2 flex items-center gap-3">
              <IconBadge bg="var(--color-surface-3)">
                <HardDrive className="w-4 h-4" />
              </IconBadge>
              <label htmlFor="arc-server-url" className="type-body shrink-0">
                Stremio Server
              </label>
              <input
                id="arc-server-url"
                type="url"
                value={serverUrl}
                onChange={(e) => {
                  setServerUrl(e.target.value);
                  setSourceDirty(true);
                }}
                placeholder="http://127.0.0.1:11470"
                className="flex-1 min-w-0 min-h-[36px] bg-transparent text-right type-subheadline focus:outline-none"
                style={{ color: 'var(--color-text-primary)' }}
              />
            </div>

            {(sourceDirty ||
              debridKey.trim() !== (settings.debridApiKey || '') ||
              serverUrl.trim() !== (settings.streamingServerUrl || '')) && (
              <>
                <RowDivider />
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 flex items-center justify-center type-subheadline font-semibold transition-opacity active:opacity-70"
                  style={{ color: 'var(--color-accent)' }}
                >
                  Save Source Configuration
                </button>
              </>
            )}
          </form>
        </section>

        {/* 4. INSTALLED ADDONS */}
        <section>
          <SectionHeader title={`Installed Addons (${addons.length})`} />
          <div
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            {addons.map((addon, idx) => {
              const isExpanded = expandedAddonId === addon.id;
              const resourceNames = getResourceNames(addon);
              const isBuiltIn =
                addon.isOfficial || addon.id.includes('torrentio');

              return (
                <div key={addon.id}>
                  <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAddonId(isExpanded ? null : addon.id)
                      }
                      className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                    >
                      <IconBadge
                        bg={
                          addon.isOfficial
                            ? 'var(--color-accent)'
                            : 'var(--color-surface-3)'
                        }
                      >
                        <span className="type-footnote font-bold">
                          {addon.name.charAt(0).toUpperCase()}
                        </span>
                      </IconBadge>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="type-body truncate">
                            {addon.name}
                          </span>
                          <span
                            className="type-caption2 tabular-nums shrink-0"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            v{addon.version}
                          </span>
                        </div>
                        <p
                          className="type-caption truncate"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {resourceNames.join(' · ')}
                        </p>
                      </div>

                      {isExpanded ? (
                        <ChevronUp
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        />
                      ) : (
                        <ChevronDown
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        />
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <IOSToggle
                        checked={addon.enabled}
                        onChange={(next) => onToggleAddon(addon.id, next)}
                        label={`Enable ${addon.name}`}
                      />

                      {!isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveAddon(addon.id);
                            notify(`Removed ${addon.name}`);
                          }}
                          className="w-11 h-11 flex items-center justify-center rounded-full transition-colors"
                          style={{ color: 'var(--color-text-tertiary)' }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = 'var(--color-error)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color =
                              'var(--color-text-tertiary)';
                          }}
                          title="Remove Addon"
                          aria-label={`Remove ${addon.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div
                      className="pl-[56px] pr-4 pb-3 pt-1 space-y-1.5"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      <p className="type-caption leading-relaxed">
                        {addon.description}
                      </p>
                      <p className="type-caption2 break-all">
                        <span style={{ color: 'var(--color-text-tertiary)' }}>
                          Manifest:{' '}
                        </span>
                        {addon.transportUrl}
                      </p>
                      <p className="type-caption2 capitalize">
                        <span style={{ color: 'var(--color-text-tertiary)' }}>
                          Types:{' '}
                        </span>
                        {addon.types.join(', ')}
                      </p>
                    </div>
                  )}

                  {idx < addons.length - 1 && <RowDivider />}
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. ADD ADDON */}
        <section>
          <SectionHeader title="Add Addon" />
          <form
            onSubmit={handleInstallAddon}
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            <div className="min-h-[44px] px-4 py-2 flex items-center gap-3">
              <IconBadge bg="var(--color-accent)">
                <Puzzle className="w-4 h-4" />
              </IconBadge>
              <input
                type="url"
                value={manifestUrl}
                onChange={(e) => {
                  setManifestUrl(e.target.value);
                  if (addonError) setAddonError(null);
                }}
                placeholder="https://addon.strem.fun/manifest.json"
                aria-label="Stremio addon manifest URL"
                className="flex-1 min-w-0 min-h-[40px] bg-transparent type-subheadline focus:outline-none"
                style={{ color: 'var(--color-text-primary)' }}
              />
              <button
                type="submit"
                disabled={installingAddon || !manifestUrl.trim()}
                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 type-subheadline font-semibold disabled:opacity-40 shrink-0"
                style={{ color: 'var(--color-accent)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{installingAddon ? 'Adding' : 'Install'}</span>
              </button>
            </div>

            {addonError && (
              <>
                <RowDivider />
                <div
                  className="px-4 py-2.5 flex items-center gap-2 type-caption"
                  style={{ color: 'var(--color-error)' }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{addonError}</span>
                </div>
              </>
            )}
          </form>
        </section>

        {/* 6. APP */}
        <section>
          <SectionHeader title="App" />
          <div
            className="overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-md)',
              border: '0.5px solid var(--color-separator)',
            }}
          >
            {/* Clear Cache */}
            <button
              type="button"
              onClick={handleClearCache}
              disabled={clearingCache}
              className="w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-3 text-left transition-opacity active:opacity-70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-error)">
                  <Trash2 className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">Clear Cache</span>
              </div>
              <span
                className="type-subheadline flex items-center gap-1.5 shrink-0"
                style={{
                  color: cacheCleared
                    ? 'var(--color-success)'
                    : 'var(--color-text-secondary)',
                }}
              >
                {cacheCleared ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Cleared</span>
                  </>
                ) : clearingCache ? (
                  'Clearing...'
                ) : (
                  'Catalogs'
                )}
              </span>
            </button>

            <RowDivider />

            {/* PWA Install */}
            <button
              type="button"
              onClick={handlePWAInstallAction}
              disabled={isStandalone || (!deferredPrompt && !isIOS)}
              className="w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-3 text-left disabled:opacity-70 transition-opacity active:opacity-70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-accent)">
                  <Download className="w-4 h-4" />
                </IconBadge>
                <span className="type-body truncate">PWA Install</span>
              </div>
              <span
                className="type-subheadline flex items-center gap-1 shrink-0"
                style={{
                  color: isStandalone
                    ? 'var(--color-success)'
                    : deferredPrompt || isIOS
                      ? 'var(--color-accent)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {isStandalone
                  ? 'Installed'
                  : deferredPrompt || isIOS
                    ? 'Install App'
                    : 'Browser Ready'}
                {(deferredPrompt || isIOS) && !isStandalone && (
                  <ChevronRight className="w-4 h-4" />
                )}
              </span>
            </button>

            <RowDivider />

            {/* About arc */}
            <div>
              <button
                type="button"
                onClick={() => setShowAbout((prev) => !prev)}
                className="w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-3 text-left transition-opacity active:opacity-70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IconBadge bg="var(--color-surface-3)">
                    <Info className="w-4 h-4" />
                  </IconBadge>
                  <span className="type-body truncate">About arc</span>
                </div>
                {showAbout ? (
                  <ChevronUp
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  />
                ) : (
                  <ChevronDown
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  />
                )}
              </button>

              {showAbout && (
                <div
                  className="pl-[56px] pr-4 pb-3 pt-1 type-caption leading-relaxed"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  arc is an iOS-first personal streaming PWA. Your library, watch progress, and preferences stay locally on your device in IndexedDB, powered by declarative Stremio JSON addons.
                </div>
              )}
            </div>

            <RowDivider />

            {/* Version */}
            <div className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBadge bg="var(--color-surface-3)">
                  <span className="type-caption2 font-bold">v</span>
                </IconBadge>
                <span className="type-body truncate">Version</span>
              </div>
              <span
                className="type-subheadline tabular-nums shrink-0"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                1.0.0
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* iOS PWA Install Sheet */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4">
          <div
            className="w-full max-w-sm p-6 arc-sheet-enter"
            style={{
              backgroundColor: 'var(--color-surface-1)',
              borderRadius: 'var(--radius-lg)',
              border: '0.5px solid var(--color-separator-strong)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="type-title3 font-bold">Install arc on iPhone</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full"
                style={{ color: 'var(--color-text-secondary)' }}
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p
              className="type-subheadline mb-4"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Add arc to your Home Screen for edge-to-edge full-screen playback.
            </p>
            <div
              className="space-y-3 p-4 mb-5 type-subheadline"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <div className="flex items-center gap-3">
                <Share
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--color-accent)' }}
                />
                <span>1. Tap the Share icon in Safari.</span>
              </div>
              <div className="flex items-center gap-3">
                <PlusSquare
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--color-accent)' }}
                />
                <span>2. Choose Add to Home Screen.</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="arc-pill arc-pill-primary w-full"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="tab-bar-spacer" />
    </div>
  );
};
