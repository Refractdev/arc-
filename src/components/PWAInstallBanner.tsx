import React, { useEffect, useState } from 'react';
import { Download, WifiOff, Share, PlusSquare, X } from 'lucide-react';
import { t, type InterfaceLanguage } from '../services/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC<{ interfaceLanguage: InterfaceLanguage }> = ({ interfaceLanguage }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [isSafari, setIsSafari] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && window.navigator.maxTouchPoints > 1);
    const safari = /safari/.test(ua) && !/(chrome|crios|chromium|fxios|edg|opr|android)/.test(ua);
    setIsIOS(ios);
    setIsSafari(safari);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => setIsInstalled(displayMode.matches || (window.navigator as unknown as { standalone?: boolean }).standalone === true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    displayMode.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      displayMode.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    // Hide only after `appinstalled` or standalone display mode confirms it.
  };

    if (isSafari && isIOS) {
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
          <span>{t(interfaceLanguage, 'Install')}</span>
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
                <h3 className="type-title3 font-bold">{t(interfaceLanguage, 'Install ARC on iPhone')}</h3>
                <button
                  onClick={() => setShowIOSModal(false)}
                  className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    color: 'var(--color-text-secondary)',
                  }}
                  aria-label={t(interfaceLanguage, 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p
                className="type-subheadline mb-5 leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(interfaceLanguage, 'Add ARC to your Home Screen for a full-screen app experience.')}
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
                    {t(interfaceLanguage, '1. Tap the Share button in Safari.')}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <PlusSquare
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-text-primary)' }}
                  />
                  <span>
                    {t(interfaceLanguage, '2. Tap Add to Home Screen.')}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowIOSModal(false)}
                className="arc-pill arc-pill-primary w-full"
              >
                {t(interfaceLanguage, 'Done')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (isSafari && !isIOS) {
    return (
      <>
      <button type="button" onClick={() => setShowIOSModal(true)} className="arc-pill arc-pill-ghost min-h-[40px] px-3 type-footnote" aria-label={t(interfaceLanguage, 'Install ARC')}>
        <Download className="w-4 h-4" /><span>{t(interfaceLanguage, 'Install')}</span>
      </button>
        {showIOSModal && <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-labelledby="arc-pwa-install-title">
          <div className="max-w-sm w-full p-6 arc-sheet-enter" style={{ backgroundColor: 'var(--color-surface-1)', borderRadius: 'var(--radius-lg)', border: '0.5px solid var(--color-separator-strong)', color: 'var(--color-text-primary)' }}>
            <div className="flex items-center justify-between mb-3"><h3 id="arc-pwa-install-title" className="type-title3 font-bold">{t(interfaceLanguage, 'Install ARC in Safari')}</h3><button type="button" onClick={() => setShowIOSModal(false)} aria-label={t(interfaceLanguage, 'Close')}><X /></button></div>
            <p className="type-subheadline mb-5 leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>{t(interfaceLanguage, 'In Safari, choose File, then Add to Dock to install ARC as an app.')}</p>
            <button type="button" onClick={() => setShowIOSModal(false)} className="arc-pill arc-pill-primary w-full">{t(interfaceLanguage, 'Done')}</button>
          </div>
        </div>}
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
      <span>{t(interfaceLanguage, 'Install App')}</span>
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
