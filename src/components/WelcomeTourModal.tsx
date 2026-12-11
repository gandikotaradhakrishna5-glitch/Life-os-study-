import { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

interface WelcomeTourModalProps {
  open: boolean;
  displayName: string;
  onComplete: () => void;
}

const TOUR_SLIDES = [
  {
    headline: 'Level Up Your Learning Journey',
    subtitle:
      'Personalized lessons, daily goals, and smart progress tracking — all in one place.',
    caption: 'Stay consistent. Stay focused.',
    footerNote: 'No pressure. Just progress.',
  },
  {
    headline: 'JEE Class 11 & 12 Command Hub',
    subtitle:
      'Track all 55 PCM chapters, save 1-Day Exam Rescue memory cards, and solve daily AI-cached mocks.',
    caption: 'Physics · Chemistry · Mathematics',
    footerNote: 'Built for daily consistency.',
  },
  {
    headline: 'Smart Progress & AI Co-Pilot',
    subtitle:
      'Monitor your weekly learning bars, cumulative GPA, spaced flashcards, and study circle rankings.',
    caption: 'Instant derivations & step-by-step hints.',
    footerNote: 'Your study rhythm, synced everywhere.',
  },
];

export function WelcomeTourModal({ open, displayName, onComplete }: WelcomeTourModalProps) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const slide = TOUR_SLIDES[stepIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome Tour"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={onComplete}
        className="absolute inset-0 bg-zinc-950/45 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[420px] aura-welcome-backdrop rounded-[32px] p-6 sm:p-8 shadow-[0_24px_60px_-15px_rgba(124,92,250,0.3)] border border-white/80 dark:border-violet-400/20 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={onComplete}
          aria-label="Close welcome tour"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Centered 3D-style student study illustration inside rounded frame */}
        <div className="w-full max-w-[260px] aspect-square rounded-[28px] bg-white/90 dark:bg-slate-900/75 p-3 shadow-[0_14px_34px_-10px_rgba(124,92,250,0.22)] border border-white dark:border-white/10 mb-7">
          <div className="w-full h-full rounded-[20px] bg-gradient-to-b from-[#EDE9FE] via-[#E0E7FF] to-[#F5E1F7] dark:from-[#29204A] dark:via-[#221D42] dark:to-[#321E3D] flex items-center justify-center relative overflow-hidden">
            <svg
              viewBox="0 0 240 240"
              className="w-full h-full drop-shadow-sm"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="bgGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#DDD6FE" />
                  <stop offset="100%" stopColor="#FBCFE8" />
                </linearGradient>
                <linearGradient id="violet3d" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A78BFA" />
                  <stop offset="100%" stopColor="#6344F5" />
                </linearGradient>
                <linearGradient id="bookBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#93C5FD" />
                  <stop offset="100%" stopColor="#60A5FA" />
                </linearGradient>
                <linearGradient id="bookPink" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F9A8D4" />
                  <stop offset="100%" stopColor="#F472B6" />
                </linearGradient>
                <linearGradient id="bulbGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>

              {/* Soft floating aura circles */}
              <circle cx="120" cy="126" r="82" fill="url(#bgGlow)" opacity="0.55" />

              {/* Floating WiFi / Signal badge (left top) */}
              <g transform="translate(38, 66)">
                <path
                  d="M6 18 C14 9, 28 9, 36 18"
                  fill="none"
                  stroke="#60A5FA"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M12 24 C17 18, 25 18, 30 24"
                  fill="none"
                  stroke="#818CF8"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <circle cx="21" cy="30" r="3.2" fill="#6344F5" />
              </g>

              {/* Floating Target/Spiral badge (left middle) */}
              <g transform="translate(34, 128)">
                <circle cx="16" cy="16" r="13" fill="#FBCFE8" />
                <circle cx="16" cy="16" r="8" fill="none" stroke="#EC4899" strokeWidth="2.8" />
                <circle cx="16" cy="16" r="3" fill="#DB2777" />
              </g>

              {/* Floating Idea Lightbulb (right top) */}
              <g transform="translate(174, 58)">
                <line x1="16" y1="0" x2="16" y2="5" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="2" y1="10" x2="6" y2="13" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="30" y1="10" x2="26" y2="13" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="16" cy="18" r="10.5" fill="url(#bulbGrad)" />
                <rect x="12" y="27" width="8" height="5" rx="2" fill="#94A3B8" />
              </g>

              {/* Ground shadow under book stack */}
              <ellipse cx="122" cy="196" rx="48" ry="8" fill="#7C5CFA" opacity="0.16" />

              {/* Stylized 3D Scholar Behind Books */}
              <rect x="92" y="76" width="52" height="72" rx="22" fill="#C4B5FD" />
              <circle cx="118" cy="56" r="17" fill="#F3E8FF" />
              {/* Graduation Cap */}
              <polygon points="118,28 148,40 118,50 88,40" fill="#F472B6" />
              <rect x="105" y="42" width="26" height="8" rx="3" fill="#EC4899" />
              <line x1="143" y1="42" x2="143" y2="56" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="143" cy="57" r="2.8" fill="#F59E0B" />

              {/* Stack of 3D Books */}
              {/* Bottom book */}
              <rect x="78" y="168" width="88" height="16" rx="6" fill="url(#bookBlue)" />
              <rect x="86" y="172" width="74" height="8" rx="4" fill="#EFF6FF" />
              {/* Middle book */}
              <rect x="82" y="150" width="80" height="16" rx="6" fill="url(#bookPink)" />
              <rect x="90" y="154" width="66" height="8" rx="4" fill="#FFF1F2" />
              {/* Top book */}
              <rect x="76" y="132" width="90" height="16" rx="6" fill="url(#violet3d)" />
              <rect x="84" y="136" width="74" height="8" rx="4" fill="#F5F3FF" />

              {/* Open Laptop on Top of Books */}
              <rect x="92" y="96" width="56" height="34" rx="6" fill="#FFFFFF" stroke="#A78BFA" strokeWidth="3" />
              <rect x="100" y="104" width="24" height="4" rx="2" fill="#C4B5FD" />
              <rect x="100" y="112" width="38" height="4" rx="2" fill="#DDD6FE" />
              <rect x="82" y="128" width="76" height="6" rx="3" fill="#E0E7FF" />
            </svg>
          </div>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)] mb-1.5">
          Welcome, {displayName}
        </p>

        <h2 className="text-2xl font-extrabold tracking-tight leading-snug text-[var(--text-main)]">
          {slide.headline}
        </h2>

        <p className="text-sm text-[var(--text-muted)] mt-3 leading-relaxed max-w-[320px]">
          {slide.subtitle}
        </p>

        <p className="text-xs text-[var(--text-muted)]/85 mt-3 font-medium">
          {slide.caption}
        </p>

        {/* Step Indicator Dots */}
        <div className="flex items-center justify-center gap-2 my-6" role="tablist" aria-label="Tour steps">
          {TOUR_SLIDES.map((_, idx) => {
            const active = idx === stepIndex;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Tour step ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  active
                    ? 'w-7 bg-[#6344F5]'
                    : 'w-2 bg-[#C4B5FD] hover:bg-[#7C5CFA]'
                }`}
              />
            );
          })}
        </div>

        {/* Full-width Iris Violet CTA Pill */}
        <button
          type="button"
          onClick={onComplete}
          className="w-full aura-violet-banner text-white font-bold text-sm py-4 px-6 rounded-full flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
        >
          <span>Start Learning</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="flex items-center justify-between w-full mt-4 px-1">
          <button
            type="button"
            onClick={() => setStepIndex((prev) => (prev + 1) % TOUR_SLIDES.length)}
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
          >
            Preview next ({stepIndex + 1}/{TOUR_SLIDES.length})
          </button>
          <span className="text-xs text-[var(--text-muted)]/80">{slide.footerNote}</span>
        </div>
      </div>
    </div>
  );
}
