import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Eye,
  FileText,
  Flame,
  GraduationCap,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { BOARD_SYLLABUS } from '../data/boardSyllabus';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import { PREVIOUS_QUESTIONS } from '../data/previousQuestions';
import {
  buildOfflineRescueCramSheet,
  callAiProxy,
  getAiProxyUrl,
} from '../services/aiProxy';
import { AdBanner } from './AdBanner';
import { PreviousQuestionsView } from './PreviousQuestionsView';
import {
  getTodayIsoDate,
  type BoardChapter,
  type BoardRegion,
  type BoardSubject,
  type ChapterStatus,
  type DailyMockTest,
  type JeeChapter,
  type JeeClassLevel,
  type JeeSubject,
  type MemoryNote,
  type MemoryNoteSubject,
  type PaidPlanTier,
  type PreviousQuestion,
  type PyqExamType,
  type UserBoardProgress,
  type UserChapterProgress,
  type UserProfile,
} from '../types';

interface JeeHubViewProps {
  profile: UserProfile;
  isAdmin?: boolean;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
  chapterProgress: UserChapterProgress[];
  boardProgress: UserBoardProgress[];
  memoryNotes: MemoryNote[];
  customPyqs: PreviousQuestion[];
  onUpsertChapterProgress: (
    chapterId: number,
    status: ChapterStatus,
    accuracyPct: number,
    prevStatus?: ChapterStatus
  ) => Promise<void>;
  onUpsertBoardProgress: (
    chapterId: number,
    status: ChapterStatus,
    prevStatus?: ChapterStatus
  ) => Promise<void>;
  onCreateMemoryNote: (input: {
    classLevel: JeeClassLevel;
    subject: MemoryNoteSubject;
    chapterName: string;
    frontPrompt: string;
    backAnswer: string;
    memoryTrick: string;
    isExamRescue: boolean;
  }) => Promise<void>;
  onToggleMemoryRescue: (noteId: string, nextVal: boolean) => Promise<void>;
  onDeleteMemoryNote: (noteId: string) => Promise<void>;
  onSeedStarterRescueNotes: () => Promise<void>;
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
  onLoadDailyMock: (mockDate: string) => Promise<DailyMockTest>;
  onCompleteDailyMock: (correctCount: number, totalCount: number) => Promise<void>;
  onAskAiTutor: (prompt: string) => void;
  initialSubTab?: JeeSubTab;
  initialRescueOnly?: boolean;
}

export type JeeSubTab = 'syllabus' | 'boards' | 'pyqs' | 'mock' | 'memory';

const BOARD_SUBJECTS: BoardSubject[] = [
  'Maths 1A',
  'Maths 1B',
  'Maths 2A',
  'Maths 2B',
  'Physics',
  'Chemistry',
  'English',
  'Sanskrit',
];

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function ChapterAccuracyInput({
  chapterName,
  value,
  onCommit,
}: {
  chapterName: string;
  value: number;
  onCommit: (nextAcc: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft);
    const clamped =
      draft.trim() === '' || Number.isNaN(parsed)
        ? 0
        : Math.min(100, Math.max(0, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <input
      type="number"
      aria-label={`Accuracy for ${chapterName}`}
      min={0}
      max={100}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      className="life-input font-mono-num w-14 px-2 py-1 rounded-lg text-xs text-center"
    />
  );
}

export function JeeHubView({
  profile,
  isAdmin = false,
  onRequestUpgrade,
  chapterProgress,
  boardProgress,
  memoryNotes,
  customPyqs,
  onUpsertChapterProgress,
  onUpsertBoardProgress,
  onCreateMemoryNote,
  onToggleMemoryRescue,
  onDeleteMemoryNote,
  onSeedStarterRescueNotes,
  onCreateCustomPyq,
  onDeleteCustomPyq,
  onLoadDailyMock,
  onCompleteDailyMock,
  onAskAiTutor,
  initialSubTab = 'syllabus',
  initialRescueOnly = false,
}: JeeHubViewProps) {
  const hasPlusAccess = isAdmin || profile.plan === 'plus' || profile.plan === 'pro';
  const hasProAccess = isAdmin || profile.plan === 'pro';
  const [subTab, setSubTab] = useState<JeeSubTab>(initialSubTab);

  // Syllabus filter states (JEE)
  const [classFilter, setClassFilter] = useState<'all' | JeeClassLevel>('all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | JeeSubject>('all');
  const [rescuePriorityOnly, setRescuePriorityOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // TG & AP Board filter states
  const [boardRegionFilter, setBoardRegionFilter] = useState<BoardRegion>('BOTH');
  const [boardClassFilter, setBoardClassFilter] = useState<'all' | JeeClassLevel>('all');
  const [boardSubjectFilter, setBoardSubjectFilter] = useState<'all' | BoardSubject>('all');
  const [boardGunshotOnly, setBoardGunshotOnly] = useState(false);
  const [boardSearchQuery, setBoardSearchQuery] = useState('');

  // Daily Mock Test state
  const today = getTodayIsoDate();
  const [dailyMock, setDailyMock] = useState<DailyMockTest | null>(null);
  const [loadingMock, setLoadingMock] = useState(false);
  const [mockError, setMockError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [mockSubmitted, setMockSubmitted] = useState(false);

  // Memory Notes state
  const [memorySubjectFilter, setMemorySubjectFilter] = useState<'all' | MemoryNoteSubject>('all');
  const [memoryRescueOnly, setMemoryRescueOnly] = useState(initialRescueOnly);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showAddMemory, setShowAddMemory] = useState(false);
  const [memClass, setMemClass] = useState<JeeClassLevel>('11');
  const [memSubject, setMemSubject] = useState<MemoryNoteSubject>('Physics');
  const [memChapter, setMemChapter] = useState('Rotational Motion & Moment of Inertia');
  const [memFront, setMemFront] = useState('');
  const [memBack, setMemBack] = useState('');
  const [memTrick, setMemTrick] = useState('');
  const [memIsRescue, setMemIsRescue] = useState(true);
  const [savingMem, setSavingMem] = useState(false);

  // 1-Day Exam Rescue Rapid Quiz Drill state
  const [rescueDrillOpen, setRescueDrillOpen] = useState(false);
  const [rescueDrillIdx, setRescueDrillIdx] = useState(0);
  const [rescueDrillRevealed, setRescueDrillRevealed] = useState(false);
  const [rescueDrillGotIt, setRescueDrillGotIt] = useState(0);
  const [rescueDrillAttempted, setRescueDrillAttempted] = useState(0);

  // 1-Day Exam Rescue AI Cram Sheet state
  const [rescueCramOpen, setRescueCramOpen] = useState(false);
  const [rescueCramLoading, setRescueCramLoading] = useState(false);
  const [rescueCramText, setRescueCramText] = useState<string | null>(null);
  const [rescueCramModel, setRescueCramModel] = useState<string | null>(null);

  const handleGenerateRescueCramSheet = async () => {
    if (!hasProAccess && onRequestUpgrade) {
      onRequestUpgrade('pro', '1-Day Exam Rescue Mode & AI 24h Cram Sheet');
      return;
    }
    if (rescueCramLoading) return;
    setRescueCramOpen(true);
    setRescueCramLoading(true);

    const subjectFocus =
      memorySubjectFilter === 'all'
        ? 'Physics, Chemistry, and Mathematics + TG/AP IPE Gunshot topics'
        : `${memorySubjectFilter} (Class 11 & 12 JEE + TG/AP IPE)`;
    const prompt = `Generate a high-yield 24-hour exam rescue formula & common-trap cram sheet for ${subjectFocus} tailored for ${profile.examTarget || 'JEE & IPE'}. Keep it crisp with clean Unicode formulas and bullet points.`;
    const systemInstruction =
      'You are the LIFE OS 1-Day Exam Rescue Co-Pilot. Deliver ultra-concise last-24h formulas, gunshot 7M/8M IPE checkpoints, and top exam traps under 260 words using clean Unicode math notation.';

    try {
      const proxyUrl = getAiProxyUrl();
      if (proxyUrl) {
        const result = await callAiProxy({ prompt, systemInstruction });
        setRescueCramText(result.text);
        setRescueCramModel(result.model || 'AI Proxy');
        return;
      }

      const response = await fetch('/api/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: prompt }],
          context: {
            displayName: profile.displayName,
            examTarget: profile.examTarget,
            subjects: profile.subjects,
          },
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Exam rescue service unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let collected = '';
      let modelLabel = 'Gemini Co-Pilot';
      let streamError = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const payload = JSON.parse(jsonStr) as {
              meta?: { activeModel?: string };
              delta?: string;
              error?: string;
            };
            if (payload.meta?.activeModel) {
              modelLabel = payload.meta.activeModel;
            }
            if (payload.error && !collected) {
              streamError = true;
              break;
            }
            if (payload.delta) {
              collected += payload.delta;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
        if (streamError) break;
      }

      if (streamError || !collected.trim()) {
        throw new Error('Empty response from exam rescue stream.');
      }
      setRescueCramText(collected.trim());
      setRescueCramModel(modelLabel);
    } catch {
      setRescueCramText(buildOfflineRescueCramSheet(memorySubjectFilter));
      setRescueCramModel('Offline Exam Rescue Vault');
    } finally {
      setRescueCramLoading(false);
    }
  };

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setMemoryRescueOnly(initialRescueOnly);
  }, [initialRescueOnly]);

  const progressMap = useMemo(() => {
    const map = new Map<number, UserChapterProgress>();
    chapterProgress.forEach((p) => map.set(p.chapterId, p));
    return map;
  }, [chapterProgress]);

  const boardProgressMap = useMemo(() => {
    const map = new Map<number, UserBoardProgress>();
    boardProgress.forEach((p) => map.set(p.chapterId, p));
    return map;
  }, [boardProgress]);

  const masteryStats = useMemo(() => {
    let mastered = 0;
    let revising = 0;
    let accSum = 0;
    let accCount = 0;
    JEE_SYLLABUS.forEach((ch) => {
      const p = progressMap.get(ch.id);
      if (p?.status === 'mastered') mastered += 1;
      else if (p?.status === 'revising') revising += 1;
      if (p && p.accuracyPct > 0) {
        accSum += p.accuracyPct;
        accCount += 1;
      }
    });
    const pct = Math.round((mastered / JEE_SYLLABUS.length) * 100);
    const avgAccuracy = accCount > 0 ? Math.round(accSum / accCount) : 0;
    return { mastered, revising, total: JEE_SYLLABUS.length, pct, avgAccuracy };
  }, [progressMap]);

  const boardMasteryStats = useMemo(() => {
    let mastered = 0;
    let revising = 0;
    let gunshotMastered = 0;
    let gunshotTotal = 0;
    BOARD_SYLLABUS.forEach((ch) => {
      const p = boardProgressMap.get(ch.id);
      if (ch.isGunshot) gunshotTotal += 1;
      if (p?.status === 'mastered') {
        mastered += 1;
        if (ch.isGunshot) gunshotMastered += 1;
      } else if (p?.status === 'revising') {
        revising += 1;
      }
    });
    const pct = Math.round((mastered / BOARD_SYLLABUS.length) * 100);
    return {
      mastered,
      revising,
      total: BOARD_SYLLABUS.length,
      pct,
      gunshotMastered,
      gunshotTotal,
    };
  }, [boardProgressMap]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return JEE_SYLLABUS.filter((ch) => {
      if (classFilter !== 'all' && ch.classLevel !== classFilter) return false;
      if (subjectFilter !== 'all' && ch.subject !== subjectFilter) return false;
      if (rescuePriorityOnly && !ch.oneDayPriority) return false;
      if (q && !ch.chapterName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [classFilter, subjectFilter, rescuePriorityOnly, searchQuery]);

  const availableBoardSubjects = useMemo(() => {
    if (boardClassFilter === '11') {
      return BOARD_SUBJECTS.filter((s) => s !== 'Maths 2A' && s !== 'Maths 2B');
    }
    if (boardClassFilter === '12') {
      return BOARD_SUBJECTS.filter((s) => s !== 'Maths 1A' && s !== 'Maths 1B');
    }
    return BOARD_SUBJECTS;
  }, [boardClassFilter]);

  const filteredBoardChapters = useMemo(() => {
    const q = boardSearchQuery.trim().toLowerCase();
    return BOARD_SYLLABUS.filter((ch) => {
      if (boardRegionFilter !== 'BOTH' && ch.board !== 'BOTH' && ch.board !== boardRegionFilter) {
        return false;
      }
      if (boardClassFilter !== 'all' && ch.classLevel !== boardClassFilter) return false;
      if (boardSubjectFilter !== 'all' && ch.subject !== boardSubjectFilter) return false;
      if (boardGunshotOnly && !ch.isGunshot) return false;
      if (
        q &&
        !ch.chapterName.toLowerCase().includes(q) &&
        !ch.ipeBlueprint.toLowerCase().includes(q) &&
        !ch.subject.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    boardRegionFilter,
    boardClassFilter,
    boardSubjectFilter,
    boardGunshotOnly,
    boardSearchQuery,
  ]);

  const boardSubjectBreakdown = useMemo(() => {
    return availableBoardSubjects.map((subj) => {
      const chapters = BOARD_SYLLABUS.filter(
        (c) =>
          c.subject === subj &&
          (boardClassFilter === 'all' || c.classLevel === boardClassFilter)
      );
      const mastered = chapters.filter(
        (c) => boardProgressMap.get(c.id)?.status === 'mastered'
      ).length;
      return { subject: subj, mastered, total: chapters.length };
    });
  }, [availableBoardSubjects, boardClassFilter, boardProgressMap]);

  const totalPyqCount = customPyqs.length + PREVIOUS_QUESTIONS.length;

  const filteredMemoryNotes = useMemo(() => {
    return memoryNotes.filter((n) => {
      if (memorySubjectFilter !== 'all' && n.subject !== memorySubjectFilter) return false;
      if (memoryRescueOnly && !n.isExamRescue) return false;
      return true;
    });
  }, [memoryNotes, memorySubjectFilter, memoryRescueOnly]);

  const fetchTodayMock = async () => {
    setLoadingMock(true);
    setMockError(null);
    try {
      const data = await onLoadDailyMock(today);
      setDailyMock(data);
    } catch (err) {
      setMockError(err instanceof Error ? err.message : 'Unable to load daily mock test.');
    } finally {
      setLoadingMock(false);
    }
  };

  useEffect(() => {
    if (subTab === 'mock' && hasProAccess && !dailyMock && !loadingMock) {
      void fetchTodayMock();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, hasProAccess]);

  const handleOpenNewMemoryForChapter = (chapter: JeeChapter) => {
    const mappedSubject: MemoryNoteSubject =
      chapter.subject === 'Brain Gym'
        ? 'Mathematics'
        : (chapter.subject as MemoryNoteSubject);
    setMemClass(chapter.classLevel);
    setMemSubject(mappedSubject);
    setMemChapter(chapter.chapterName);
    setMemIsRescue(chapter.oneDayPriority);
    setShowAddMemory(true);
    setSubTab('memory');
  };

  const handleOpenNewMemoryForBoardChapter = (chapter: BoardChapter) => {
    const mappedSubject: MemoryNoteSubject =
      chapter.subject.startsWith('Maths')
        ? 'Mathematics'
        : (chapter.subject as MemoryNoteSubject);
    setMemClass(chapter.classLevel);
    setMemSubject(mappedSubject);
    setMemChapter(`${chapter.subject}: ${chapter.chapterName}`);
    setMemIsRescue(chapter.isGunshot);
    setShowAddMemory(true);
    setSubTab('memory');
  };

  const handleOpenNewMemoryForPyq = (pyq: PreviousQuestion) => {
    const lowerSub = pyq.subject.toLowerCase();
    let mappedSubject: MemoryNoteSubject = 'Physics';
    if (lowerSub.includes('chem')) mappedSubject = 'Chemistry';
    else if (lowerSub.includes('math')) mappedSubject = 'Mathematics';
    else if (lowerSub.includes('eng')) mappedSubject = 'English';
    else if (lowerSub.includes('sanskrit')) mappedSubject = 'Sanskrit';

    setMemClass(pyq.classLevel);
    setMemSubject(mappedSubject);
    setMemChapter(`${pyq.subject}: ${pyq.chapterName}`);
    setMemFront(pyq.questionText.slice(0, 390));
    setMemBack(pyq.solutionText.slice(0, 790));
    setMemTrick(`${pyq.yearTag} · ${pyq.marksType}`);
    setMemIsRescue(true);
    setShowAddMemory(true);
    setSubTab('memory');
  };

  const handleSaveMemoryNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memFront.trim() || !memBack.trim() || savingMem) return;
    setSavingMem(true);
    try {
      await onCreateMemoryNote({
        classLevel: memClass,
        subject: memSubject,
        chapterName: memChapter,
        frontPrompt: memFront,
        backAnswer: memBack,
        memoryTrick: memTrick,
        isExamRescue: memIsRescue,
      });
      setMemFront('');
      setMemBack('');
      setMemTrick('');
      setShowAddMemory(false);
    } finally {
      setSavingMem(false);
    }
  };

  const mockResults = useMemo(() => {
    if (!dailyMock) return { correct: 0, wrong: 0, unattempted: 0, score: 0, maxScore: 0 };
    let correct = 0;
    let wrong = 0;
    let unattempted = 0;
    dailyMock.questions.forEach((q) => {
      const chosen = selectedAnswers[q.id];
      if (chosen === undefined) unattempted += 1;
      else if (chosen === q.correctIndex) correct += 1;
      else wrong += 1;
    });
    return {
      correct,
      wrong,
      unattempted,
      score: correct * 4 - wrong,
      maxScore: dailyMock.questions.length * 4,
    };
  }, [dailyMock, selectedAnswers]);

  const handleSubmitMock = async () => {
    if (!dailyMock || mockSubmitted) return;
    setMockSubmitted(true);
    try {
      await onCompleteDailyMock(mockResults.correct, dailyMock.questions.length);
    } catch {
      // keep submitted UI visible; global handler notifies on sync failure
    }
  };

  const activeHeroPct = subTab === 'boards' ? boardMasteryStats.pct : masteryStats.pct;
  const ringOffset = RING_CIRCUMFERENCE - (activeHeroPct / 100) * RING_CIRCUMFERENCE;

  return (
    <section className="space-y-6">
      {/* Top Mastery Hero + Sub-Navigation */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--ring-track)"
                strokeWidth="7"
              />
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-num text-lg font-extrabold">{activeHeroPct}%</span>
              <span className="text-[10px] text-[var(--text-muted)] font-semibold">
                {subTab === 'boards' ? 'IPE Done' : 'Mastered'}
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[var(--accent-text)]" />
              <h2 className="text-xl font-extrabold tracking-tight">
                JEE &amp; Board Class 11 &amp; 12 Command
              </h2>
            </div>
            {subTab === 'boards' ? (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                <span className="font-mono-num font-semibold text-[var(--text-main)]">
                  {boardMasteryStats.mastered}/{boardMasteryStats.total}
                </span>{' '}
                TG &amp; AP chapters mastered ·{' '}
                <span className="font-mono-num">{boardMasteryStats.revising}</span> revising ·{' '}
                <span className="font-mono-num">
                  {boardMasteryStats.gunshotMastered}/{boardMasteryStats.gunshotTotal}
                </span>{' '}
                gunshot IPE ready
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                <span className="font-mono-num font-semibold text-[var(--text-main)]">
                  {masteryStats.mastered}/{masteryStats.total}
                </span>{' '}
                JEE chapters ·{' '}
                <span className="font-mono-num">{boardMasteryStats.mastered}/{boardMasteryStats.total}</span>{' '}
                TG/AP boards ·{' '}
                <span className="font-mono-num">{totalPyqCount}</span> PYQs ·{' '}
                <span className="font-mono-num">{memoryNotes.filter((n) => n.isExamRescue).length}</span>{' '}
                rescue cards
                {masteryStats.avgAccuracy > 0 && ` · ${masteryStats.avgAccuracy}% avg accuracy`}
              </p>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="JEE and Board Workspace tabs"
          className="inline-flex items-center p-1 rounded-xl subtle-surface flex-wrap gap-1"
        >
          {(
            [
              { id: 'syllabus', label: 'JEE Syllabus', icon: BookOpen },
              { id: 'boards', label: 'TG & AP Boards', icon: GraduationCap },
              { id: 'pyqs', label: 'PYQ Archive', icon: FileText },
              { id: 'mock', label: 'Daily Mock Test', icon: Zap },
              { id: 'memory', label: 'Memory Rescue', icon: Brain },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'glow-pill text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: COMPLETE 55-CHAPTER JEE SYLLABUS TRACKER */}
      {subTab === 'syllabus' && (
        <div className="bento-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', '11', '12'] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    classFilter === cls
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                      : 'subtle-surface text-[var(--text-muted)]'
                  }`}
                >
                  {cls === 'all' ? 'All Classes' : `Class ${cls}`}
                </button>
              ))}

              <span className="text-[var(--border-glass)] px-1">|</span>

              {(['all', 'Physics', 'Chemistry', 'Mathematics'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubjectFilter(sub)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    subjectFilter === sub
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                      : 'subtle-surface text-[var(--text-muted)]'
                  }`}
                >
                  {sub === 'all' ? 'All PCM' : sub}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setRescuePriorityOnly((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  rescuePriorityOnly
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'
                    : 'subtle-surface text-[var(--text-muted)]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                1-Day Priority Only
              </button>

              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapter..."
                className="life-input px-3 py-1.5 rounded-xl text-xs w-48"
              />
            </div>
          </div>

          <div className="divide-y divide-[var(--border-glass)]">
            {filteredChapters.map((chapter, idx) => {
              const prog = progressMap.get(chapter.id);
              const status: ChapterStatus = prog?.status ?? 'not_started';
              const accuracy = prog?.accuracyPct ?? 0;
              const showMidBanner = idx === Math.min(4, filteredChapters.length - 1);

              return (
                <React.Fragment key={chapter.id}>
                  <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          #{chapter.id}
                        </span>
                        <span className="font-bold text-sm">{chapter.chapterName}</span>
                        {chapter.oneDayPriority && (
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            1-Day Priority
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Class {chapter.classLevel} · {chapter.subject} ·{' '}
                        <span
                          className={
                            chapter.weightage === 'High'
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-[var(--text-muted)]'
                          }
                        >
                          {chapter.weightage} Weightage
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[var(--text-muted)]">Acc</span>
                        <ChapterAccuracyInput
                          chapterName={chapter.chapterName}
                          value={accuracy}
                          onCommit={(nextAcc) =>
                            void onUpsertChapterProgress(chapter.id, status, nextAcc, status)
                          }
                        />
                        <span className="text-[var(--text-muted)]">%</span>
                      </div>

                      <select
                        aria-label={`Mastery status for ${chapter.chapterName}`}
                        value={status}
                        onChange={(e) =>
                          void onUpsertChapterProgress(
                            chapter.id,
                            e.target.value as ChapterStatus,
                            accuracy,
                            status
                          )
                        }
                        className={`life-input px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                          status === 'mastered'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : status === 'revising'
                              ? 'text-sky-600 dark:text-sky-400'
                              : ''
                        }`}
                      >
                        <option value="not_started">Not Started</option>
                        <option value="revising">Revising</option>
                        <option value="mastered">Mastered (+20 XP)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleOpenNewMemoryForChapter(chapter)}
                        className="subtle-surface px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:text-[var(--accent-text)]"
                        title="Create active recall card for this chapter"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Card
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskAiTutor(
                            `Give me a crisp JEE Class ${chapter.classLevel} ${chapter.subject} summary and 2 high-yield exam formulas for "${chapter.chapterName}".`
                          )
                        }
                        className="subtle-surface px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer text-sky-600 dark:text-sky-400"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Help
                      </button>
                    </div>
                  </div>
                  {showMidBanner && (
                    <div className="py-4">
                      <AdBanner
                        profile={profile}
                        slotId="jee-syllabus-mid"
                        format="horizontal"
                        onRemoveAds={
                          onRequestUpgrade
                            ? () => onRequestUpgrade('plus', 'Ad-Free Syllabus & Unlimited AI')
                            : undefined
                        }
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: TG & AP INTERMEDIATE (CLASS 11 & 12) IPE BOARD SYLLABUS */}
      {subTab === 'boards' && (
        <div className="bento-card p-6 space-y-5">
          {/* Top Board, Year & Gunshot Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['BOTH', 'TG', 'AP'] as const).map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setBoardRegionFilter(region)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    boardRegionFilter === region
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                      : 'subtle-surface text-[var(--text-muted)]'
                  }`}
                >
                  {region === 'BOTH' ? 'TG & AP (Both)' : `${region} IPE Board`}
                </button>
              ))}

              <span className="text-[var(--border-glass)] px-1">|</span>

              {(['all', '11', '12'] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setBoardClassFilter(cls);
                    if (
                      cls === '11' &&
                      (boardSubjectFilter === 'Maths 2A' || boardSubjectFilter === 'Maths 2B')
                    ) {
                      setBoardSubjectFilter('all');
                    } else if (
                      cls === '12' &&
                      (boardSubjectFilter === 'Maths 1A' || boardSubjectFilter === 'Maths 1B')
                    ) {
                      setBoardSubjectFilter('all');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    boardClassFilter === cls
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                      : 'subtle-surface text-[var(--text-muted)]'
                  }`}
                >
                  {cls === 'all'
                    ? 'All Years'
                    : cls === '11'
                      ? '1st Year (Class 11)'
                      : '2nd Year (Class 12)'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  if (!hasPlusAccess && onRequestUpgrade) {
                    onRequestUpgrade('plus', 'IPE Gunshot Questions & high-yield filter');
                    return;
                  }
                  setBoardGunshotOnly((prev) => !prev);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  boardGunshotOnly
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'
                    : 'subtle-surface text-[var(--text-muted)]'
                }`}
              >
                {hasPlusAccess ? (
                  <Flame className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#7C5CFA]" />
                )}
                Gunshot IPE Only {!hasPlusAccess ? '(Plus)' : ''}
              </button>

              <input
                type="search"
                value={boardSearchQuery}
                onChange={(e) => setBoardSearchQuery(e.target.value)}
                placeholder="Search chapter or blueprint..."
                className="life-input px-3 py-1.5 rounded-xl text-xs w-52"
              />
            </div>
          </div>

          {/* Subject Filter Chips + Mastery Counts */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBoardSubjectFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                boardSubjectFilter === 'all'
                  ? 'bg-[#7C5CFA] text-white'
                  : 'subtle-surface text-[var(--text-muted)]'
              }`}
            >
              All Subjects ({BOARD_SYLLABUS.filter((c) => boardClassFilter === 'all' || c.classLevel === boardClassFilter).length})
            </button>

            {boardSubjectBreakdown.map((item) => {
              const active = boardSubjectFilter === item.subject;
              return (
                <button
                  key={item.subject}
                  type="button"
                  onClick={() => setBoardSubjectFilter(item.subject)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#7C5CFA] text-white'
                      : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span>{item.subject}</span>
                  <span
                    className={`font-mono-num text-[11px] ${
                      active ? 'text-white/90' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {item.mastered}/{item.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Chapter Rows */}
          {filteredBoardChapters.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-bold text-sm">No TG &amp; AP board chapters match this filter.</p>
              <p className="text-xs text-[var(--text-muted)]">
                Clear the search or switch subject/year filters to view all 65 IPE chapters.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-glass)]">
              {filteredBoardChapters.map((chapter, idx) => {
                const prog = boardProgressMap.get(chapter.id);
                const status: ChapterStatus = prog?.status ?? 'not_started';
                const showMidBanner = idx === Math.min(4, filteredBoardChapters.length - 1);

                return (
                  <React.Fragment key={chapter.id}>
                    <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            #{chapter.id}
                          </span>
                          <span className="font-bold text-sm">{chapter.chapterName}</span>
                          {chapter.isGunshot && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-semibold inline-flex items-center gap-1">
                              <Flame className="w-3 h-3" />
                              Gunshot IPE
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-[var(--text-muted)] mt-1">
                          <span>
                            Class {chapter.classLevel} ({chapter.classLevel === '11' ? '1st Year' : '2nd Year'})
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-[var(--text-main)]">{chapter.subject}</span>
                          <span>·</span>
                          <span>{chapter.board === 'BOTH' ? 'TG & AP IPE' : `${chapter.board} IPE`}</span>
                          <span>·</span>
                          <span className="px-2 py-0.5 rounded-lg bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 font-mono-num text-[11px] font-bold">
                            Blueprint: {chapter.ipeBlueprint}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <select
                          aria-label={`IPE mastery status for ${chapter.chapterName}`}
                          value={status}
                          onChange={(e) =>
                            void onUpsertBoardProgress(
                              chapter.id,
                              e.target.value as ChapterStatus,
                              status
                            )
                          }
                          className={`life-input px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            status === 'mastered'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : status === 'revising'
                                ? 'text-sky-600 dark:text-sky-400'
                                : ''
                          }`}
                        >
                          <option value="not_started">Not Started</option>
                          <option value="revising">Revising</option>
                          <option value="mastered">Mastered (+15 XP)</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => handleOpenNewMemoryForBoardChapter(chapter)}
                          className="subtle-surface px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:text-[var(--accent-text)]"
                          title="Create active recall card for this IPE chapter"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Card
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onAskAiTutor(
                              `For TG/AP Intermediate Class ${chapter.classLevel} ${chapter.subject} chapter "${chapter.chapterName}" (IPE Blueprint: ${chapter.ipeBlueprint}), give me the top gunshot LAQ/SAQ/VSAQ questions and key formulas or annotations to score full marks.`
                            )
                          }
                          className="subtle-surface px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer text-sky-600 dark:text-sky-400"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          AI Help
                        </button>
                      </div>
                    </div>
                    {showMidBanner && (
                      <div className="py-4">
                        <AdBanner
                          profile={profile}
                          slotId="board-syllabus-mid"
                          format="horizontal"
                          onRemoveAds={
                            onRequestUpgrade
                              ? () => onRequestUpgrade('plus', 'Ad-Free Board Prep & IPE Gunshots')
                              : undefined
                          }
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: PREVIOUS YEAR QUESTIONS ARCHIVE (JEE + TG/AP IPE) */}
      {subTab === 'pyqs' && (
        <PreviousQuestionsView
          embedded
          userPlan={profile.plan}
          isAdmin={isAdmin}
          onRequestUpgrade={onRequestUpgrade}
          customPyqs={customPyqs}
          onCreateCustomPyq={onCreateCustomPyq}
          onDeleteCustomPyq={onDeleteCustomPyq}
          onAskAiTutor={onAskAiTutor}
          onSaveAsMemoryCard={handleOpenNewMemoryForPyq}
        />
      )}

      {/* SUB-TAB 4: CACHED DAILY JEE MOCK TEST */}
      {subTab === 'mock' && !hasProAccess && (
        <div className="bento-card p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bento-pastel-lavender text-[#6344F5] dark:text-violet-300 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-lg font-extrabold tracking-tight text-[var(--text-main)]">
              Priority AI Mocks (+4 / -1) are on Pro
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Upgrade to Pro (₹99/mo) to unlock daily Physics, Chemistry &amp; Maths AI mock sprints, 1-Day Exam Rescue Mode, and the Full PYQ Vault.
            </p>
          </div>
          {onRequestUpgrade && (
            <button
              type="button"
              onClick={() => onRequestUpgrade('pro', 'Priority AI Mocks (+4 / -1 Scoring)')}
              className="aura-violet-banner text-white px-6 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              Upgrade to Pro (₹99/mo)
            </button>
          )}
        </div>
      )}

      {subTab === 'mock' && hasProAccess && (
        <div className="bento-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-glass)]">
            <div>
              <h3 className="font-extrabold text-base tracking-tight">
                {dailyMock?.title || `JEE Daily Sprint · ${today}`}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Shared daily mock cached once per date · Marking: +4 / -1
                {dailyMock?.activeModel ? ` · Generated with ${dailyMock.activeModel}` : ''}
              </p>
            </div>

            {mockSubmitted && (
              <div className="flex items-center gap-3">
                <div className="font-mono-num text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                  Score: {mockResults.score}/{mockResults.maxScore} ({mockResults.correct} correct ·{' '}
                  {mockResults.wrong} wrong)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAnswers({});
                    setMockSubmitted(false);
                  }}
                  className="subtle-surface px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            )}
          </div>

          {loadingMock ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-bold text-sm">Preparing Today&apos;s JEE PCM Mock Test...</p>
              <p className="text-xs text-[var(--text-muted)]">
                Checking daily cache and generating fresh Physics, Chemistry &amp; Maths questions.
              </p>
            </div>
          ) : mockError ? (
            <div className="p-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between gap-3">
              <span>{mockError}</span>
              <button
                type="button"
                onClick={() => void fetchTodayMock()}
                className="subtle-surface px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : dailyMock ? (
            <div className="space-y-5">
              {dailyMock.questions.map((q, idx) => {
                const chosen = selectedAnswers[q.id];
                const isCorrect = mockSubmitted && chosen === q.correctIndex;
                const isWrong = mockSubmitted && chosen !== undefined && chosen !== q.correctIndex;

                return (
                  <div key={q.id} className="subtle-surface rounded-2xl p-5 space-y-3.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--accent-text)]">
                        Q{idx + 1} · Class {q.classLevel} {q.subject} · {q.chapterName}
                      </span>
                      {mockSubmitted && (
                        <span
                          className={`text-xs font-bold font-mono-num ${
                            isCorrect
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isWrong
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {isCorrect ? '+4 Correct' : isWrong ? '-1 Wrong' : '0 Unattempted'}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold leading-relaxed">{q.question}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const showAsRight = mockSubmitted && optIdx === q.correctIndex;
                        const showAsWrong = mockSubmitted && isSelected && optIdx !== q.correctIndex;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={mockSubmitted}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`text-left px-3.5 py-2.5 rounded-xl text-xs font-medium transition border cursor-pointer disabled:cursor-default ${
                              showAsRight
                                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                                : showAsWrong
                                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : isSelected
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-main)] font-bold'
                                    : 'border-[var(--border-glass)] hover:border-[var(--accent-primary)]/40'
                            }`}
                          >
                            <span className="font-mono-num font-bold mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {mockSubmitted && q.explanation && (
                      <div className="pt-2 border-t border-[var(--border-glass)] text-xs text-[var(--text-muted)] leading-relaxed">
                        <strong className="text-[var(--text-main)]">Solution:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}

              {!mockSubmitted ? (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-[var(--text-muted)] font-mono-num">
                    Answered {Object.keys(selectedAnswers).length} / {dailyMock.questions.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSubmitMock()}
                    className="glow-pill text-white px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Submit Mock Test (+50 XP)
                  </button>
                </div>
              ) : (
                <div className="pt-2 space-y-4">
                  <div className="subtle-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[var(--text-main)]">
                        Mock Test Summary Complete
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Final Score: {mockResults.score}/{mockResults.maxScore} · {mockResults.correct} correct · {mockResults.wrong} wrong
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnswers({});
                        setMockSubmitted(false);
                      }}
                      className="subtle-surface px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Retake Sprint
                    </button>
                  </div>
                  <AdBanner
                    profile={profile}
                    slotId="mock-results-banner"
                    format="horizontal"
                    suppressed={!mockSubmitted}
                    onRemoveAds={
                      onRequestUpgrade
                        ? () => onRequestUpgrade('plus', 'Ad-Free Mock Results & Unlimited AI')
                        : undefined
                    }
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* SUB-TAB 3: SIMPLE MEMORISATION NOTES & 1-DAY EXAM RESCUE */}
      {subTab === 'memory' && (
        <div className="space-y-5">
          {memoryRescueOnly && !hasProAccess && (
            <div className="bento-pastel-mint rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-base text-[var(--text-main)]">
                    1-Day Exam Rescue Mode · Pro Feature
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Unlock Rapid 24h Quiz Drills, AI 24h Rescue Cram Sheets, and Gunshot priority chapters with Pro (₹99/mo).
                  </p>
                </div>
              </div>
              {onRequestUpgrade && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestUpgrade('pro', '1-Day Exam Rescue Mode & AI 24h Cram Sheet')
                  }
                  className="aura-violet-banner text-white px-5 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Crown className="w-4 h-4" />
                  Unlock Pro (₹99/mo)
                </button>
              )}
            </div>
          )}

          {memoryRescueOnly && hasProAccess && (
            <div className="space-y-4">
              <div className="bento-pastel-amber rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/90 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base text-[var(--text-main)]">
                      1-Day Exam Rescue · 24h Cram Mode
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Priority chapters, key formulas &amp; rapid quiz drills for last-24h prep
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRescuePriorityOnly(true);
                      setSubTab('syllabus');
                    }}
                    className="px-3.5 py-2 rounded-full bg-white/90 dark:bg-zinc-900/60 text-xs font-bold text-amber-700 dark:text-amber-300 cursor-pointer hover:opacity-90"
                  >
                    1-Day JEE Chapters ({JEE_SYLLABUS.filter((c) => c.oneDayPriority).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardGunshotOnly(true);
                      setSubTab('boards');
                    }}
                    className="px-3.5 py-2 rounded-full bg-white/90 dark:bg-zinc-900/60 text-xs font-bold text-[#6344F5] dark:text-violet-300 cursor-pointer hover:opacity-90"
                  >
                    Gunshot IPE ({BOARD_SYLLABUS.filter((c) => c.isGunshot).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRescueDrillOpen((prev) => !prev);
                      setRescueDrillIdx(0);
                      setRescueDrillRevealed(false);
                    }}
                    className="px-3.5 py-2 rounded-full bg-[#7C5CFA] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {rescueDrillOpen ? 'Close Rapid Drill' : 'Start Rapid Quiz Drill'}
                  </button>
                  <button
                    type="button"
                    disabled={rescueCramLoading}
                    onClick={() => void handleGenerateRescueCramSheet()}
                    className="glow-pill text-white px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {rescueCramLoading ? 'Generating Cram Sheet...' : 'AI 24h Cram Sheet'}
                  </button>
                </div>
              </div>

              {rescueCramOpen && (
                <div className="bento-card p-6 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
                    <div>
                      <h4 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                        AI 24h Rescue Cram Sheet
                      </h4>
                      <p className="text-xs text-[var(--text-muted)]">
                        {memorySubjectFilter === 'all' ? 'All PCM & IPE Subjects' : memorySubjectFilter}
                        {rescueCramModel ? ` · ${rescueCramModel}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={rescueCramLoading}
                        onClick={() => void handleGenerateRescueCramSheet()}
                        className="subtle-surface px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Refresh
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskAiTutor(
                            `Expand on this 24-hour exam rescue cram sheet for ${
                              memorySubjectFilter === 'all'
                                ? 'Physics, Chemistry, Mathematics & TG/AP IPE'
                                : memorySubjectFilter
                            } and quiz me on 2 gunshot traps.`
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-bold cursor-pointer"
                      >
                        Ask Follow-up in Co-Pilot
                      </button>
                      <button
                        type="button"
                        onClick={() => setRescueCramOpen(false)}
                        className="subtle-surface px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--text-muted)] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {rescueCramLoading ? (
                    <div className="py-6 text-center space-y-1.5">
                      <p className="text-sm font-bold">Compiling 24-Hour Rescue Cram Sheet...</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Fetching high-yield formulas and gunshot IPE checkpoints.
                      </p>
                    </div>
                  ) : (
                    <div className="subtle-surface rounded-2xl p-4 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap text-[var(--text-main)]">
                      {rescueCramText}
                    </div>
                  )}
                </div>
              )}

              {rescueDrillOpen && (
                <div className="bento-card p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
                    <div>
                      <h4 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                        <Zap className="w-4 h-4 text-[#7C5CFA]" />
                        Rapid 24h Formula &amp; Concept Drill
                      </h4>
                      <p className="text-xs text-[var(--text-muted)]">
                        Recall the formula before flipping · Score:{' '}
                        <span className="font-mono-num font-bold text-[var(--text-main)]">
                          {rescueDrillGotIt}/{rescueDrillAttempted}
                        </span>{' '}
                        nailed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubTab('mock')}
                      className="subtle-surface px-3.5 py-1.5 rounded-full text-xs font-bold text-[var(--accent-text)] cursor-pointer"
                    >
                      Open 15-Q JEE Mock Drill →
                    </button>
                  </div>

                  {filteredMemoryNotes.length === 0 ? (
                    <div className="py-6 text-center space-y-2.5">
                      <p className="text-sm font-bold">No rescue cards loaded for this filter yet.</p>
                      {memoryNotes.length === 0 && (
                        <button
                          type="button"
                          onClick={() => void onSeedStarterRescueNotes()}
                          className="glow-pill text-white px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                        >
                          Load Starter Rescue Cards
                        </button>
                      )}
                    </div>
                  ) : (
                    (() => {
                      const drillCard =
                        filteredMemoryNotes[rescueDrillIdx % filteredMemoryNotes.length];
                      return (
                        <div className="subtle-surface rounded-2xl p-5 space-y-4">
                          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                            <span className="font-bold text-[var(--accent-text)]">
                              Card {(rescueDrillIdx % filteredMemoryNotes.length) + 1} of{' '}
                              {filteredMemoryNotes.length} · Class {drillCard.classLevel}{' '}
                              {drillCard.subject} ({drillCard.chapterName})
                            </span>
                            <span className="font-mono-num font-bold">24h Rapid Mode</span>
                          </div>

                          <p className="text-base font-extrabold leading-relaxed text-[var(--text-main)]">
                            {drillCard.frontPrompt}
                          </p>

                          {rescueDrillRevealed ? (
                            <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-glass)] space-y-2 text-xs">
                              <p className="font-semibold text-[var(--text-main)] leading-relaxed">
                                {drillCard.backAnswer}
                              </p>
                              {drillCard.memoryTrick && (
                                <p className="text-amber-600 dark:text-amber-400 font-bold">
                                  Memory Trick: {drillCard.memoryTrick}
                                </p>
                              )}
                            </div>
                          ) : null}

                          {!rescueDrillRevealed ? (
                            <button
                              type="button"
                              onClick={() => setRescueDrillRevealed(true)}
                              className="glow-pill text-white px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Reveal Answer
                            </button>
                          ) : (
                            <div className="flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setRescueDrillAttempted((n) => n + 1);
                                  setRescueDrillIdx((i) => i + 1);
                                  setRescueDrillRevealed(false);
                                }}
                                className="px-4 py-2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                              >
                                Needs Review ↻
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescueDrillGotIt((n) => n + 1);
                                  setRescueDrillAttempted((n) => n + 1);
                                  setRescueDrillIdx((i) => i + 1);
                                  setRescueDrillRevealed(false);
                                }}
                                className="px-4 py-2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                              >
                                Got It ✓
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}

                  {rescueDrillAttempted > 0 &&
                    filteredMemoryNotes.length > 0 &&
                    rescueDrillAttempted >= filteredMemoryNotes.length && (
                      <AdBanner
                        profile={profile}
                        slotId="drill-results-banner"
                        format="horizontal"
                        onRemoveAds={
                          onRequestUpgrade
                            ? () => onRequestUpgrade('plus', 'Ad-Free Rapid Drills & Unlimited AI')
                            : undefined
                        }
                      />
                    )}
                </div>
              )}
            </div>
          )}

          <div className="bento-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'Physics', 'Chemistry', 'Mathematics', 'English', 'Sanskrit'] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setMemorySubjectFilter(sub)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      memorySubjectFilter === sub
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                        : 'subtle-surface text-[var(--text-muted)]'
                    }`}
                  >
                    {sub === 'all' ? 'All Subjects' : sub}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setMemoryRescueOnly((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    memoryRescueOnly
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'
                      : 'subtle-surface text-[var(--text-muted)]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  Exam Rescue Only
                </button>
              </div>

              <div className="flex items-center gap-2">
                {memoryNotes.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void onSeedStarterRescueNotes()}
                    className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Load Starter Rescue Cards
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAddMemory((prev) => !prev)}
                  className="glow-pill text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddMemory ? 'Close Form' : 'New Memory Card'}
                </button>
              </div>
            </div>

            {showAddMemory && (
              <form
                onSubmit={handleSaveMemoryNote}
                className="p-4 rounded-2xl subtle-surface space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={memClass}
                    onChange={(e) => setMemClass(e.target.value as JeeClassLevel)}
                    className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
                  >
                    <option value="11">Class 11</option>
                    <option value="12">Class 12</option>
                  </select>
                  <select
                    value={memSubject}
                    onChange={(e) => setMemSubject(e.target.value as MemoryNoteSubject)}
                    className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="English">English</option>
                    <option value="Sanskrit">Sanskrit</option>
                  </select>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={memChapter}
                    onChange={(e) => setMemChapter(e.target.value)}
                    placeholder="Chapter name..."
                    className="life-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>

                <input
                  type="text"
                  required
                  maxLength={400}
                  value={memFront}
                  onChange={(e) => setMemFront(e.target.value)}
                  placeholder="Front prompt (question, formula, or condition to recall)..."
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                />

                <textarea
                  required
                  rows={2}
                  maxLength={800}
                  value={memBack}
                  onChange={(e) => setMemBack(e.target.value)}
                  placeholder="Back answer (crisp formula, derivation cue, or reaction result)..."
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    maxLength={300}
                    value={memTrick}
                    onChange={(e) => setMemTrick(e.target.value)}
                    placeholder="Optional memory trick / exam trap cue..."
                    className="life-input flex-1 min-w-[220px] px-3.5 py-2 rounded-xl text-xs"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memIsRescue}
                      onChange={(e) => setMemIsRescue(e.target.checked)}
                    />
                    Mark for 1-Day Exam Rescue
                  </label>
                  <button
                    type="submit"
                    disabled={savingMem}
                    className="glow-pill text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingMem ? 'Saving...' : 'Save Memory Card'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {filteredMemoryNotes.length === 0 ? (
            <div className="bento-card p-10 text-center space-y-3">
              <p className="font-bold text-sm">No memory rescue cards match this filter yet.</p>
              <p className="text-xs text-[var(--text-muted)]">
                Add active-recall formulas from any JEE syllabus chapter or load starter rescue cards.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMemoryNotes.map((note) => {
                const isRevealed = Boolean(revealedIds[note.id]);
                return (
                  <div key={note.id} className="bento-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--accent-text)] truncate">
                          Class {note.classLevel} {note.subject} · {note.chapterName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onToggleMemoryRescue(note.id, !note.isExamRescue)}
                            className={`p-1.5 rounded-lg cursor-pointer transition ${
                              note.isExamRescue
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-500/15'
                                : 'text-[var(--text-muted)] hover:text-amber-600 dark:hover:text-amber-400'
                            }`}
                            title={
                              note.isExamRescue
                                ? 'Marked for 1-Day Exam Rescue'
                                : 'Mark for 1-Day Exam Rescue'
                            }
                          >
                            <Flame className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteMemoryNote(note.id)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            aria-label="Delete memory card"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="font-bold text-sm leading-relaxed">{note.frontPrompt}</p>

                      {isRevealed ? (
                        <div className="subtle-surface rounded-xl p-3.5 space-y-2 text-xs leading-relaxed">
                          <p className="text-[var(--text-main)] font-medium">{note.backAnswer}</p>
                          {note.memoryTrick && (
                            <p className="text-amber-600 dark:text-amber-400 font-semibold">
                              Memory Trick: {note.memoryTrick}
                            </p>
                          )}
                        </div>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
                      }
                      className="subtle-surface w-full py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {isRevealed ? 'Hide Answer' : 'Reveal Answer & Trick'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
