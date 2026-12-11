import React from 'react';
import { Play, ChevronLeft } from 'lucide-react';

interface EndScreenProps {
  title: string;
  onWatchAgain: () => void;
  onBack: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({ title, onWatchAgain, onBack }) => (
  <div className="arc-player-end-screen absolute inset-0 z-30 flex items-center justify-center">
    <div className="arc-player-end-card">
      <p className="arc-player-eyebrow">You're all caught up</p>
      <h2>{title}</h2>
      <div className="arc-player-end-actions">
        <button type="button" className="arc-player-pill arc-player-pill-primary" onClick={onWatchAgain}>
          <Play aria-hidden="true" /> Watch again
        </button>
        <button type="button" className="arc-player-pill" onClick={onBack}>
          <ChevronLeft aria-hidden="true" /> Back to details
        </button>
      </div>
    </div>
  </div>
);
