import React from 'react';
import { ArrowLeftRight, ChevronLeft, ListVideo, SkipForward } from 'lucide-react';

interface EmbedSurfaceProps {
  src: string;
  title: string;
  episodeLabel: string;
  controlsVisible: boolean;
  onBack: () => void;
  onSwitchSource: () => void;
  onEpisodes?: () => void;
  onNextEpisode?: () => void;
}

export const EmbedSurface: React.FC<EmbedSurfaceProps> = ({
  src,
  title,
  episodeLabel,
  controlsVisible,
  onBack,
  onSwitchSource,
  onEpisodes,
  onNextEpisode,
}) => (
  <div className="arc-player-embed-surface absolute inset-0">
    <iframe
      src={src}
      title={`${title} web player`}
      allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
      allowFullScreen
      className="absolute inset-0 h-full w-full border-0"
    />
    <div className={`arc-player-embed-topbar ${controlsVisible ? 'is-visible' : 'is-hidden'}`}>
      <button type="button" aria-label="Back" className="arc-player-pill" onClick={onBack}>
        <ChevronLeft aria-hidden="true" /> Back
      </button>
      <div className="arc-player-embed-title"><strong>{title}</strong><span>{episodeLabel}</span></div>
      <div className="arc-player-embed-actions">
        <button type="button" aria-label="Switch source" className="arc-player-pill" onClick={onSwitchSource}>
          <ArrowLeftRight aria-hidden="true" /> Switch Source
        </button>
        {onEpisodes && <button type="button" aria-label="Episodes" className="arc-player-pill" onClick={onEpisodes}><ListVideo aria-hidden="true" /> Episodes</button>}
        {onNextEpisode && <button type="button" aria-label="Next episode" className="arc-player-pill" onClick={onNextEpisode}><SkipForward aria-hidden="true" /> Next episode</button>}
      </div>
    </div>
  </div>
);
