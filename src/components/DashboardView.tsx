import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Flame,
  FlaskConical,
  Library,
  ListChecks,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  Presentation,
  Radio,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { BOARD_SYLLABUS } from '../data/boardSyllabus';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import {
  computeGpaSummary,
  formatMinutesToHours,
  getDayLabelFromDate,
  getTodayIsoDate,
  type Classroom,
  type ClassmatePeer,
  type CourseGrade,
  type FlashcardItem,
  type GradeAssessment,
  type LeaderboardEntry,
  type PaidPlanTier,
  type PriorityLevel,
  type ScheduleBlock,
  type StudyLog,
  type StudyTask,
  type TeacherLesson,
  type UserBoardProgress,
  type UserChapterProgress,
  type UserProfile,
  type ViewId,
  type WellnessLog,
} from '../types';
import { AdBanner } from './AdBanner';
import { PWAInstallBanner } from './PWAInstallBanner';
import { TeacherLessonModal } from './TeacherLessonModal';

interface DashboardViewProps {
  profile: UserProfile;
  tasks: StudyTask[];
  scheduleBlocks: ScheduleBlock[];
  studyLogs: StudyLog[];
  todayWellness: WellnessLog | null;
  classmates: ClassmatePeer[];
  publicPeers: LeaderboardEntry[];
  courses: CourseGrade[];
  assessments: GradeAssessment[];
  chapterProgress: UserChapterProgress[];
  boardProgress: UserBoardProgress[];
  flashcards: FlashcardItem[];
  joinedClassrooms?: Classroom[];
  classroomLessons?: TeacherLesson[];
  onJoinClassroom?: (joinCode: string) => Promise<void>;
  onLeaveClassroom?: (classroomId: string) => Promise<void>;
  onSwitchView: (view: ViewId) => void;
  onCreateTask: (input: {
    title: string;
    subject: string;
    priority: PriorityLevel;
    dueDate: string;
  }) => Promise<void>;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onAddWater: () => Promise<void>;
  onLogFocusSession: (input: {
    subject: string;
    minutes: number;
    sessionTitle: string;
    xpReward: number;
  }) => Promise<void>;
  onLiveStudyStatusChange: (subject: string, studying: boolean) => Promise<void>;
  onToggleScheduleComplete: (block: ScheduleBlock) => Promise<void>;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
}

type DashboardFilter = 'all' | 'today' | 'ongoing' | 'completed';

const CIRCUMFERENCE = 2 * Math.PI * 46;

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function DashboardView({
  profile,
  tasks,
  scheduleBlocks,
  studyLogs,
  todayWellness,
  classmates,
  publicPeers,
  courses,
  assessments,
  chapterProgress,
  boardProgress,
  flashcards,
  joinedClassrooms = [],
  classroomLessons = [],
  onJoinClassroom,
  onLeaveClassroom,
  onSwitchView,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onAddWater,
  onLogFocusSession,
  onLiveStudyStatusChange,
  onToggleScheduleComplete,
  onRequestUpgrade,
}: DashboardViewProps) {
  const subjects =
    profile.subjects.length > 0 ? profile.subjects : ['Physics', 'Maths', 'Chemistry'];

  const [activeFilter, setActiveFilter] = useState<DashboardFilter>('all');

  // My Classes Join Code & Lesson Modal state
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningClass, setJoiningClass] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<TeacherLesson | null>(null);

  // Deep Focus Engine state (local ticks — zero per-second Firestore writes)
  const [sessionTitle, setSessionTitle] = useState('Rotational Mechanics Sprint');
  const [focusSubject, setFocusSubject] = useState(profile.activeSubject || subjects[0]);
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreakMode, setIsBreakMode] = useState(false);
  const loggedRef = useRef(false);

  // Quick add task state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubject, setNewTaskSubject] = useState(subjects[0]);

  const isRunningRef = useRef(isRunning);
  const isBreakModeRef = useRef(isBreakMode);
  const focusSubjectRef = useRef(focusSubject);
  const liveStatusHandlerRef = useRef(onLiveStudyStatusChange);

  isRunningRef.current = isRunning;
  isBreakModeRef.current = isBreakMode;
  focusSubjectRef.current = focusSubject;
  liveStatusHandlerRef.current = onLiveStudyStatusChange;

  useEffect(() => {
    return () => {
      if (isRunningRef.current && !isBreakModeRef.current) {
        void liveStatusHandlerRef.current(focusSubjectRef.current, false);
      }
    };
  }, []);

  useEffect(() => {
    if (!subjects.includes(focusSubject)) setFocusSubject(subjects[0]);
    if (!subjects.includes(newTaskSubject)) setNewTaskSubject(subjects[0]);
  }, [subjects, focusSubject, newTaskSubject]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          void onLiveStudyStatusChange(focusSubject, false);
          if (!loggedRef.current) {
            loggedRef.current = true;
            if (!isBreakMode) {
              void onLogFocusSession({
                subject: focusSubject,
                minutes: presetMinutes,
                sessionTitle: sessionTitle.trim() || `${focusSubject} Deep Focus`,
                xpReward: 50,
              });
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    isRunning,
    isBreakMode,
    focusSubject,
    presetMinutes,
    sessionTitle,
    onLogFocusSession,
    onLiveStudyStatusChange,
  ]);

  const selectPreset = (mins: number, breakMode = false) => {
    setIsRunning(false);
    setIsBreakMode(breakMode);
    setPresetMinutes(mins);
    setRemainingSeconds(mins * 60);
    loggedRef.current = false;
    void onLiveStudyStatusChange(focusSubject, false);
  };

  const toggleTimer = () => {
    const nextRunning = !isRunning;
    if (remainingSeconds === 0) {
      setRemainingSeconds(presetMinutes * 60);
      loggedRef.current = false;
    }
    setIsRunning(nextRunning);
    void onLiveStudyStatusChange(focusSubject, nextRunning && !isBreakMode);
  };

  const finishAndBankEarly = async () => {
    const elapsedSeconds = presetMinutes * 60 - remainingSeconds;
    const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
    setIsRunning(false);
    setRemainingSeconds(presetMinutes * 60);
    loggedRef.current = false;
    await onLiveStudyStatusChange(focusSubject, false);
    await onLogFocusSession({
      subject: focusSubject,
      minutes: elapsedMins,
      sessionTitle: sessionTitle.trim() || `${focusSubject} Deep Focus`,
      xpReward: elapsedMins >= 15 ? 50 : 25,
    });
  };

  const totalSeconds = presetMinutes * 60;
  const strokeDashoffset = CIRCUMFERENCE - (remainingSeconds / totalSeconds) * CIRCUMFERENCE;
  const displayMinutes = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const displaySeconds = String(remainingSeconds % 60).padStart(2, '0');

  const today = getTodayIsoDate();
  const todayLabel = getDayLabelFromDate();
  const nowHHMM = getCurrentTimeHHMM();

  const todayFocusMinutes = useMemo(
    () => studyLogs.filter((l) => l.date === today).reduce((sum, l) => sum + l.minutes, 0),
    [studyLogs, today]
  );

  const todaysBlocks = useMemo(
    () =>
      scheduleBlocks
        .filter((b) => b.dayOfWeek === todayLabel)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [scheduleBlocks, todayLabel]
  );

  const todaysTasksCount = tasks.filter((t) => !t.dueDate || t.dueDate === today).length + todaysBlocks.length;
  const inProgressCount =
    tasks.filter((t) => !t.done).length +
    chapterProgress.filter((c) => c.status === 'revising').length +
    boardProgress.filter((b) => b.status === 'revising').length;
  const completedCount =
    tasks.filter((t) => t.done).length +
    todaysBlocks.filter((b) => b.completed).length +
    chapterProgress.filter((c) => c.status === 'mastered').length +
    boardProgress.filter((b) => b.status === 'mastered').length;
  const upcomingCount =
    todaysBlocks.filter((b) => !b.completed && b.startTime > nowHHMM).length +
    flashcards.filter((c) => c.nextReviewDate <= today).length;

  const gpaSummary = useMemo(
    () => computeGpaSummary(courses, assessments, 'all', '4.0'),
    [courses, assessments]
  );

  const jeeStats = useMemo(() => {
    const mastered = chapterProgress.filter((c) => c.status === 'mastered').length;
    const revising = chapterProgress.filter((c) => c.status === 'revising').length;
    const pct = Math.round(((mastered + revising * 0.5) / JEE_SYLLABUS.length) * 100);
    return { mastered, revising, pct: Math.min(100, Math.max(12, pct || 38)) };
  }, [chapterProgress]);

  const boardStats = useMemo(() => {
    const mastered = boardProgress.filter((b) => b.status === 'mastered').length;
    const revising = boardProgress.filter((b) => b.status === 'revising').length;
    const pct = Math.round(((mastered + revising * 0.5) / BOARD_SYLLABUS.length) * 100);
    return { mastered, revising, total: BOARD_SYLLABUS.length, pct: Math.min(100, Math.max(10, pct || 15)) };
  }, [boardProgress]);

  const dueCardsCount = useMemo(
    () => flashcards.filter((c) => c.nextReviewDate <= today).length,
    [flashcards, today]
  );

  const waterCups = todayWellness?.waterCups ?? 0;
  const waterGoal = profile.dailyWaterGoal || 8;

  // Continue Learning cards tailored to LIFE OS modules
  const continueLearningModules = useMemo(() => {
    const items = [
      {
        id: 'rotational-mechanics',
        title: 'Rotational Mechanics',
        subtitle: 'Class 11 Physics · 25 min',
        badge: jeeStats.mastered > 0 ? 'In Progress' : 'In Progress',
        badgeTone: 'lavender' as const,
        progressPct: jeeStats.pct,
        statusGroup: 'ongoing' as const,
        isToday: true,
        view: 'jee' as ViewId,
        icon: Atom,
        iconBg: 'bg-[#EDE9FE] dark:bg-violet-500/20 text-[#7C5CFA] dark:text-violet-300',
      },
      {
        id: 'organic-reactions',
        title: 'Organic Reactions & Cards',
        subtitle:
          dueCardsCount > 0
            ? `${dueCardsCount} due reviews · 15 min`
            : 'All due cards reviewed',
        badge: dueCardsCount > 0 ? 'Start Now' : 'Completed',
        badgeTone: dueCardsCount > 0 ? ('sky' as const) : ('mint' as const),
        progressPct:
          flashcards.length > 0
            ? Math.max(20, Math.round(((flashcards.length - dueCardsCount) / flashcards.length) * 100))
            : 42,
        statusGroup: dueCardsCount > 0 ? ('ongoing' as const) : ('completed' as const),
        isToday: true,
        view: 'flashcards' as ViewId,
        icon: FlaskConical,
        iconBg: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
      },
      {
        id: 'daily-jee-mock',
        title: 'Daily JEE PCM Mock',
        subtitle: '15 Questions · +50 XP reward',
        badge: 'Today',
        badgeTone: 'amber' as const,
        progressPct: 30,
        statusGroup: 'ongoing' as const,
        isToday: true,
        view: 'jee' as ViewId,
        icon: Zap,
        iconBg: 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-600 dark:text-amber-300',
      },
      {
        id: 'tg-ap-ipe-boards',
        title: 'TG & AP IPE Board Prep',
        subtitle: `${boardStats.mastered}/${boardStats.total} chapters mastered · Gunshot blueprints`,
        badge: boardStats.mastered >= boardStats.total ? 'Completed' : 'IPE Prep',
        badgeTone: 'lavender' as const,
        progressPct: boardStats.pct,
        statusGroup:
          boardStats.mastered >= boardStats.total ? ('completed' as const) : ('ongoing' as const),
        isToday: true,
        view: 'ipe' as ViewId,
        icon: BookOpen,
        iconBg: 'bg-[#FCE7F3] dark:bg-pink-500/20 text-pink-600 dark:text-pink-300',
      },
      {
        id: 'grades-gpa',
        title: 'Semester Grades & GPA',
        subtitle:
          courses.length > 0
            ? `Cumulative ${gpaSummary.cumulativeGpa.toFixed(2)} GPA · ${gpaSummary.totalCredits} cr`
            : 'Log exam scores & credits',
        badge: courses.length > 0 ? 'Active' : 'Setup',
        badgeTone: 'mint' as const,
        progressPct: courses.length > 0 ? Math.min(100, Math.round(gpaSummary.avgPct)) : 20,
        statusGroup: courses.length > 0 ? ('completed' as const) : ('ongoing' as const),
        isToday: false,
        view: 'grades' as ViewId,
        icon: Award,
        iconBg: 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
      },
    ];

    return items.filter((item) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'today') return item.isToday;
      if (activeFilter === 'ongoing') return item.statusGroup === 'ongoing';
      if (activeFilter === 'completed') return item.statusGroup === 'completed';
      return true;
    });
  }, [activeFilter, jeeStats, boardStats, dueCardsCount, flashcards.length, courses.length, gpaSummary]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (activeFilter === 'today') return !t.dueDate || t.dueDate === today;
      if (activeFilter === 'ongoing') return !t.done;
      if (activeFilter === 'completed') return t.done;
      return true;
    });
  }, [tasks, activeFilter, today]);

  // Learning Friends avatar strip calculation
  const friendAvatars = useMemo(() => {
    const map = new Map<string, { id: string; name: string; initials: string; studying?: boolean }>();
    publicPeers.forEach((p) => {
      if (p.ownerId === profile.ownerId) return;
      map.set(`pub-${p.ownerId}`, {
        id: p.ownerId,
        name: p.displayName,
        initials: p.initials,
        studying: p.isStudying,
      });
    });
    classmates.forEach((c) => {
      map.set(`peer-${c.id}`, {
        id: c.id,
        name: c.name,
        initials: c.initials,
      });
    });
    return Array.from(map.values());
  }, [publicPeers, classmates, profile.ownerId]);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onCreateTask({
      title: newTaskTitle.trim(),
      subject: newTaskSubject,
      priority: 'medium',
      dueDate: today,
    });
    setNewTaskTitle('');
  };

  const filterOptions: Array<{ id: DashboardFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'today', label: 'Today' },
    { id: 'ongoing', label: 'Ongoing' },
    { id: 'completed', label: 'Completed' },
  ];

  const badgeToneClass = (tone: 'lavender' | 'sky' | 'mint' | 'amber') => {
    if (tone === 'lavender') {
      return 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300';
    }
    if (tone === 'sky') {
      return 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300';
    }
    if (tone === 'mint') {
      return 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300';
    }
    return 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-700 dark:text-amber-300';
  };

  const liveLessons = useMemo(
    () => classroomLessons.filter((l) => l.isLiveBoard),
    [classroomLessons]
  );

  const handleJoinClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onJoinClassroom || !joinCodeInput.trim()) return;
    setJoiningClass(true);
    setJoinError(null);
    try {
      await onJoinClassroom(joinCodeInput.trim());
      setJoinCodeInput('');
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join classroom.');
    } finally {
      setJoiningClass(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* LIVE TEACHER BOARD BANNER (When any joined teacher pins a lesson live) */}
      {liveLessons.length > 0 && (
        <div className="bento-card p-4 sm:p-5 border-rose-500/35 bg-rose-500/[0.05] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Live Teacher Board · {liveLessons[0].teacherName}
              </p>
              <p className="font-extrabold text-sm sm:text-base truncate">
                {liveLessons[0].title} ({liveLessons[0].subject})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedLesson(liveLessons[0])}
            className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Presentation className="w-3.5 h-3.5" />
            Open Live Lesson
          </button>
        </div>
      )}

      {/* HERO TITLE + FILTER TABS */}
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
            Ready to Learn Today?
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Pick where you left off and keep growing ·{' '}
            <span className="font-mono-num font-semibold text-[var(--accent-text)]">
              {formatMinutesToHours(todayFocusMinutes)}
            </span>{' '}
            logged today
          </p>
        </div>

        {/* Horizontal Filter Pills */}
        <div
          role="tablist"
          aria-label="Dashboard activity filter"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {filterOptions.map((opt) => {
            const active = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(opt.id)}
                className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#7C5CFA] text-white shadow-[0_6px_16px_-4px_rgba(124,92,250,0.45)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-glass)] hover:text-[var(--text-main)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* DISMISSIBLE PWA INSTALL BANNER ON HOME */}
      <PWAInstallBanner />

      {/* MAIN TWO-COLUMN BENTO WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 7 COLS: 2x2 PASTEL BENTO + CONTINUE LEARNING + KEEP GOING + FRIENDS */}
        <div className="lg:col-span-7 space-y-6">
          {/* 2x2 Pastel Bento Summary Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => setActiveFilter('today')}
              className="bento-pastel-sky rounded-3xl p-4 sm:p-5 text-left transition hover:scale-[1.01] cursor-pointer"
            >
              <div className="w-9 h-9 rounded-2xl bg-white/90 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300 flex items-center justify-center shadow-xs mb-3.5">
                <Calendar className="w-4 h-4" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-slate-200">
                Today&apos;s Plan
              </p>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white">
                  {todaysTasksCount}
                </span>
                <span className="text-xs text-[var(--text-muted)] font-medium">Tasks</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('ongoing')}
              className="bento-pastel-lavender rounded-3xl p-4 sm:p-5 text-left transition hover:scale-[1.01] cursor-pointer"
            >
              <div className="w-9 h-9 rounded-2xl bg-white/90 dark:bg-violet-500/20 text-[#7C5CFA] dark:text-violet-300 flex items-center justify-center shadow-xs mb-3.5">
                <Loader2 className="w-4 h-4" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-slate-200">
                In Progress
              </p>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white">
                  {inProgressCount}
                </span>
                <span className="text-xs text-[var(--text-muted)] font-medium">Active</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('completed')}
              className="bento-pastel-mint rounded-3xl p-4 sm:p-5 text-left transition hover:scale-[1.01] cursor-pointer"
            >
              <div className="w-9 h-9 rounded-2xl bg-white/90 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shadow-xs mb-3.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-slate-200">
                Completed
              </p>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white">
                  {completedCount}
                </span>
                <span className="text-xs text-[var(--text-muted)] font-medium">Done</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSwitchView('planner')}
              className="bento-pastel-amber rounded-3xl p-4 sm:p-5 text-left transition hover:scale-[1.01] cursor-pointer"
            >
              <div className="w-9 h-9 rounded-2xl bg-white/90 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shadow-xs mb-3.5">
                <Clock className="w-4 h-4" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-slate-200">
                Upcoming
              </p>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white">
                  {upcomingCount}
                </span>
                <span className="text-xs text-[var(--text-muted)] font-medium">Queued</span>
              </div>
            </button>
          </div>

          {/* CONTINUE LEARNING SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                Continue Learning
              </h3>
              <button
                type="button"
                onClick={() => onSwitchView('progress')}
                className="text-xs font-bold text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                All Modules
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {continueLearningModules.length === 0 ? (
              <div className="bento-card p-6 text-center text-xs text-[var(--text-muted)]">
                No modules match this filter — switch to &ldquo;All&rdquo; to view every study track.
              </div>
            ) : (
              <div className="space-y-3">
                {continueLearningModules.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSwitchView(mod.view)}
                      className="w-full bento-card bento-card-interactive p-4 flex items-center gap-4 text-left cursor-pointer"
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${mod.iconBg}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-sm sm:text-base truncate text-[var(--text-main)]">
                            {mod.title}
                          </h4>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${badgeToneClass(
                              mod.badgeTone
                            )}`}
                          >
                            {mod.badge}
                          </span>
                        </div>

                        <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          {mod.subtitle}
                        </p>

                        <div className="w-full h-1.5 rounded-full bg-[var(--ring-track)] mt-2.5 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7C5CFA] to-[#6344F5] transition-all duration-500"
                            style={{ width: `${mod.progressPct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* MOTIVATIONAL IRIS VIOLET BANNER */}
          <div className="aura-violet-banner rounded-3xl p-5 sm:p-6 text-white relative overflow-hidden">
            <Zap
              className="w-24 h-24 text-white/15 absolute -right-2 -bottom-3 pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-md space-y-1">
              <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">Keep Going</h3>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-medium">
                You&apos;re 70% more consistent than last week! Maintain your{' '}
                <span className="font-mono-num font-extrabold">{profile.streakDays}-day</span>{' '}
                study streak today.
              </p>
            </div>
          </div>

          {/* LEARNING FRIENDS STRIP */}
          <button
            type="button"
            onClick={() => onSwitchView('friends')}
            className="w-full bento-card bento-card-interactive p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-[var(--text-main)]">
                Learning Friends
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                <span className="font-mono-num font-semibold text-[var(--text-main)]">
                  {Math.max(1, friendAvatars.length + 1)}
                </span>{' '}
                people active now · Tap to view ranks
              </p>
            </div>

            <div className="flex items-center -space-x-2.5 shrink-0">
              {friendAvatars.slice(0, 3).map((peer, idx) => {
                const avatarTints = [
                  'bg-[#EBF6FF] text-sky-700',
                  'bg-[#FCE7F3] text-pink-700',
                  'bg-[#E8F8EE] text-emerald-700',
                ];
                return (
                  <div
                    key={peer.id}
                    className={`w-9 h-9 rounded-full border-2 border-[var(--bg-surface)] flex items-center justify-center text-xs font-extrabold ${
                      avatarTints[idx % avatarTints.length]
                    }`}
                    title={peer.name}
                  >
                    {peer.initials}
                  </div>
                );
              })}
              <div className="w-9 h-9 rounded-full border-2 border-[var(--bg-surface)] bg-[#F3EEFF] dark:bg-violet-500/30 text-[#6344F5] dark:text-violet-200 flex items-center justify-center text-xs font-extrabold font-mono-num">
                +{Math.max(1, friendAvatars.length - 2)}
              </div>
            </div>
          </button>

          {/* MY CLASSES FEED + JOIN CLASS CODE */}
          <div className="bento-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  <Presentation className="w-4 h-4 text-[#7C5CFA]" />
                  My Classes
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Join your teacher&apos;s batch for live board notes, derivations &amp; assignments
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSwitchView('resources')}
                className="px-3 py-1.5 rounded-full bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <Library className="w-3.5 h-3.5" />
                Official Textbooks Vault
              </button>
            </div>

            {onJoinClassroom && (
              <form onSubmit={handleJoinClassSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={12}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Class Code (e.g., PHY-11A)"
                  className="life-input flex-1 px-3.5 py-2 rounded-xl text-xs font-mono-num uppercase"
                />
                <button
                  type="submit"
                  disabled={joiningClass}
                  className="bg-[#7C5CFA] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {joiningClass ? 'Joining...' : 'Join Class'}
                </button>
              </form>
            )}

            {joinError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {joinError}
              </p>
            )}

            {joinedClassrooms.length === 0 ? (
              <div className="subtle-surface rounded-2xl p-4 text-center text-xs text-[var(--text-muted)]">
                Ask your teacher for a Join Code from Teacher Studio to unlock shared classroom lessons.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {joinedClassrooms.map((cls) => (
                    <div
                      key={cls.id}
                      className="subtle-surface rounded-2xl px-3.5 py-2 flex items-center gap-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[var(--text-main)]">{cls.className}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {cls.teacherName} · {cls.subject} · {cls.joinCode}
                        </p>
                      </div>
                      {onLeaveClassroom && (
                        <button
                          type="button"
                          onClick={() => void onLeaveClassroom(cls.id)}
                          aria-label={`Leave ${cls.className}`}
                          title="Leave class"
                          className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {classroomLessons.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-glass)]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Published Teacher Lessons
                    </p>
                    {classroomLessons.slice(0, 4).map((lesson) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setSelectedLesson(lesson)}
                        className="w-full subtle-surface hover:border-[#7C5CFA]/40 rounded-2xl p-3 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {lesson.isLiveBoard && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-extrabold">
                                LIVE
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-[#6344F5] dark:text-violet-300">
                              {lesson.subject}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              · {lesson.teacherName}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate mt-0.5">
                            {lesson.title}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT 5 COLS: DEEP FOCUS ENGINE + HYDRATION + QUICK QUEUE & SCHEDULE */}
        <div className="lg:col-span-5 space-y-6">
          {/* DEEP FOCUS ENGINE CARD */}
          <div className="bento-card p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
                  Deep Focus Timer
                </p>
                <input
                  type="text"
                  aria-label="Focus sprint title"
                  maxLength={100}
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="bg-transparent text-base sm:text-lg font-extrabold tracking-tight w-full focus:outline-none border-b border-transparent focus:border-[var(--accent-primary)] pb-0.5 mt-0.5"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void onAddWater()}
                  title="Log +1 Water Cup (+10 XP)"
                  className="px-2.5 py-1.5 rounded-full bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                >
                  <Droplets className="w-3 h-3" />
                  <span className="font-mono-num">
                    {waterCups}/{waterGoal}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Focus subject"
                value={focusSubject}
                onChange={(e) => {
                  const nextSubject = e.target.value;
                  setFocusSubject(nextSubject);
                  if (isRunning && !isBreakMode) {
                    void onLiveStudyStatusChange(nextSubject, true);
                  }
                }}
                className="life-input text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 font-mono-num">
                <Flame className="w-3.5 h-3.5" />
                {profile.streakDays}d streak
              </span>
            </div>

            {/* Circular Timer */}
            <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
              <svg className="w-full h-full" viewBox="0 0 110 110" aria-hidden="true">
                <defs>
                  <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#7C5CFA" />
                    <stop offset="100%" stopColor="#6344F5" />
                  </linearGradient>
                </defs>
                <circle
                  cx="55"
                  cy="55"
                  r="46"
                  stroke="var(--ring-track)"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  className="progress-ring-circle"
                  cx="55"
                  cy="55"
                  r="46"
                  stroke="url(#focusRingGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {displayMinutes}:{displaySeconds}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                  {isRunning ? (isBreakMode ? 'Break' : 'Focusing') : 'Ready'}
                </span>
              </div>
            </div>

            {/* Preset Pills & Action Row */}
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => selectPreset(25, false)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  presetMinutes === 25 && !isBreakMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'subtle-surface text-[var(--text-muted)]'
                }`}
              >
                25m Focus
              </button>
              <button
                type="button"
                onClick={() => selectPreset(50, false)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  presetMinutes === 50 && !isBreakMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'subtle-surface text-[var(--text-muted)]'
                }`}
              >
                50m Exam
              </button>
              <button
                type="button"
                onClick={() => selectPreset(10, true)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  isBreakMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'subtle-surface text-[var(--text-muted)]'
                }`}
              >
                10m Break
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleTimer}
                className="flex-1 aura-violet-banner text-white py-3 px-4 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isRunning
                  ? 'Pause Focus'
                  : remainingSeconds < totalSeconds && remainingSeconds > 0
                    ? 'Resume Sprint'
                    : 'Start Sprint'}
              </button>
              {remainingSeconds < totalSeconds && !isBreakMode && (
                <button
                  type="button"
                  onClick={() => void finishAndBankEarly()}
                  className="px-3.5 py-3 rounded-full bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  Log
                </button>
              )}
              <button
                type="button"
                onClick={() => selectPreset(presetMinutes, isBreakMode)}
                aria-label="Reset timer"
                className="p-3 rounded-full subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* QUICK STUDY TASKS QUEUE */}
          <div className="bento-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[#7C5CFA]" />
                Study Queue
              </h3>
              <button
                type="button"
                onClick={() => onSwitchView('planner')}
                className="text-xs font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                Full Planner
              </button>
            </div>

            <form onSubmit={handleQuickAddTask} className="flex gap-2">
              <input
                type="text"
                maxLength={160}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Quick add study task..."
                className="life-input flex-1 px-3.5 py-2 rounded-xl text-xs"
              />
              <button
                type="submit"
                aria-label="Add quick task"
                className="bg-[#7C5CFA] text-white px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            {filteredTasks.length === 0 ? (
              <div className="subtle-surface rounded-2xl p-4 text-center text-xs text-[var(--text-muted)]">
                All caught up for this filter.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {filteredTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2.5 p-3 rounded-2xl subtle-surface"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition ${
                          task.done
                            ? 'bg-[#7C5CFA] text-white'
                            : 'border border-[var(--text-muted)]/45 bg-white dark:bg-transparent'
                        }`}
                      >
                        {task.done && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs sm:text-sm font-semibold truncate ${
                            task.done ? 'line-through opacity-55' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                          <span>{task.subject}</span>
                          {task.assignedByName && (
                            <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 font-bold text-[10px]">
                              Homework · {task.assignedByName}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Today's Timeline Preview */}
            {todaysBlocks.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-glass)] space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Today&apos;s Timetable ({todayLabel})
                </p>
                {todaysBlocks.slice(0, 2).map((block) => (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => void onToggleScheduleComplete(block)}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl subtle-surface text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="w-3.5 h-3.5 text-[#7C5CFA] shrink-0" />
                      <span
                        className={`text-xs font-semibold truncate ${
                          block.completed ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {block.title}
                      </span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)] shrink-0">
                      {block.startTime}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Plan-aware Home Bento Ad Slot (auto-hidden for Plus/Pro/Exam Pass/Teacher/Admin & active Pomodoro sprints) */}
      <AdBanner
        profile={profile}
        slotId="home-bottom-banner"
        format="horizontal"
        suppressed={isRunning}
        onRemoveAds={
          onRequestUpgrade
            ? () => onRequestUpgrade('plus', 'Ad-Free Study Experience & Unlimited AI')
            : undefined
        }
      />

      {/* Published / Live Teacher Lesson Viewer Modal */}
      <TeacherLessonModal
        lesson={selectedLesson}
        onClose={() => setSelectedLesson(null)}
      />
    </section>
  );
}
