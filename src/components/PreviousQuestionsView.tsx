import { useMemo, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  FileText,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PREVIOUS_QUESTIONS } from '../data/previousQuestions';
import type {
  JeeClassLevel,
  PaidPlanTier,
  PreviousQuestion,
  PyqExamType,
  UserPlan,
} from '../types';

interface PreviousQuestionsViewProps {
  customPyqs: PreviousQuestion[];
  userPlan?: UserPlan;
  isAdmin?: boolean;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
  onCreateCustomPyq: (input: {
    examType: PyqExamType;
    classLevel: JeeClassLevel;
    subject: string;
    chapterName: string;
    yearTag: string;
    marksType: string;
    questionText: string;
    solutionText: string;
  }) => Promise<void>;
  onDeleteCustomPyq: (pyqId: string) => Promise<void>;
  onAskAiTutor: (prompt: string) => void;
  onSaveAsMemoryCard?: (pyq: PreviousQuestion) => void;
  embedded?: boolean;
}

const MARKS_FILTERS = ['All', '8M LAQ', '7M LAQ', '4M SAQ', '2M VSAQ', 'MCQ'] as const;
const FREE_PYQ_SOLUTION_PREVIEW_COUNT = 5;

export function PreviousQuestionsView({
  customPyqs,
  userPlan = 'free',
  isAdmin = false,
  onRequestUpgrade,
  onCreateCustomPyq,
  onDeleteCustomPyq,
  onAskAiTutor,
  onSaveAsMemoryCard,
  embedded = false,
}: PreviousQuestionsViewProps) {
  const hasFullPyqAccess = isAdmin || userPlan === 'pro';
  const [examFilter, setExamFilter] = useState<'all' | PyqExamType>('all');
  const [classFilter, setClassFilter] = useState<'all' | JeeClassLevel>('all');
  const [marksFilter, setMarksFilter] = useState<string>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Custom PYQ form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [pyqExam, setPyqExam] = useState<PyqExamType>('TG_IPE');
  const [pyqClass, setPyqClass] = useState<JeeClassLevel>('11');
  const [pyqSubject, setPyqSubject] = useState('Physics');
  const [pyqChapter, setPyqChapter] = useState('');
  const [pyqYearTag, setPyqYearTag] = useState('TS IPE Mar 2025');
  const [pyqMarksType, setPyqMarksType] = useState('8M LAQ');
  const [pyqQuestion, setPyqQuestion] = useState('');
  const [pyqSolution, setPyqSolution] = useState('');
  const [saving, setSaving] = useState(false);

  const allPyqs = useMemo(
    () => [...customPyqs, ...PREVIOUS_QUESTIONS],
    [customPyqs]
  );

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    allPyqs.forEach((p) => set.add(p.subject));
    return Array.from(set);
  }, [allPyqs]);

  const filteredPyqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPyqs.filter((p) => {
      if (examFilter !== 'all' && p.examType !== examFilter) return false;
      if (classFilter !== 'all' && p.classLevel !== classFilter) return false;
      if (subjectFilter !== 'all' && p.subject !== subjectFilter) return false;
      if (marksFilter !== 'All') {
        if (marksFilter === 'MCQ') {
          if (!p.marksType.toUpperCase().includes('MCQ')) return false;
        } else if (p.marksType !== marksFilter) {
          return false;
        }
      }
      if (
        q &&
        !p.questionText.toLowerCase().includes(q) &&
        !p.chapterName.toLowerCase().includes(q) &&
        !p.yearTag.toLowerCase().includes(q) &&
        !p.subject.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allPyqs, examFilter, classFilter, subjectFilter, marksFilter, searchQuery]);

  const handleSaveCustomPyq = async (e: FormEvent) => {
    e.preventDefault();
    if (!pyqQuestion.trim() || !pyqSolution.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateCustomPyq({
        examType: pyqExam,
        classLevel: pyqClass,
        subject: pyqSubject,
        chapterName: pyqChapter.trim() || 'Core Chapter',
        yearTag: pyqYearTag.trim() || 'Recent Paper',
        marksType: pyqMarksType.trim() || '4M SAQ',
        questionText: pyqQuestion,
        solutionText: pyqSolution,
      });
      setPyqChapter('');
      setPyqQuestion('');
      setPyqSolution('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bento-pastel-sky flex items-center justify-center text-sky-600 dark:text-sky-300 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
                Previous Questions
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                PYQ Bank for JEE Main, TG Board IPE &amp; AP Board IPE ·{' '}
                <span className="font-mono-num font-semibold text-[var(--text-main)]">
                  {filteredPyqs.length}
                </span>{' '}
                questions shown
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="glow-pill text-white px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close PYQ Form' : 'Add Custom PYQ'}
          </button>
        </div>
      )}

      {/* FILTER PILLS CARD */}
      <div className="bento-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Exam Filter Pills */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by exam">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'TG_IPE', label: 'TG Board IPE' },
                { id: 'AP_IPE', label: 'AP Board IPE' },
                { id: 'JEE', label: 'JEE Main' },
              ] as const
            ).map((ex) => {
              const active = examFilter === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setExamFilter(ex.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#7C5CFA] text-white shadow-[0_6px_14px_-4px_rgba(124,92,250,0.45)]'
                      : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {ex.label}
                </button>
              );
            })}
          </div>

          {embedded && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="glow-pill text-white px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Close PYQ Form' : 'Add Custom PYQ'}
            </button>
          )}
        </div>

        {/* Class (11th / 12th) + Marks Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'All Classes' },
              { id: '11', label: '11th' },
              { id: '12', label: '12th' },
            ] as const
          ).map((cls) => {
            const active = classFilter === cls.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setClassFilter(cls.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {cls.label}
              </button>
            );
          })}

          <span className="text-[11px] font-bold text-[var(--text-muted)] px-1">
            Marks:
          </span>

          {MARKS_FILTERS.map((mk) => {
            const active = marksFilter === mk;
            return (
              <button
                key={mk}
                type="button"
                onClick={() => setMarksFilter(mk)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {mk}
              </button>
            );
          })}
        </div>

        {/* Subject + Search Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter PYQs by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="life-input px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <option value="all">All Subjects</option>
            {subjectOptions.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search question, chapter, or year tag..."
            className="life-input px-3.5 py-2 rounded-xl text-xs flex-1 min-w-[220px]"
          />
        </div>

        {showAddForm && (
          <form
            onSubmit={handleSaveCustomPyq}
            className="p-4 rounded-2xl subtle-surface space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                aria-label="PYQ Exam Type"
                value={pyqExam}
                onChange={(e) => setPyqExam(e.target.value as PyqExamType)}
                className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <option value="TG_IPE">TG Board IPE</option>
                <option value="AP_IPE">AP Board IPE</option>
                <option value="JEE">JEE Main</option>
              </select>
              <select
                aria-label="PYQ Class Level"
                value={pyqClass}
                onChange={(e) => setPyqClass(e.target.value as JeeClassLevel)}
                className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <option value="11">11th (1st Year)</option>
                <option value="12">12th (2nd Year)</option>
              </select>
              <input
                type="text"
                required
                maxLength={40}
                value={pyqSubject}
                onChange={(e) => setPyqSubject(e.target.value)}
                placeholder="Subject (e.g. Physics, Maths 1B)..."
                className="life-input px-3 py-2 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                maxLength={120}
                value={pyqChapter}
                onChange={(e) => setPyqChapter(e.target.value)}
                placeholder="Chapter name..."
                className="life-input px-3 py-2 rounded-xl text-xs"
              />
              <input
                type="text"
                required
                maxLength={60}
                value={pyqYearTag}
                onChange={(e) => setPyqYearTag(e.target.value)}
                placeholder="Year tag (e.g. TS IPE Mar 2025)..."
                className="life-input px-3 py-2 rounded-xl text-xs"
              />
              <input
                type="text"
                required
                maxLength={40}
                value={pyqMarksType}
                onChange={(e) => setPyqMarksType(e.target.value)}
                placeholder="Marks type (8M LAQ, 7M LAQ, 4M SAQ, +4/-1 MCQ)..."
                className="life-input px-3 py-2 rounded-xl text-xs"
              />
            </div>

            <textarea
              required
              rows={2}
              maxLength={2000}
              value={pyqQuestion}
              onChange={(e) => setPyqQuestion(e.target.value)}
              placeholder="Enter exact past paper question text..."
              className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs"
            />

            <div className="flex flex-wrap items-end gap-3">
              <textarea
                required
                rows={2}
                maxLength={4000}
                value={pyqSolution}
                onChange={(e) => setPyqSolution(e.target.value)}
                placeholder="Enter step-by-step key solution / formula..."
                className="life-input flex-1 min-w-[240px] px-3.5 py-2.5 rounded-xl text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="glow-pill text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save PYQ'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* PYQ Vault Pro Upsell Banner (Free / Plus users) */}
      {!hasFullPyqAccess && onRequestUpgrade && filteredPyqs.length > FREE_PYQ_SOLUTION_PREVIEW_COUNT && (
        <div className="bento-pastel-mint rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[var(--text-main)]">
                Previewing first {FREE_PYQ_SOLUTION_PREVIEW_COUNT} step-by-step PYQ solutions
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Upgrade to Pro (₹99/mo) to unlock the Full PYQ Vault with step-by-step solutions across all {allPyqs.length} questions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onRequestUpgrade('pro', 'Full PYQ Vault with step-by-step solutions')
            }
            className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Crown className="w-3.5 h-3.5" />
            Unlock Pro (₹99/mo)
          </button>
        </div>
      )}

      {/* PYQ QUESTION CARDS */}
      {filteredPyqs.length === 0 ? (
        <div className="bento-card p-10 text-center space-y-2">
          <p className="font-bold text-sm">No Previous Questions match this filter.</p>
          <p className="text-xs text-[var(--text-muted)]">
            Try switching Exam, Class, or Marks pills above, or add your own custom PYQ.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPyqs.map((pyq, idx) => {
            const isSolutionLocked =
              !hasFullPyqAccess && !pyq.isCustom && idx >= FREE_PYQ_SOLUTION_PREVIEW_COUNT;
            const isRevealed = !isSolutionLocked && Boolean(revealedIds[pyq.id]);
            const examLabel =
              pyq.examType === 'TG_IPE'
                ? 'TG Board IPE'
                : pyq.examType === 'AP_IPE'
                  ? 'AP Board IPE'
                  : 'JEE Main';
            const examBadgeClass =
              pyq.examType === 'TG_IPE'
                ? 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                : pyq.examType === 'AP_IPE'
                  ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300';

            return (
              <article key={pyq.id} className="bento-card p-5 sm:p-6 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${examBadgeClass}`}>
                        {examLabel}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono-num text-[11px] font-bold">
                        {pyq.marksType}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full subtle-surface font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                        {pyq.yearTag}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">
                        Class {pyq.classLevel} · {pyq.subject} ·{' '}
                        <span className="text-[var(--text-main)]">{pyq.chapterName}</span>
                      </span>
                    </div>

                    {pyq.isCustom && (
                      <button
                        type="button"
                        onClick={() => void onDeleteCustomPyq(pyq.id)}
                        aria-label="Delete custom PYQ"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm sm:text-[15px] font-bold leading-relaxed text-[var(--text-main)]">
                    {pyq.questionText}
                  </p>

                  {isRevealed && (
                    <div className="subtle-surface rounded-2xl p-4 space-y-1.5 text-xs leading-relaxed">
                      <p className="font-bold text-[var(--accent-text)] uppercase tracking-wider text-[10px]">
                        Step-by-Step Solution
                      </p>
                      <p className="text-[var(--text-main)] font-medium whitespace-pre-line">
                        {pyq.solutionText}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isSolutionLocked && onRequestUpgrade ? (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestUpgrade('pro', 'Full PYQ Vault with step-by-step solutions')
                        }
                        className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer bento-pastel-lavender text-[#6344F5] dark:text-violet-300 hover:opacity-90 transition"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Unlock Step-by-Step Solution (Pro)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({ ...prev, [pyq.id]: !prev[pyq.id] }))
                        }
                        className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-main)]"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#7C5CFA]" />
                        {isRevealed ? 'Hide Step-by-Step Solution' : 'View Step-by-Step Solution'}
                        {isRevealed ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onAskAiTutor(
                          `Explain this ${examLabel} (${pyq.yearTag}, ${pyq.marksType}) Class ${pyq.classLevel} ${pyq.subject} question from "${pyq.chapterName}" step-by-step with full marking-scheme points:\n\n${pyq.questionText}`
                        )
                      }
                      className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 hover:opacity-90 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Ask AI Co-Pilot to Explain
                    </button>

                    {onSaveAsMemoryCard && (
                      <button
                        type="button"
                        onClick={() => onSaveAsMemoryCard(pyq)}
                        className="subtle-surface px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:text-[var(--accent-text)]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save as Memory Card
                      </button>
                    )}
                  </div>
                </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
