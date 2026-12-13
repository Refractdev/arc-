import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Bookmark, Compass, Play, Search, Trash2, X } from 'lucide-react';
import { LibraryEntry, MediaItem, WatchHistoryItem } from '../types';
import { MediaImage } from './MediaImage';
import { GlassIconButton, PrimaryButton } from './ArcControls';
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
const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  interfaceLanguage, library, watchHistory, onSelectItem, onPlayItem,
  onRemoveLibrary, onRemoveHistory, onBrowseDiscover, onOpenSettings,
}) => {
  const pt = interfaceLanguage === 'pt';
  const [activeType, setActiveType] = useState<'all' | 'movie' | 'series'>('all');
  const [query, setQuery] = useState('');
  const [sortByTitle, setSortByTitle] = useState(false);
  const [activeSection, setActiveSection] = useState<'saved' | 'continue' | 'history'>('saved');
  const [pendingRemoval, setPendingRemoval] = useState<{ mediaId: string; kind: 'saved' | 'history'; commit: () => void } | null>(null);
  const removalTimer = useRef<number | null>(null);
  const normalizedQuery = normalizeSearch(query.trim());
  const requestRemoval = (mediaId: string, kind: 'saved' | 'history', commit: () => void) => {
    if (removalTimer.current !== null) window.clearTimeout(removalTimer.current);
    if (pendingRemoval) pendingRemoval.commit();
    setPendingRemoval({ mediaId, kind, commit });
    removalTimer.current = window.setTimeout(() => {
      commit();
      setPendingRemoval(null);
      removalTimer.current = null;
    }, 5000);
  };
  const undoRemoval = () => {
    if (removalTimer.current !== null) window.clearTimeout(removalTimer.current);
    removalTimer.current = null;
    setPendingRemoval(null);
  };
  useEffect(() => () => {
    if (removalTimer.current !== null) window.clearTimeout(removalTimer.current);
  }, []);
  const filtered = useMemo(() => {
    return library
      .filter((entry) => !(pendingRemoval?.kind === 'saved' && pendingRemoval.mediaId === entry.mediaId))
      .filter((entry) => activeType === 'all' || entry.mediaType === activeType)
      .filter((entry) => !normalizedQuery || normalizeSearch(entry.title).includes(normalizedQuery))
      .sort((a, b) => sortByTitle ? a.title.localeCompare(b.title) : b.savedAt - a.savedAt);
  }, [activeType, library, normalizedQuery, pendingRemoval, sortByTitle]);
  const continuing = useMemo(() => {
    return watchHistory
      .filter((entry) => !(pendingRemoval?.kind === 'history' && pendingRemoval.mediaId === entry.mediaId))
      .filter((entry) => entry.progress > 0 && entry.progress < 95)
      .filter((entry) => !normalizedQuery || normalizeSearch(entry.title).includes(normalizedQuery))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [normalizedQuery, pendingRemoval, watchHistory]);
  const filteredHistory = useMemo(() => watchHistory
    .filter((entry) => !(pendingRemoval?.kind === 'history' && pendingRemoval.mediaId === entry.mediaId))
    .filter((entry) => !normalizedQuery || normalizeSearch(entry.title).includes(normalizedQuery))
    .sort((a, b) => b.updatedAt - a.updatedAt), [normalizedQuery, pendingRemoval, watchHistory]);

  const empty = (title: string, message: string) => (
    <div className="arc-library-empty">
      <Bookmark aria-hidden="true" />
      <h3>{title}</h3><p>{message}</p>
      {onBrowseDiscover && <PrimaryButton onClick={onBrowseDiscover}><Compass className="arc-ui-icon" aria-hidden="true" /><span>{pt ? 'Descobrir títulos' : 'Discover Titles'}</span></PrimaryButton>}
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
          {activeSection === 'saved' && <button type="button" className={`arc-library-sort ${sortByTitle ? 'is-active' : ''}`} onClick={() => setSortByTitle((sort) => !sort)} aria-label={pt ? `Ordenar por ${sortByTitle ? 'mais recentes' : 'título'}` : `Sort by ${sortByTitle ? 'recently added' : 'title'}`} aria-pressed={sortByTitle}><ArrowUpDown /><span>{sortByTitle ? (pt ? 'A–Z' : 'A–Z') : (pt ? 'Recentes' : 'Recent')}</span></button>}
          {onOpenSettings && (
            <GlassIconButton
              variant="settings"
              className="md:hidden"
              onClick={onOpenSettings}
              aria-label={pt ? 'Definições' : 'Settings'}
            />
          )}
        </div>
      </header>
      <div className="arc-mylist-tabs" role="tablist" aria-label={pt ? 'Secções da lista' : 'List sections'}>
        {([
          ['saved', pt ? 'Guardados' : 'Saved', library.length],
          ['continue', pt ? 'Continuar' : 'Continue', watchHistory.filter((item) => item.progress > 0 && item.progress < 95).length],
          ['history', pt ? 'Histórico' : 'History', watchHistory.length],
        ] as const).map(([section, label, count]) => <button type="button" role="tab" id={`mylist-tab-${section}`} aria-controls={`mylist-panel-${section}`} aria-selected={activeSection === section} className={activeSection === section ? 'is-active' : ''} key={section} onClick={() => setActiveSection(section)}><span>{label}</span><small>{count}</small></button>)}
      </div>
      <label className="arc-library-search mb-4"><Search aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={pt ? 'Pesquisar nesta secção' : 'Search this section'} aria-label={pt ? 'Pesquisar nesta secção' : 'Search this section'} />{query && <button type="button" onClick={() => setQuery('')} aria-label={pt ? 'Limpar pesquisa' : 'Clear search'}><X /></button>}</label>
      {activeSection === 'saved' && <div className="arc-library-segments mb-7" role="group" aria-label={pt ? 'Filtrar por tipo' : 'Filter by type'}>
        {(['all', 'movie', 'series'] as const).map((type) => <button type="button" key={type} aria-pressed={activeType === type} data-active={activeType === type} className="arc-segmented-btn arc-segmented-tab" onClick={() => setActiveType(type)}>{type === 'all' ? (pt ? 'Tudo' : 'All') : type === 'movie' ? (pt ? 'Filmes' : 'Movies') : (pt ? 'Séries' : 'TV Shows')}</button>)}
      </div>}

      <section hidden={activeSection !== 'continue'} className="mb-8" id="mylist-panel-continue" role="tabpanel" aria-labelledby="mylist-tab-continue" tabIndex={0}>
        <div className="arc-library-section-heading"><h2>{pt ? 'Continuar a ver' : 'Continue Watching'}</h2></div>
        {continuing.length ? <div className="arc-library-continue-grid">
          {continuing.map((item) => <article className="arc-library-continue" key={item.mediaId}>
            <button type="button" className="arc-library-continue-art" aria-label={`${pt ? 'Retomar' : 'Resume'} ${item.title}`} onClick={() => onPlayItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)), item.season, item.episode, item.currentTime)}>
              <MediaImage src={item.background || item.poster} fallbackSrc={item.poster} mediaId={item.mediaId} mediaType={item.mediaType} variant="backdrop" alt={item.title} fallbackTitle={item.title} className="w-full h-full object-cover" />
              <Play className="arc-library-play" aria-hidden="true" />
              <span className="arc-library-progress"><i style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }} /></span>
            </button>
            <div className="arc-library-continue-copy"><strong>{item.title}</strong><span>{item.season && item.episode ? `S${item.season} · E${item.episode}` : (pt ? 'Continuar a ver' : 'Continue watching')}</span></div>
          </article>)}
        </div> : query ? empty(pt ? 'Sem resultados' : 'No matches', pt ? 'Não encontrámos títulos com essa pesquisa.' : 'No titles match your search.') : empty(pt ? 'Nada para retomar' : 'Nothing to resume', pt ? 'Os títulos que começares aparecem aqui.' : 'Titles you start watching will appear here.')}
      </section>

      <section hidden={activeSection !== 'saved'} className="mb-8" id="mylist-panel-saved" role="tabpanel" aria-labelledby="mylist-tab-saved" tabIndex={0}>
        <div className="arc-library-section-heading"><h2>{pt ? 'Guardados' : 'Saved'}</h2></div>
        {filtered.length ? <div className="arc-library-poster-grid">
          {filtered.map((entry) => <article key={entry.mediaId} className="arc-library-poster-card">
            <button type="button" className="arc-library-poster" onClick={() => openSaved(entry)} aria-label={entry.title}><MediaImage src={entry.poster} fallbackSrc={entry.background} mediaId={entry.mediaId} mediaType={entry.mediaType} alt={entry.title} fallbackTitle={entry.title} className="w-full h-full object-cover" /></button>
            <div className="arc-library-poster-caption"><button type="button" onClick={() => openSaved(entry)}>{entry.title}</button><button type="button" onClick={() => requestRemoval(entry.mediaId, 'saved', () => onRemoveLibrary(entry.mediaId))} aria-label={`${pt ? 'Remover' : 'Remove'} ${entry.title}`} title={pt ? 'Remover da lista' : 'Remove from list'}><Trash2 /></button></div>
          </article>)}
        </div> : (library.length && (query || activeType !== 'all')) ? empty(pt ? 'Sem resultados' : 'No matches', pt ? 'Altera a pesquisa ou o filtro para ver títulos.' : 'Change the search or filter to see titles.') : empty(pt ? 'A lista está vazia' : 'Your list is empty', pt ? 'Guarda filmes e séries para os encontrares aqui.' : 'Save movies and series to find them here.')}
      </section>

      <section hidden={activeSection !== 'history'} className="arc-watch-history-section arc-mylist-history" id="mylist-panel-history" role="tabpanel" aria-labelledby="mylist-tab-history" tabIndex={0}>
        <div className="arc-library-section-heading"><h2>{pt ? 'Vistos recentemente' : 'Recently watched'}</h2></div>
        <div className="arc-watch-history-list">
          {filteredHistory.length ? filteredHistory.map((item) => <article key={`${item.mediaId}-${item.updatedAt}`} className="arc-watch-history-item">
            <button type="button" className="arc-history-thumb" onClick={() => onPlayItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)), item.season, item.episode, item.currentTime)} aria-label={`${pt ? 'Retomar' : 'Resume'} ${item.title}`}><MediaImage src={item.background || item.poster} fallbackSrc={item.poster} mediaId={item.mediaId} mediaType={item.mediaType} variant="backdrop" alt={item.title} fallbackTitle={item.title} className="w-full h-full object-cover" /><Play aria-hidden="true" /></button>
            <button type="button" className="arc-history-title" onClick={() => onSelectItem(mediaItemFromHistory(item, library.find((entry) => entry.mediaId === item.mediaId)))}><strong>{item.title}</strong><span>{item.season && item.episode ? `S${item.season} · E${item.episode}` : (pt ? 'Filme' : 'Movie')}</span></button>
            <button type="button" className="arc-history-remove" onClick={() => requestRemoval(item.mediaId, 'history', () => onRemoveHistory(item.mediaId))} aria-label={`${pt ? 'Remover' : 'Remove'} ${item.title}`}><Trash2 /></button>
          </article>) : query ? empty(pt ? 'Sem resultados' : 'No matches', pt ? 'Não encontrámos títulos com essa pesquisa.' : 'No titles match your search.') : empty(pt ? 'Sem histórico' : 'No history yet', pt ? 'Os títulos reproduzidos aparecem aqui.' : 'Titles you play appear here.')}
        </div>
      </section>
      {pendingRemoval && <div className="arc-library-undo" role="status"><span>{pt ? 'Título removido da lista' : 'Title removed from your list'}</span><button type="button" onClick={undoRemoval}>{pt ? 'Desfazer' : 'Undo'}</button></div>}
      <div className="tab-bar-spacer" />
    </main>
  );
};
