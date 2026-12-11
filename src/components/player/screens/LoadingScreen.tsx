import React from 'react';
import { ChevronLeft, ListVideo } from 'lucide-react';

interface LoadingScreenProps {
  title: string;
  episodeLabel: string;
  logo?: string;
  onBack: () => void;
  onEpisodes?: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  title,
  episodeLabel,
  logo,
  onBack,
  onEpisodes,
}) => (
  <div className="arc-player-loading absolute inset-0 z-30 flex flex-col justify-between">
    <div className="arc-player-loading-top">
      <button type="button" aria-label="Back" onClick={onBack} className="arc-player-pill">
        <ChevronLeft aria-hidden="true" /> Back
      </button>
      {onEpisodes && (
        <button type="button" aria-label="Episodes" onClick={onEpisodes} className="arc-player-pill">
          <ListVideo aria-hidden="true" /> Episodes
        </button>
      )}
    </div>
    <div className="arc-player-loading-content">
      {logo && <img src={logo} alt="" className="arc-player-loading-logo" />}
      <h1>{title}</h1>
      <p>{episodeLabel}</p>
      <div className="arc-player-loading-progress" aria-label="Loading playback">
        <span />
      </div>
      <p className="arc-player-loading-label">Preparing playback…</p>
    </div>
    <div />
  </div>
);
