import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Compass,
  Copy,
  Crown,
  LogOut,
  Moon,
  Plus,
  Presentation,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import type {
  ClassLevel,
  PaidPlanTier,
  PaymentRecord,
  ThemeId,
  UserProfile,
} from '../types';
import { PublicInfoModal, type PublicInfoTab } from './PublicInfoModal';

const CLASS_LEVELS: ClassLevel[] = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
];

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  userEmail: string | null;
  userPayments: PaymentRecord[];
  theme: ThemeId;
  teacherPreview?: boolean;
  onToggleTeacherPreview?: () => void;
  onSwitchWorkspaceRole?: (nextRole: 'student' | 'teacher') => Promise<void>;
  onSwitchTheme: (nextTheme: ThemeId) => Promise<void>;
  onOpenWelcomeTour: () => void;
  onOpenUpgrade: (tier?: PaidPlanTier, featureLabel?: string) => void;
  onOpenAdmin?: () => void;
  onSaveProfile: (updates: {
    displayName: string;
    examTarget: string;
    classLevel: ClassLevel;
    stateName: string;
    dailyFocusGoalMinutes: number;
    dailyWaterGoal: number;
    subjects: string[];
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileModal({
  open,
  onClose,
  profile,
  userEmail,
  userPayments,
  theme,
  teacherPreview = false,
  onToggleTeacherPreview,
  onSwitchWorkspaceRole,
  onSwitchTheme,
  onOpenWelcomeTour,
  onOpenUpgrade,
  onOpenAdmin,
  onSaveProfile,
  onSignOut,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [examTarget, setExamTarget] = useState(profile.examTarget);
  const [classLevel, setClassLevel] = useState<ClassLevel>(profile.classLevel || '11');
  const [stateName, setStateName] = useState(profile.stateName || 'Telangana');
  const [focusGoalHours, setFocusGoalHours] = useState(
    String(Number((profile.dailyFocusGoalMinutes / 60).toFixed(1)))
  );
  const [waterGoal, setWaterGoal] = useState(String(profile.dailyWaterGoal));
  const [subjects, setSubjects] = useState<string[]>(profile.subjects);
  const [newSubject, setNewSubject] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<PublicInfoTab | null>(null);

  const pendingPayment = useMemo(
    () => userPayments.find((p) => p.status === 'pending') ?? null,
    [userPayments]
  );

  useEffect(() => {
    if (open) {
      setDisplayName(profile.displayName);
      setExamTarget(profile.examTarget);
      setClassLevel(profile.classLevel || '11');
      setStateName(profile.stateName || 'Telangana');
      setFocusGoalHours(String(Number((profile.dailyFocusGoalMinutes / 60).toFixed(1))));
      setWaterGoal(String(profile.dailyWaterGoal));
      setSubjects(profile.subjects);
      setNewSubject('');
      setCopiedUid(false);
    }
  }, [open, profile]);

  if (!open) return null;

  const handleAddSubject = () => {
    const trimmed = newSubject.trim().slice(0, 40);
    if (!trimmed) return;
    if (subjects.length >= 12) return;
    if (subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setNewSubject('');
      return;
    }
    setSubjects((prev) => [...prev, trimmed]);
    setNewSubject('');
  };

  const handleRemoveSubject = (sub: string) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((s) => s !== sub));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedHours = Math.max(0.5, Math.min(16, Number(focusGoalHours) || 5));
      await onSaveProfile({
        displayName,
        examTarget,
        classLevel,
        stateName: stateName.trim() || 'Telangana',
        dailyFocusGoalMinutes: Math.round(parsedHours * 60),
        dailyWaterGoal: Math.max(1, Math.min(20, Number(waterGoal) || 8)),
        subjects,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const currentPlan: string = profile.plan || 'free';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-zinc-950/45 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bento-surface-solid rounded-3xl p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-glass)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl aura-violet-banner flex items-center justify-center text-white">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight">Student Profile &amp; Preset</h3>
              <p className="text-xs text-[var(--text-muted)]">
                {userEmail ? `${userEmail} · ` : ''}
                <span className="capitalize">{profile.role || 'student'}</span> ·{' '}
                <span className="capitalize font-semibold text-[var(--accent-text)]">
                  {currentPlan} plan
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
            aria-label="Close profile settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subscription Plan & Pending Verification Status */}
        <div className="bento-pastel-lavender rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Subscription Tier
              </p>
              <p className="text-sm font-extrabold text-[var(--text-main)] capitalize flex items-center gap-1.5 mt-0.5">
                <Crown className="w-4 h-4 text-[#7C5CFA]" />
                {currentPlan === 'exam_pass'
                  ? 'Exam Season Pass (₹99)'
                  : currentPlan === 'pro'
                    ? 'Pro Scholar (₹99/mo)'
                    : currentPlan === 'plus'
                      ? 'Plus Scholar (₹49/mo)'
                      : 'Free Plan (₹0)'}
              </p>
            </div>

            {currentPlan !== 'pro' && currentPlan !== 'exam_pass' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpgrade(currentPlan === 'plus' ? 'pro' : 'plus');
                }}
                className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition"
              >
                <Crown className="w-3.5 h-3.5" />
                {currentPlan === 'plus' ? 'Upgrade to Pro' : 'Upgrade to Plus / Pro'}
              </button>
            )}
          </div>

          {pendingPayment && (
            <div className="px-3 py-2 rounded-xl bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                Pending Admin Verification (Usually under 30 mins)
              </span>
              <span className="font-mono-num text-[11px] uppercase shrink-0">
                {pendingPayment.planPurchased} · UTR {pendingPayment.gatewayPaymentId}
              </span>
            </div>
          )}
        </div>

        {/* Appearance + Welcome Tour + Optional Admin Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="group"
            aria-label="Theme switcher"
            className="inline-flex items-center p-1 rounded-full subtle-surface"
          >
            {(
              [
                { id: 'light', label: 'Aura Light', icon: Sun },
                { id: 'obsidian', label: 'Dark', icon: Moon },
                { id: 'violet', label: 'Violet', icon: Sparkles },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void onSwitchTheme(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-[#7C5CFA] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWelcomeTour();
              }}
              className="px-3 py-1.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              <Compass className="w-3.5 h-3.5" />
              Welcome Tour
            </button>

            {profile.role === 'admin' && onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="px-3 py-1.5 rounded-full bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
          </div>
        </div>

        {/* Workspace Mode Switcher: Student OS vs Teacher Studio */}
        <div className="subtle-surface rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Workspace Mode
            </p>
            <p className="text-xs font-semibold text-[var(--text-main)]">
              {profile.role === 'admin'
                ? 'Admin access preserved · preview Teacher Studio anytime'
                : 'Switch between Student Study OS & Teacher Studio'}
            </p>
          </div>
          {profile.role === 'admin' ? (
            onToggleTeacherPreview && (
              <button
                type="button"
                onClick={() => {
                  onToggleTeacherPreview();
                  onClose();
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  teacherPreview
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                {teacherPreview ? 'Exit Teacher Preview' : 'Open Teacher Studio'}
              </button>
            )
          ) : (
            onSwitchWorkspaceRole && (
              <div className="inline-flex items-center p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-glass)]">
                <button
                  type="button"
                  onClick={() => void onSwitchWorkspaceRole('student')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    profile.role !== 'teacher'
                      ? 'bg-[#7C5CFA] text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Student OS
                </button>
                <button
                  type="button"
                  onClick={() => void onSwitchWorkspaceRole('teacher')}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    profile.role === 'teacher'
                      ? 'bg-emerald-600 text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Teacher Studio
                </button>
              </div>
            )
          )}
        </div>

        <div className="subtle-surface px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">Account UID</p>
            <p className="font-mono-num text-xs truncate">{profile.ownerId}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(profile.ownerId);
              setCopiedUid(true);
              window.setTimeout(() => setCopiedUid(false), 1800);
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold hover:bg-[var(--bg-subtle)] text-[var(--accent-text)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedUid ? 'Copied' : 'Copy'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Exam / Study Target
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={examTarget}
                onChange={(e) => setExamTarget(e.target.value)}
                placeholder="e.g., JEE & Board Prep"
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Class (1–12)
              </label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {CLASS_LEVELS.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                State / Board Region
              </label>
              <input
                type="text"
                maxLength={60}
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g., Telangana, Andhra Pradesh"
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Daily Focus Goal (hours)
              </label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                max={16}
                value={focusGoalHours}
                onChange={(e) => setFocusGoalHours(e.target.value)}
                className="life-input font-mono-num w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Daily Hydration Goal (cups)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={waterGoal}
                onChange={(e) => setWaterGoal(e.target.value)}
                className="life-input font-mono-num w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-2">
              Subjects ({subjects.length}/12)
            </label>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {subjects.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full subtle-surface text-xs font-semibold"
                >
                  {sub}
                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSubject(sub)}
                      className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      aria-label={`Remove ${sub}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={40}
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubject();
                  }
                }}
                placeholder="Add subject (e.g., Biology, CS, Economics)..."
                className="life-input flex-1 px-3.5 py-2 rounded-xl text-xs"
              />
              <button
                type="button"
                onClick={handleAddSubject}
                className="subtle-surface px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[var(--border-glass)]">
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full subtle-surface text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="aura-violet-banner text-white px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>

        {/* Public Policy & Contact Footer */}
        <div className="pt-2 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[var(--text-muted)]">
          <button
            type="button"
            onClick={() => setInfoModalTab('about')}
            className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
          >
            About
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setInfoModalTab('privacy')}
            className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
          >
            Privacy Policy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setInfoModalTab('contact')}
            className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
          >
            Contact
          </button>
        </div>
      </div>

      <PublicInfoModal
        open={infoModalTab !== null}
        initialTab={infoModalTab ?? 'about'}
        onClose={() => setInfoModalTab(null)}
      />
    </div>
  );
}
