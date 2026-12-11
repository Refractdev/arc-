import React, { useRef } from 'react';
import { X } from 'lucide-react';

interface PlayerSheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export const PlayerSheet: React.FC<PlayerSheetProps> = ({ title, onClose, children, className = '' }) => {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const onSwipeStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    swipeStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onSwipeEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const sidePanel = window.matchMedia('(min-width: 641px) and (orientation: landscape)').matches;
    if (sidePanel ? dx > 80 && Math.abs(dx) > Math.abs(dy) : dy > 80 && Math.abs(dy) > Math.abs(dx)) onClose();
  };

  return (
    <div className="arc-player-sheet-layer fixed inset-0 z-[70]" onClick={onClose}>
      <div className="arc-player-sheet-backdrop absolute inset-0" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`arc-player-sheet absolute flex flex-col ${className}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="arc-player-sheet-handle" aria-hidden="true" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd} />
        <header className="arc-player-sheet-header" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}>
          <h2>{title}</h2>
          <button type="button" aria-label={`Close ${title}`} onClick={onClose} className="arc-player-icon-button">
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="arc-player-sheet-content">{children}</div>
      </section>
    </div>
  );
};
