import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_STORAGE_KEY = 'lifeos_pwa_banner_dismissed';

export function PWAInstallBanner() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore restricted storage
    }
  };

  return (
    <div className="bento-pastel-lavender rounded-3xl p-4 sm:px-5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-2xl bg-white/90 dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 flex items-center justify-center shrink-0 shadow-xs">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
            Install LIFE OS App
          </p>
          {isIOS && !isInstallable ? (
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] inline-flex items-center gap-1 flex-wrap mt-0.5">
              <Share className="w-3.5 h-3.5 text-[#6344F5] dark:text-violet-300 shrink-0" />
              <span>
                Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> on iPhone Safari
              </span>
            </p>
          ) : (
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
              Add to your phone Home Screen for instant launch &amp; offline UI caching.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isInstallable && (
          <button
            type="button"
            onClick={() => void install()}
            className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="p-2 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
