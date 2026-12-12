import { useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  QrCode,
  Receipt,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_MERCHANT_NAME,
  DEFAULT_UPI_ID,
  type BillingCycle,
  type PaidPlanTier,
  type PaidUpgradeOptionId,
  type PaymentRecord,
  type PaymentSettings,
  type UserProfile,
  type ViewId,
} from '../types';
import { SUBSCRIPTION_PLAN_CARDS } from './UpgradeModal';

interface SubscriptionPlansViewProps {
  profile: UserProfile;
  paymentSettings: PaymentSettings;
  userPayments: PaymentRecord[];
  onOpenProfile: () => void;
  onSwitchView: (view: ViewId) => void;
  onSubmitUpiPayment: (input: {
    planPurchased: PaidPlanTier;
    billingCycle?: BillingCycle;
    amountInr: number;
    utrReference: string;
  }) => Promise<PaymentRecord>;
}

export function SubscriptionPlansView({
  profile,
  paymentSettings,
  userPayments,
  onOpenProfile,
  onSwitchView,
  onSubmitUpiPayment,
}: SubscriptionPlansViewProps) {
  const activePlan = profile.plan || 'free';
  const [selectedOption, setSelectedOption] = useState<PaidUpgradeOptionId>('exam_pass');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [utrReference, setUtrReference] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
  }, [upiDeepLink]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard?.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // ignore restricted clipboard
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = utrReference.trim().replace(/\s+/g, '');
    if (cleaned.length < 6) {
      setErrorMsg('Please enter a valid 12-digit UPI Transaction ID / UTR reference number.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmitUpiPayment({
        planPurchased: selectedPlanTier,
        billingCycle: selectedMeta.billingCycle,
        amountInr: selectedAmount,
        utrReference: cleaned,
      });
      setUtrReference('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit UTR payment for review.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header */}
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
                    : 'Free'}
              </span>{' '}
              · Monthly plans or 1-Time Exam Season Pass via UPI
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {pendingPayment && (
            <span className="px-3.5 py-2 rounded-full bento-pastel-amber text-amber-800 dark:text-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Pending Admin Verification (Usually under 30 mins)
            </span>
          )}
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

      {/* 4 Plan Cards: Free ₹0, Plus ₹49/mo, Pro ₹99/mo, Exam Season Pass ₹99 One-Time */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {SUBSCRIPTION_PLAN_CARDS.map((tier) => {
          const isCurrent = tier.id !== 'exam_pass' && activePlan === tier.targetPlan;
          const isSelected = selectedOption === tier.id;
          const isPaid = tier.id !== 'free';

          return (
            <div
              key={tier.id}
              className={`bento-card p-6 flex flex-col justify-between gap-5 ${
                isSelected
                  ? 'ring-2 ring-[#7C5CFA]'
                  : tier.mostPopular
                    ? 'ring-1 ring-amber-500/50'
                    : isCurrent
                      ? 'ring-1 ring-emerald-500/40'
                      : ''
              }`}
            >
              <div className="space-y-4">
                <div className={`rounded-2xl p-4 ${tier.tintClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-base text-[var(--text-main)]">
                      {tier.name}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${
                        isCurrent && tier.id !== 'exam_pass'
                          ? 'bg-emerald-600 text-white'
                          : tier.badgeClass
                      }`}
                    >
                      {isCurrent && tier.id !== 'exam_pass' ? 'Active Plan' : tier.badgeText}
                    </span>
                  </div>
                  <p className="font-mono-num text-2xl font-extrabold mt-2 text-[var(--text-main)]">
                    {tier.priceLabel}
                  </p>
                  <p className="text-[11px] font-semibold text-[#6344F5] dark:text-violet-300 mt-0.5">
                    {tier.cadenceSublabel}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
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
                <div className="w-full py-2.5 px-4 rounded-full bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center inline-flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Current Active Tier
                </div>
              ) : isPaid ? (
                <button
                  type="button"
                  onClick={() => setSelectedOption(tier.id as PaidUpgradeOptionId)}
                  className={`w-full py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                    isSelected
                      ? 'aura-violet-banner text-white'
                      : 'subtle-surface text-[var(--text-main)] hover:text-[var(--accent-text)]'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : <Crown className="w-3.5 h-3.5" />}
                  {isSelected
                    ? `Selected · ₹${tier.priceInr}`
                    : tier.id === 'exam_pass'
                      ? 'Select Exam Pass · ₹99'
                      : `Select ${tier.name} (₹${tier.priceInr}/mo)`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="w-full py-2.5 px-4 rounded-full subtle-surface text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:text-[var(--accent-text)]"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Included Baseline
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* UPI QR Checkout Card */}
      <div className="bento-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#7C5CFA]" />
            <div>
              <h3 className="font-extrabold text-base">
                Complete UPI Payment for {selectedMeta.name} ({selectedMeta.priceLabel})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Scan QR code or copy UPI ID below, then enter your 12-digit UTR number for admin verification.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-full subtle-surface flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedOption('plus')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap ${
                selectedOption === 'plus' ? 'bg-[#7C5CFA] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              Plus · ₹49
            </button>
            <button
              type="button"
              onClick={() => setSelectedOption('pro')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap ${
                selectedOption === 'pro' ? 'bg-[#7C5CFA] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              Pro · ₹99/mo
            </button>
            <button
              type="button"
              onClick={() => setSelectedOption('exam_pass')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap ${
                selectedOption === 'exam_pass'
                  ? 'bg-[#7C5CFA] text-white'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Exam Pass · ₹99
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-[var(--border-glass)] space-y-2">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`UPI QR for ₹${selectedAmount}`}
                className="w-44 h-44 rounded-xl"
              />
            ) : (
              <div className="w-44 h-44 rounded-xl subtle-surface flex items-center justify-center text-xs text-[var(--text-muted)]">
                Loading QR...
              </div>
            )}
            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              Amount: ₹{selectedAmount} · {merchantName}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="md:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-muted)]">
                UPI ID
              </label>
              <div className="flex items-center gap-2">
                <div className="life-input flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num font-bold truncate select-all">
                  {upiId}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUpi()}
                  className="subtle-surface px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:text-[#6344F5] shrink-0"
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
              <label htmlFor="plans-utr-input" className="block text-xs font-bold text-[var(--text-muted)]">
                12-Digit UPI Transaction ID / UTR Reference Number
              </label>
              <input
                id="plans-utr-input"
                type="text"
                required
                minLength={6}
                maxLength={40}
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="Enter 12-digit UTR number (e.g. 434719820412)"
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="aura-violet-banner text-white py-3 px-6 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Payment...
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

      {/* Student's Own Payment Receipts */}
      {userPayments.length > 0 && (
        <div className="bento-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-4 h-4 text-[#7C5CFA]" />
            <h3 className="font-bold text-base">Your Upgrade Requests &amp; Receipts</h3>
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

              const statusBadge =
                rec.status === 'paid' ? (
                  <span className="px-2.5 py-1 rounded-full bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Approved &amp; Paid
                  </span>
                ) : rec.status === 'pending' ? (
                  <span className="px-2.5 py-1 rounded-full bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold text-[11px] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Pending Admin Verification
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-[11px] inline-flex items-center gap-1">
                    <XCircle className="w-3 h-3" />
                    Rejected / Invalid UTR
                  </span>
                );

              return (
                <div
                  key={rec.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--text-main)]">
                      {rec.billingCycle === 'exam_pass'
                        ? 'Exam Season Pass (Pro · Valid till May 2027)'
                        : rec.planPurchased === 'pro'
                          ? `Pro Scholar · ${rec.billingCycle}`
                          : `Plus Scholar · ${rec.billingCycle}`}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                      Order {rec.gatewayOrderId} · UTR {rec.gatewayPaymentId || '—'} · {dateLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num font-extrabold text-sm text-[var(--text-main)]">
                      ₹{rec.amountInr.toLocaleString()}
                    </span>
                    {statusBadge}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
