import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface PlayerSheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export const PlayerSheet: React.FC<PlayerSheetProps> = ({ title, onClose, children, className = '' }) => {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheet = sheetRef.current;
    const firstControl = sheet?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    firstControl?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !sheet) return;
      const controls = Array.from(sheet.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'));
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, []);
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
    if (dy > 80 && Math.abs(dy) > Math.abs(dx)) onClose();
  };

  return (
    <div className="arc-player-sheet-layer fixed inset-0 z-[70]" onClick={onClose}>
      <div className="arc-player-sheet-backdrop absolute inset-0" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={sheetRef}
        tabIndex={-1}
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
