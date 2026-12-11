import React, { useEffect, useState } from 'react';
import { Download, WifiOff, Share, PlusSquare, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSModal(true)}
          className="arc-pill arc-pill-ghost min-h-[44px] px-3.5 py-2 type-footnote"
        >
          <Download
            className="w-4 h-4"
            style={{ color: 'var(--color-text-primary)' }}
          />
          <span>Install</span>
        </button>

        {showIOSModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4">
            <div
              className="max-w-sm w-full p-6 arc-sheet-enter"
              style={{
                backgroundColor: 'var(--color-surface-1)',
                borderRadius: 'var(--radius-lg)',
                border: '0.5px solid var(--color-separator-strong)',
                color: 'var(--color-text-primary)',
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="type-title3 font-bold">Install arc on iPhone</h3>
                <button
                  onClick={() => setShowIOSModal(false)}
                  className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    color: 'var(--color-text-secondary)',
                  }}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p
                className="type-subheadline mb-5 leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Add arc to your Home Screen for full-screen native playback and offline access.
              </p>
              <div
                className="space-y-3 type-subheadline p-4 mb-5"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderRadius: 'var(--radius-md)',
                  border: '0.5px solid var(--color-separator)',
                }}
              >
                <div className="flex items-center gap-3">
                  <Share
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-text-primary)' }}
                  />
                  <span>
                    1. Tap the <strong>Share</strong> button in Safari.
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <PlusSquare
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-text-primary)' }}
                  />
                  <span>
                    2. Tap <strong>Add to Home Screen</strong>.
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowIOSModal(false)}
                className="arc-pill arc-pill-primary w-full"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (!deferredPrompt) return null;

  return (
    <button
      onClick={handleInstall}
      className="arc-pill arc-pill-primary min-h-[44px] px-4 py-2 type-footnote"
    >
      <Download className="w-4 h-4" />
      <span>Install App</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-[calc(64px+var(--safe-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 type-caption font-medium whitespace-nowrap arc-toast-enter"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        color: 'var(--color-warning)',
        borderRadius: 'var(--radius-pill)',
        border: '0.5px solid var(--color-separator-strong)',
        boxShadow: 'var(--shadow-lg)',
      }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline — Showing cached library & catalogs</span>
    </div>
  );
};
