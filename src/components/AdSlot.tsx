import { useEffect, useRef } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { UserProfile } from '../types';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  profile: UserProfile;
  adsEnabled: boolean;
  placementLabel?: string;
  slotId?: string;
  onUpgradeToPlus: () => void;
}

const PLACEHOLDER_CLIENT_IDS = new Set([
  '',
  'ca-pub-XXXXXXXXXXXXXXXX',
  'ca-pub-0000000000000000',
  'YOUR_ADSENSE_CLIENT_ID',
]);

function isConfiguredAdSenseClient(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || PLACEHOLDER_CLIENT_IDS.has(trimmed)) return false;
  if (/^ca-pub-X+$/i.test(trimmed)) return false;
  return trimmed.startsWith('ca-pub-');
}

function ensureAdSenseScriptLoaded(clientId: string): void {
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-lifeos-adsense="true"]'
  );
  if (existing) return;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.lifeosAdsense = 'true';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    clientId
  )}`;
  document.head.appendChild(script);
}

export function AdSlot({
  profile,
  adsEnabled,
  placementLabel = 'Sponsored Study Partner',
  slotId,
  onUpgradeToPlus,
}: AdSlotProps) {
  const pushedRef = useRef(false);

  const plan = profile.plan || 'free';
  const role = profile.role || 'student';
  const shouldHide =
    !adsEnabled || role === 'admin' || plan === 'plus' || plan === 'pro';

  const rawClientId = import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined;
  const hasLiveAdSense = isConfiguredAdSenseClient(rawClientId);

  useEffect(() => {
    if (shouldHide || !hasLiveAdSense || !rawClientId) return;
    ensureAdSenseScriptLoaded(rawClientId);
    if (!pushedRef.current) {
      pushedRef.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ad blocker or pending script initialization — keep card cleanly intact
      }
    }
  }, [shouldHide, hasLiveAdSense, rawClientId]);

  if (shouldHide) {
    return null;
  }

  return (
    <aside
      aria-label="Sponsored placement"
      className="bento-pastel-lavender rounded-3xl px-5 py-4 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div className="w-10 h-10 rounded-2xl bg-white/90 dark:bg-violet-500/20 text-[#7C5CFA] dark:text-violet-300 flex items-center justify-center shadow-xs shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#6344F5] dark:text-violet-300">
            <span>{placementLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Free Tier</span>
          </div>

          {hasLiveAdSense ? (
            <div className="mt-1.5 min-h-[56px] overflow-hidden rounded-xl">
              <ins
                className="adsbygoogle block"
                style={{ display: 'block' }}
                data-ad-client={rawClientId}
                data-ad-slot={slotId || ''}
                data-ad-format="auto"
                data-full-width-responsive="true"
              />
            </div>
          ) : (
            <p className="text-xs sm:text-sm font-bold text-[var(--text-main)] mt-0.5 truncate">
              Ad Space — Hidden for Plus/Pro
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onUpgradeToPlus}
        className="px-4 py-2 rounded-full bg-white dark:bg-violet-500/20 border border-[#7C5CFA]/20 text-[#6344F5] dark:text-violet-200 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs hover:border-[#7C5CFA]/45 transition cursor-pointer whitespace-nowrap shrink-0"
      >
        <Crown className="w-3.5 h-3.5" />
        <span>Remove Ads -&gt; Plus</span>
      </button>
    </aside>
  );
}
