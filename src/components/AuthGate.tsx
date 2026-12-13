import { useEffect, useMemo, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { BOARD_SYLLABUS } from '../data/boardSyllabus';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import { PREVIOUS_QUESTIONS } from '../data/previousQuestions';
import { auth, googleProvider } from '../firebase';
import heroWorkspaceImg from '../assets/images/lifeos_hero_workspace_1796921213407.jpg';
import ipadPreviewImg from '../assets/images/lifeos_ipad_preview_1796921212442.jpg';
import { PublicInfoModal, type PublicInfoTab } from './PublicInfoModal';

type ExplorerTab = 'ipe' | 'jee' | 'pyq';
type BillingCycle = 'monthly' | 'annual';

const FOCUS_PRESET_SECONDS = 25 * 60;

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [ipadImgError, setIpadImgError] = useState(false);

  // Interactive Focus Preview State
  const [demoSeconds, setDemoSeconds] = useState(FOCUS_PRESET_SECONDS);
  const [demoRunning, setDemoRunning] = useState(false);

  // Interactive Syllabus & PYQ Explorer State
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>('ipe');
  const [expandedPyqId, setExpandedPyqId] = useState<string>('pyq-1');

  // Pricing Billing Cycle State
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');

  // Public About / Privacy Policy / Contact Modal State
  const [infoModalTab, setInfoModalTab] = useState<PublicInfoTab | null>(() => {
    if (typeof window === 'undefined') return null;
    const h = window.location.hash.replace('#', '').toLowerCase();
    if (h === 'about' || h === 'privacy' || h === 'contact') return h;
    return null;
  });

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.replace('#', '').toLowerCase();
      if (h === 'about' || h === 'privacy' || h === 'contact') {
        setInfoModalTab(h);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openInfoTab = (tab: PublicInfoTab) => {
    setInfoModalTab(tab);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${tab}`);
    }
  };

  const closeInfoModal = () => {
    setInfoModalTab(null);
    if (typeof window !== 'undefined' && ['#about', '#privacy', '#contact'].includes(window.location.hash.toLowerCase())) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  useEffect(() => {
    if (!demoRunning) return;
    const id = window.setInterval(() => {
      setDemoSeconds((prev) => {
        if (prev <= 1) {
          setDemoRunning(false);
          return FOCUS_PRESET_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [demoRunning]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const sampleIpeChapters = useMemo(
    () => BOARD_SYLLABUS.filter((c) => c.isGunshot).slice(0, 6),
    []
  );

  const sampleJeeChapters = useMemo(() => JEE_SYLLABUS.slice(0, 6), []);

  const samplePyqs = useMemo(() => PREVIOUS_QUESTIONS.slice(0, 4), []);

  const demoProgressPct =
    ((FOCUS_PRESET_SECONDS - demoSeconds) / FOCUS_PRESET_SECONDS) * 100;

  return (
    <div className="min-h-screen relative z-10 text-[var(--text-main)]">
      {/* TOP BAR CONTRACT: 3 Zones separated by gap-8 (Brand wordmark | 4 nav links | 1 primary CTA) */}
      <header className="border-b border-[var(--border-glass)] bg-[var(--bg-base)]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-extrabold tracking-tight text-[var(--text-main)] whitespace-nowrap shrink-0"
          >
            LIFE OS
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-[var(--text-muted)]"
          >
            <a
              href="#modules"
              className="hover:text-[var(--text-main)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#syllabus"
              className="hover:text-[var(--text-main)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Syllabus
            </a>
            <a
              href="#copilot"
              className="hover:text-[var(--text-main)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Co-Pilot
            </a>
            <a
              href="#pricing"
              className="hover:text-[var(--text-main)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="aura-violet-banner text-white px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
            >
              {signingIn ? 'Connecting...' : 'Open Workspace'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-6xl mx-auto px-6 py-12 md:py-16 space-y-20">
        {/* SECTION 1: HERO (PROPOSITION) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-5">
              <p className="text-xs font-semibold text-[#6344F5] dark:text-violet-300">
                Student Operating System · JEE &amp; TG/AP Intermediate
              </p>

              <h1 className="text-[clamp(2.25rem,4vw,3.75rem)] font-extrabold tracking-tight leading-[1.08] [text-wrap:balance]">
                One calm workspace for JEE mastery, IPE boards, and daily focus.
              </h1>

              <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
                Track every Class 11 and 12 chapter blueprint, drill gunshot board questions, run
                25-minute focus timers synced to subject XP, and get step-by-step derivations from
                your AI Study Co-Pilot.
              </p>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  className="aura-violet-banner text-white px-6 py-3 rounded-xl text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
                >
                  <span>{signingIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href="#syllabus"
                  className="px-4 py-3 text-sm font-semibold text-[var(--text-main)] hover:text-[#6344F5] dark:hover:text-violet-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Browse live syllabus
                </a>
              </div>
            </div>

            {/* Quiet Proof Strip directly supporting the hero proposition */}
            <div className="pt-6 border-t border-[var(--border-glass)] grid grid-cols-3 gap-6">
              <div>
                <p className="font-mono-num text-xl sm:text-2xl font-extrabold text-[var(--text-main)]">
                  {JEE_SYLLABUS.length}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">JEE PCM chapters</p>
              </div>
              <div>
                <p className="font-mono-num text-xl sm:text-2xl font-extrabold text-[var(--text-main)]">
                  {BOARD_SYLLABUS.length}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">TG &amp; AP IPE units</p>
              </div>
              <div>
                <p className="font-mono-num text-xl sm:text-2xl font-extrabold text-[var(--text-main)]">
                  +4 / -1
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">Daily mock scoring</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <div className="bento-card overflow-hidden flex-1 flex flex-col justify-between">
              <div className="relative flex-1 min-h-[280px] lg:min-h-[380px] bg-[#F3EEFF] dark:bg-violet-950/40">
                {!heroImgError ? (
                  <img
                    src={heroWorkspaceImg}
                    alt="Minimalist sunlit oak study desk with notebook and digital planner"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover lg:h-full"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bento-pastel-lavender">
                    <BookOpen className="w-10 h-10 text-[#7C5CFA] mb-3" />
                    <p className="text-sm font-bold text-[var(--text-main)]">
                      LIFE OS Study Workspace
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Deep Focus · Smart Notes · JEE &amp; IPE Hub
                    </p>
                  </div>
                )}
              </div>
              <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] border-t border-[var(--border-glass)]">
                <span>Cloud sync across devices via Firebase</span>
                <span>Offline PWA support</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: CORE CAPABILITIES (ASYMMETRIC BENTO GRID) */}
        <section id="modules" className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#6344F5] dark:text-violet-300">
              Core Study Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight [text-wrap:balance]">
              Built for the full cycle from daily focus blocks to final board exams.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 01. Wide Interactive Card: Live Deep Focus Timer Preview */}
            <article className="bento-card md:col-span-2 p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-3 max-w-md">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  01 · Focus Engine
                </p>
                <h3 className="text-xl font-extrabold tracking-tight">
                  Deep Focus Timer &amp; Subject Velocity
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Every Pomodoro sprint logs directly against Physics, Chemistry, or Mathematics,
                  updating your weekly study chart, daily XP, and classmate study presence.
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Try the live 25-minute session preview alongside.
                </p>
              </div>

              <div className="bento-pastel-lavender rounded-2xl p-5 w-full sm:w-64 shrink-0 space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#6344F5] dark:text-violet-300">
                  <span>Physics Sprint</span>
                  <span className="font-mono-num">{Math.round(demoProgressPct)}%</span>
                </div>

                <p className="font-mono-num text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
                  {formatClock(demoSeconds)}
                </p>

                <div className="h-1.5 w-full rounded-full bg-white/70 dark:bg-slate-900/60 overflow-hidden">
                  <div
                    className="h-full bg-[#7C5CFA] transition-all duration-300"
                    style={{ width: `${Math.max(4, demoProgressPct)}%` }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDemoRunning((r) => !r)}
                    className="flex-1 bg-[#7C5CFA] text-white py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition whitespace-nowrap"
                  >
                    {demoRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Start</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Reset preview timer"
                    onClick={() => {
                      setDemoRunning(false);
                      setDemoSeconds(FOCUS_PRESET_SECONDS);
                    }}
                    className="p-2 rounded-xl bg-white/80 dark:bg-slate-800/80 text-[var(--text-main)] cursor-pointer hover:bg-white dark:hover:bg-slate-800 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>

            {/* 02. TG & AP IPE Board Hub */}
            <article className="bento-card p-7 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  02 · Intermediate Boards
                </p>
                <h3 className="text-xl font-extrabold tracking-tight">
                  TG &amp; AP IPE Blueprints
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Filter Class 11 and 12 chapters across Maths 1A/1B/2A/2B, Physics, Chemistry,
                  English, and Sanskrit by exact 8M, 7M, 4M, and 2M blueprint weightage.
                </p>
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)] pt-3 border-t border-[var(--border-glass)]">
                Includes Gunshot chapter flags and completion status
              </p>
            </article>

            {/* 03. Previous Questions & 1-Day Exam Rescue */}
            <article className="bento-card p-7 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  03 · Active Recall &amp; Cram
                </p>
                <h3 className="text-xl font-extrabold tracking-tight">
                  PYQ Bank &amp; 1-Day Rescue
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Browse solved TG IPE, AP IPE, and JEE Main questions, save tricky items as memory
                  cards, and drill priority formulas in 24-hour cram mode.
                </p>
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)] pt-3 border-t border-[var(--border-glass)]">
                Spaced repetition intervals with Easy/Hard scheduling
              </p>
            </article>

            {/* 04. Wide Visual Feature: AI Study Co-Pilot & Smart Formula Vault */}
            <article
              id="copilot"
              className="bento-card md:col-span-2 overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch"
            >
              <div className="sm:col-span-7 p-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    04 · AI Co-Pilot &amp; Formula Vault
                  </p>
                  <h3 className="text-xl font-extrabold tracking-tight">
                    Smart Notes paired with instant derivations
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Keep structured chapter notes alongside dedicated formula snippets. Send any PYQ
                    or board topic straight to the AI Study Co-Pilot for concise proofs, common
                    traps, and rapid quiz drills.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-muted)] pt-3 border-t border-[var(--border-glass)]">
                  <span>One-click note quizzing</span>
                  <span aria-hidden="true">·</span>
                  <span>8M/7M marking scheme hints</span>
                </div>
              </div>

              <div className="sm:col-span-5 min-h-[220px] bg-[#EBF6FF] dark:bg-slate-900">
                {!ipadImgError ? (
                  <img
                    src={ipadPreviewImg}
                    alt="Mathematics grid notebook and digital formula cards on a tablet"
                    referrerPolicy="no-referrer"
                    onError={() => setIpadImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full p-6 flex items-center justify-center text-xs font-semibold text-[var(--text-muted)]">
                    Smart Formula Vault &amp; AI Co-Pilot
                  </div>
                )}
              </div>
            </article>
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE SYLLABUS & PYQ EXPLORER (PROOF) */}
        <section id="syllabus" className="bento-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--border-glass)]">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#6344F5] dark:text-violet-300">
                Interactive Curriculum Preview
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight">
                Inspect real chapters and solved board papers
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Curriculum preview tabs"
              className="inline-flex items-center gap-1 p-1 rounded-xl subtle-surface"
            >
              <button
                type="button"
                role="tab"
                aria-selected={explorerTab === 'ipe'}
                onClick={() => setExplorerTab('ipe')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  explorerTab === 'ipe'
                    ? 'bg-white dark:bg-slate-800 text-[var(--text-main)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                TG &amp; AP IPE
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={explorerTab === 'jee'}
                onClick={() => setExplorerTab('jee')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  explorerTab === 'jee'
                    ? 'bg-white dark:bg-slate-800 text-[var(--text-main)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                JEE Class 11–12
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={explorerTab === 'pyq'}
                onClick={() => setExplorerTab('pyq')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  explorerTab === 'pyq'
                    ? 'bg-white dark:bg-slate-800 text-[var(--text-main)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                Solved PYQs
              </button>
            </div>
          </div>

          {explorerTab === 'ipe' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sampleIpeChapters.map((ch) => (
                <div
                  key={ch.id}
                  className="p-4 rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-base)]/60 space-y-2"
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    Class {ch.classLevel} · {ch.subject} · Gunshot Priority
                  </p>
                  <h3 className="text-sm font-bold text-[var(--text-main)]">{ch.chapterName}</h3>
                  <p className="font-mono-num text-xs font-semibold text-[#6344F5] dark:text-violet-300">
                    Blueprint: {ch.ipeBlueprint}
                  </p>
                </div>
              ))}
            </div>
          )}

          {explorerTab === 'jee' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sampleJeeChapters.map((ch) => (
                <div
                  key={ch.id}
                  className="p-4 rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-base)]/60 space-y-2"
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    Class {ch.classLevel} · {ch.subject} · {ch.weightage} Weightage
                  </p>
                  <h3 className="text-sm font-bold text-[var(--text-main)]">{ch.chapterName}</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {ch.oneDayPriority
                      ? 'Included in 1-Day Exam Rescue priority drill'
                      : 'Core concept revision & accuracy tracking'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {explorerTab === 'pyq' && (
            <div className="divide-y divide-[var(--border-glass)]">
              {samplePyqs.map((pyq) => {
                const isOpen = expandedPyqId === pyq.id;
                return (
                  <div key={pyq.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-3xl">
                        <p className="text-xs text-[var(--text-muted)]">
                          {pyq.yearTag} · Class {pyq.classLevel} · {pyq.subject} · {pyq.marksType}
                        </p>
                        <p className="text-sm font-semibold text-[var(--text-main)] leading-relaxed">
                          {pyq.questionText}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedPyqId(isOpen ? '' : pyq.id)}
                        className="subtle-surface px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>{isOpen ? 'Hide solution' : 'View solution'}</span>
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="bento-pastel-lavender rounded-xl p-4 text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                        {pyq.solutionText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 4: STUDENT SUBSCRIPTION PLANS (PRICING) */}
        <section id="pricing" className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#6344F5] dark:text-violet-300">
                Simple Student Pricing
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Start free, upgrade via UPI only when you want Plus or Pro tools
              </h2>
            </div>

            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center gap-1 p-1 rounded-xl subtle-surface"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-[var(--text-main)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-800 text-[var(--text-main)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Yearly Overview
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bento-card p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold">Free</h3>
                  <p className="font-mono-num text-2xl font-extrabold mt-2">₹0</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Core Class 1–12 syllabus tracker, daily timetable, basic notes &amp; leaderboard.
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs text-[var(--text-main)]">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>Core Class 1–12 JEE &amp; Board syllabus tracker</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>Daily timetable, basic notes &amp; leaderboard</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="subtle-surface w-full py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer hover:text-[var(--accent-text)] transition whitespace-nowrap"
              >
                Start Free Workspace
              </button>
            </div>

            <div className="bento-card p-6 ring-2 ring-[#7C5CFA] flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold">Plus</h3>
                  <p className="font-mono-num text-2xl font-extrabold mt-2">
                    {billingCycle === 'annual' ? '₹49 / month' : '₹49 / month'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Unlimited AI Study Co-Pilot, IPE Gunshot Questions, Mistake Vault &amp; AI Retest.
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs text-[var(--text-main)]">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>Unlimited AI Study Co-Pilot &amp; IPE Gunshot Questions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>Mistake Vault &amp; AI Retest drills</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="aura-violet-banner text-white w-full py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer hover:opacity-95 transition whitespace-nowrap"
              >
                Get Plus with Google
              </button>
            </div>

            <div className="bento-card p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold">Pro</h3>
                  <p className="font-mono-num text-2xl font-extrabold mt-2">
                    {billingCycle === 'annual' ? '₹99 / month' : '₹99 / month'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Everything in Plus + 1-Day Exam Rescue Mode, Full PYQ Vault &amp; priority AI mocks.
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs text-[var(--text-main)]">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>1-Day Exam Rescue Mode &amp; Full PYQ Vault solutions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#7C5CFA] shrink-0 mt-0.5" />
                    <span>Priority AI mocks &amp; complete transcript analytics</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="subtle-surface w-full py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer hover:text-[var(--accent-text)] transition whitespace-nowrap"
              >
                Get Pro with Google
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 5: FINAL CONVERSION BLOCK */}
        <section className="aura-violet-banner rounded-3xl p-8 sm:p-10 text-white flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight [text-wrap:balance]">
              Ready to organize your semester in one workspace?
            </h2>
            <p className="text-sm text-white/85">
              Sign in with Google to initialize your personal JEE &amp; Board syllabus tracker,
              focus timer, and synced study notes.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="bg-white text-[#6344F5] px-6 py-3 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
          >
            <span>{signingIn ? 'Connecting...' : 'Launch LIFE OS'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* QUIET FOOTER WITH PUBLIC ABOUT / PRIVACY POLICY / CONTACT */}
      <footer className="border-t border-[var(--border-glass)] mt-8">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span className="font-extrabold text-[var(--text-main)]">LIFE OS</span>
            <span aria-hidden="true">·</span>
            <span>Student Operating System</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="#modules" className="hover:text-[var(--text-main)] transition-colors">
              Modules
            </a>
            <a href="#syllabus" className="hover:text-[var(--text-main)] transition-colors">
              Syllabus
            </a>
            <a href="#copilot" className="hover:text-[var(--text-main)] transition-colors">
              AI Co-Pilot
            </a>
            <a href="#pricing" className="hover:text-[var(--text-main)] transition-colors">
              Pricing
            </a>
            <span aria-hidden="true" className="text-[var(--border-glass)]">
              |
            </span>
            <div className="inline-flex items-center gap-2 font-semibold">
              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  openInfoTab('about');
                }}
                className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
              >
                About
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="#privacy"
                onClick={(e) => {
                  e.preventDefault();
                  openInfoTab('privacy');
                }}
                className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  openInfoTab('contact');
                }}
                className="hover:text-[var(--text-main)] hover:underline underline-offset-4 cursor-pointer"
              >
                Contact
              </a>
            </div>
          </div>
        </div>
      </footer>

      <PublicInfoModal
        open={infoModalTab !== null}
        initialTab={infoModalTab ?? 'about'}
        onClose={closeInfoModal}
      />
    </div>
  );
}
