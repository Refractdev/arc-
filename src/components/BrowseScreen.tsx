import React, { useMemo, useState } from 'react';
import { Bookmark, Check, ChevronRight, Play } from 'lucide-react';
import type { CatalogSection, MediaItem, WatchHistoryItem, LibraryEntry, MediaType } from '../types';
import { MediaImage } from './MediaImage';
import type { InterfaceLanguage } from '../services/i18n';

interface BrowseScreenProps {
  language: InterfaceLanguage;
  type: 'all' | 'movie' | 'series';
  onTypeChange: (type: 'all' | 'movie' | 'series') => void;
  featured: MediaItem[];
  recommendations: MediaItem[];
  sections: CatalogSection[];
  history: WatchHistoryItem[];
  library: LibraryEntry[];
  onSelectItem: (item: MediaItem) => void;
  onPlayItem: (item: MediaItem, season?: number, episode?: number) => void;
  onToggleLibrary: (item: MediaItem) => void;
  onBrowseAll: (type: 'all' | 'movie' | 'series') => void;
}

const copy = {
  en: { all: 'Explore', movie: 'Movies', series: 'Series', featured: 'FEATURED', featuredFilm: 'FEATURED FILM', featuredSeries: 'FEATURED SERIES', watch: 'Play', info: 'More info', continue: 'Continue watching', browse: 'Browse catalog', saved: 'In My List', save: 'Add to My List', empty: 'No titles in this section yet.', filters: ['All', 'Movies', 'Series'], filterLabel: 'Content type' },
  pt: { all: 'Explorar', movie: 'Filmes', series: 'Séries', featured: 'EM DESTAQUE', featuredFilm: 'FILME EM DESTAQUE', featuredSeries: 'SÉRIE EM DESTAQUE', watch: 'Reproduzir', info: 'Mais informações', continue: 'Continuar a ver', browse: 'Ver catálogo', saved: 'Na minha lista', save: 'Adicionar à minha lista', empty: 'Ainda não há títulos nesta secção.', filters: ['Tudo', 'Filmes', 'Séries'], filterLabel: 'Tipo de conteúdo' },
} as const;

export const BrowseScreen: React.FC<BrowseScreenProps> = ({ language, type, onTypeChange, featured, recommendations, sections, history, library, onSelectItem, onPlayItem, onToggleLibrary, onBrowseAll }) => {
  const text = copy[language];
  const typeItems = useMemo(() => {
    const all = [...featured, ...sections.flatMap((section) => section.items)];
    return Array.from(new Map(all.filter((item) => type === 'all' || item.type === type).map((item) => [`${item.type}:${item.id}`, item])).values());
  }, [featured, sections, type]);
  const hero = recommendations.find((item) => (type === 'all' || item.type === type) && (item.background || item.poster)) || featured.find((item) => (type === 'all' || item.type === type) && (item.background || item.poster)) || typeItems.find((item) => item.featured && (item.background || item.poster)) || typeItems.find((item) => item.background || item.poster) || typeItems[0];
  const isSaved = (item: MediaItem) => library.some((entry) => entry.mediaId === item.id);
  const matchingHistory = history.filter((item) => (type === 'all' || item.mediaType === type) && item.progress > 0 && item.progress < 95);
  const rows = sections
    .map((section) => ({ ...section, items: section.items.filter((item) => type === 'all' || item.type === type) }))
    .filter((section) => section.items.length > 0)
    .slice(0, 6);

  const poster = (item: MediaItem, index: number) => (
    <button type="button" className="arc-browse-poster" key={`${item.type}:${item.id}`} onClick={() => onSelectItem(item)}>
      <span className="arc-browse-poster-art"><MediaImage src={item.poster} fallbackSrc={item.background} mediaId={item.id} mediaType={item.type} alt={item.title} fallbackTitle={item.title} fallbackSubtitle={item.year ? String(item.year) : undefined} className="w-full h-full object-cover" priority={index < 6 ? 'high' : 'auto'} /></span>
      <strong>{item.title}</strong>
      <small>{[item.year > 0 ? item.year : '', item.rating ? `★ ${item.rating.toFixed(1)}` : ''].filter(Boolean).join(' · ')}</small>
    </button>
  );

  return <main className={`arc-browse-screen arc-screen arc-browse-${type}`}>
    <header className="arc-browse-header">
      <div className="arc-browse-header-main"><h1>{text[type]}</h1><div className="arc-browse-type-tabs" role="tablist" aria-label={text.filterLabel}>
        {(['all', 'movie', 'series'] as const).map((value, index) => <button key={value} type="button" role="tab" aria-selected={type === value} className={type === value ? 'is-active' : ''} onClick={() => onTypeChange(value)}>{text.filters[index]}</button>)}
      </div></div>
    </header>

    {hero && <section className="arc-browse-hero" aria-label={hero.title}>
      <MediaImage src={hero.background || hero.poster} fallbackSrc={hero.poster} mediaId={hero.id} mediaType={hero.type} variant="backdrop" alt="" fallbackTitle={hero.title} className="arc-browse-hero-image hidden md:block" priority="high" />
      <MediaImage src={hero.poster || hero.background} fallbackSrc={hero.background} mediaId={hero.id} mediaType={hero.type} variant="backdrop" alt="" fallbackTitle={hero.title} className="arc-browse-hero-image block md:hidden" priority="high" />
      <div className="arc-browse-hero-shade" />
      <div className="arc-browse-hero-copy">
        <span className="arc-browse-eyebrow">{type === 'movie' ? text.featuredFilm : type === 'series' ? text.featuredSeries : text.featured}</span>
        <h2>{hero.title}</h2>
        <p className="arc-browse-meta">{[hero.year > 0 ? hero.year : hero.releaseInfo, hero.rating ? `★ ${hero.rating.toFixed(1)}` : '', hero.genres?.slice(0, 2).join(' · ')].filter(Boolean).join('  ·  ')}</p>
        {hero.description && <p className="arc-browse-description">{hero.description}</p>}
        <div className="arc-browse-hero-actions">
          <button type="button" className="arc-browse-play" onClick={() => onPlayItem(hero, hero.seasons?.[0]?.seasonNumber, hero.seasons?.[0]?.episodes?.[0]?.episode)}><Play size={17} fill="currentColor" />{text.watch}</button>
          <button type="button" className="arc-browse-secondary" onClick={() => onSelectItem(hero)}>{text.info}<ChevronRight size={16} /></button>
          <button type="button" className="arc-browse-save" onClick={() => onToggleLibrary(hero)} aria-label={isSaved(hero) ? text.saved : text.save}>{isSaved(hero) ? <Check size={18} /> : <Bookmark size={18} />}</button>
        </div>
      </div>
    </section>}

    {matchingHistory.length > 0 && <section className="arc-browse-row" aria-label={text.continue}>
      <div className="arc-browse-row-inner">
        <div className="arc-browse-section-head"><h2>{text.continue}</h2></div>
        <div className="arc-browse-rail">{matchingHistory.slice(0, 12).map((entry, index) => {
        const item: MediaItem = { id: entry.mediaId, title: entry.title, type: entry.mediaType as MediaType, year: 0, poster: entry.poster, background: entry.background || entry.poster, description: '', genres: entry.genres || [] };
        return <button type="button" className="arc-browse-poster arc-browse-progress-card" key={`${entry.mediaId}:${entry.updatedAt}`} onClick={() => onPlayItem(item, entry.season, entry.episode)}>
          <span className="arc-browse-poster-art"><MediaImage src={entry.background || entry.poster} fallbackSrc={entry.poster} mediaId={entry.mediaId} mediaType={entry.mediaType} variant="backdrop" alt={entry.title} fallbackTitle={entry.title} className="w-full h-full object-cover" /></span>
          <i><b style={{ width: `${Math.min(100, Math.max(0, entry.progress))}%` }} /></i><strong>{entry.title}</strong><small>{entry.season && entry.episode ? `S${entry.season} · E${entry.episode}` : text.continue}</small>
        </button>;
        })}</div>
      </div>
    </section>}

    {rows.map((section) => <section className="arc-browse-row" key={section.id} aria-label={section.title}>
      <div className="arc-browse-row-inner">
        <div className="arc-browse-section-head"><div><h2>{section.title}</h2><small>{section.addonName}</small></div><button type="button" onClick={() => onBrowseAll(type)}>{text.browse}<ChevronRight size={16} /></button></div>
        <div className="arc-browse-rail">{section.items.slice(0, 18).map(poster)}</div>
      </div>
    </section>)}

    {!hero && !rows.length && <p className="arc-browse-empty">{text.empty}</p>}
    <div className="arc-browse-footer"><button type="button" onClick={() => onBrowseAll(type)}>{text.browse}<ChevronRight size={16} /></button></div>
    <div className="tab-bar-spacer" />
  </main>;
};

