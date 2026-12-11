import React from 'react';
import { Play, X } from 'lucide-react';
import type { Episode } from '../../../types';

interface NextEpisodeCardProps {
  season: number;
  episode: Episode;
  countdown: number | null;
  onPlay: () => void;
  onCancel: () => void;
}

export const NextEpisodeCard: React.FC<NextEpisodeCardProps> = ({ season, episode, countdown, onPlay, onCancel }) => (
  <aside className="arc-player-next-card" aria-live="polite">
    {episode.thumbnail && <img src={episode.thumbnail} alt="" />}
    <div className="arc-player-next-copy">
      <p className="arc-player-eyebrow">Next episode</p>
      <h2>S{season} · E{episode.episode} · {episode.title}</h2>
      {episode.overview && <p>{episode.overview}</p>}
      <div className="arc-player-next-actions">
        <button type="button" className="arc-player-pill arc-player-pill-primary" onClick={onPlay}>
          <Play aria-hidden="true" /> Play now
        </button>
        {countdown !== null && (
          <>
            <span className="arc-player-countdown" aria-label={`Next episode starts in ${countdown} seconds`}>
              <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" /><circle className="arc-player-countdown-ring" cx="18" cy="18" r="15" style={{ strokeDashoffset: countdown / 5 * 94.25 }} /></svg>
              {countdown}
            </span>
            <button type="button" className="arc-player-pill" onClick={onCancel}>
              <X aria-hidden="true" /> Cancel
            </button>
          </>
        )}
      </div>
    </div>
  </aside>
);
