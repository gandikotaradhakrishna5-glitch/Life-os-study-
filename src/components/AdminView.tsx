import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  QrCode,
  Receipt,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  computeRankFromXp,
  DEFAULT_MERCHANT_NAME,
  DEFAULT_UPI_ID,
  MAX_ADMINS_LIMIT,
  type AdminRecord,
  type PaymentRecord,
  type PaymentSettings,
  type UserPlan,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  adminApprovePayment,
  adminRejectPayment,
  adminUpdateUserRoleAndPlan,
  fetchAdminGovernanceData,
  savePaymentSettings,
  subscribeAllPaymentsForAdmin,
} from '../services/lifeOsDb';

interface AdminViewProps {
  currentUser: UserProfile;
  paymentSettings: PaymentSettings;
  onNotify: (msg: string, isError?: boolean) => void;
}

type AdminTab = 'approvals' | 'governance';
type PaymentStatusFilter = 'pending' | 'paid' | 'failed' | 'all';

export function AdminView({
  currentUser,
  paymentSettings,
  onNotify,
}: AdminViewProps) {
  const [adminTab, setAdminTab] = useState<AdminTab>('approvals');
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>('pending');
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [scholars, setScholars] = useState<UserProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [copiedUtrId, setCopiedUtrId] = useState<string | null>(null);

  // Configurable Receiver UPI ID form state
  const [upiDraft, setUpiDraft] = useState(paymentSettings.upiId || DEFAULT_UPI_ID);
  const [merchantDraft, setMerchantDraft] = useState(
    paymentSettings.merchantName || DEFAULT_MERCHANT_NAME
  );
  const [savingUpi, setSavingUpi] = useState(false);

  useEffect(() => {
    setUpiDraft(paymentSettings.upiId || DEFAULT_UPI_ID);
    setMerchantDraft(paymentSettings.merchantName || DEFAULT_MERCHANT_NAME);
  }, [paymentSettings.upiId, paymentSettings.merchantName]);

  const loadGovernance = async () => {
    setLoading(true);
    setError(null);
    try {
      const govRes = await fetchAdminGovernanceData();
      setAdmins(govRes.admins);
      setScholars(
        govRes.scholars.sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
          return b.xp - a.xp;
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load governance directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGovernance();
    const unsub = subscribeAllPaymentsForAdmin((rows) => {
      setPayments(rows);
    });
    return unsub;
  }, []);

  const scholarByUid = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const s of scholars) {
      map.set(s.ownerId, s);
    }
    return map;
  }, [scholars]);

  const counts = useMemo(() => {
    let pending = 0;
    let paid = 0;
    let failed = 0;
    for (const p of payments) {
      if (p.status === 'pending' || p.status === 'created') pending += 1;
      else if (p.status === 'paid') paid += 1;
      else if (p.status === 'failed') failed += 1;
    }
    return { pending, paid, failed, all: payments.length };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    if (statusFilter === 'all') return payments;
    if (statusFilter === 'pending') {
      return payments.filter((p) => p.status === 'pending' || p.status === 'created');
    }
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const totalRevenueInr = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + p.amountInr, 0),
    [payments]
  );

  const adminCount = admins.length;
  const atAdminLimit = adminCount >= MAX_ADMINS_LIMIT;

  const handleCopyUtr = async (paymentId: string, utr: string) => {
    if (!utr) return;
    try {
      await navigator.clipboard?.writeText(utr);
      setCopiedUtrId(paymentId);
      window.setTimeout(() => setCopiedUtrId(null), 1800);
    } catch {
      // Clipboard blocked in sandboxed context
    }
  };

  const handleApprove = async (payment: PaymentRecord) => {
    setBusyPaymentId(payment.id);
    setError(null);
    try {
      await adminApprovePayment(currentUser.ownerId, payment);
      const label =
        payment.billingCycle === 'exam_pass'
          ? 'Exam Season Pass (Pro)'
          : payment.planPurchased.toUpperCase();
      onNotify(`Approved ${payment.studentName}'s ${label} plan!`);
      await loadGovernance();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to approve payment.';
      setError(msg);
      onNotify(msg, true);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleReject = async (payment: PaymentRecord) => {
    setBusyPaymentId(payment.id);
    setError(null);
    try {
      await adminRejectPayment(currentUser.ownerId, payment);
      onNotify(`Rejected UTR for ${payment.studentName}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reject payment.';
      setError(msg);
      onNotify(msg, true);
    } finally {
      setBusyPaymentId(null);
    }
  };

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
      await loadGovernance();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update scholar permissions.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveUpiSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUpi(true);
    setError(null);
    try {
      await savePaymentSettings(currentUser.ownerId, {
        upiId: upiDraft,
        merchantName: merchantDraft,
      });
      onNotify('UPI receiver settings updated across Upgrade Modal');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save UPI settings.';
      setError(msg);
      onNotify(msg, true);
    } finally {
      setSavingUpi(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Governance Header & Tab Bar */}
      <div className="bento-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">
                Admin Command Center
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                UPI Payment Approval Queue · Receiver UPI ID Config · 3-Admin Security Cap
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="bento-pastel-mint px-3.5 py-2 rounded-xl text-xs font-mono-num font-extrabold text-emerald-800 dark:text-emerald-200">
              Verified Paid: ₹{totalRevenueInr.toLocaleString()}
            </div>
            <div className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-mono-num font-bold">
              Admins: {adminCount} / {MAX_ADMINS_LIMIT}
            </div>
            <button
              type="button"
              onClick={() => void loadGovernance()}
              disabled={loading}
              className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Sub-tab Selector: Pending Approvals | Governance, Scholars & UPI Settings */}
        <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={adminTab === 'approvals'}
            onClick={() => setAdminTab('approvals')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              adminTab === 'approvals'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_14px_-4px_rgba(124,92,250,0.45)]'
                : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Pending Approvals
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-extrabold ${
                adminTab === 'approvals'
                  ? 'bg-white/20 text-white'
                  : counts.pending > 0
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {counts.pending}
            </span>
          </button>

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
            Scholars &amp; UPI Settings ({scholars.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {adminTab === 'approvals' ? (
        /* TAB 1: PAYMENT APPROVAL QUEUE */
        <div className="bento-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#7C5CFA]" />
                UPI Payment Approval Queue
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Verify student UTR transaction IDs and activate Plus (₹49) or Pro (₹99) plans immediately.
              </p>
            </div>

            {/* Status Filter Pills: pending | paid | failed | all */}
            <div
              role="group"
              aria-label="Filter payments by status"
              className="inline-flex items-center gap-1 p-1 rounded-full subtle-surface flex-wrap"
            >
              {(
                [
                  { id: 'pending', label: `Pending (${counts.pending})` },
                  { id: 'paid', label: `Paid (${counts.paid})` },
                  { id: 'failed', label: `Failed (${counts.failed})` },
                  { id: 'all', label: `All (${counts.all})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#7C5CFA] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="subtle-surface rounded-2xl p-8 text-center space-y-1.5">
              <p className="font-bold text-sm text-[var(--text-main)]">
                No {statusFilter === 'all' ? '' : statusFilter} payment requests right now
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                When a student submits a 12-digit UTR for Plus or Pro, it will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredPayments.map((rec) => {
                const scholar = scholarByUid.get(rec.userId);
                const studentName = scholar?.displayName || rec.studentName || 'Scholar';
                const studentEmail =
                  rec.studentEmail || scholar?.email || 'Email not recorded';
                const studentClass = rec.classLevel || scholar?.classLevel || '11';
                const studentState = rec.stateName || scholar?.stateName || 'India';
                const isPending = rec.status === 'pending' || rec.status === 'created';
                const isPaid = rec.status === 'paid';
                const isBusy = busyPaymentId === rec.id;

                const timeLabel = rec.createdAt?.toDate
                  ? rec.createdAt.toDate().toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                return (
                  <div
                    key={rec.id}
                    className={`rounded-2xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition ${
                      isPending
                        ? 'border-amber-500/35 bg-amber-500/[0.04]'
                        : 'border-[var(--border-glass)] bg-[var(--bg-subtle)]/40'
                    }`}
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-[var(--text-main)]">
                          {studentName}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-[11px] font-extrabold">
                          {rec.billingCycle === 'exam_pass'
                            ? 'Exam Pass ₹99 (May 2027)'
                            : rec.planPurchased === 'pro'
                              ? 'Pro ₹99/mo'
                              : 'Plus ₹49/mo'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isPaid
                              ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : isPending
                                ? 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPaid ? 'Paid & Activated' : isPending ? 'Pending Approval' : 'Failed / Rejected'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text-main)]">{studentEmail}</span>
                        <span>·</span>
                        <span>
                          Class {studentClass} ({studentState})
                        </span>
                        <span>·</span>
                        <span className="font-mono-num">{timeLabel}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-glass)] text-xs">
                          <span className="text-[11px] font-bold text-[var(--text-muted)]">
                            UTR:
                          </span>
                          <span className="font-mono-num font-extrabold text-[var(--text-main)] select-all">
                            {rec.gatewayPaymentId || '—'}
                          </span>
                          {rec.gatewayPaymentId && (
                            <button
                              type="button"
                              onClick={() => void handleCopyUtr(rec.id, rec.gatewayPaymentId)}
                              className="text-[var(--accent-text)] hover:opacity-80 inline-flex items-center gap-1 font-bold cursor-pointer"
                            >
                              {copiedUtrId === rec.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          Order: {rec.gatewayOrderId}
                        </span>
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(rec)}
                          className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Activate Plan
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReject(rec)}
                          className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject / Invalid UTR
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: UPI PAYMENT SETTINGS, 3-ADMIN ROSTER & SCHOLAR DIRECTORY */
        <>
          {/* Admin UPI ID Configuration Card */}
          <div className="bento-card p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-4 h-4 text-[#7C5CFA]" />
              <div>
                <h3 className="font-bold text-base">Receiver UPI Payment Settings</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Students scan and pay directly to this UPI ID inside the Upgrade Modal.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveUpiSettings}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="admin-upi-id"
                  className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                >
                  Receiver UPI ID
                </label>
                <input
                  id="admin-upi-id"
                  type="text"
                  required
                  maxLength={100}
                  value={upiDraft}
                  onChange={(e) => setUpiDraft(e.target.value)}
                  placeholder="gandikotaradhakrishna5@okaxis"
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="admin-merchant-name"
                  className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                >
                  Display Merchant Name
                </label>
                <input
                  id="admin-merchant-name"
                  type="text"
                  required
                  maxLength={60}
                  value={merchantDraft}
                  onChange={(e) => setMerchantDraft(e.target.value)}
                  placeholder="LIFE OS"
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={savingUpi}
                  className="w-full aura-violet-banner text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingUpi ? 'Saving...' : 'Save UPI ID'}
                </button>
              </div>
            </form>
          </div>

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
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm truncate">
                              {scholar.displayName}
                            </span>
                            {scholar.email && (
                              <span className="text-[11px] text-[var(--text-muted)] truncate">
                                ({scholar.email})
                              </span>
                            )}
                            {isSelf && (
                              <span className="text-[11px] font-semibold text-[var(--accent-text)]">
                                (You)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            Class {scholar.classLevel || '11'} · {scholar.stateName || 'India'} ·{' '}
                            {scholar.examTarget} · LVL {rank.level} ·{' '}
                            <span className="font-mono-num">{scholar.xp.toLocaleString()} XP</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        {!isScholarAdmin && (
                          <select
                            aria-label={`Role for ${scholar.displayName}`}
                            disabled={isBusy}
                            value={scholar.role === 'teacher' ? 'teacher' : 'student'}
                            onChange={(e) =>
                              void handleRoleOrPlanChange(
                                scholar,
                                e.target.value as 'student' | 'teacher',
                                scholar.plan || 'free'
                              )
                            }
                            className="life-input px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer"
                          >
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                          </select>
                        )}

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
                          disabled={isBusy || isSelf || (!isScholarAdmin && atAdminLimit)}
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
