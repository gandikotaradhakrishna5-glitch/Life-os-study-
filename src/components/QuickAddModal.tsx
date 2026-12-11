import React, { useEffect, useState } from 'react';
import {
  Award,
  Bot,
  Droplets,
  Flame,
  GraduationCap,
  ListChecks,
  NotebookPen,
  Play,
  Plus,
  X,
} from 'lucide-react';
import { getTodayIsoDate, type PriorityLevel, type UserProfile, type ViewId } from '../types';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onCreateTask: (input: {
    title: string;
    subject: string;
    priority: PriorityLevel;
    dueDate: string;
  }) => Promise<void>;
  onCreateNote: (input: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
  }) => Promise<string>;
  onLogFocusSession: (input: {
    subject: string;
    minutes: number;
    sessionTitle: string;
    xpReward: number;
  }) => Promise<void>;
  onAddWater: () => Promise<void>;
  onSwitchView: (view: ViewId) => void;
  onOpenAi: () => void;
}

export function QuickAddModal({
  open,
  onClose,
  profile,
  onCreateTask,
  onCreateNote,
  onLogFocusSession,
  onAddWater,
  onSwitchView,
  onOpenAi,
}: QuickAddModalProps) {
  const subjects =
    profile.subjects.length > 0 ? profile.subjects : ['Physics', 'Maths', 'Chemistry'];
  const today = getTodayIsoDate();

  const [mode, setMode] = useState<'menu' | 'task' | 'note' | 'focus'>('menu');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState(subjects[0]);
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('high');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteFormula, setNoteFormula] = useState('');
  const [noteSubject, setNoteSubject] = useState(subjects[0]);
  const [focusTitle, setFocusTitle] = useState('Deep Study Sprint');
  const [focusSubject, setFocusSubject] = useState(subjects[0]);
  const [focusMinutes, setFocusMinutes] = useState('25');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!subjects.includes(taskSubject)) setTaskSubject(subjects[0]);
    if (!subjects.includes(noteSubject)) setNoteSubject(subjects[0]);
    if (!subjects.includes(focusSubject)) setFocusSubject(subjects[0]);
  }, [subjects, taskSubject, noteSubject, focusSubject]);

  if (!open) return null;

  const handleClose = () => {
    setMode('menu');
    onClose();
  };

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateTask({
        title: taskTitle.trim(),
        subject: taskSubject,
        priority: taskPriority,
        dueDate: today,
      });
      setTaskTitle('');
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateNote({
        title: noteTitle.trim(),
        subject: noteSubject,
        formulaSnippet: noteFormula.trim(),
        content: '',
      });
      setNoteTitle('');
      setNoteFormula('');
      handleClose();
      onSwitchView('notes');
    } finally {
      setSaving(false);
    }
  };

  const handleFocusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(5, Math.min(240, Math.round(Number(focusMinutes) || 25)));
    if (saving) return;
    setSaving(true);
    try {
      await onLogFocusSession({
        subject: focusSubject,
        minutes: mins,
        sessionTitle: focusTitle.trim() || `${focusSubject} Focus Sprint`,
        xpReward: mins >= 25 ? 50 : 25,
      });
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add Action"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-zinc-950/45 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-md bento-surface-solid rounded-t-[28px] sm:rounded-3xl p-6 space-y-5">
        <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-lg tracking-tight">
              {mode === 'menu'
                ? 'Quick Action'
                : mode === 'task'
                  ? 'New Study Task'
                  : mode === 'note'
                    ? 'New Smart Note'
                    : 'Focus Sprint'}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {mode === 'menu'
                ? 'Task, Note, Focus Sprint, or AI Study Co-Pilot'
                : 'Synced live to your workspace'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close quick add"
            className="p-2 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'menu' && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('task')}
              className="bento-pastel-sky rounded-2xl p-4 text-left hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-white/85 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300 flex items-center justify-center mb-2.5">
                <ListChecks className="w-4 h-4" />
              </div>
              <p className="font-bold text-sm">Add Study Task</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">+25 XP on finish</p>
            </button>

            <button
              type="button"
              onClick={() => setMode('note')}
              className="bento-pastel-lavender rounded-2xl p-4 text-left hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-white/85 dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 flex items-center justify-center mb-2.5">
                <NotebookPen className="w-4 h-4" />
              </div>
              <p className="font-bold text-sm">Smart Note</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Formula &amp; quiz w/ AI</p>
            </button>

            <button
              type="button"
              onClick={() => setMode('focus')}
              className="bento-pastel-amber rounded-2xl p-4 text-left hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-white/85 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center mb-2.5">
                <Flame className="w-4 h-4" />
              </div>
              <p className="font-bold text-sm">Focus Sprint</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Timer or log sprint</p>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onOpenAi();
              }}
              className="bento-pastel-mint rounded-2xl p-4 text-left hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-white/85 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mb-2.5">
                <Bot className="w-4 h-4" />
              </div>
              <p className="font-bold text-sm">AI Study Co-Pilot</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Instant doubt solver</p>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onSwitchView('jee');
              }}
              className="subtle-surface rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-[#7C5CFA] shrink-0" />
              <div>
                <p className="font-bold text-xs">JEE Daily Mock</p>
                <p className="text-[11px] text-[var(--text-muted)]">15 PCM questions</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onSwitchView('grades');
              }}
              className="subtle-surface rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer"
            >
              <Award className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <p className="font-bold text-xs">Grades &amp; GPA</p>
                <p className="text-[11px] text-[var(--text-muted)]">Log scores &amp; credits</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                void onAddWater();
                handleClose();
              }}
              className="col-span-2 subtle-surface rounded-2xl p-3 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
            >
              <Droplets className="w-4 h-4 text-sky-500" />
              Log +1 Hydration Cup (+10 XP)
            </button>
          </div>
        )}

        {mode === 'task' && (
          <form onSubmit={handleTaskSubmit} className="space-y-3.5">
            <input
              type="text"
              required
              autoFocus
              maxLength={160}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Solve 25 Electrostatics numericals..."
              className="life-input w-full px-4 py-3 rounded-2xl text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                className="life-input px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                className="life-input px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="subtle-surface px-4 py-2.5 rounded-full text-xs font-bold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 aura-violet-banner text-white py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving ? 'Adding...' : 'Create Task'}
              </button>
            </div>
          </form>
        )}

        {mode === 'note' && (
          <form onSubmit={handleNoteSubmit} className="space-y-3.5">
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g., Gauss Law Applications)..."
              className="life-input w-full px-4 py-3 rounded-2xl text-sm"
            />
            <input
              type="text"
              maxLength={500}
              value={noteFormula}
              onChange={(e) => setNoteFormula(e.target.value)}
              placeholder="Optional key formula (e.g., ∮ E·dA = q_in / ε₀)..."
              className="life-input font-mono-num w-full px-4 py-2.5 rounded-2xl text-xs"
            />
            <select
              value={noteSubject}
              onChange={(e) => setNoteSubject(e.target.value)}
              className="life-input w-full px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="subtle-surface px-4 py-2.5 rounded-full text-xs font-bold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 aura-violet-banner text-white py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save & Open Note'}
              </button>
            </div>
          </form>
        )}

        {mode === 'focus' && (
          <form onSubmit={handleFocusSubmit} className="space-y-3.5">
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={focusTitle}
              onChange={(e) => setFocusTitle(e.target.value)}
              placeholder="Sprint topic (e.g., Electrochemistry Numericals)..."
              className="life-input w-full px-4 py-3 rounded-2xl text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={focusSubject}
                onChange={(e) => setFocusSubject(e.target.value)}
                className="life-input px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={240}
                value={focusMinutes}
                onChange={(e) => setFocusMinutes(e.target.value)}
                placeholder="Minutes"
                className="life-input font-mono-num px-3 py-2.5 rounded-xl text-xs font-bold"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onSwitchView('dashboard');
                }}
                className="subtle-surface px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Live Timer
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 aura-violet-banner text-white py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Flame className="w-3.5 h-3.5" />
                {saving ? 'Logging...' : 'Log Sprint (+XP)'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
