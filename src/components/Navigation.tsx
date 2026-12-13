import React, { useEffect, useState } from 'react';
import { Home, Search, Bookmark, Settings, Clapperboard, Compass } from 'lucide-react';
import { ArcLogo } from './ArcLogo';
import { GlassIconButton } from './ArcControls';
import { t, type InterfaceLanguage } from '../services/i18n';

export type NavTab = 'home' | 'explore' | 'discover' | 'library' | 'cinema' | 'settings';

interface NavigationProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onSearch?: () => void;
  onOpenSettings?: () => void;
  interfaceLanguage: InterfaceLanguage;
  installAction?: React.ReactNode;
}

const DESKTOP_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{
    className?: string;
    fill?: string;
    strokeWidth?: number;
  }>;
  fillable?: boolean;
}[] = [
  { id: 'home', label: 'Home', icon: Home, fillable: true },
  { id: 'explore', label: 'Explore', icon: Compass, fillable: false },
  { id: 'library', label: 'My List', icon: Bookmark, fillable: true },
  { id: 'cinema', label: 'Cinema Room', icon: Clapperboard, fillable: false },
];

const MOBILE_ITEMS = [
  { id: 'home' as const, icon: 'home' as const },
  { id: 'cinema' as const, icon: 'cinema' as const },
  { id: 'discover' as const, icon: 'search' as const },
  { id: 'library' as const, icon: 'library' as const },
];

const MOBILE_LABELS: Record<InterfaceLanguage, Record<(typeof MOBILE_ITEMS)[number]['id'], string>> = {
  en: { home: 'Home', cinema: 'Cinema', discover: 'Search', library: 'List' },
  pt: { home: 'Início', cinema: 'Sala', discover: 'Pesquisar', library: 'Lista' },
};

const MobileTabIcon: React.FC<{ name: (typeof MOBILE_ITEMS)[number]['icon'] }> = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="arc-tab-svg">
    {name === 'home' && <path d="M12 3.2 20.2 10.4c.5.5.5 1.3 0 1.8l-1.1 1.1c-.5.5-1.3.5-1.8 0L14.5 10.8V20a1.2 1.2 0 0 1-1.2 1.2h-4.6A1.2 1.2 0 0 1 7.5 20v-9.2l-2.8 2.5c-.5.5-1.3.5-1.8 0l-1.1-1.1c-.5-.5-.5-1.3 0-1.8L12 3.2Z" fill="currentColor" />}
    {name === 'cinema' && <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 3v2h2V7H6Zm4 0v2h2V7h-2Zm4 0v2h2V7h-2Zm-8 4v2h2v-2H6Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Zm-8 4v2h2v-2H6Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Z" fill="currentColor" />}
    {name === 'search' && <path fillRule="evenodd" clipRule="evenodd" d="M10.5 3.5a7 7 0 1 0 4.24 12.56l4.35 4.35a1.35 1.35 0 1 0 1.91-1.91l-4.35-4.35A7 7 0 0 0 10.5 3.5Zm-4.2 7a4.2 4.2 0 1 1 8.4 0 4.2 4.2 0 0 1-8.4 0Z" fill="currentColor" />}
    {name === 'library' && <path d="M6.8 3.5h10.4a1.3 1.3 0 0 1 1.3 1.3v15.4l-6.5-3.8-6.5 3.8V4.8a1.3 1.3 0 0 1 1.3-1.3Z" fill="currentColor" />}
  </svg>
);

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  onTabChange,
  onSearch,
  onOpenSettings,
  interfaceLanguage,
  installAction,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setMobileViewport(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return (
    <>
      {/* Desktop Top Navigation Bar: overlays the hero, solidifies on scroll */}
      <header
        className={`hidden md:flex arc-desktop-header items-center justify-between gap-4 lg:gap-10${
          scrolled ? ' is-scrolled' : ''
        }`}
      >
        <div className="flex items-center gap-3 lg:gap-7 min-w-0">
          <button
            onClick={() => onTabChange('home')}
            className="min-h-[44px] flex items-center focus:outline-none rounded-[var(--radius-sm)]"
            aria-label="arc home"
          >
            <ArcLogo size="lg" />
          </button>

          <nav
            aria-label={t(interfaceLanguage, 'Primary Navigation')}
            className="arc-desktop-nav flex items-center"
          >
            {DESKTOP_ITEMS.map((item) => {
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`arc-desktop-nav-item${active ? ' is-active' : ''}`}
                  style={{
                    color: active ? 'var(--color-text-primary)' : 'rgba(255,255,255,0.72)',
                  }}
                >
                  {t(interfaceLanguage, item.label)}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!mobileViewport && installAction}
          <button
            type="button"
            onClick={onSearch ?? (() => onTabChange('discover'))}
            aria-label={t(interfaceLanguage, 'Search')}
            className="arc-desktop-icon-button"
            style={{ color: 'var(--color-text-primary)' }}
          >
            <Search className="w-[19px] h-[19px]" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings ?? (() => onTabChange('settings'))}
            aria-label={t(interfaceLanguage, 'Settings')}
            aria-current={currentTab === 'settings' ? 'page' : undefined}
            className={`arc-desktop-settings${currentTab === 'settings' ? ' is-active' : ''}`}
          >
            <Settings className="w-4 h-4 shrink-0" strokeWidth={1.9} />
            <span>{t(interfaceLanguage, 'Settings')}</span>
          </button>
        </div>
      </header>

      {currentTab === 'home' && (
        <div className="arc-mobile-hero-tools md:hidden">
          <GlassIconButton
            variant="settings"
            onClick={onOpenSettings ?? (() => onTabChange('settings'))}
            aria-label={t(interfaceLanguage, 'Settings')}
          />
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav aria-label={t(interfaceLanguage, 'Bottom Navigation')} className="md:hidden arc-tab-bar">
        <div className="arc-tab-bar-grid">
          {MOBILE_ITEMS.map((item) => {
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                aria-label={MOBILE_LABELS[interfaceLanguage][item.id]}
                aria-current={active ? 'page' : undefined}
                className="arc-tab-item"
              >
                <MobileTabIcon name={item.icon} />
                <span className="arc-tab-label">
                  {MOBILE_LABELS[interfaceLanguage][item.id]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

