import { useCallback, useEffect, useRef, useState } from 'react';

interface UseIdleControlsOptions {
  isPlaying: boolean;
  isLocked: boolean;
  sheetOpen: boolean;
  hideAfterMs?: number;
}

export function useIdleControls({
  isPlaying,
  isLocked,
  sheetOpen,
  hideAfterMs = 3000,
}: UseIdleControlsOptions) {
  const [visible, setVisible] = useState(true);
  const [unlockVisible, setUnlockVisible] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wake = useCallback(() => {
    setVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (!isPlaying || isLocked || sheetOpen) return;
    hideTimerRef.current = setTimeout(() => setVisible(false), hideAfterMs);
  }, [hideAfterMs, isLocked, isPlaying, sheetOpen]);

  const toggle = useCallback(() => {
    if (visible) {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      setVisible(false);
      return;
    }
    wake();
  }, [visible, wake]);

  const tapWhileLocked = useCallback(() => {
    setUnlockVisible(true);
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => setUnlockVisible(false), 2000);
  }, []);

  useEffect(() => {
    wake();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [wake]);

  useEffect(() => () => {
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
  }, []);

  return { visible, unlockVisible, wake, toggle, tapWhileLocked };
}
