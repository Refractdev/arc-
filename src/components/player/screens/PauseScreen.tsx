import React from 'react';

interface PauseScreenProps {
  title: string;
  episodeLabel: string;
  synopsis?: string;
}

export const PauseScreen: React.FC<PauseScreenProps> = ({ title, episodeLabel, synopsis }) => (
  <div className="arc-player-pause-overlay absolute inset-0 z-10" role="status">
    <div className="arc-player-pause-card">
      <p className="arc-player-eyebrow">Paused</p>
      <h2>{title}</h2>
      <p className="arc-player-pause-episode">{episodeLabel}</p>
      {synopsis && <p className="arc-player-pause-synopsis">{synopsis}</p>}
    </div>
  </div>
);
