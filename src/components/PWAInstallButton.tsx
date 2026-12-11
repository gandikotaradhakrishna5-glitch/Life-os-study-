import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="subtle-surface px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-primary)]/40 transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="subtle-surface px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={() => setShowIOSGuide(false)}
              className="absolute inset-0 bg-black/55 backdrop-blur-sm"
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-sm bento-surface-solid rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base tracking-tight">Install LIFE OS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl glow-pill text-white text-xs font-bold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
