import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Star } from 'lucide-react';
import { MediaItem, UniverseCollection } from '../types';
import { UNIVERSES } from '../data/universes';
import { MediaImage } from './MediaImage';
import { lockBodyScroll, unlockBodyScroll } from '../services/scrollLock';

interface UniverseModalProps {
  universe: UniverseCollection;
  onClose: () => void;
  onSelectUniverse: (universe: UniverseCollection) => void;
  onSelectItem: (item: MediaItem) => void;
}

export const UniverseModal: React.FC<UniverseModalProps> = ({
  universe,
  onClose,
  onSelectUniverse,
  onSelectItem,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'series'>(
    'all'
  );

  useEffect(() => {
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, []);

  useEffect(() => {
    setTypeFilter('all');
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [universe.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const hasMovies = useMemo(
    () => universe.items.some((i) => i.type === 'movie' || i.type === 'anime'),
    [universe.items]
  );
  const hasSeries = useMemo(
    () => universe.items.some((i) => i.type === 'series'),
    [universe.items]
  );

  const filteredItems = useMemo(() => {
    if (typeFilter === 'all') return universe.items;
    if (typeFilter === 'series') {
      return universe.items.filter((i) => i.type === 'series');
    }
    return universe.items.filter((i) => i.type !== 'series');
  }, [universe.items, typeFilter]);

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain md:py-8 md:px-4"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        WebkitOverflowScrolling: 'touch',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${universe.name} Universe`}
    >
      {/* Mobile Floating Close Button */}
      <button
        onClick={onClose}
        className="md:hidden fixed right-3 z-50 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full backdrop-blur-xl arc-card-press"
        style={{
          top: 'max(var(--safe-top), 12px)',
          backgroundColor: 'var(--color-pill-secondary-bg)',
          color: 'var(--color-text-primary)',
          border: '0.5px solid var(--color-separator-strong)',
        }}
        aria-label="Close universe"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="arc-sheet-enter relative w-full max-w-4xl mx-auto min-h-screen md:min-h-0 flex flex-col md:overflow-hidden md:rounded-[var(--radius-xl)]"
        style={{
          backgroundColor: 'var(--color-bg)',
          color: 'var(--color-text-primary)',
          border: '0.5px solid var(--color-separator)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Desktop Close Button */}
        <button
          onClick={onClose}
          className="hidden md:flex absolute top-4 right-4 z-30 min-w-[44px] min-h-[44px] items-center justify-center rounded-full backdrop-blur-xl arc-card-press"
          style={{
            backgroundColor: 'var(--color-pill-secondary-bg)',
            color: 'var(--color-text-primary)',
            border: '0.5px solid var(--color-separator-strong)',
          }}
          aria-label="Close universe"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Hero Banner */}
        <div
          className="relative w-full overflow-hidden shrink-0"
          style={{
            height: '28vh',
            minHeight: '200px',
            maxHeight: '280px',
            backgroundColor: 'var(--color-surface-1)',
          }}
        >
          <MediaImage
            src={universe.backdropUrl}
            alt={universe.name}
            variant="backdrop"
            priority="high"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(135deg, ${universe.accentTint} 0%, rgba(0,0,0,0.55) 60%, #000 100%), linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, #000 100%)`,
            }}
          />

          <div
            className="absolute inset-x-0 bottom-0 pb-4 z-10"
            style={{
              paddingLeft: 'var(--space-5)',
              paddingRight: 'var(--space-5)',
            }}
          >
            <span
              className="type-caption2 uppercase tracking-wider font-semibold block mb-1"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Universe Collection · {universe.items.length} Titles
            </span>
            <h1
              className="type-large-title font-bold"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {universe.name}
            </h1>
            <p
              className="type-footnote mt-0.5"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {universe.subtitle}
            </p>
          </div>
        </div>

        {/* Switch Universes + Filter + Grid */}
        <div
          className="flex flex-col pt-3"
          style={{
            paddingLeft: 'var(--space-5)',
            paddingRight: 'var(--space-5)',
            paddingBottom: 'calc(var(--space-10) + var(--safe-bottom))',
            gap: 'var(--space-4)',
          }}
        >
          {/* Quick Universe Switcher */}
          <div className="flex overflow-x-auto no-scrollbar gap-2 -mx-5 px-5">
            {UNIVERSES.map((u) => {
              const active = u.id === universe.id;
              return (
                <button
                  key={u.id}
                  onClick={() => onSelectUniverse(u)}
                  className={`arc-pill arc-pill-compact ${
                    active ? 'arc-pill-primary' : 'arc-pill-secondary'
                  }`}
                >
                  {u.name}
                </button>
              );
            })}
          </div>

          {/* Optional Movies / Series Segmented Filter */}
          {hasMovies && hasSeries && (
            <div className="max-w-xs">
              <div className="arc-segmented grid-cols-3">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'movie', label: 'Movies' },
                    { id: 'series', label: 'Series' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    data-active={typeFilter === tab.id}
                    onClick={() => setTypeFilter(tab.id)}
                    className="arc-segmented-btn"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Soft Box Poster Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {filteredItems.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => onSelectItem(item)}
                className="text-left arc-card-press focus:outline-none"
              >
                <div
                  className="aspect-[2/3] overflow-hidden mb-1.5"
                  style={{
                    borderRadius: 'var(--radius-poster)',
                    backgroundColor: 'var(--color-surface-1)',
                    border: '0.5px solid var(--color-separator)',
                  }}
                >
                  <MediaImage
                    src={item.poster}
                    mediaId={item.id}
                    mediaType={item.type}
                    fallbackSrc={item.background}
                    alt={item.title}
                    fallbackTitle={item.title}
                    fallbackSubtitle={item.year > 0 ? String(item.year) : undefined}
                    priority={idx < 9 ? 'high' : 'auto'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3
                  className="type-caption font-medium truncate"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {item.title}
                </h3>
                <p
                  className="type-caption2 truncate tabular-nums flex items-center gap-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {item.year > 0 && <span>{item.year}</span>}
                  {item.rating && (
                    <>
                      <span>·</span>
                      <Star
                        className="w-2.5 h-2.5 inline"
                        style={{
                          color: 'var(--color-warning)',
                          fill: 'var(--color-warning)',
                        }}
                      />
                      <span>{item.rating.toFixed(1)}</span>
                    </>
                  )}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
