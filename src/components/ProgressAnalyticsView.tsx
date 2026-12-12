import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Brain,
  CalendarClock,
  CheckCircle2,
  Flame,
  GraduationCap,
  Layers,
  NotebookPen,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import {
  computeGpaSummary,
  computeRankFromXp,
  getRecentIsoDates,
  getTodayIsoDate,
  type ChapterStatus,
  type ClassmatePeer,
  type CourseGrade,
  type DailyMockTest,
  type FlashcardItem,
  type GradeAssessment,
  type JeeClassLevel,
  type LeaderboardEntry,
  type MemoryNote,
  type MemoryNoteSubject,
  type PaidPlanTier,
  type PreviousQuestion,
  type PyqExamType,
  type StudyLog,
  type UserBoardProgress,
  type UserChapterProgress,
  type UserProfile,
  type ViewId,
} from '../types';
import { JeeHubView } from './JeeHubView';

interface ProgressAnalyticsViewProps {
  profile: UserProfile;
  isAdmin?: boolean;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
  studyLogs: StudyLog[];
  chapterProgress: UserChapterProgress[];
  boardProgress: UserBoardProgress[];
  memoryNotes: MemoryNote[];
  customPyqs: PreviousQuestion[];
  courses: CourseGrade[];
  assessments: GradeAssessment[];
  flashcards: FlashcardItem[];
  classmates: ClassmatePeer[];
  publicPeers: LeaderboardEntry[];
  onSwitchView: (view: ViewId) => void;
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
}

type ProgressTab = 'statistics' | 'jee' | 'achievements';

export function ProgressAnalyticsView({
  profile,
  isAdmin = false,
  onRequestUpgrade,
  studyLogs,
  chapterProgress,
  boardProgress,
  memoryNotes,
  customPyqs,
  courses,
  assessments,
  flashcards,
  classmates,
  publicPeers,
  onSwitchView,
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
}: ProgressAnalyticsViewProps) {
  const [tab, setTab] = useState<ProgressTab>('statistics');
  const today = getTodayIsoDate();
  const rank = computeRankFromXp(profile.xp);

  const weeklySeries = useMemo(() => {
    const recent = getRecentIsoDates(7);
    const days = recent.map((d) => {
      const mins = studyLogs
        .filter((l) => l.date === d.date)
        .reduce((sum, l) => sum + l.minutes, 0);
      return {
        date: d.date,
        dayShort: d.dayLabel.slice(0, 1),
        dayFull: d.dayLabel,
        minutes: mins,
        hours: Number((mins / 60).toFixed(1)),
      };
    });
    const totalHours = days.reduce((s, d) => s + d.hours, 0);
    const avgHours = Number((totalHours / 7).toFixed(1));
    const maxHours = Math.max(0.5, ...days.map((d) => d.hours));
    let topDate = '';
    let bestHours = -1;
    days.forEach((d) => {
      if (d.hours > bestHours) {
        bestHours = d.hours;
        topDate = d.date;
      }
    });
    return { days, avgHours, maxHours, topDate, bestHours };
  }, [studyLogs]);

  const masteredCount = useMemo(
    () => chapterProgress.filter((c) => c.status === 'mastered').length,
    [chapterProgress]
  );

  const revisingCount = useMemo(
    () => chapterProgress.filter((c) => c.status === 'revising').length,
    [chapterProgress]
  );

  const gpaSummary = useMemo(
    () => computeGpaSummary(courses, assessments, 'all', '4.0'),
    [courses, assessments]
  );

  const focusWindowLabel = useMemo(() => {
    if (studyLogs.length === 0) return '6 PM – 9 PM';
    const hourBuckets: Record<string, number> = {
      '6 AM – 9 AM': 0,
      '10 AM – 1 PM': 0,
      '2 PM – 5 PM': 0,
      '6 PM – 9 PM': 0,
      '9 PM – 12 AM': 0,
    };
    studyLogs.forEach((log) => {
      const dt = log.createdAt?.toDate?.();
      if (!dt) return;
      const hr = dt.getHours();
      if (hr >= 5 && hr < 10) hourBuckets['6 AM – 9 AM'] += log.minutes;
      else if (hr >= 10 && hr < 14) hourBuckets['10 AM – 1 PM'] += log.minutes;
      else if (hr >= 14 && hr < 18) hourBuckets['2 PM – 5 PM'] += log.minutes;
      else if (hr >= 18 && hr < 21) hourBuckets['6 PM – 9 PM'] += log.minutes;
      else hourBuckets['9 PM – 12 AM'] += log.minutes;
    });
    const best = Object.entries(hourBuckets).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] > 0 ? best[0] : '6 PM – 9 PM';
  }, [studyLogs]);

  const friendsCount = useMemo(() => {
    const ids = new Set<string>();
    publicPeers.forEach((p) => {
      if (p.ownerId !== profile.ownerId) ids.add(p.ownerId);
    });
    classmates.forEach((c) => ids.add(c.id));
    return Math.max(1, ids.size + 1);
  }, [publicPeers, classmates, profile.ownerId]);

  const milestones = [
    {
      title: '14-Day Momentum',
      detail: 'Maintain an active study streak for 14+ days',
      unlocked: profile.streakDays >= 14,
      progress: `${Math.min(profile.streakDays, 14)} / 14 days`,
    },
    {
      title: 'JEE Syllabus Explorer',
      detail: 'Master 10+ Class 11 & 12 PCM chapters',
      unlocked: masteredCount >= 10,
      progress: `${masteredCount} / 10 chapters`,
    },
    {
      title: 'Scholar XP Milestone',
      detail: 'Reach 1,500+ total XP across sprints and reviews',
      unlocked: profile.xp >= 1500,
      progress: `${profile.xp.toLocaleString()} / 1,500 XP`,
    },
    {
      title: 'Active Recall Builder',
      detail: 'Build & review 5+ spaced repetition flashcards',
      unlocked: flashcards.length >= 5,
      progress: `${flashcards.length} / 5 cards`,
    },
  ];

  const todayLogsMinutes = studyLogs
    .filter((l) => l.date === today)
    .reduce((s, l) => s + l.minutes, 0);

  return (
    <section className="space-y-6">
      {/* HEADER & SUB-TABS */}
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
            Your Progress
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Track your growth and stay consistent every day
          </p>
        </div>

        {/* Sub-tab Pills: Statistics, JEE Hub, Achievements (+ Grades shortcut) */}
        <div
          role="tablist"
          aria-label="Progress sections"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'statistics'}
            onClick={() => setTab('statistics')}
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'statistics'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_16px_-4px_rgba(124,92,250,0.45)]'
                : 'bg-[#EBE5FF] dark:bg-violet-500/15 text-[#6344F5] dark:text-violet-300'
            }`}
          >
            Statistics
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'jee'}
            onClick={() => setTab('jee')}
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'jee'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_16px_-4px_rgba(124,92,250,0.45)]'
                : 'bg-[#EBE5FF] dark:bg-violet-500/15 text-[#6344F5] dark:text-violet-300'
            }`}
          >
            JEE &amp; Boards
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'achievements'}
            onClick={() => setTab('achievements')}
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'achievements'
                ? 'bg-[#7C5CFA] text-white shadow-[0_6px_16px_-4px_rgba(124,92,250,0.45)]'
                : 'bg-[#EBE5FF] dark:bg-violet-500/15 text-[#6344F5] dark:text-violet-300'
            }`}
          >
            Achievements
          </button>

          <button
            type="button"
            onClick={() => onSwitchView('grades')}
            className="px-5 py-2 rounded-full text-xs sm:text-sm font-bold bg-[#EBE5FF] dark:bg-violet-500/15 text-[#6344F5] dark:text-violet-300 hover:bg-[#DDD3FF] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            Grades &amp; GPA
          </button>
        </div>
      </div>

      {tab === 'jee' ? (
        <JeeHubView
          profile={profile}
          isAdmin={isAdmin}
          onRequestUpgrade={onRequestUpgrade}
          chapterProgress={chapterProgress}
          boardProgress={boardProgress}
          memoryNotes={memoryNotes}
          customPyqs={customPyqs}
          onUpsertChapterProgress={onUpsertChapterProgress}
          onUpsertBoardProgress={onUpsertBoardProgress}
          onCreateMemoryNote={onCreateMemoryNote}
          onToggleMemoryRescue={onToggleMemoryRescue}
          onDeleteMemoryNote={onDeleteMemoryNote}
          onSeedStarterRescueNotes={onSeedStarterRescueNotes}
          onCreateCustomPyq={onCreateCustomPyq}
          onDeleteCustomPyq={onDeleteCustomPyq}
          onLoadDailyMock={onLoadDailyMock}
          onCompleteDailyMock={onCompleteDailyMock}
          onAskAiTutor={onAskAiTutor}
        />
      ) : tab === 'statistics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS: WEEKLY LEARNING ACTIVITY + CURRENT STREAK */}
          <div className="lg:col-span-7 space-y-5">
            {/* Weekly Learning Activity Card */}
            <div className="bento-card p-6 space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    Weekly Learning Activity
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                    Avg{' '}
                    <span className="font-mono-num font-bold text-[var(--text-main)]">
                      {weeklySeries.avgHours} hours
                    </span>{' '}
                    per day
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-bold font-mono-num">
                  {Math.round(todayLogsMinutes)}m today
                </span>
              </div>

              {/* Pill-shaped Vertical Bar Chart */}
              <div className="grid grid-cols-7 gap-3 sm:gap-5 items-end h-44 pt-4 px-1 sm:px-3">
                {weeklySeries.days.map((day) => {
                  const isTopDay = day.date === weeklySeries.topDate && day.hours > 0;
                  const heightPct =
                    day.hours > 0
                      ? Math.max(18, Math.round((day.hours / weeklySeries.maxHours) * 100))
                      : 10;

                  return (
                    <div
                      key={day.date}
                      className="flex flex-col items-center gap-2.5 h-full justify-end group"
                      title={`${day.dayFull}: ${day.hours}h`}
                    >
                      <span className="text-[11px] font-mono-num font-bold text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition">
                        {day.hours}h
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-4 sm:w-5 rounded-full transition-all duration-500 ${
                            isTopDay
                              ? 'bg-[#7C5CFA] shadow-[0_6px_16px_-2px_rgba(124,92,250,0.5)]'
                              : 'bg-[var(--bar-muted)]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          isTopDay ? 'text-[#7C5CFA]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {day.dayShort}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Current Streak Purple Gradient Banner */}
            <div className="aura-violet-banner rounded-3xl p-6 text-white flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-semibold text-white/85">Current Streak</p>
                <div className="text-3xl sm:text-4xl font-extrabold font-mono-num tracking-tight">
                  {profile.streakDays} Days
                </div>
                <p className="text-xs sm:text-sm text-white/85 font-medium pt-0.5">
                  You&apos;re doing amazing, keep it up!
                </p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/15 flex flex-col items-center justify-center shrink-0">
                <Flame className="w-6 h-6 text-amber-300" />
                <span className="font-mono-num text-[11px] font-bold mt-0.5">
                  LVL {rank.level}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: FOCUS INSIGHTS + SYLLABUS COMPLETION + STUDY MODULES */}
          <div className="lg:col-span-5 space-y-5">
            {/* 2-Column Bottom Bento Row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Focus Insights */}
              <div className="bento-card p-5 flex flex-col justify-between min-h-[188px]">
                <div className="w-10 h-10 rounded-2xl bg-[#F3EEFF] dark:bg-violet-500/20 text-[#7C5CFA] dark:text-violet-300 flex items-center justify-center">
                  <Brain className="w-5 h-5" />
                </div>
                <div className="mt-4">
                  <h4 className="font-extrabold text-sm sm:text-base text-[var(--text-main)]">
                    Focus Insights
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    You learn best between{' '}
                    <span className="font-bold text-[var(--text-main)] font-mono-num block mt-0.5">
                      {focusWindowLabel}
                    </span>
                  </p>
                </div>
              </div>

              {/* Syllabus Completion Circular Score */}
              <button
                type="button"
                onClick={() => setTab('jee')}
                className="bento-card bento-card-interactive p-5 flex flex-col items-center justify-between text-center min-h-[188px] cursor-pointer"
              >
                <h4 className="font-extrabold text-sm sm:text-base text-[var(--text-main)] leading-snug">
                  Syllabus Completion
                </h4>

                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0088FF] to-[#7C5CFA] text-white flex items-center justify-center shadow-[0_8px_20px_-4px_rgba(99,68,245,0.45)] my-2">
                  <span className="font-mono-num text-lg font-extrabold">
                    {masteredCount > 0 ? masteredCount : revisingCount}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-muted)] font-mono-num font-semibold">
                  / {JEE_SYLLABUS.length} Mastered
                </p>
              </button>
            </div>

            {/* Study Tools & Modules Bento Card */}
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm sm:text-base">Study Modules</h3>
                <span className="text-xs text-[var(--text-muted)] font-mono-num">
                  {courses.length > 0
                    ? `CGPA ${gpaSummary.cumulativeGpa.toFixed(2)}`
                    : `${profile.xp.toLocaleString()} XP`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('jee')}
                  className="bento-pastel-lavender rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4 text-[#6344F5] dark:text-violet-300 mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">JEE &amp; Board Hub</p>
                  <p className="text-[11px] text-[var(--text-muted)]">PCM + TG/AP IPE</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchView('grades')}
                  className="bento-pastel-sky rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <Award className="w-4 h-4 text-sky-600 dark:text-sky-300 mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">Grades &amp; GPA</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Transcript &amp; Planner</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchView('flashcards')}
                  className="bento-pastel-amber rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-amber-600 dark:text-amber-300 mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">Flashcards</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Spaced repetition</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchView('notes')}
                  className="bento-pastel-mint rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <NotebookPen className="w-4 h-4 text-emerald-600 dark:text-emerald-300 mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">Smart Notes</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Formulas &amp; AI</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchView('planner')}
                  className="subtle-surface rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4 text-[#7C5CFA] mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">Timetable</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Blocks &amp; tasks</p>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchView('fitness')}
                  className="subtle-surface rounded-2xl p-3.5 text-left hover:scale-[1.01] transition cursor-pointer"
                >
                  <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-1.5" />
                  <p className="font-bold text-xs sm:text-sm">Wellness</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Sleep &amp; hydration</p>
                </button>
              </div>
            </div>

            {/* Learning Friends Quick Card */}
            <button
              type="button"
              onClick={() => onSwitchView('friends')}
              className="w-full bento-card bento-card-interactive p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div>
                <h4 className="font-bold text-sm">Learning Friends</h4>
                <p className="text-xs text-[var(--text-muted)]">
                  {friendsCount} scholars active now
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-bold">
                View Ranks
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* ACHIEVEMENTS TAB */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {milestones.map((m) => (
            <div
              key={m.title}
              className={`bento-card p-5 flex items-start gap-4 ${
                m.unlocked ? 'ring-1 ring-[#7C5CFA]/30' : ''
              }`}
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  m.unlocked
                    ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                    : 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#7C5CFA] dark:text-violet-300'
                }`}
              >
                {m.unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm sm:text-base">{m.title}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      m.unlocked
                        ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'subtle-surface text-[var(--text-muted)]'
                    }`}
                  >
                    {m.unlocked ? 'Unlocked' : 'In Progress'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">{m.detail}</p>
                <p className="font-mono-num text-xs font-bold text-[var(--accent-text)] mt-2 inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {m.progress}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
