import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Presentation,
  Sparkles,
} from 'lucide-react';
import type { AcademicStream, ClassLevel, UserProfile } from '../types';

interface OnboardingModalProps {
  open: boolean;
  profile: UserProfile;
  onComplete: (updates: {
    role: 'student' | 'teacher';
    displayName: string;
    classLevel: ClassLevel;
    stateName: string;
    board: string;
    stream: AcademicStream;
    examTarget: string;
    subjects: string[];
  }) => Promise<void>;
}

const CLASS_OPTIONS: ClassLevel[] = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
];

const BOARD_OPTIONS = [
  { id: 'TG_IPE', label: 'Telangana IPE / SCERT', state: 'Telangana' },
  { id: 'AP_IPE', label: 'Andhra Pradesh IPE / SCERT', state: 'Andhra Pradesh' },
  { id: 'CBSE', label: 'CBSE / NCERT', state: 'India (CBSE)' },
  { id: 'STATE_BOARD', label: 'Other State Board', state: 'India' },
];

const STREAM_SUBJECTS: Record<AcademicStream, string[]> = {
  MPC: ['Physics', 'Maths', 'Chemistry'],
  BiPC: ['Biology', 'Physics', 'Chemistry'],
  Commerce: ['Accountancy', 'Economics', 'Commerce'],
};

export function OnboardingModal({ open, profile, onComplete }: OnboardingModalProps) {
  const [selectedRole, setSelectedRole] = useState<'student' | 'teacher'>(
    profile.role === 'teacher' ? 'teacher' : 'student'
  );
  const [displayName, setDisplayName] = useState(profile.displayName || 'Scholar');
  const [classLevel, setClassLevel] = useState<ClassLevel>(profile.classLevel || '11');
  const [board, setBoard] = useState(profile.board || 'TG_IPE');
  const [stateName, setStateName] = useState(profile.stateName || 'Telangana');
  const [stream, setStream] = useState<AcademicStream>(profile.stream || 'MPC');
  const [examTarget, setExamTarget] = useState(
    profile.examTarget || 'JEE & Board Prep'
  );
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleBoardChange = (nextBoard: string) => {
    setBoard(nextBoard);
    const match = BOARD_OPTIONS.find((b) => b.id === nextBoard);
    if (match) setStateName(match.state);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const subjects =
        Number(classLevel) <= 10
          ? ['Maths', 'Science', 'English', 'Social Studies']
          : STREAM_SUBJECTS[stream];
      await onComplete({
        role: selectedRole,
        displayName,
        classLevel,
        stateName,
        board,
        stream,
        examTarget:
          selectedRole === 'teacher'
            ? examTarget.trim() || `Class ${classLevel} Educator`
            : examTarget.trim() || 'JEE & Board Prep',
        subjects,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose your LIFE OS workspace role"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="absolute inset-0 bg-zinc-950/55 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto bento-surface-solid rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Welcome to LIFE OS
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Choose your workspace mode and academic setup (you can switch Student / Teacher anytime in Profile).
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Two-Card Role Toggle */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              I am using LIFE OS as a
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('student');
                  if (examTarget.includes('Educator')) {
                    setExamTarget('JEE & Board Prep');
                  }
                }}
                className={`rounded-2xl p-4 text-left border transition cursor-pointer ${
                  selectedRole === 'student'
                    ? 'bento-pastel-lavender border-[#7C5CFA] ring-2 ring-[#7C5CFA]'
                    : 'subtle-surface border-[var(--border-glass)] hover:border-[#7C5CFA]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#7C5CFA] text-white flex items-center justify-center">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  {selectedRole === 'student' && (
                    <CheckCircle2 className="w-5 h-5 text-[#6344F5]" />
                  )}
                </div>
                <p className="font-extrabold text-sm sm:text-base mt-3 text-[var(--text-main)]">
                  I am a Student
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Opens the Student Study OS with Class 1–12 syllabus trackers, PYQs, Deep Focus, Mistake Vault &amp; My Classes.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRole('teacher');
                  setExamTarget(`Class ${classLevel} Educator`);
                }}
                className={`rounded-2xl p-4 text-left border transition cursor-pointer ${
                  selectedRole === 'teacher'
                    ? 'bento-pastel-mint border-emerald-500 ring-2 ring-emerald-500'
                    : 'subtle-surface border-[var(--border-glass)] hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                    <Presentation className="w-4 h-4" />
                  </div>
                  {selectedRole === 'teacher' && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  )}
                </div>
                <p className="font-extrabold text-sm sm:text-base mt-3 text-[var(--text-main)]">
                  I am a Teacher / Educator
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Opens Teacher Studio: create classrooms with join codes, build AI-assisted lessons, present Live Chalkboard &amp; push homework.
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="onboard-name"
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Full Name
              </label>
              <input
                id="onboard-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="onboard-class"
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                {selectedRole === 'teacher' ? 'Primary Teaching Class' : 'Your Class (1–12)'}
              </label>
              <select
                id="onboard-class"
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="onboard-board"
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                State / Board
              </label>
              <select
                id="onboard-board"
                value={board}
                onChange={(e) => handleBoardChange(e.target.value)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {BOARD_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="onboard-stream"
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Stream
              </label>
              <select
                id="onboard-stream"
                value={stream}
                onChange={(e) => setStream(e.target.value as AcademicStream)}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <option value="MPC">MPC (Maths / JEE)</option>
                <option value="BiPC">BiPC (Bio / NEET)</option>
                <option value="Commerce">Commerce (CEC/MEC)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="onboard-target"
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                {selectedRole === 'teacher' ? 'Teaching Specialty' : 'Target Exam / Goal'}
              </label>
              <input
                id="onboard-target"
                type="text"
                maxLength={100}
                value={examTarget}
                onChange={(e) => setExamTarget(e.target.value)}
                placeholder={selectedRole === 'teacher' ? 'Physics & JEE Mentor' : 'JEE & Board Prep'}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full aura-violet-banner text-white py-3 px-6 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 transition disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Setting up your workspace...
              </>
            ) : (
              <>
                <BookOpen className="w-4 h-4" />
                {selectedRole === 'teacher'
                  ? 'Launch Teacher Studio'
                  : 'Enter Student Study OS'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
