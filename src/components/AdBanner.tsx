import { useEffect, useRef, useState } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { UserProfile } from '../types';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export type AdBannerFormat = 'horizontal' | 'auto' | 'rectangle';

export interface AdBannerProps {
  profile?: Pick<UserProfile, 'plan' | 'role'> | null;
  slotId?: string;
  format?: AdBannerFormat;
  /** Suppresses ads during active focus sessions, timed mock tests, or Live Chalkboard mode */
  suppressed?: boolean;
  onRemoveAds?: () => void;
  className?: string;
}

const DEFAULT_ADSENSE_CLIENT_ID = 'ca-pub-9275202082369920';
const ADSENSE_SCRIPT_ATTR = 'data-lifeos-adsense';
const VALID_ADSENSE_CLIENT_RE = /^ca-pub-\d{8,20}$/;
const NUMERIC_SLOT_RE = /^\d{6,20}$/;

/**
 * Plan-aware ad visibility rule:
 * - Only render ads when profile.plan === 'free' AND profile.role === 'student'.
 * - Automatically hides for 'plus', 'pro', 'exam_pass', 'teacher', 'admin', or when suppressed.
 */
export function shouldShowAds(
  profile?: Pick<UserProfile, 'plan' | 'role'> | null,
  suppressed = false
): boolean {
  if (suppressed || !profile) return false;
  if (profile.role !== 'student') return false;
  return String(profile.plan || 'free') === 'free';
}

function getConfiguredAdSenseClientId(): string {
  const raw = (import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined)?.trim() || '';
  return VALID_ADSENSE_CLIENT_RE.test(raw) ? raw : DEFAULT_ADSENSE_CLIENT_ID;
}

function getConfiguredDefaultSlotId(): string {
  return (import.meta.env.VITE_ADSENSE_SLOT_ID as string | undefined)?.trim() || '';
}

function resolveAdSlotId(slotId?: string): string {
  const envSlot = getConfiguredDefaultSlotId();
  const propSlot = slotId?.trim() || '';
  if (NUMERIC_SLOT_RE.test(propSlot)) return propSlot;
  if (NUMERIC_SLOT_RE.test(envSlot)) return envSlot;
  return propSlot || envSlot;
}

function ensureAdSenseScriptLoaded(clientId: string): void {
  if (typeof document === 'undefined' || !clientId) return;
  const existing = document.querySelector(
    `script[${ADSENSE_SCRIPT_ATTR}="1"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`
  );
  if (existing) return;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    clientId
  )}`;
  script.crossOrigin = 'anonymous';
  script.setAttribute(ADSENSE_SCRIPT_ATTR, '1');
  document.head.appendChild(script);
}

export function AdBanner({
  profile,
  slotId,
  format = 'horizontal',
  suppressed = false,
  onRemoveAds,
  className = '',
}: AdBannerProps) {
  const visible = shouldShowAds(profile, suppressed);
  const clientId = getConfiguredAdSenseClientId();
  const resolvedSlotId = resolveAdSlotId(slotId);
  const hasLiveAdSense = Boolean(clientId);

  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const [adReady, setAdReady] = useState(false);
  const [adUnfilled, setAdUnfilled] = useState(false);

  useEffect(() => {
    if (!visible || !hasLiveAdSense) {
      pushedRef.current = false;
      setAdReady(false);
      setAdUnfilled(false);
      return;
    }

    ensureAdSenseScriptLoaded(clientId);

    if (pushedRef.current) return;
    pushedRef.current = true;

    let observer: MutationObserver | null = null;
    const insEl = insRef.current;

    if (insEl && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        const status = insEl.getAttribute('data-ad-status');
        if (status === 'filled') {
          setAdReady(true);
          setAdUnfilled(false);
        } else if (status === 'unfilled') {
          setAdReady(true);
          setAdUnfilled(true);
        }
      });
      observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
    }

    const pushTimer = window.setTimeout(() => {
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        setAdUnfilled(true);
      } finally {
        setAdReady(true);
      }
    }, 60);

    // If AdSense has not filled the slot after settling (e.g. during review or ad-blocker), show house promo gracefully
    const settleTimer = window.setTimeout(() => {
      const el = insRef.current;
      if (!el) return;
      const status = el.getAttribute('data-ad-status');
      const hasIframe = Boolean(el.querySelector('iframe'));
      if (status === 'unfilled' || (!hasIframe && status !== 'filled')) {
        setAdUnfilled(true);
      }
    }, 2500);

    return () => {
      window.clearTimeout(pushTimer);
      window.clearTimeout(settleTimer);
      observer?.disconnect();
    };
  }, [visible, hasLiveAdSense, clientId, resolvedSlotId]);

  if (!visible) return null;

  return (
    <aside
      aria-label="Sponsored placement"
      className={`bento-card rounded-3xl p-4 sm:px-5 sm:py-4 space-y-2.5 ${className}`}
    >
      {/* Subtle Sponsored Header + One-Tap Remove Ads Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold">Sponsored</span>
          <span aria-hidden="true">·</span>
          {onRemoveAds ? (
            <button
              type="button"
              onClick={onRemoveAds}
              className="font-bold text-[#6344F5] dark:text-violet-300 hover:underline cursor-pointer"
            >
              Remove ads with Plus (₹49)
            </button>
          ) : (
            <span>Remove ads with Plus (₹49)</span>
          )}
        </div>
        <span className="text-[10px] font-medium text-[var(--text-muted)]/80">
          Free Tier Support
        </span>
      </div>

      {/* Fixed min-h-[90px] container guarantees zero layout shift */}
      <div className="relative min-h-[90px] w-full overflow-hidden rounded-2xl">
        {!adReady && !adUnfilled && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 p-4 rounded-2xl bg-[var(--bg-subtle)]/80 border border-[var(--border-glass)] flex items-center justify-between gap-4 animate-pulse"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3 w-40 rounded-full bg-slate-200 dark:bg-slate-700/70" />
              <div className="h-2.5 w-64 max-w-full rounded-full bg-slate-200/80 dark:bg-slate-700/50" />
            </div>
            <div className="h-8 w-24 rounded-full bg-slate-200 dark:bg-slate-700/70 shrink-0" />
          </div>
        )}

        <ins
          ref={insRef}
          className={`adsbygoogle w-full ${adUnfilled ? 'hidden' : 'block min-h-[90px]'}`}
          style={{ display: adUnfilled ? 'none' : 'block' }}
          data-ad-client={clientId}
          {...(resolvedSlotId ? { 'data-ad-slot': resolvedSlotId } : {})}
          data-ad-format={format}
          data-full-width-responsive="true"
        />

        {adUnfilled && (
          <div className="min-h-[90px] w-full rounded-2xl bento-pastel-lavender px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/90 dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[var(--text-main)] leading-snug">
                  Upgrade to Plus (₹49/mo) for Unlimited AI Mistake Retests &amp; 1-Day Exam Rescue
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Go 100% ad-free across every study hub — or unlock the full year with the ₹99 Exam Season Pass.
                </p>
              </div>
            </div>

            {onRemoveAds && (
              <button
                type="button"
                onClick={onRemoveAds}
                className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <Crown className="w-3.5 h-3.5" />
                Go Ad-Free
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
