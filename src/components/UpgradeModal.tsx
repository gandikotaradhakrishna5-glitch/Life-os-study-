import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_MERCHANT_NAME,
  DEFAULT_UPI_ID,
  type BillingCycle,
  type PaidPlanTier,
  type PaidUpgradeOptionId,
  type PaymentRecord,
  type PaymentSettings,
  type UpgradeOptionId,
  type UserProfile,
} from '../types';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  paymentSettings: PaymentSettings;
  userPayments: PaymentRecord[];
  initialTier?: PaidPlanTier | null;
  lockedFeatureLabel?: string | null;
  onSubmitUpiPayment: (input: {
    planPurchased: PaidPlanTier;
    billingCycle?: BillingCycle;
    amountInr: number;
    utrReference: string;
  }) => Promise<PaymentRecord>;
}

export interface PlanCardMeta {
  id: UpgradeOptionId;
  targetPlan: 'free' | PaidPlanTier;
  billingCycle: BillingCycle;
  name: string;
  priceInr: number;
  priceLabel: string;
  cadenceSublabel: string;
  tagline: string;
  tintClass: string;
  badgeClass: string;
  badgeText: string;
  mostPopular?: boolean;
  features: string[];
}

export const SUBSCRIPTION_PLAN_CARDS: PlanCardMeta[] = [
  {
    id: 'free',
    targetPlan: 'free',
    billingCycle: 'monthly',
    name: 'Free',
    priceInr: 0,
    priceLabel: '₹0',
    cadenceSublabel: 'Forever free core workspace',
    tagline: 'Core Class 1–12 syllabus tracker, daily timetable, basic notes & leaderboard.',
    tintClass: 'bento-pastel-sky',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    badgeText: 'FREE',
    features: [
      'Core Class 1–12 syllabus tracker',
      'Daily timetable & Deep Focus timer',
      'Basic Smart Notes & Leaderboard',
    ],
  },
  {
    id: 'plus',
    targetPlan: 'plus',
    billingCycle: 'monthly',
    name: 'Plus',
    priceInr: 49,
    priceLabel: '₹49 / mo',
    cadenceSublabel: 'Monthly flexible renewal',
    tagline: 'Unlimited AI Study Co-Pilot, IPE Gunshot Questions, Mistake Vault & AI Retest.',
    tintClass: 'bento-pastel-lavender',
    badgeClass: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
    badgeText: 'PLUS',
    features: [
      'Unlimited AI Study Co-Pilot',
      'IPE Gunshot Questions & drills',
      'Mistake Vault & AI Retest',
    ],
  },
  {
    id: 'pro',
    targetPlan: 'pro',
    billingCycle: 'monthly',
    name: 'Pro',
    priceInr: 99,
    priceLabel: '₹99 / mo',
    cadenceSublabel: 'Monthly full Pro access',
    tagline: 'Everything in Plus + 1-Day Exam Rescue Mode, Full PYQ Vault & priority AI mocks.',
    tintClass: 'bento-pastel-mint',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    badgeText: 'PRO',
    features: [
      'Everything in Plus included',
      '1-Day Exam Rescue & Cram Sheet',
      'Full PYQ Vault with solutions',
      'Priority AI mocks (+4/-1)',
    ],
  },
  {
    id: 'exam_pass',
    targetPlan: 'pro',
    billingCycle: 'exam_pass',
    name: 'Exam Season Pass',
    priceInr: 99,
    priceLabel: '₹99 One-Time',
    cadenceSublabel: 'Valid till May 2027 · No recurring fee',
    tagline: 'Full Pro access locked for the entire exam year (valid till May 2027) for one ₹99 payment.',
    tintClass: 'bento-pastel-amber',
    badgeClass: 'bg-[#7C5CFA] text-white',
    badgeText: 'Most Popular',
    mostPopular: true,
    features: [
      'All Pro features unlocked till May 2027',
      '1-Day Exam Rescue + Full PYQ Vault',
      'Unlimited AI Co-Pilot & AI Retests',
      'One-time ₹99 UPI payment',
    ],
  },
];

export function UpgradeModal({
  open,
  onClose,
  profile,
  paymentSettings,
  userPayments,
  initialTier = null,
  lockedFeatureLabel = null,
  onSubmitUpiPayment,
}: UpgradeModalProps) {
  const [selectedOption, setSelectedOption] = useState<PaidUpgradeOptionId>(
    initialTier === 'plus' ? 'plus' : 'exam_pass'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [utrReference, setUtrReference] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<PaymentRecord | null>(null);

  const upiId = paymentSettings.upiId?.trim() || DEFAULT_UPI_ID;
  const merchantName = paymentSettings.merchantName?.trim() || DEFAULT_MERCHANT_NAME;

  const selectedMeta = useMemo(
    () =>
      SUBSCRIPTION_PLAN_CARDS.find((c) => c.id === selectedOption) ||
      SUBSCRIPTION_PLAN_CARDS[3],
    [selectedOption]
  );

  const selectedAmount = selectedMeta.priceInr;
  const selectedPlanTier: PaidPlanTier =
    selectedMeta.targetPlan === 'plus' ? 'plus' : 'pro';

  const pendingPayment = useMemo(
    () => userPayments.find((p) => p.status === 'pending') ?? null,
    [userPayments]
  );

  const upiDeepLink = useMemo(
    () =>
      `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
        merchantName
      )}&am=${selectedAmount}&cu=INR`,
    [upiId, merchantName, selectedAmount]
  );

  useEffect(() => {
    if (open) {
      setSelectedOption(
        initialTier === 'plus'
          ? 'plus'
          : initialTier === 'pro'
            ? 'exam_pass'
            : profile.plan === 'plus'
              ? 'exam_pass'
              : 'exam_pass'
      );
      setErrorMsg(null);
      setSubmittedRecord(null);
      setUtrReference('');
      setCopiedUpi(false);
    }
  }, [open, initialTier, profile.plan]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(upiDeepLink, {
      width: 220,
      margin: 2,
      color: {
        dark: '#1E1B4B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, upiDeepLink]);

  if (!open) return null;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard?.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = utrReference.trim().replace(/\s+/g, '');
    if (cleaned.length < 6) {
      setErrorMsg('Enter your 12-digit UPI Transaction ID / UTR Reference Number.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const record = await onSubmitUpiPayment({
        planPurchased: selectedPlanTier,
        billingCycle: selectedMeta.billingCycle,
        amountInr: selectedAmount,
        utrReference: cleaned,
      });
      setSubmittedRecord(record);
      setUtrReference('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit payment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activePending = submittedRecord || pendingPayment;
  const activePlan = profile.plan || 'free';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upgrade to Plus / Pro"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={() => !submitting && onClose()}
        className="absolute inset-0 bg-zinc-950/50 backdrop-blur-xs"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] overflow-y-auto bento-surface-solid rounded-3xl p-5 sm:p-7 space-y-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-glass)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-main)]">
                Upgrade to Plus / Pro
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Current tier:{' '}
                <span className="font-bold capitalize text-[var(--accent-text)]">
                  {activePlan}
                </span>{' '}
                · Scan UPI QR &amp; submit UTR for instant Admin activation
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="p-2 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-50 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Locked Feature Prompt */}
        {lockedFeatureLabel && (
          <div className="bento-pastel-lavender rounded-2xl px-4 py-3 flex items-center gap-3 text-xs">
            <Lock className="w-4 h-4 text-[#6344F5] dark:text-violet-300 shrink-0" />
            <p className="font-semibold text-[var(--text-main)]">
              <span className="font-extrabold text-[#6344F5] dark:text-violet-300">
                Upgrade required:
              </span>{' '}
              {lockedFeatureLabel}
            </p>
          </div>
        )}

        {/* Pending Verification Banner */}
        {activePending && (
          <div className="bento-pastel-amber rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-200">
                  Pending Admin Verification (Usually under 30 mins)
                </p>
                <p className="text-[11px] text-amber-800/85 dark:text-amber-300/90 mt-0.5 font-mono-num">
                  Requested:{' '}
                  {activePending.billingCycle === 'exam_pass'
                    ? 'EXAM SEASON PASS'
                    : activePending.planPurchased.toUpperCase()}{' '}
                  (₹{activePending.amountInr}) · UTR: {activePending.gatewayPaymentId} · Order:{' '}
                  {activePending.gatewayOrderId}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/80 dark:bg-zinc-900/60 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold shrink-0">
              Pending Verification
            </span>
          </div>
        )}

        {/* 4 Plan Comparison Cards: Free, Plus, Pro, Exam Season Pass */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {SUBSCRIPTION_PLAN_CARDS.map((card) => {
            const isCurrent =
              card.id !== 'exam_pass' && activePlan === card.targetPlan;
            const isSelected = card.id === selectedOption;
            const isPaid = card.id !== 'free';

            return (
              <div
                key={card.id}
                className={`bento-card p-4 sm:p-5 flex flex-col justify-between gap-4 transition relative ${
                  isSelected
                    ? 'ring-2 ring-[#7C5CFA]'
                    : card.mostPopular
                      ? 'ring-1 ring-amber-500/50'
                      : isCurrent
                        ? 'ring-1 ring-emerald-500/40'
                        : ''
                }`}
              >
                <div className="space-y-3">
                  <div className={`rounded-2xl p-3.5 ${card.tintClass}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-main)]">
                        {card.name}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          isCurrent && card.id !== 'exam_pass'
                            ? 'bg-emerald-600 text-white'
                            : card.badgeClass
                        }`}
                      >
                        {isCurrent && card.id !== 'exam_pass' ? 'Current' : card.badgeText}
                      </span>
                    </div>
                    <p className="font-mono-num text-xl font-extrabold text-[var(--text-main)] mt-1.5">
                      {card.priceLabel}
                    </p>
                    <p className="text-[11px] font-semibold text-[#6344F5] dark:text-violet-300 mt-0.5">
                      {card.cadenceSublabel}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1.5 leading-relaxed">
                      {card.tagline}
                    </p>
                  </div>

                  <ul className="space-y-2">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#7C5CFA] shrink-0 mt-0.5" />
                        <span className="text-[var(--text-main)] font-medium leading-snug">
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {isPaid ? (
                  <button
                    type="button"
                    disabled={isCurrent && card.id !== 'exam_pass'}
                    onClick={() => setSelectedOption(card.id as PaidUpgradeOptionId)}
                    className={`w-full py-2.5 px-3.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-default whitespace-nowrap ${
                      isCurrent && card.id !== 'exam_pass'
                        ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : isSelected
                          ? 'aura-violet-banner text-white shadow-sm'
                          : 'subtle-surface text-[var(--text-main)] hover:text-[#6344F5]'
                    }`}
                  >
                    {isCurrent && card.id !== 'exam_pass' ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Active Tier
                      </>
                    ) : isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Selected · ₹{card.priceInr}
                      </>
                    ) : card.id === 'exam_pass' ? (
                      <>Get Exam Pass · ₹99</>
                    ) : (
                      <>Select {card.name} (₹{card.priceInr})</>
                    )}
                  </button>
                ) : (
                  <div className="w-full py-2.5 px-3.5 rounded-full subtle-surface text-[11px] font-bold text-center text-[var(--text-muted)]">
                    {isCurrent ? 'Current Free Tier' : 'Core Baseline'}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* UPI QR Payment & UTR Submission Card */}
        <div className="bento-card p-5 sm:p-6 bg-[var(--bg-subtle)]/55 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-[#7C5CFA]" />
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-main)]">
                  Pay ₹{selectedAmount} via UPI for {selectedMeta.name}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Scan QR in GPay, PhonePe, Paytm, or BHIM, then submit your 12-digit UTR below
                </p>
              </div>
            </div>
            <span className="font-mono-num text-xs sm:text-sm font-extrabold px-3 py-1 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300">
              {selectedMeta.id === 'exam_pass'
                ? '₹99 One-Time (Till May 2027)'
                : `₹${selectedAmount} / month`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Dynamic UPI QR Code */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-[var(--border-glass)] space-y-2.5">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`UPI QR code for ₹${selectedAmount} to ${upiId}`}
                  className="w-44 h-44 rounded-xl"
                />
              ) : (
                <div className="w-44 h-44 rounded-xl subtle-surface flex items-center justify-center text-xs text-[var(--text-muted)]">
                  Generating QR...
                </div>
              )}
              <p className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 text-center">
                Pay ₹{selectedAmount} to <span className="text-[#6344F5]">{merchantName}</span>
              </p>
            </div>

            {/* Copy UPI ID + 12-Digit UTR Input Form */}
            <form onSubmit={handleSubmit} className="md:col-span-7 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Receiver UPI ID
                </label>
                <div className="flex items-center gap-2">
                  <div className="life-input flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num font-bold truncate select-all">
                    {upiId}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUpi()}
                    className="px-3.5 py-2.5 rounded-xl subtle-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:text-[#6344F5] shrink-0"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy UPI ID
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="upgrade-utr-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  12-Digit UPI Transaction ID / UTR Reference Number
                </label>
                <input
                  id="upgrade-utr-input"
                  type="text"
                  required
                  minLength={6}
                  maxLength={40}
                  value={utrReference}
                  onChange={(e) => setUtrReference(e.target.value)}
                  placeholder="e.g., 434719820412"
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Found in your UPI app receipt under &ldquo;UPI Ref No.&rdquo; or &ldquo;UTR&rdquo;.
                </p>
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full aura-violet-banner text-white py-3 px-5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting for Verification...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Submit Payment for Approval
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
