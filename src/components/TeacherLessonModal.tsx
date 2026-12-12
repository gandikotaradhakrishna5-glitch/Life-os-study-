import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Lightbulb,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import type { TeacherLesson } from '../types';

interface TeacherLessonModalProps {
  lesson: TeacherLesson | null;
  onClose: () => void;
}

export function TeacherLessonModal({ lesson, onClose }: TeacherLessonModalProps) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
  }, [lesson?.id]);

  if (!lesson) return null;

  const steps = lesson.coreSteps.length > 0
    ? lesson.coreSteps
    : [{ title: 'Lesson Overview', body: lesson.chapterName }];
  const safeIdx = Math.min(stepIdx, steps.length - 1);
  const currentStep = steps[safeIdx];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lesson.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-zinc-950/50 backdrop-blur-xs"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-3xl max-h-[92vh] overflow-y-auto bento-surface-solid rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-glass)]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {lesson.isLiveBoard && (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-extrabold inline-flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  Live Teacher Board
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-[11px] font-bold">
                Class {lesson.classLevel} · {lesson.subject}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] font-semibold">
                By {lesson.teacherName}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {lesson.title}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Chapter: {lesson.chapterName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close lesson viewer"
            className="p-2 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step-by-Step Interactive Concept Deck */}
        <div className="bento-pastel-lavender rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6344F5] dark:text-violet-300 inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Core Concept Breakdown · Step {safeIdx + 1} of {steps.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-zinc-900/60 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safeIdx >= steps.length - 1}
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="px-2.5 py-1 rounded-full bg-[#7C5CFA] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-white/90 dark:bg-zinc-900/70 rounded-2xl p-4 space-y-2 border border-[var(--border-glass)]">
            <h3 className="font-extrabold text-sm sm:text-base text-[var(--text-main)]">
              {currentStep.title}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-line">
              {currentStep.body}
            </p>
          </div>
        </div>

        {/* Worked Examples / Derivations */}
        {lesson.workedExamples && (
          <div className="bento-card p-5 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-text)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Worked Examples &amp; Derivations
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-line font-mono-num">
              {lesson.workedExamples}
            </p>
          </div>
        )}

        {/* Exam Blueprint & Common Mistakes */}
        {lesson.examBlueprintTips && (
          <div className="bento-pastel-amber rounded-2xl p-5 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              Exam Blueprint &amp; Common Student Mistakes
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-line">
              {lesson.examBlueprintTips}
            </p>
          </div>
        )}

        {/* Homework / Practice Summary */}
        {lesson.homeworkSummary && (
          <div className="bento-pastel-mint rounded-2xl p-5 space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5" />
              Practice Assignment
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-line">
              {lesson.homeworkSummary}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
