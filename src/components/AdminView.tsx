import { useEffect, useState } from 'react';
import {
  Megaphone,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  computeRankFromXp,
  MAX_ADMINS_LIMIT,
  type AdminRecord,
  type PaymentRecord,
  type UserPlan,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  adminUpdateUserRoleAndPlan,
  fetchAdminGovernanceData,
  fetchAllPaymentRecords,
} from '../services/lifeOsDb';

interface AdminViewProps {
  currentUser: UserProfile;
  freeTierAdsEnabled: boolean;
  onToggleFreeTierAds: (nextEnabled: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
}

type AdminTab = 'governance' | 'payments';

const SAMPLE_PREVIEW_PAYMENTS: Array<PaymentRecord & { sampleDateLabel: string }> = [
  {
    id: 'sample-pay-1',
    userId: 'sample-1',
    studentName: 'Aarav Sharma',
    planPurchased: 'pro',
    billingCycle: 'annual',
    amountInr: 2201,
    promoCode: 'STUDENT20',
    paymentMethod: 'upi',
    gatewayOrderId: 'order_RZP_948120',
    gatewayPaymentId: 'pay_RZP_948120A',
    status: 'paid',
    sampleDateLabel: '09 Dec 2026',
    isSamplePreview: true,
  },
  {
    id: 'sample-pay-2',
    userId: 'sample-2',
    studentName: 'Diya Reddy',
    planPurchased: 'plus',
    billingCycle: 'monthly',
    amountInr: 176,
    promoCode: '',
    paymentMethod: 'upi',
    gatewayOrderId: 'order_RZP_947905',
    gatewayPaymentId: 'pay_RZP_947905B',
    status: 'paid',
    sampleDateLabel: '08 Dec 2026',
    isSamplePreview: true,
  },
  {
    id: 'sample-pay-3',
    userId: 'sample-3',
    studentName: 'Rohan Kulkarni',
    planPurchased: 'pro',
    billingCycle: 'monthly',
    amountInr: 282,
    promoCode: 'STUDENT20',
    paymentMethod: 'card_netbanking',
    gatewayOrderId: 'order_RZP_947511',
    gatewayPaymentId: '',
    status: 'created',
    sampleDateLabel: '07 Dec 2026',
    isSamplePreview: true,
  },
];

export function AdminView({
  currentUser,
  freeTierAdsEnabled,
  onToggleFreeTierAds,
  onNotify,
}: AdminViewProps) {
  const [adminTab, setAdminTab] = useState<AdminTab>('governance');
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [scholars, setScholars] = useState<UserProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [usingSamplePayments, setUsingSamplePayments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [togglingAds, setTogglingAds] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [govRes, payRes] = await Promise.all([
        fetchAdminGovernanceData(),
        fetchAllPaymentRecords(),
      ]);
      setAdmins(govRes.admins);
      setScholars(
        govRes.scholars.sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
          return b.xp - a.xp;
        })
      );
      if (payRes.length > 0) {
        setPayments(payRes);
        setUsingSamplePayments(false);
      } else {
        setPayments(SAMPLE_PREVIEW_PAYMENTS);
        setUsingSamplePayments(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load governance directory.');
      setPayments(SAMPLE_PREVIEW_PAYMENTS);
      setUsingSamplePayments(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const adminCount = admins.length;
  const atAdminLimit = adminCount >= MAX_ADMINS_LIMIT;

  const handleRoleOrPlanChange = async (
    target: UserProfile,
    nextRole: UserRole,
    nextPlan: UserPlan
  ) => {
    setBusyUid(target.ownerId);
    setError(null);
    try {
      await adminUpdateUserRoleAndPlan(currentUser.ownerId, target, nextRole, nextPlan);
      onNotify(`Updated ${target.displayName} (${nextRole}, ${nextPlan})`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update scholar permissions.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleAds = async () => {
    if (togglingAds) return;
    setTogglingAds(true);
    setError(null);
    try {
      await onToggleFreeTierAds(!freeTierAdsEnabled);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update global monetization toggle.'
      );
    } finally {
      setTogglingAds(false);
    }
  };

  const totalRevenueInr = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amountInr, 0);

  return (
    <section className="space-y-6">
      {/* Governance Header & 3-Admin Security Lock */}
      <div className="bento-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl glow-pill flex items-center justify-center text-white shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">
                Admin Command Center
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                3-administrator cap · Plan tiers, global ad controls &amp; live payment receipts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-mono-num font-bold">
              Admins: {adminCount} / {MAX_ADMINS_LIMIT}
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Sub-tab Selector: Governance & Scholars | Payment Records */}
        <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={adminTab === 'governance'}
            onClick={() => setAdminTab('governance')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              adminTab === 'governance'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_14px_-4px_rgba(124,92,250,0.45)]'
                : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Governance &amp; Scholars
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={adminTab === 'payments'}
            onClick={() => setAdminTab('payments')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              adminTab === 'payments'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_14px_-4px_rgba(124,92,250,0.45)]'
                : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Payment Records ({payments.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Global Monetization / Free-Tier Ads Toggle Card */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bento-pastel-lavender text-[#6344F5] dark:text-violet-300 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-base">Monetization / Free-Tier Ads</h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {freeTierAdsEnabled
                ? 'Active for Free Scholar tier · Automatically hidden for Plus, Pro, and Admin accounts.'
                : 'Globally paused · All ad banners are hidden across the entire app.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${
              freeTierAdsEnabled
                ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                : 'subtle-surface text-[var(--text-muted)]'
            }`}
          >
            {freeTierAdsEnabled ? 'Ads On (Free Tier)' : 'Ads Off Globally'}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={freeTierAdsEnabled}
            aria-label="Toggle global Free-Tier ads"
            disabled={togglingAds}
            onClick={() => void handleToggleAds()}
            className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
              freeTierAdsEnabled
                ? 'bg-[#7C5CFA]'
                : 'bg-zinc-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                freeTierAdsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {adminTab === 'payments' ? (
        /* LIVE PAYMENT RECORDS TAB */
        <div className="bento-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#7C5CFA]" />
                Subscription Payment Records
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {usingSamplePayments
                  ? 'Showing sample preview rows until the first live checkout completes.'
                  : `Live verified receipts synced from Firestore · Total paid: ₹${totalRevenueInr.toLocaleString()}`}
              </p>
            </div>

            <div className="bento-pastel-mint px-4 py-2 rounded-2xl text-xs font-extrabold font-mono-num text-emerald-800 dark:text-emerald-200">
              Total Paid: ₹{totalRevenueInr.toLocaleString()}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[var(--border-glass)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 pr-4">Student Name</th>
                  <th className="py-3 px-3">Plan</th>
                  <th className="py-3 px-3">Amount (₹)</th>
                  <th className="py-3 px-3">Order ID</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-glass)] text-xs">
                {payments.map((rec) => {
                  const sampleLabel = (rec as PaymentRecord & { sampleDateLabel?: string })
                    .sampleDateLabel;
                  const dateText = rec.createdAt?.toDate
                    ? rec.createdAt.toDate().toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : sampleLabel || 'Today';

                  const statusLabel =
                    rec.status === 'paid'
                      ? 'Paid'
                      : rec.status === 'created'
                        ? 'Pending'
                        : 'Failed';
                  const statusClass =
                    rec.status === 'paid'
                      ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : rec.status === 'created'
                        ? 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400';

                  return (
                    <tr key={rec.id} className="hover:bg-[var(--bg-subtle)]/60 transition-colors">
                      <td className="py-3.5 pr-4 font-bold text-[var(--text-main)]">
                        {rec.studentName}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 font-bold capitalize">
                          {rec.planPurchased} · {rec.billingCycle}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono-num font-extrabold text-[var(--text-main)]">
                        ₹{rec.amountInr.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-3 font-mono-num text-[11px] text-[var(--text-muted)]">
                        {rec.gatewayOrderId}
                      </td>
                      <td className="py-3.5 px-3 font-mono-num text-[var(--text-muted)]">
                        {dateText}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* 3-Admin Roster Card */}
          <div className="bento-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Authorized Administrators</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {atAdminLimit
                    ? 'Security lock active: all 3 administrator slots are filled.'
                    : `${MAX_ADMINS_LIMIT - adminCount} administrator slot(s) remaining.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[0, 1, 2].map((slotIdx) => {
                const admin = admins[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className="subtle-surface rounded-2xl p-4 flex flex-col justify-between gap-2"
                  >
                    <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      Admin Slot {slotIdx + 1}
                    </div>
                    {admin ? (
                      <div>
                        <p className="font-bold text-sm truncate">{admin.displayName}</p>
                        <p className="font-mono-num text-[11px] text-emerald-600 dark:text-emerald-400 truncate mt-0.5">
                          Verified Admin
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]">Available slot</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scholar Directory Table */}
          <div className="bento-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent-primary)]" />
              <h3 className="font-bold text-base">
                Scholar Directory ({scholars.length})
              </h3>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-14 rounded-2xl subtle-surface animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-glass)]">
                {scholars.map((scholar) => {
                  const rank = computeRankFromXp(scholar.xp);
                  const isSelf = scholar.ownerId === currentUser.ownerId;
                  const isScholarAdmin = scholar.role === 'admin';
                  const isBusy = busyUid === scholar.ownerId;

                  return (
                    <div
                      key={scholar.ownerId}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl subtle-surface flex items-center justify-center font-bold text-xs shrink-0">
                          {scholar.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm truncate">
                              {scholar.displayName}
                            </span>
                            {isSelf && (
                              <span className="text-[11px] font-semibold text-[var(--accent-text)]">
                                (You)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {scholar.examTarget} · LVL {rank.level} ·{' '}
                            <span className="font-mono-num">{scholar.xp.toLocaleString()} XP</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <select
                          aria-label={`Plan for ${scholar.displayName}`}
                          disabled={isBusy}
                          value={scholar.plan || 'free'}
                          onChange={(e) =>
                            void handleRoleOrPlanChange(
                              scholar,
                              scholar.role || 'student',
                              e.target.value as UserPlan
                            )
                          }
                          className="life-input px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer"
                        >
                          <option value="free">Free plan</option>
                          <option value="plus">Plus plan</option>
                          <option value="pro">Pro plan</option>
                        </select>

                        <button
                          type="button"
                          disabled={
                            isBusy ||
                            isSelf ||
                            (!isScholarAdmin && atAdminLimit)
                          }
                          onClick={() =>
                            void handleRoleOrPlanChange(
                              scholar,
                              isScholarAdmin ? 'student' : 'admin',
                              scholar.plan || 'free'
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isScholarAdmin
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                              : 'subtle-surface text-[var(--text-main)]'
                          }`}
                        >
                          {isScholarAdmin
                            ? isSelf
                              ? 'Admin (Active)'
                              : 'Revoke Admin'
                            : atAdminLimit
                              ? 'Admin Cap (3/3)'
                              : 'Make Admin'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
