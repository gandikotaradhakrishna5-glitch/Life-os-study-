import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';

export type PublicInfoTab = 'about' | 'privacy' | 'contact';

interface PublicInfoModalProps {
  open: boolean;
  initialTab?: PublicInfoTab;
  onClose: () => void;
}

const SUPPORT_EMAIL = 'gandikotaradhakrishna5@gmail.com';

export function PublicInfoModal({
  open,
  initialTab = 'about',
  onClose,
}: PublicInfoModalProps) {
  const [activeTab, setActiveTab] = useState<PublicInfoTab>(initialTab);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setCopiedEmail(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="About LIFE OS, Privacy Policy, and Contact"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-zinc-950/50 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col bento-surface-solid rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-glass)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-main)]">
              LIFE OS — Platform Information &amp; Policies
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Educational Study &amp; Exam Operating System · Public Information
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close information modal"
            className="p-2 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Platform policy sections"
          className="px-6 pt-4 pb-3 border-b border-[var(--border-glass)] flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: 'about', label: 'About LIFE OS', icon: BookOpen },
              { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
              { id: 'contact', label: 'Contact', icon: Mail },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#7C5CFA] text-white'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-[13px] leading-relaxed text-[var(--text-muted)]">
          {activeTab === 'about' && (
            <article className="space-y-4">
              <div className="bento-pastel-lavender rounded-2xl p-4 space-y-1.5">
                <h3 className="text-sm font-extrabold text-[var(--text-main)]">
                  What is LIFE OS?
                </h3>
                <p className="text-[var(--text-main)]/85">
                  LIFE OS is an independent educational study and exam preparation web application
                  built for Class 1–12 students, Telangana &amp; Andhra Pradesh Intermediate (IPE)
                  learners, JEE aspirants, and classroom educators.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-extrabold text-[var(--text-main)]">
                  Core Educational Features
                </h4>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong className="text-[var(--text-main)]">Syllabus &amp; Blueprint Tracking:</strong>{' '}
                    Structured chapter mastery trackers for Class 11–12 JEE PCM and TG/AP
                    Intermediate IPE subjects with exact weightage and gunshot question indicators.
                  </li>
                  <li>
                    <strong className="text-[var(--text-main)]">Previous Year Questions &amp; Active Recall:</strong>{' '}
                    Curated solved board and competitive exam questions, spaced-repetition
                    flashcards, and a 1-Day Exam Rescue revision hub.
                  </li>
                  <li>
                    <strong className="text-[var(--text-main)]">Deep Focus &amp; Timetable Engine:</strong>{' '}
                    Distraction-free Pomodoro focus sprints, daily timetable checklists, smart
                    formula notes, and verified official NCERT &amp; state textbook resources.
                  </li>
                  <li>
                    <strong className="text-[var(--text-main)]">Teacher Studio:</strong>{' '}
                    Dedicated classroom management, lesson deck builder, and live chalkboard
                    presentation mode for educators.
                  </li>
                </ul>
              </div>

              <p>
                LIFE OS is available free of charge for core student features, supported by
                non-intrusive banner advertising on Free student accounts and optional ad-free
                Plus, Pro, and Exam Season Pass upgrades.
              </p>
            </article>
          )}

          {activeTab === 'privacy' && (
            <article className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[var(--text-main)]">
                  Privacy Policy
                </h3>
                <p className="text-[11px]">Last updated: December 2026</p>
              </div>

              <section className="space-y-1.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
                  1. Information We Collect
                </h4>
                <p>
                  When you sign in to LIFE OS using Google Authentication, we store your display
                  name, email address, and student-created educational data (syllabus progress,
                  study timers, timetable tasks, flashcards, smart notes, classroom enrollments,
                  and voluntary UPI UTR references submitted for plan upgrades) so your workspace
                  syncs securely across your devices.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
                  2. Advertising &amp; Google AdSense Cookies
                </h4>
                <p>
                  To keep core study features free, LIFE OS displays lightweight Google AdSense
                  banner advertisements on Free-tier student accounts. Third-party vendors,
                  including Google, use cookies to serve ads based on a user&apos;s prior visits to
                  this application or other websites. Google&apos;s use of advertising cookies
                  enables it and its partners to serve ads based on your visits to this site and
                  other sites on the Internet.
                </p>
                <p>
                  You may opt out of personalized advertising at any time by visiting{' '}
                  <a
                    href="https://adssettings.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#6344F5] dark:text-violet-300 underline"
                  >
                    Google Ads Settings
                  </a>
                  . Upgrading to Plus, Pro, or Exam Season Pass—or using a Teacher/Admin account—
                  removes all advertisements across LIFE OS immediately. Ads are never shown during
                  active timed mock tests, Pomodoro focus timers, or Live Chalkboard mode.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
                  3. Data Protection &amp; Sharing
                </h4>
                <p>
                  We do not sell, rent, or trade your personal information or study records to
                  third parties. All traffic is transmitted over encrypted HTTPS connections and
                  protected by account-scoped database security rules.
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
                  4. Account Deletion &amp; Data Requests
                </h4>
                <p>
                  You may request deletion of your LIFE OS account and associated study data at any
                  time by emailing{' '}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-bold text-[#6344F5] dark:text-violet-300 underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>{' '}
                  from your registered email address.
                </p>
              </section>
            </article>
          )}

          {activeTab === 'contact' && (
            <article className="space-y-4">
              <div className="bento-pastel-mint rounded-2xl p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--text-main)]">
                  Contact LIFE OS Support
                </h3>
                <p className="text-[var(--text-main)]/85">
                  Reach out for student or teacher account help, UPI subscription verification,
                  syllabus feedback, privacy requests, or content inquiries.
                </p>
              </div>

              <div className="subtle-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Official Support Email
                  </p>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}?subject=LIFE%20OS%20Support%20Inquiry`}
                    className="font-mono-num text-xs sm:text-sm font-bold text-[#6344F5] dark:text-violet-300 hover:underline break-all"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(SUPPORT_EMAIL);
                    setCopiedEmail(true);
                    window.setTimeout(() => setCopiedEmail(false), 1800);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[var(--border-glass)] text-xs font-bold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Email
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="subtle-surface rounded-2xl p-4 space-y-1">
                  <p className="text-xs font-extrabold text-[var(--text-main)]">
                    Response Time
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    UPI plan verifications are typically processed within 30 minutes; general
                    support inquiries are answered within 24 hours.
                  </p>
                </div>
                <div className="subtle-surface rounded-2xl p-4 space-y-1">
                  <p className="text-xs font-extrabold text-[var(--text-main)]">
                    Region &amp; Audience
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    India (Telangana, Andhra Pradesh, CBSE &amp; JEE/NEET Student &amp; Educator
                    Community).
                  </p>
                </div>
              </div>
            </article>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
          <span>© {new Date().getFullYear()} LIFE OS · Educational Study Platform</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full aura-violet-banner text-white font-bold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
