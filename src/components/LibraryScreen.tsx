import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Bookmark, Compass, Play, Search, Settings as SettingsIcon, Trash2, X } from 'lucide-react';
import { LibraryEntry, MediaItem, WatchHistoryItem } from '../types';
import { MediaImage } from './MediaImage';
import type { InterfaceLanguage } from '../services/i18n';

interface LibraryScreenProps {
  interfaceLanguage: InterfaceLanguage;
  library: LibraryEntry[];
  watchHistory: WatchHistoryItem[];
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem, season?: number, episode?: number, initialTime?: number) => void;
  onRemoveLibrary: (mediaId: string) => void;
  onRemoveHistory: (mediaId: string) => void;
  onBrowseDiscover?: () => void;
  onOpenSettings?: () => void;
}

const mediaItemFromHistory = (item: WatchHistoryItem, saved?: LibraryEntry): MediaItem => ({
  id: item.mediaId,
  imdbId: item.mediaId.startsWith('tt') ? item.mediaId : undefined,
  title: item.title,
  type: item.mediaType,
  year: saved?.year ?? 0,
  poster: item.poster,
  background: item.background || item.poster,
  description: '',
  genres: item.genres || saved?.genres || [],
  rating: saved?.rating,
});

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  interfaceLanguage, library, watchHistory, onSelectItem, onPlayItem,
  onRemoveLibrary, onRemoveHistory, onBrowseDiscover, onOpenSettings,
}) => {
  const pt = interfaceLanguage === 'pt';
  const [activeType, setActiveType] = useState<'all' | 'movie' | 'series'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sortByTitle, setSortByTitle] = useState(false);
  const [activeSection, setActiveSection] = useState<'saved' | 'continue' | 'history'>('saved');
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return library
      .filter((entry) => activeType === 'all' || entry.mediaType === activeType)
      .filter((entry) => !normalized || entry.title.toLocaleLowerCase().includes(normalized))
      .sort((a, b) => sortByTitle ? a.title.localeCompare(b.title) : b.savedAt - a.savedAt);
  }, [activeType, library, query, sortByTitle]);
  const continuing = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return watchHistory
      .filter((entry) => entry.progress > 0 && entry.progress < 95)
      .filter((entry) => activeType === 'all' || entry.mediaType === activeType)
      .filter((entry) => !normalized || entry.title.toLocaleLowerCase().includes(normalized))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [activeType, query, watchHistory]);

  const empty = (title: string, message: string) => (
    <div className="arc-library-empty">
      <Bookmark aria-hidden="true" />
      <h3>{title}</h3><p>{message}</p>
      {onBrowseDiscover && <button type="button" className="arc-pill arc-pill-primary" onClick={onBrowseDiscover}><Compass aria-hidden="true" />{pt ? 'Descobrir títulos' : 'Discover Titles'}</button>}
    </div>
  );

  const openSaved = (entry: LibraryEntry) => onSelectItem({
    id: entry.mediaId,
    imdbId: entry.mediaId.startsWith('tt') ? entry.mediaId : undefined,
    title: entry.title, type: entry.mediaType, year: entry.year,
    poster: entry.poster, background: entry.background || entry.poster,
    description: '', genres: entry.genres || [], rating: entry.rating,
  });

  return (
    <main className="arc-library-screen arc-screen pt-safe px-4 md:px-8 max-w-[1600px] mx-auto" style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text-primary)' }}>
      <header className="arc-screen-heading pt-4 lg:pt-0 mb-5 arc-mylist-heading">
        <div><span className="arc-library-kicker">{pt ? 'A TUA COLEÇÃO' : 'YOUR COLLECTION'}</span><h1 className="type-large-title font-bold">{pt ? 'A minha lista' : 'My List'}</h1><p>{pt ? 'Guardados neste dispositivo' : 'Saved on this device'}</p></div>
        <div className="flex items-center gap-2">
          <button type="button" className="arc-library-tool" onClick={() => setSearchOpen((open) => !open)} aria-label={pt ? 'Pesquisar na biblioteca' : 'Search library'}><Search /></button>
          <button type="button" className={`arc-library-tool ${sortByTitle ? 'is-active' : ''}`} onClick={() => setSortByTitle((sort) => !sort)} aria-label={pt ? 'Alternar ordenação por título' : 'Toggle title sorting'}><ArrowUpDown /></button>
          <button type="button" onClick={onOpenSettings} aria-label={pt ? 'Definições' : 'Settings'} className="arc-settings-entry lg:hidden"><SettingsIcon /></button>
        </div>
      </header>
      {searchOpen && <label className="arc-library-search mb-4"><Search aria-hidden="true" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={pt ? 'Pesquisar na biblioteca' : 'Search your library'} /><button type="button" onClick={() => { setQuery(''); setSearchOpen(false); }} aria-label={pt ? 'Fechar pesquisa' : 'Close search'}><X /></button></label>}
      <div className="arc-mylist-tabs" role="tablist" aria-label={pt ? 'Secções da lista' : 'List sections'}>
        {([
          ['saved', pt ? 'Guardados' : 'Saved', filtered.length],
          ['continue', pt ? 'Continuar' : 'Continue', continuing.length],
          ['history', pt ? 'Histórico' : 'History', watchHistory.length],
        ] as const).map(([section, label, count]) => <button type="button" role="tab" aria-selected={activeSection === section} className={activeSection === section ? 'is-active' : ''} key={section} onClick={() => setActiveSection(section)}><span>{label}</span><small>{count}</small></button>)}
      </div>
      <div className="arc-library-segments mb-7" role="group" aria-label={pt ? 'Filtrar por tipo' : 'Filter by type'}>
        {(['all', 'movie', 'series'] as const).map((type) => <button type="button" key={type} aria-pressed={activeType === type} data-active={activeType === type} className="arc-segmented-btn arc-segmented-tab" onClick={() => setActiveType(type)}>{type === 'all' ? (pt ? 'Tudo' : 'All') : type === 'movie' ? (pt ? 'Filmes' : 'Movies') : (pt ? 'Séries' : 'TV Shows')}</button>)}
      </div>

      {activeSection === 'continue' && <section className="mb-8">
        <div className="arc-library-section-heading"><h2>{pt ? 'Continuar a ver' : 'Continue Watching'}</h2><span className="arc-count-badge">{continuing.length}</span></div>
        {continuing.length ? <div className="arc-library-continue-grid">
          {continuing.map((item) => <article className="arc-library-continue" key={item.mediaId}>
            <button type="button" className="arc-library-continue-art" aria-label={`${pt ? 'Retomar' : 'Resume'} ${item.title}`} onClick={() => onPlayItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)), item.season, item.episode, item.currentTime)}>
              <MediaImage src={item.background || item.poster} fallbackSrc={item.poster} mediaId={item.mediaId} mediaType={item.mediaType} variant="backdrop" alt={item.title} fallbackTitle={item.title} className="w-full h-full object-cover" />
              <Play className="arc-library-play" aria-hidden="true" />
              <span className="arc-library-progress"><i style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }} /></span>
            </button>
            <div className="arc-library-continue-copy"><strong>{item.title}</strong><span>{item.season && item.episode ? `S${item.season} · E${item.episode}` : (pt ? 'Continuar a ver' : 'Continue watching')}</span></div>
          </article>)}
        </div> : <p className="arc-muted-copy">{pt ? 'Os títulos que começares aparecem aqui.' : 'Titles you start watching will appear here.'}</p>}
      </section>}

      {activeSection === 'saved' && <section className="mb-8">
        <div className="arc-library-section-heading"><h2>{pt ? 'Guardados' : 'Saved'}</h2><span className="arc-count-badge">{filtered.length}</span></div>
        {filtered.length ? <div className="arc-library-poster-grid">
          {filtered.map((entry) => <article key={entry.mediaId} className="arc-library-poster-card">
            <button type="button" className="arc-library-poster" onClick={() => openSaved(entry)} aria-label={entry.title}><MediaImage src={entry.poster} fallbackSrc={entry.background} mediaId={entry.mediaId} mediaType={entry.mediaType} alt={entry.title} fallbackTitle={entry.title} className="w-full h-full object-cover" /></button>
            <div className="arc-library-poster-caption"><button type="button" onClick={() => openSaved(entry)}>{entry.title}</button><button type="button" onClick={() => onRemoveLibrary(entry.mediaId)} aria-label={`${pt ? 'Remover' : 'Remove'} ${entry.title}`} title={pt ? 'Remover da lista' : 'Remove from list'}><Trash2 /></button></div>
          </article>)}
        </div> : empty(pt ? 'A lista está vazia' : 'Your list is empty', pt ? 'Guarda filmes e séries para os encontrares aqui.' : 'Save movies and series to find them here.')}
      </section>}

      {activeSection === 'history' && <section className="arc-watch-history-section arc-mylist-history">
        <div className="arc-library-section-heading"><h2>{pt ? 'Vistos recentemente' : 'Recently watched'}</h2><span className="arc-count-badge">{watchHistory.length}</span></div>
        <div className="arc-watch-history-list">
          {watchHistory.length ? watchHistory.map((item) => <article key={`${item.mediaId}-${item.updatedAt}`} className="arc-watch-history-item">
            <button type="button" className="arc-history-thumb" onClick={() => onPlayItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)), item.season, item.episode, item.currentTime)} aria-label={`${pt ? 'Retomar' : 'Resume'} ${item.title}`}><MediaImage src={item.background || item.poster} fallbackSrc={item.poster} mediaId={item.mediaId} mediaType={item.mediaType} variant="backdrop" alt={item.title} fallbackTitle={item.title} className="w-full h-full object-cover" /><Play aria-hidden="true" /></button>
            <button type="button" className="arc-history-title" onClick={() => onSelectItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)))}><strong>{item.title}</strong><span>{item.season && item.episode ? `S${item.season} · E${item.episode}` : (pt ? 'Filme' : 'Movie')}</span></button>
            <button type="button" className="arc-history-remove" onClick={() => onRemoveHistory(item.mediaId)} aria-label={`${pt ? 'Remover' : 'Remove'} ${item.title}`}><Trash2 /></button>
          </article>) : <p className="arc-muted-copy">{pt ? 'Os títulos reproduzidos aparecem aqui.' : 'Titles you play appear here.'}</p>}
        </div>
      </section>}
      <div className="tab-bar-spacer" />
    </main>
  );
};
