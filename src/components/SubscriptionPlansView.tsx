import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  Lock,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import type {
  BillingCycle,
  PaidPlanTier,
  PaymentMethodType,
  PaymentRecord,
  UserPlan,
  UserProfile,
  ViewId,
} from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

interface SubscriptionPlansViewProps {
  profile: UserProfile;
  userPayments: PaymentRecord[];
  onOpenProfile: () => void;
  onSwitchView: (view: ViewId) => void;
  onCompleteCheckout: (input: {
    planPurchased: PaidPlanTier;
    billingCycle: BillingCycle;
    amountInr: number;
    promoCode: string;
    paymentMethod: PaymentMethodType;
    gatewayOrderId: string;
    gatewayPaymentId: string;
  }) => Promise<PaymentRecord>;
}

interface TierConfig {
  id: UserPlan;
  name: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  tagline: string;
  tintClass: string;
  badgeClass: string;
  ctaLabel?: string;
  features: string[];
}

const PLAN_TIERS: TierConfig[] = [
  {
    id: 'free',
    name: 'Free Scholar',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    tagline: 'Essential JEE & TG/AP IPE syllabus tracking and study planner',
    tintClass: 'bento-pastel-sky',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    features: [
      'Full Class 11 & 12 JEE PCM Syllabus Tracker (55 chapters)',
      'TG & AP Intermediate IPE Blueprints & Gunshot Tracker',
      'Smart Notes, Deep Focus Timer & Weekly Timetable',
      'Curated Previous Year Question (PYQ) Bank',
    ],
  },
  {
    id: 'plus',
    name: 'Plus Scholar',
    monthlyPriceInr: 149,
    annualPriceInr: 1162, // 149 * 12 * 0.65 (Save 35%)
    tagline: 'Ad-free workspace, daily JEE mocks & active recall cram tools',
    tintClass: 'bento-pastel-lavender',
    badgeClass: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
    features: [
      '100% Ad-Free Workspace (All ads hidden)',
      'Daily Cached JEE PCM Mock Test (+4/-1 Scoring)',
      '1-Day Exam Rescue Mode & Custom PYQ Archive',
      'Spaced Repetition Flashcard Decks & Priority Sync',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Scholar',
    monthlyPriceInr: 299,
    annualPriceInr: 2332, // 299 * 12 * 0.65 (Save 35%)
    tagline: 'Unlimited AI Study Co-Pilot derivations & full ranker analytics',
    tintClass: 'bento-pastel-mint',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    features: [
      'Everything in Plus Scholar (100% Ad-Free)',
      'Unlimited AI Study Co-Pilot Note Quizzes & Derivations',
      'Full Semester GPA & Transcript Analytics',
      'Classmates Live Study Leaderboard & Streak Safeguard',
    ],
  },
];

const PROMO_CODES: Record<string, { discountPct: number; label: string }> = {
  STUDENT20: { discountPct: 20, label: '20% Student Discount Applied' },
  JEE20: { discountPct: 20, label: '20% JEE Scholar Discount Applied' },
  RANKER15: { discountPct: 15, label: '15% Ranker Discount Applied' },
};

function isConfiguredRazorpayKey(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'YOUR_RAZORPAY_KEY_ID' || trimmed.includes('XXXX')) {
    return false;
  }
  return trimmed.startsWith('rzp_');
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-lifeos-razorpay="true"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.lifeosRazorpay = 'true';
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function SubscriptionPlansView({
  profile,
  userPayments,
  onOpenProfile,
  onSwitchView,
  onCompleteCheckout,
}: SubscriptionPlansViewProps) {
  const activePlan = profile.plan || 'free';
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [checkoutTier, setCheckoutTier] = useState<PaidPlanTier | null>(null);

  // Checkout Modal State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string>('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('upi');
  const [upiApp, setUpiApp] = useState<'GPay' | 'PhonePe' | 'QR'>('GPay');
  const [upiId, setUpiId] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Post-payment Celebration Banner
  const [celebrationReceipt, setCelebrationReceipt] = useState<PaymentRecord | null>(null);

  const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined;
  const hasLiveRazorpayKey = isConfiguredRazorpayKey(razorpayKeyId);

  const selectedTierObj = useMemo(
    () => PLAN_TIERS.find((t) => t.id === checkoutTier) ?? null,
    [checkoutTier]
  );

  const pricingBreakdown = useMemo(() => {
    if (!selectedTierObj) {
      return { baseInr: 0, discountPct: 0, discountInr: 0, taxableInr: 0, gstInr: 0, totalInr: 0 };
    }
    const baseInr =
      billingCycle === 'annual'
        ? selectedTierObj.annualPriceInr
        : selectedTierObj.monthlyPriceInr;
    const promoMeta = appliedPromo ? PROMO_CODES[appliedPromo] : undefined;
    const discountPct = promoMeta?.discountPct ?? 0;
    const discountInr = Math.round((baseInr * discountPct) / 100);
    const taxableInr = Math.max(0, baseInr - discountInr);
    const gstInr = Math.round(taxableInr * 0.18);
    const totalInr = taxableInr + gstInr;
    return { baseInr, discountPct, discountInr, taxableInr, gstInr, totalInr };
  }, [selectedTierObj, billingCycle, appliedPromo]);

  const openCheckoutForTier = (tier: PaidPlanTier) => {
    setCheckoutTier(tier);
    setCheckoutError(null);
    setPromoFeedback(null);
    setProcessingPayment(false);
  };

  const handleApplyPromo = () => {
    const normalized = promoInput.trim().toUpperCase();
    if (!normalized) {
      setAppliedPromo('');
      setPromoFeedback(null);
      return;
    }
    const found = PROMO_CODES[normalized];
    if (!found) {
      setAppliedPromo('');
      setPromoFeedback({
        ok: false,
        text: 'Invalid code. Try STUDENT20 for 20% off.',
      });
      return;
    }
    setAppliedPromo(normalized);
    setPromoFeedback({ ok: true, text: found.label });
  };

  const finalizePaymentSuccess = async (gatewayOrderId: string, gatewayPaymentId: string) => {
    if (!checkoutTier) return;
    const receipt = await onCompleteCheckout({
      planPurchased: checkoutTier,
      billingCycle,
      amountInr: pricingBreakdown.totalInr,
      promoCode: appliedPromo,
      paymentMethod,
      gatewayOrderId,
      gatewayPaymentId,
    });
    setCheckoutTier(null);
    setCelebrationReceipt(receipt);
  };

  const handleRazorpayPay = async () => {
    if (!checkoutTier || !selectedTierObj || processingPayment) return;
    setProcessingPayment(true);
    setCheckoutError(null);

    try {
      if (hasLiveRazorpayKey && razorpayKeyId) {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          setCheckoutError(
            'Could not load Razorpay SDK. Use Simulate Test Payment below for preview mode.'
          );
          setProcessingPayment(false);
          return;
        }
        const orderId = `order_rzp_${Date.now()}`;
        const rzp = new window.Razorpay({
          key: razorpayKeyId,
          amount: pricingBreakdown.totalInr * 100,
          currency: 'INR',
          name: 'LIFE OS',
          description: `${selectedTierObj.name} (${billingCycle === 'annual' ? 'Annual' : 'Monthly'})`,
          prefill: {
            name: profile.displayName,
          },
          theme: {
            color: '#7C5CFA',
          },
          handler: (response: { razorpay_payment_id?: string }) => {
            const payId = response.razorpay_payment_id || `pay_${Date.now()}`;
            void finalizePaymentSuccess(orderId, payId).catch((err) => {
              setCheckoutError(err instanceof Error ? err.message : 'Unable to record receipt.');
              setProcessingPayment(false);
            });
          },
          modal: {
            ondismiss: () => {
              setProcessingPayment(false);
            },
          },
        });
        rzp.open();
        return;
      }

      // Preview / test simulation fallback
      await handleSimulateTestPayment();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Payment failed. Please retry.');
      setProcessingPayment(false);
    }
  };

  const handleSimulateTestPayment = async () => {
    if (!checkoutTier || processingPayment) return;
    setProcessingPayment(true);
    setCheckoutError(null);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 750));
      const orderId = `order_sim_${Date.now().toString(36).toUpperCase()}`;
      const paymentId = `pay_sim_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      await finalizePaymentSuccess(orderId, paymentId);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Could not complete simulated payment.'
      );
    } finally {
      setProcessingPayment(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Celebratory Confirmation Card after Upgrade */}
      {celebrationReceipt && (
        <div className="aura-violet-banner rounded-3xl p-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white/85 uppercase tracking-wider">
                Plan Activated · Ad-Free Enabled
              </p>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                Welcome to {celebrationReceipt.planPurchased === 'pro' ? 'Pro Scholar!' : 'Plus Scholar!'}
              </h3>
              <p className="text-xs sm:text-sm text-white/90 mt-1">
                Receipt <span className="font-mono-num font-bold">{celebrationReceipt.gatewayOrderId}</span>{' '}
                for <span className="font-mono-num font-bold">₹{celebrationReceipt.amountInr}</span> logged · All banners hidden immediately.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSwitchView('dashboard')}
              className="px-4 py-2.5 rounded-full bg-white text-[#6344F5] text-xs font-extrabold cursor-pointer hover:opacity-95 transition"
            >
              Return to Study Hub
            </button>
            <button
              type="button"
              onClick={() => setCelebrationReceipt(null)}
              aria-label="Dismiss welcome banner"
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header + Monthly / Annual Save 35% Toggle */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Subscription Plans
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
              Your current tier:{' '}
              <span className="font-bold capitalize text-[var(--accent-text)]">
                {activePlan === 'pro'
                  ? 'Pro Scholar'
                  : activePlan === 'plus'
                    ? 'Plus Scholar'
                    : 'Free Scholar'}
              </span>{' '}
              · Instant activation &amp; GST receipt
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Monthly / Annual Save 35% Toggle */}
          <div
            role="group"
            aria-label="Billing cycle selector"
            className="inline-flex items-center gap-1 p-1 rounded-full subtle-surface"
          >
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-[#7C5CFA] text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                billingCycle === 'annual'
                  ? 'bg-[#7C5CFA] text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <span>Annual</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  billingCycle === 'annual'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                Save 35%
              </span>
            </button>
          </div>

          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={() => onSwitchView('admin')}
              className="subtle-surface px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#7C5CFA]" />
              Admin Panel
            </button>
          )}
        </div>
      </div>

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLAN_TIERS.map((tier) => {
          const isCurrent = activePlan === tier.id;
          const displayPrice =
            tier.id === 'free'
              ? '₹0 / month'
              : billingCycle === 'annual'
                ? `₹${tier.annualPriceInr.toLocaleString()} / yr`
                : `₹${tier.monthlyPriceInr} / mo`;
          const perMonthEquivalent =
            tier.id !== 'free' && billingCycle === 'annual'
              ? `₹${Math.round(tier.annualPriceInr / 12)}/mo billed annually`
              : null;

          const upgradeBtnLabel =
            tier.id === 'plus'
              ? billingCycle === 'annual'
                ? `Upgrade to Plus (₹${tier.annualPriceInr.toLocaleString()}/yr)`
                : 'Upgrade to Plus (₹149/mo)'
              : billingCycle === 'annual'
                ? `Upgrade to Pro Scholar (₹${tier.annualPriceInr.toLocaleString()}/yr)`
                : 'Upgrade to Pro Scholar (₹299/mo)';

          return (
            <div
              key={tier.id}
              className={`bento-card p-6 flex flex-col justify-between gap-5 ${
                isCurrent ? 'ring-2 ring-[#7C5CFA]' : ''
              }`}
            >
              <div className="space-y-4">
                <div className={`rounded-2xl p-4 ${tier.tintClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-base text-[var(--text-main)]">
                      {tier.name}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${tier.badgeClass}`}>
                      {isCurrent ? 'Active Plan' : tier.id.toUpperCase()}
                    </span>
                  </div>
                  <p className="font-mono-num text-2xl font-extrabold mt-2 text-[var(--text-main)]">
                    {displayPrice}
                  </p>
                  {perMonthEquivalent && (
                    <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {perMonthEquivalent} · Save 35%
                    </p>
                  )}
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    {tier.tagline}
                  </p>
                </div>

                <ul className="space-y-2.5">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-xs leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                      <span className="text-[var(--text-main)] font-medium">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <div className="w-full py-2.5 px-4 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-bold text-center inline-flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Current Active Tier
                </div>
              ) : tier.id === 'free' ? (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="w-full py-2.5 px-4 rounded-full subtle-surface text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:text-[var(--accent-text)]"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Included Baseline
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openCheckoutForTier(tier.id as PaidPlanTier)}
                  className="w-full py-2.5 px-4 rounded-full aura-violet-banner text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {upgradeBtnLabel}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Student's Own Payment Receipts */}
      {userPayments.length > 0 && (
        <div className="bento-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-4 h-4 text-[#7C5CFA]" />
            <h3 className="font-bold text-base">Your Payment Receipts</h3>
          </div>
          <div className="divide-y divide-[var(--border-glass)]">
            {userPayments.map((rec) => {
              const dateLabel = rec.createdAt?.toDate
                ? rec.createdAt.toDate().toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Just now';
              return (
                <div
                  key={rec.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--text-main)] capitalize">
                      {rec.planPurchased === 'pro' ? 'Pro Scholar' : 'Plus Scholar'} ·{' '}
                      {rec.billingCycle}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                      Order {rec.gatewayOrderId} · {dateLabel}
                      {rec.promoCode ? ` · Promo ${rec.promoCode}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num font-extrabold text-sm text-[var(--text-main)]">
                      ₹{rec.amountInr.toLocaleString()}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] capitalize">
                      {rec.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SOFT PASTEL BENTO CHECKOUT MODAL */}
      {checkoutTier && selectedTierObj && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Subscription checkout"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={() => !processingPayment && setCheckoutTier(null)}
            className="absolute inset-0 bg-zinc-950/50 backdrop-blur-xs"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-lg bento-surface-solid rounded-3xl p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold tracking-tight">
                    Upgrade to {selectedTierObj.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Instant activation · Ad-free JEE &amp; IPE workspace
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={processingPayment}
                onClick={() => setCheckoutTier(null)}
                aria-label="Close checkout"
                className="p-2 rounded-full subtle-surface text-[var(--text-muted)] cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Billing Switch inside Modal */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-muted)]">Billing Cycle</span>
              <div className="inline-flex items-center gap-1 p-1 rounded-full subtle-surface">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-[#7C5CFA] text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    billingCycle === 'annual'
                      ? 'bg-[#7C5CFA] text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Annual (Save 35%)
                </button>
              </div>
            </div>

            {/* Order Summary Card with GST Breakdown */}
            <div className="bento-pastel-lavender rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-[var(--text-main)]">
                <span>
                  {selectedTierObj.name} ({billingCycle === 'annual' ? '12 Months' : '1 Month'})
                </span>
                <span className="font-mono-num">₹{pricingBreakdown.baseInr.toLocaleString()}</span>
              </div>

              {pricingBreakdown.discountInr > 0 && (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300 font-semibold">
                  <span>Promo ({appliedPromo} · {pricingBreakdown.discountPct}% off)</span>
                  <span className="font-mono-num">-₹{pricingBreakdown.discountInr.toLocaleString()}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>GST (18% IGST)</span>
                <span className="font-mono-num">₹{pricingBreakdown.gstInr.toLocaleString()}</span>
              </div>

              <div className="pt-2 border-t border-[#7C5CFA]/15 flex items-center justify-between text-sm font-extrabold text-[var(--text-main)]">
                <span>Total Payable</span>
                <span className="font-mono-num text-[#6344F5] dark:text-violet-300">
                  ₹{pricingBreakdown.totalInr.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Promo Code Box */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="promo-code-input" className="font-bold text-[var(--text-main)]">
                  Promo Code
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPromoInput('STUDENT20');
                    setAppliedPromo('STUDENT20');
                    setPromoFeedback({ ok: true, text: PROMO_CODES.STUDENT20.label });
                  }}
                  className="text-[11px] font-bold text-[#6344F5] dark:text-violet-300 hover:underline cursor-pointer"
                >
                  Apply STUDENT20 (20% off)
                </button>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="promo-code-input"
                    type="text"
                    maxLength={24}
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Enter STUDENT20..."
                    className="life-input w-full pl-8 pr-3 py-2 rounded-xl text-xs font-mono-num uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="subtle-surface px-4 py-2 rounded-xl text-xs font-bold cursor-pointer hover:text-[var(--accent-text)]"
                >
                  Apply
                </button>
              </div>
              {promoFeedback && (
                <p
                  className={`text-[11px] font-semibold ${
                    promoFeedback.ok
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {promoFeedback.text}
                </p>
              )}
            </div>

            {/* Payment Method Tabs */}
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Payment method"
                className="grid grid-cols-2 gap-2 p-1 rounded-2xl subtle-surface"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'upi'}
                  onClick={() => setPaymentMethod('upi')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    paymentMethod === 'upi'
                      ? 'bg-[#7C5CFA] text-white shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  UPI (GPay / PhonePe / QR)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'card_netbanking'}
                  onClick={() => setPaymentMethod('card_netbanking')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    paymentMethod === 'card_netbanking'
                      ? 'bg-[#7C5CFA] text-white shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Cards / NetBanking
                </button>
              </div>

              {paymentMethod === 'upi' ? (
                <div className="subtle-surface rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    {(['GPay', 'PhonePe', 'QR'] as const).map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setUpiApp(app)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                          upiApp === app
                            ? 'bg-[#7C5CFA] text-white'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-glass)]'
                        }`}
                      >
                        {app === 'QR' ? 'Scan UPI QR' : app}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    aria-label="UPI ID"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="Optional UPI ID (e.g. krishna@okicici)"
                    className="life-input w-full px-3.5 py-2 rounded-xl text-xs"
                  />
                </div>
              ) : (
                <div className="subtle-surface rounded-2xl p-4 text-xs text-[var(--text-muted)] space-y-1">
                  <p className="font-bold text-[var(--text-main)]">
                    Visa, Mastercard, RuPay &amp; All Major Indian Banks
                  </p>
                  <p>
                    256-bit encrypted checkout via Razorpay. Zero card details stored by LIFE OS.
                  </p>
                </div>
              )}
            </div>

            {checkoutError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {checkoutError}
              </p>
            )}

            {/* Pay & Test Simulation Actions */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={processingPayment}
                onClick={() => void handleRazorpayPay()}
                className="w-full aura-violet-banner text-white py-3 px-5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {processingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing ₹{pricingBreakdown.totalInr.toLocaleString()}...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    {hasLiveRazorpayKey
                      ? `Pay ₹${pricingBreakdown.totalInr.toLocaleString()} via Razorpay`
                      : `Pay ₹${pricingBreakdown.totalInr.toLocaleString()} (Preview Mode)`}
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={processingPayment}
                onClick={() => void handleSimulateTestPayment()}
                className="w-full subtle-surface py-2.5 px-4 rounded-full text-xs font-bold text-[#6344F5] dark:text-violet-300 inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F3EEFF] dark:hover:bg-violet-500/20 transition disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Simulate Test Payment (Instant Receipt &amp; Activation)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
