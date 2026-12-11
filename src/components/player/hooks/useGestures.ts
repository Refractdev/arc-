import { useCallback, useEffect, useRef, useState } from 'react';

interface UseGesturesOptions {
  onSingleTap: () => void;
  onSeekBy: (seconds: number) => void;
  onFitModeChange: (mode: 'contain' | 'cover') => void;
  fitMode: 'contain' | 'cover';
}

interface TouchPoint {
  x: number;
  y: number;
}

function distance(a: TouchPoint, b: TouchPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function useGestures({
  onSingleTap,
  onSeekBy,
  onFitModeChange,
  fitMode,
}: UseGesturesOptions) {
  const [feedback, setFeedback] = useState<{ side: 'left' | 'right'; amount: number } | null>(null);
  const touchStartRef = useRef<TouchPoint[]>([]);
  const touchMovedRef = useRef(false);
  const ignoredTouchRef = useRef(false);
  const pinchStartRef = useRef(0);
  const pinchChangedRef = useRef(false);
  const pendingTapRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDoubleTapRef = useRef<{ side: 'left' | 'right'; time: number; amount: number } | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClickRef = useRef(false);

  const onTouchStart = useCallback((event: React.TouchEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    ignoredTouchRef.current = Boolean(target.closest('button, input, [role="dialog"], .arc-player-sheet'));
    touchMovedRef.current = false;
    pinchChangedRef.current = false;
    touchStartRef.current = Array.from(event.touches).map((touch) => ({ x: touch.clientX, y: touch.clientY }));
    if (touchStartRef.current.length >= 2) {
      pinchStartRef.current = distance(touchStartRef.current[0], touchStartRef.current[1]);
    }
  }, []);

  const onTouchMove = useCallback((event: React.TouchEvent<HTMLElement>) => {
    if (ignoredTouchRef.current || touchStartRef.current.length < 2 || event.touches.length < 2) return;
    touchMovedRef.current = true;
    const current = Array.from(event.touches).map((touch) => ({ x: touch.clientX, y: touch.clientY }));
    const scale = distance(current[0], current[1]) / Math.max(1, pinchStartRef.current);
    if (!pinchChangedRef.current && Math.abs(scale - 1) > 0.12) {
      const nextMode = scale > 1 ? 'cover' : 'contain';
      if (nextMode !== fitMode) onFitModeChange(nextMode);
      pinchChangedRef.current = true;
    }
  }, [fitMode, onFitModeChange]);

  const onTouchEnd = useCallback((event: React.TouchEvent<HTMLElement>) => {
    if (ignoredTouchRef.current) return;
    if (touchMovedRef.current || pinchChangedRef.current || touchStartRef.current.length > 1) {
      suppressClickRef.current = true;
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch || touchMovedRef.current) return;
    const width = event.currentTarget.getBoundingClientRect().width;
    const side = touch.clientX < event.currentTarget.getBoundingClientRect().left + width / 3
      ? 'left'
      : touch.clientX > event.currentTarget.getBoundingClientRect().left + width * 2 / 3
        ? 'right'
        : null;

    if (side) {
      const now = Date.now();
      const previous = lastDoubleTapRef.current;
      if (previous && previous.side === side && now - previous.time <= 300) {
        if (pendingTapRef.current) clearTimeout(pendingTapRef.current);
        const amount = previous.time + 800 >= now ? previous.amount + 10 : 10;
        lastDoubleTapRef.current = { side, time: now, amount };
        onSeekBy(side === 'left' ? -10 : 10);
        setFeedback({ side, amount });
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = setTimeout(() => setFeedback(null), 800);
      } else {
        lastDoubleTapRef.current = { side, time: now, amount: 0 };
        if (pendingTapRef.current) clearTimeout(pendingTapRef.current);
        pendingTapRef.current = setTimeout(onSingleTap, 320);
      }
    } else {
      if (pendingTapRef.current) clearTimeout(pendingTapRef.current);
      pendingTapRef.current = setTimeout(onSingleTap, 180);
    }
    suppressClickRef.current = true;
  }, [onSeekBy, onSingleTap]);

  const shouldIgnoreClick = useCallback(() => {
    if (!suppressClickRef.current) return false;
    suppressClickRef.current = false;
    return true;
  }, []);

  useEffect(() => () => {
    if (pendingTapRef.current) clearTimeout(pendingTapRef.current);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
  }, []);

  return { feedback, onTouchStart, onTouchMove, onTouchEnd, shouldIgnoreClick };
}
