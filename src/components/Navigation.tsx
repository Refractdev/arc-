import React, { useEffect, useState } from 'react';
import { Home, Search, Bookmark, Settings, Clapperboard, Compass } from 'lucide-react';
import { ArcLogo } from './ArcLogo';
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
  DESKTOP_ITEMS[0], DESKTOP_ITEMS[3],
  { id: 'discover' as const, label: 'Search', icon: Search, fillable: false },
  DESKTOP_ITEMS[2],
];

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

      <header className="arc-mobile-header md:hidden">
        <button type="button" onClick={() => onTabChange('home')} aria-label="arc home" className="arc-mobile-brand">
          <ArcLogo size="md" showWordmark={false} /><span>arc</span>
        </button>
        <div className="arc-mobile-header-actions">
          {mobileViewport && installAction}
          <button type="button" className="arc-mobile-header-search" onClick={onSearch ?? (() => onTabChange('discover'))} aria-label={t(interfaceLanguage, 'Search')}>
            <Search />
          </button>
          <button type="button" onClick={onOpenSettings ?? (() => onTabChange('settings'))} aria-label={t(interfaceLanguage, 'Settings')}>
            <Settings />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav aria-label={t(interfaceLanguage, 'Bottom Navigation')} className="md:hidden arc-tab-bar">
        <div className="grid grid-cols-4 h-[58px] items-center px-1">
          {MOBILE_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                aria-label={t(interfaceLanguage, item.label)}
                aria-current={active ? 'page' : undefined}
                className="arc-tab-item"
                style={{
                  color: active
                    ? 'var(--color-text-primary)'
                    : 'var(--color-tab-inactive)',
                }}
              >
                <Icon
                  className="w-[26px] h-[26px] shrink-0"
                  fill={active && item.fillable ? 'currentColor' : 'none'}
                  strokeWidth={1.9}
                />
                <span
                  className="arc-tab-label"
                  style={{ fontWeight: active ? 600 : 500 }}
                >
                  {t(interfaceLanguage, item.label)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

