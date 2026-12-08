import React from 'react';
import { Home, Compass, Bookmark, Settings2 } from 'lucide-react';
import { ArcLogo } from './ArcLogo';
import { PWAInstallButton } from './PWAInstallBanner';

export type NavTab = 'home' | 'discover' | 'library' | 'settings';

interface NavigationProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const NAV_ITEMS: {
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
  { id: 'discover', label: 'Discover', icon: Compass, fillable: true },
  { id: 'library', label: 'Library', icon: Bookmark, fillable: true },
  { id: 'settings', label: 'Settings', icon: Settings2, fillable: false },
];

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  onTabChange,
}) => {
  return (
    <>
      {/* Desktop Top Navigation Bar */}
      <header className="hidden md:flex arc-desktop-header px-8 items-center justify-between gap-8">
        <button
          onClick={() => onTabChange('home')}
          className="min-h-[44px] flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-[var(--radius-sm)]"
          aria-label="arc home"
        >
          <ArcLogo size="lg" />
        </button>

        <nav aria-label="Primary Navigation" className="flex items-center gap-8">
          {NAV_ITEMS.map((item) => {
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className="min-h-[44px] px-2 inline-flex items-center gap-2 type-subheadline whitespace-nowrap shrink-0 transition-colors"
                style={{
                  color: active
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                <span>{item.label}</span>
                {active && <span className="arc-tab-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav aria-label="Bottom Navigation" className="md:hidden arc-tab-bar">
        <div className="grid grid-cols-4 h-[54px] items-center px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className="arc-tab-item"
                style={{
                  color: active
                    ? 'var(--color-accent)'
                    : 'var(--color-tab-inactive)',
                }}
              >
                <Icon
                  className="w-[20px] h-[20px] shrink-0"
                  fill={active && item.fillable ? 'currentColor' : 'none'}
                  strokeWidth={1.9}
                />
                <span
                  className="arc-tab-label"
                  style={{ fontWeight: active ? 600 : 500 }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
