import React, { useMemo, useState } from 'react';
import { Clock, Heart, Bookmark, Trash2, Play, Compass } from 'lucide-react';
import { MediaItem, LibraryEntry, WatchHistoryItem } from '../types';
import { MediaImage } from './MediaImage';
import { ArcLogo } from './ArcLogo';

interface LibraryScreenProps {
  library: LibraryEntry[];
  watchHistory: WatchHistoryItem[];
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (
    item: MediaItem,
    season?: number,
    episode?: number,
    initialTime?: number
  ) => void;
  onRemoveLibrary: (mediaId: string) => void;
  onRemoveHistory: (mediaId: string) => void;
  onBrowseDiscover?: () => void;
}

type DateBucket = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

function getDateBucket(timestamp: number): DateBucket {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  if (timestamp >= startOfToday) return 'Today';
  if (timestamp >= startOfYesterday) return 'Yesterday';
  if (timestamp >= startOfWeek) return 'This Week';
  return 'Earlier';
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  library,
  watchHistory,
  onSelectItem,
  onPlayItem,
  onRemoveLibrary,
  onRemoveHistory,
  onBrowseDiscover,
}) => {
  const [activeTab, setActiveTab] = useState<'saved' | 'favorites' | 'history'>(
    'saved'
  );

  const savedItems = library;
  const favoriteItems = useMemo(
    () => library.filter((entry) => entry.favorite),
    [library]
  );

  const groupedHistory = useMemo(() => {
    const order: DateBucket[] = ['Today', 'Yesterday', 'This Week', 'Earlier'];
    const map = new Map<DateBucket, WatchHistoryItem[]>();
    order.forEach((bucket) => map.set(bucket, []));

    for (const item of watchHistory) {
      const bucket = getDateBucket(item.updatedAt);
      map.get(bucket)?.push(item);
    }

    return order
      .map((bucket) => ({
        label: bucket,
        items: map.get(bucket) || [],
      }))
      .filter((group) => group.items.length > 0);
  }, [watchHistory]);

  const openFromLibrary = (entry: LibraryEntry) => {
    onSelectItem({
      id: entry.mediaId,
      imdbId: entry.mediaId.startsWith('tt') ? entry.mediaId : undefined,
      title: entry.title,
      type: entry.mediaType,
      year: entry.year,
      poster: entry.poster,
      background: entry.background || entry.poster,
      description: '',
      genres: entry.genres,
      rating: entry.rating,
    });
  };

  const renderEmptyState = (
    icon: React.ReactNode,
    title: string,
    message: string
  ) => (
    <div
      className="flex flex-col items-center justify-center text-center px-6 py-14"
      style={{
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-separator)',
        borderRadius: 'var(--radius-lg)',
      }}
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
        style={{
          backgroundColor: 'var(--color-surface-2)',
          color: 'var(--color-text-secondary)',
        }}
      >
        {icon}
      </div>
      <h2
        className="type-title3 font-semibold mb-1.5"
        style={{ color: 'var(--color-text-primary)' }}
      >
        {title}
      </h2>
      <p
        className="type-subheadline max-w-sm mb-6"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        {message}
      </p>
      {onBrowseDiscover && (
        <button
          onClick={onBrowseDiscover}
          className="arc-pill arc-pill-primary"
        >
          <Compass className="w-[18px] h-[18px]" />
          <span>Discover Titles</span>
        </button>
      )}
    </div>
  );

  const renderGrid = (
    items: LibraryEntry[],
    emptyIcon: React.ReactNode,
    emptyTitle: string,
    emptyMessage: string
  ) => {
    if (items.length === 0) {
      return renderEmptyState(emptyIcon, emptyTitle, emptyMessage);
    }

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {items.map((item) => (
          <div key={item.mediaId} className="group flex flex-col">
            <button
              onClick={() => openFromLibrary(item)}
              className="w-full text-left focus:outline-none arc-card-press"
            >
              <div
                className="aspect-[2/3] overflow-hidden mb-2"
                style={{
                  backgroundColor: 'var(--color-surface-1)',
                  borderRadius: 'var(--radius-poster)',
                  border: '1px solid var(--color-separator)',
                }}
              >
                <MediaImage
                  src={item.poster}
                  fallbackSrc={item.background}
                  alt={item.title}
                  fallbackTitle={item.title}
                  fallbackSubtitle={String(item.year)}
                  priority="high"
                  className="w-full h-full object-cover"
                />
              </div>
              <h3
                className="type-footnote font-semibold truncate"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {item.title}
              </h3>
            </button>

            <div className="flex items-center justify-between min-h-[44px] -mt-1">
              <span
                className="type-caption2 tabular-nums capitalize truncate"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {item.year} · {item.mediaType}
              </span>
              <button
                onClick={() => onRemoveLibrary(item.mediaId)}
                className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full transition-colors"
                style={{ color: 'var(--color-text-tertiary)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--color-error)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--color-text-tertiary)';
                }}
                title="Remove from Library"
                aria-label={`Remove ${item.title} from library`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      className="pt-safe md:pt-8 px-4 md:px-8 max-w-7xl mx-auto min-h-screen"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pt-4 md:pt-0 mb-5">
        <h1 className="type-large-title font-bold">Library</h1>
        <div className="md:hidden">
          <ArcLogo size="sm" showWordmark={false} />
        </div>
      </div>

      {/* iOS Segmented Control */}
      <div className="mb-6 max-w-md">
        <div
          className="arc-segmented grid-cols-3"
          role="tablist"
          aria-label="Library sections"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'saved'}
            data-active={activeTab === 'saved'}
            onClick={() => setActiveTab('saved')}
            className="arc-segmented-btn flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span>
              Saved{' '}
              <span className="tabular-nums opacity-75">
                ({savedItems.length})
              </span>
            </span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'favorites'}
            data-active={activeTab === 'favorites'}
            onClick={() => setActiveTab('favorites')}
            className="arc-segmented-btn flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Heart className="w-3.5 h-3.5 shrink-0" />
            <span>
              Favorites{' '}
              <span className="tabular-nums opacity-75">
                ({favoriteItems.length})
              </span>
            </span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'history'}
            data-active={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className="arc-segmented-btn flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              History{' '}
              <span className="tabular-nums opacity-75">
                ({watchHistory.length})
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Saved Tab */}
      {activeTab === 'saved' &&
        renderGrid(
          savedItems,
          <Bookmark className="w-6 h-6" />,
          'Nothing saved yet',
          'Open any movie or series and tap My List to keep it ready to watch here.'
        )}

      {/* Favorites Tab */}
      {activeTab === 'favorites' &&
        renderGrid(
          favoriteItems,
          <Heart className="w-6 h-6" />,
          'No favorites yet',
          'Tap the heart icon on any title page to spotlight your top picks here.'
        )}

      {/* History Tab */}
      {activeTab === 'history' &&
        (watchHistory.length === 0 ? (
          renderEmptyState(
            <Clock className="w-6 h-6" />,
            'No watch history yet',
            'Titles you stream will appear here with exact episode and resume progress.'
          )
        ) : (
          <div className="space-y-6">
            {groupedHistory.map((group) => (
              <section key={group.label}>
                <h2
                  className="type-footnote font-semibold uppercase tracking-wider mb-2.5 px-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {group.label}
                </h2>
                <div
                  className="overflow-hidden"
                  style={{
                    backgroundColor: 'var(--color-surface-1)',
                    borderRadius: 'var(--radius-md)',
                    border: '0.5px solid var(--color-separator)',
                  }}
                >
                  {group.items.map((item, idx) => {
                    const pct = Math.round(item.progress);
                    const episodeLabel =
                      item.season && item.episode
                        ? `S${item.season} · E${item.episode}${
                            item.episodeTitle ? ` · ${item.episodeTitle}` : ''
                          }`
                        : item.mediaType;

                    return (
                      <div key={item.mediaId}>
                        <div className="p-3 flex items-center gap-3.5 group">
                          <button
                            onClick={() =>
                              onPlayItem(
                                {
                                  id: item.mediaId,
                                  imdbId: item.mediaId.startsWith('tt')
                                    ? item.mediaId
                                    : undefined,
                                  title: item.title,
                                  type: item.mediaType,
                                  year: new Date().getFullYear(),
                                  poster: item.poster,
                                  background: item.background || item.poster,
                                  description: '',
                                  genres: [],
                                },
                                item.season,
                                item.episode,
                                item.currentTime
                              )
                            }
                            className="relative w-28 sm:w-32 aspect-video shrink-0 overflow-hidden arc-card-press"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderRadius: 'var(--radius-poster)',
                              border: '0.5px solid var(--color-separator)',
                            }}
                            aria-label={`Resume ${item.title}`}
                          >
                            <MediaImage
                              src={item.background || item.poster}
                              fallbackSrc={item.poster}
                              alt={item.title}
                              fallbackTitle={item.title}
                              priority="high"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Play className="w-5 h-5 text-white fill-white" />
                            </div>
                          </button>

                          <div className="flex-1 min-w-0">
                            <button
                              onClick={() =>
                                onSelectItem({
                                  id: item.mediaId,
                                  imdbId: item.mediaId.startsWith('tt')
                                    ? item.mediaId
                                    : undefined,
                                  title: item.title,
                                  type: item.mediaType,
                                  year: new Date().getFullYear(),
                                  poster: item.poster,
                                  background: item.background || item.poster,
                                  description: '',
                                  genres: [],
                                })
                              }
                              className="type-subheadline font-semibold truncate block w-full text-left"
                              style={{ color: 'var(--color-text-primary)' }}
                            >
                              {item.title}
                            </button>

                            <p
                              className="type-caption mt-0.5 truncate tabular-nums capitalize"
                              style={{ color: 'var(--color-text-secondary)' }}
                            >
                              {episodeLabel}
                            </p>

                            <div className="mt-2.5 flex items-center gap-2.5">
                              <div
                                className="flex-1 h-[3px] rounded-full overflow-hidden"
                                style={{
                                  backgroundColor: 'var(--color-surface-3)',
                                }}
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, item.progress))}%`,
                                    backgroundColor: 'var(--color-accent)',
                                  }}
                                />
                              </div>
                              <span
                                className="type-caption2 tabular-nums whitespace-nowrap"
                                style={{ color: 'var(--color-text-secondary)' }}
                              >
                                {pct}% watched
                              </span>
                            </div>
                          </div>

                          <button
                            onClick={() => onRemoveHistory(item.mediaId)}
                            className="w-11 h-11 flex items-center justify-center shrink-0 rounded-full transition-colors"
                            style={{ color: 'var(--color-text-tertiary)' }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = 'var(--color-error)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color =
                                'var(--color-text-tertiary)';
                            }}
                            title="Remove from history"
                            aria-label={`Remove ${item.title} from history`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {idx < group.items.length - 1 && (
                          <div
                            className="ml-[140px] sm:ml-[156px]"
                            style={{
                              height: '0.5px',
                              backgroundColor: 'var(--color-separator-strong)',
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ))}

      <div className="tab-bar-spacer" />
    </div>
  );
};
