import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart2,
  BookOpen,
  Bot,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Compass,
  Crown,
  FileText,
  Flame,
  GraduationCap,
  Home,
  Layers,
  Library,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import { BOARD_SYLLABUS } from './data/boardSyllabus';
import { JEE_SYLLABUS } from './data/jeeSyllabus';
import {
  addClassmatePeer,
  assignHomeworkToClassroom,
  awardUserXp,
  completeUserOnboarding,
  createClassroom,
  createCourseGrade,
  createCustomPyq,
  createFlashcard,
  createFlashcardDeck,
  createGradeAssessment,
  createMemoryNote,
  createScheduleBlock,
  createSmartNote,
  createStudyResource,
  createTask,
  deleteClassroom,
  deleteCourseGrade,
  deleteCustomPyq,
  deleteFlashcard,
  deleteFlashcardDeck,
  deleteGradeAssessment,
  deleteMemoryNote,
  deleteScheduleBlock,
  deleteSmartNote,
  deleteStudyResource,
  deleteTask,
  deleteTeacherLesson,
  ensureUserProfileAndSeed,
  fetchClassroomsByIds,
  getOrCreateDailyMock,
  joinClassroomByCode,
  leaveClassroom,
  logFocusStudySession,
  logTodayWorkout,
  removeClassmatePeer,
  reviewFlashcard,
  saveTeacherLesson,
  seedSampleCoursesAndAssessments,
  seedStarterMemoryNotes,
  submitUpiPaymentForApproval,
  subscribeAssessments,
  subscribeBoardProgress,
  subscribeChapterProgress,
  subscribeClassmates,
  subscribeCourses,
  subscribeCustomPyqs,
  subscribeFlashcardDecks,
  subscribeFlashcards,
  subscribeLessonsForClassroom,
  subscribeMemoryNotes,
  subscribeNotes,
  subscribePaymentSettings,
  subscribePublicLeaderboard,
  subscribeSchedule,
  subscribeStudentMemberships,
  subscribeStudyLogs,
  subscribeStudyResources,
  subscribeTasks,
  subscribeTeacherClassroomMembers,
  subscribeTeacherClassrooms,
  subscribeTeacherLessons,
  subscribeUserPayments,
  subscribeUserProfile,
  subscribeWellnessLogs,
  switchStudentTeacherRole,
  syncStudentClassroomMetrics,
  toggleLessonLiveBoard,
  toggleMemoryNoteRescue,
  toggleScheduleBlockCompleted,
  toggleTaskCompletion,
  toggleTodayWellnessHabit,
  updateCourseGrade,
  updateLiveStudyStatus,
  updateSmartNote,
  updateTodayHydration,
  updateTodaySleep,
  updateUserProfileSettings,
  updateUserTheme,
  upsertBoardProgress,
  upsertChapterProgress,
} from './services/lifeOsDb';
import {
  computeRankFromXp,
  DEFAULT_MERCHANT_NAME,
  DEFAULT_UPI_ID,
  getTodayIsoDate,
  type ActiveNoteContext,
  type Classroom,
  type ClassroomMember,
  type ClassmatePeer,
  type CourseGrade,
  type FlashcardDeck,
  type FlashcardItem,
  type GradeAssessment,
  type LeaderboardEntry,
  type MemoryNote,
  type MemoryNoteSubject,
  type PaidPlanTier,
  type PaymentRecord,
  type PaymentSettings,
  type PreviousQuestion,
  type ScheduleBlock,
  type SmartNote,
  type StudyLog,
  type StudyResource,
  type StudyTask,
  type TeacherLesson,
  type TeacherTabId,
  type ThemeId,
  type UserBoardProgress,
  type UserChapterProgress,
  type UserProfile,
  type ViewId,
  type WellnessLog,
} from './types';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { PreviousQuestionsView } from './components/PreviousQuestionsView';
import { ProgressAnalyticsView } from './components/ProgressAnalyticsView';
import { FlashcardsView } from './components/FlashcardsView';
import { GradesGpaView } from './components/GradesGpaView';
import { JeeHubView } from './components/JeeHubView';
import { NotesView } from './components/NotesView';
import { PlannerView } from './components/PlannerView';
import { WellnessView } from './components/WellnessView';
import { LeaderboardWidget } from './components/LeaderboardWidget';
import { SubscriptionPlansView } from './components/SubscriptionPlansView';
import { AiTutorDrawer } from './components/AiTutorDrawer';
import { AdminView } from './components/AdminView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileModal } from './components/ProfileModal';
import { WelcomeTourModal } from './components/WelcomeTourModal';
import { QuickAddModal } from './components/QuickAddModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { UpgradeModal } from './components/UpgradeModal';
import { OnboardingModal } from './components/OnboardingModal';
import { TeacherStudioView } from './components/TeacherStudioView';
import { StudyResourcesView } from './components/StudyResourcesView';

const AURA_LIGHT_MIGRATION_KEY = 'lifeos_aura_light_v2_migrated';

interface RailNavItem {
  id: ViewId;
  label: string;
  subtitle: string;
  icon: typeof Home;
  pastelClass: string;
  count?: number;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncingAccount, setSyncingAccount] = useState(false);

  // Cloud-synced LIFE OS state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [notes, setNotes] = useState<SmartNote[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [wellnessLogs, setWellnessLogs] = useState<WellnessLog[]>([]);
  const [classmates, setClassmates] = useState<ClassmatePeer[]>([]);
  const [publicPeers, setPublicPeers] = useState<LeaderboardEntry[]>([]);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [chapterProgress, setChapterProgress] = useState<UserChapterProgress[]>([]);
  const [boardProgress, setBoardProgress] = useState<UserBoardProgress[]>([]);
  const [memoryNotes, setMemoryNotes] = useState<MemoryNote[]>([]);
  const [customPyqs, setCustomPyqs] = useState<PreviousQuestion[]>([]);
  const [courses, setCourses] = useState<CourseGrade[]>([]);
  const [assessments, setAssessments] = useState<GradeAssessment[]>([]);
  const [userPayments, setUserPayments] = useState<PaymentRecord[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
    upiId: DEFAULT_UPI_ID,
    merchantName: DEFAULT_MERCHANT_NAME,
  });
  const [studyResources, setStudyResources] = useState<StudyResource[]>([]);

  // Teacher Studio & Student My Classes state
  const [teacherPreview, setTeacherPreview] = useState(false);
  const [activeTeacherTab, setActiveTeacherTab] = useState<TeacherTabId>('classes');
  const [teacherVaultOpen, setTeacherVaultOpen] = useState(false);
  const [teacherClassrooms, setTeacherClassrooms] = useState<Classroom[]>([]);
  const [teacherMembers, setTeacherMembers] = useState<ClassroomMember[]>([]);
  const [teacherLessons, setTeacherLessons] = useState<TeacherLesson[]>([]);
  const [studentMemberships, setStudentMemberships] = useState<ClassroomMember[]>([]);
  const [joinedClassrooms, setJoinedClassrooms] = useState<Classroom[]>([]);
  const [lessonsByClass, setLessonsByClass] = useState<Record<string, TeacherLesson[]>>({});

  // UI state
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [viewResetNonce, setViewResetNonce] = useState(0);
  const [theme, setTheme] = useState<ThemeId>('light');
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeInitialTier, setUpgradeInitialTier] = useState<PaidPlanTier | null>(null);
  const [upgradeLockedFeature, setUpgradeLockedFeature] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [welcomeTourOpen, setWelcomeTourOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [activeNoteContext, setActiveNoteContext] = useState<ActiveNoteContext | null>(null);
  const [queuedAiPrompt, setQueuedAiPrompt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  const runMutation = useCallback(
    async <T,>(fn: () => Promise<T>, fallbackMsg = 'Could not sync changes. Please try again.'): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        let msg = err instanceof Error ? err.message : fallbackMsg;
        try {
          const parsed = JSON.parse(msg);
          if (parsed && typeof parsed.error === 'string') {
            msg = parsed.error;
          }
        } catch {
          // use raw message
        }
        showToast(msg || fallbackMsg, true);
        throw err;
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const existing = document.querySelector(
      'script[data-lifeos-adsense="1"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
    );
    if (existing) return;

    const script = document.createElement('script');
    script.async = true;
    script.src =
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9275202082369920';
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-lifeos-adsense', '1');
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.isError ? 3600 : 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Apply theme attributes cleanly to both <body> and <html> for Tailwind v4 @custom-variant dark
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'violet' ? '#10091E' : theme === 'light' ? '#F7F6FB' : '#0A0B14'
      );
    }
  }, [theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Seed & subscribe to Firestore collections once authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setTasks([]);
      setNotes([]);
      setScheduleBlocks([]);
      setStudyLogs([]);
      setWellnessLogs([]);
      setClassmates([]);
      setPublicPeers([]);
      setFlashcardDecks([]);
      setFlashcards([]);
      setChapterProgress([]);
      setBoardProgress([]);
      setMemoryNotes([]);
      setCustomPyqs([]);
      setCourses([]);
      setAssessments([]);
      setUserPayments([]);
      setStudyResources([]);
      setTeacherClassrooms([]);
      setTeacherMembers([]);
      setTeacherLessons([]);
      setStudentMemberships([]);
      setJoinedClassrooms([]);
      setLessonsByClass({});
      return;
    }

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];

    const bootstrap = async () => {
      setSyncingAccount(true);
      setBootstrapError(null);
      try {
        const seededProfile = await ensureUserProfileAndSeed(
          uid,
          user?.displayName ?? null,
          user?.email ?? null
        );
        if (cancelled) return;

        // One-time Aura Light default migration for existing accounts
        let resolvedTheme: ThemeId = seededProfile.theme || 'light';
        try {
          if (window.localStorage.getItem(AURA_LIGHT_MIGRATION_KEY) !== '1') {
            window.localStorage.setItem(AURA_LIGHT_MIGRATION_KEY, '1');
            if (resolvedTheme !== 'light') {
              resolvedTheme = 'light';
              void updateUserTheme(uid, 'light').catch(() => {});
            }
          }
        } catch {
          // ignore localStorage restrictions
        }

        setProfile(seededProfile);
        setTheme(resolvedTheme);

        try {
          const seenKey = `lifeos_welcome_seen_${uid}`;
          if (window.localStorage.getItem(seenKey) !== '1') {
            setWelcomeTourOpen(true);
          }
        } catch {
          // ignore
        }

        unsubscribers.push(
          subscribeUserProfile(uid, (p) => {
            if (p) {
              setProfile(p);
              setTheme(p.theme || 'light');
            }
          }),
          subscribeTasks(uid, setTasks),
          subscribeNotes(uid, setNotes),
          subscribeSchedule(uid, setScheduleBlocks),
          subscribeStudyLogs(uid, setStudyLogs),
          subscribeWellnessLogs(uid, setWellnessLogs),
          subscribeClassmates(uid, setClassmates),
          subscribePublicLeaderboard(setPublicPeers),
          subscribeFlashcardDecks(uid, setFlashcardDecks),
          subscribeFlashcards(uid, setFlashcards),
          subscribeChapterProgress(uid, setChapterProgress),
          subscribeBoardProgress(uid, setBoardProgress),
          subscribeMemoryNotes(uid, setMemoryNotes),
          subscribeCustomPyqs(uid, setCustomPyqs),
          subscribeCourses(uid, setCourses),
          subscribeAssessments(uid, setAssessments),
          subscribeUserPayments(uid, setUserPayments),
          subscribePaymentSettings(setPaymentSettings),
          subscribeStudyResources(setStudyResources),
          subscribeStudentMemberships(uid, setStudentMemberships)
        );
      } catch (err) {
        if (!cancelled) {
          let msg = err instanceof Error ? err.message : 'Unable to sync your study workspace.';
          try {
            const parsed = JSON.parse(msg);
            if (parsed && typeof parsed.error === 'string') {
              msg = parsed.error;
            }
          } catch {
            // keep raw message
          }
          setBootstrapError(msg);
        }
      } finally {
        if (!cancelled) setSyncingAccount(false);
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      unsubscribers.forEach((fn) => fn());
    };
  }, [authReady, uid, user?.displayName, user?.email, retryNonce]);

  const isTeacherWorkspace =
    profile?.role === 'teacher' || (profile?.role === 'admin' && teacherPreview);

  // Subscribe to Teacher Studio data when operating in Teacher mode
  useEffect(() => {
    if (!uid || !isTeacherWorkspace) {
      setTeacherClassrooms([]);
      setTeacherMembers([]);
      setTeacherLessons([]);
      return;
    }
    const u1 = subscribeTeacherClassrooms(uid, setTeacherClassrooms);
    const u2 = subscribeTeacherClassroomMembers(uid, setTeacherMembers);
    const u3 = subscribeTeacherLessons(uid, setTeacherLessons);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [uid, isTeacherWorkspace]);

  // Fetch joined classrooms & subscribe to published/live lessons per joined class
  const joinedClassroomIds = useMemo(
    () => Array.from(new Set(studentMemberships.map((m) => m.classroomId))).slice(0, 10),
    [studentMemberships]
  );

  useEffect(() => {
    if (!uid || joinedClassroomIds.length === 0) {
      setJoinedClassrooms([]);
      setLessonsByClass({});
      return;
    }
    let active = true;
    void fetchClassroomsByIds(joinedClassroomIds).then((list) => {
      if (active) setJoinedClassrooms(list);
    });

    const unsubs = joinedClassroomIds.map((cid) =>
      subscribeLessonsForClassroom(cid, (items) => {
        setLessonsByClass((prev) => ({ ...prev, [cid]: items }));
      })
    );

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [uid, joinedClassroomIds]);

  const classroomLessons = useMemo(() => {
    const merged = Object.values(lessonsByClass).flat();
    return merged.sort((a, b) => {
      if (a.isLiveBoard !== b.isLiveBoard) return a.isLiveBoard ? -1 : 1;
      return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
    });
  }, [lessonsByClass]);

  const studentMasteryStats = useMemo(() => {
    const masteredJee = chapterProgress.filter((c) => c.status === 'mastered').length;
    const masteredBoard = boardProgress.filter((b) => b.status === 'mastered').length;
    const weakNames: string[] = [];

    for (const cp of chapterProgress) {
      if (cp.status === 'revising') {
        const ch = JEE_SYLLABUS.find((item) => item.id === cp.chapterId);
        if (ch) weakNames.push(ch.chapterName);
      }
    }
    for (const bp of boardProgress) {
      if (bp.status === 'revising') {
        const ch = BOARD_SYLLABUS.find((item) => item.id === bp.chapterId);
        if (ch && !weakNames.includes(ch.chapterName)) weakNames.push(ch.chapterName);
      }
    }
    return {
      masteredCount: masteredJee + masteredBoard,
      weakChapters: weakNames.slice(0, 12),
    };
  }, [chapterProgress, boardProgress]);

  // Keep joined classroom roster metrics in sync when student earns XP / masters chapters
  useEffect(() => {
    if (!profile || studentMemberships.length === 0) return;
    const t = window.setTimeout(() => {
      void syncStudentClassroomMetrics(
        profile,
        studentMemberships,
        studentMasteryStats.masteredCount,
        studentMasteryStats.weakChapters
      );
    }, 800);
    return () => window.clearTimeout(t);
  }, [
    profile,
    studentMemberships,
    studentMasteryStats.masteredCount,
    studentMasteryStats.weakChapters,
  ]);

  const today = getTodayIsoDate();
  const todayWellness = useMemo(
    () => wellnessLogs.find((w) => w.date === today) ?? null,
    [wellnessLogs, today]
  );

  const dueFlashcardsCount = useMemo(
    () => flashcards.filter((c) => c.nextReviewDate <= today).length,
    [flashcards, today]
  );

  const rescueNotesCount = useMemo(
    () => memoryNotes.filter((n) => n.isExamRescue).length,
    [memoryNotes]
  );

  const pendingPayment = useMemo(
    () => userPayments.find((p) => p.status === 'pending') ?? null,
    [userPayments]
  );

  const handleThemeSwitch = async (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    if (uid) {
      await runMutation(() => updateUserTheme(uid, nextTheme)).catch(() => {});
    }
  };

  const handleOpenUpgrade = (tier?: PaidPlanTier, featureLabel?: string) => {
    setUpgradeInitialTier(tier ?? null);
    setUpgradeLockedFeature(featureLabel ?? null);
    setUpgradeModalOpen(true);
  };

  const handleCompleteWelcomeTour = () => {
    if (uid) {
      try {
        window.localStorage.setItem(`lifeos_welcome_seen_${uid}`, '1');
      } catch {
        // ignore
      }
    }
    setWelcomeTourOpen(false);
  };

  if (!authReady || (uid && syncingAccount)) {
    return (
      <>
        <div className="aurora-bg" />
        <div className="min-h-screen flex items-center justify-center p-6 relative z-10">
          <div className="bento-card px-8 py-6 flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl aura-violet-banner flex items-center justify-center text-white font-extrabold">
              L
            </div>
            <div>
              <p className="font-extrabold text-sm">Loading LIFE OS</p>
              <p className="text-xs text-[var(--text-muted)]">Syncing your study workspace...</p>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (uid && !profile) {
    return (
      <>
        <div className="aurora-bg" />
        <div className="min-h-screen flex items-center justify-center p-6 relative z-10">
          <div className="bento-card max-w-md w-full p-7 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">Workspace Sync Interrupted</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
                {bootstrapError || 'Could not load your synced profile. Please check your connection and try again.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="glow-pill text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Sync
              </button>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="subtle-surface px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!uid || !profile) {
    return (
      <>
        <div className="aurora-bg" />
        <AuthGate />
      </>
    );
  }

  const rank = computeRankFromXp(profile.xp);

  const coreStudyItems: RailNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      subtitle: 'Overview',
      icon: Home,
      pastelClass: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
    },
    {
      id: 'pyqs',
      label: 'Previous Questions',
      subtitle: 'PYQ Bank · JEE & IPE',
      icon: FileText,
      pastelClass: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
    },
    {
      id: 'notes',
      label: 'Smart Notes',
      subtitle: 'Notes & Formula Vault',
      icon: NotebookPen,
      pastelClass: 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
    },
    {
      id: 'flashcards',
      label: 'Memorisation Cards',
      subtitle: 'Active Recall',
      icon: Layers,
      pastelClass: 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-600 dark:text-amber-300',
      count: dueFlashcardsCount > 0 ? dueFlashcardsCount : undefined,
    },
    {
      id: 'rescue',
      label: '1-Day Exam Rescue',
      subtitle: '24h Before Exam Cram',
      icon: Flame,
      pastelClass: 'bg-[#FCE7F3] dark:bg-pink-500/20 text-rose-600 dark:text-rose-300',
      count: rescueNotesCount > 0 ? rescueNotesCount : undefined,
    },
  ];

  const moreItems: RailNavItem[] = [
    {
      id: 'planner',
      label: 'Timetable & Tasks',
      subtitle: 'Daily schedule blocks',
      icon: CalendarClock,
      pastelClass: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
    },
    {
      id: 'fitness',
      label: 'Fitness & Wellness',
      subtitle: 'Hydration & sleep',
      icon: Activity,
      pastelClass: 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
    },
    {
      id: 'friends',
      label: 'Classmates Leaderboard',
      subtitle: 'Ranks & study friends',
      icon: Users,
      pastelClass: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
    },
    {
      id: 'plans',
      label: 'Subscription Plans',
      subtitle: `${(profile.plan || 'free').toUpperCase()} tier`,
      icon: Crown,
      pastelClass: 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-600 dark:text-amber-300',
    },
    {
      id: 'jee',
      label: 'JEE Hub & Daily Mock',
      subtitle: 'Class 11 & 12 PCM',
      icon: GraduationCap,
      pastelClass: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
    },
    {
      id: 'ipe',
      label: 'TG & AP IPE Boards',
      subtitle: '8M/4M/2M & Gunshot',
      icon: BookOpen,
      pastelClass: 'bg-[#FCE7F3] dark:bg-pink-500/20 text-pink-600 dark:text-pink-300',
    },
    {
      id: 'resources',
      label: 'Study Sources Vault',
      subtitle: 'NCERT, SCERT & Labs',
      icon: Library,
      pastelClass: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
    },
    {
      id: 'progress',
      label: 'Your Progress',
      subtitle: 'Weekly stats & streaks',
      icon: BarChart2,
      pastelClass: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
    },
    {
      id: 'grades',
      label: 'Grades & GPA',
      subtitle: 'Transcript & courses',
      icon: Award,
      pastelClass: 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
    },
    ...(profile.role === 'admin'
      ? [
          {
            id: 'admin' as ViewId,
            label: 'Admin Panel',
            subtitle: 'Governance & approvals',
            icon: ShieldCheck,
            pastelClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
          },
        ]
      : []),
  ];

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    setViewResetNonce((n) => n + 1);
    setMobileMenuOpen(false);
  };

  const handleSavePyqAsMemoryCard = async (pyq: PreviousQuestion) => {
    const lowerSub = pyq.subject.toLowerCase();
    let mappedSubject: MemoryNoteSubject = 'Physics';
    if (lowerSub.includes('chem')) mappedSubject = 'Chemistry';
    else if (lowerSub.includes('math')) mappedSubject = 'Mathematics';
    else if (lowerSub.includes('eng')) mappedSubject = 'English';
    else if (lowerSub.includes('sanskrit')) mappedSubject = 'Sanskrit';

    await runMutation(() =>
      createMemoryNote(uid, {
        classLevel: pyq.classLevel,
        subject: mappedSubject,
        chapterName: `${pyq.subject}: ${pyq.chapterName}`,
        frontPrompt: pyq.questionText.slice(0, 390),
        backAnswer: pyq.solutionText.slice(0, 790),
        memoryTrick: `${pyq.yearTag} · ${pyq.marksType}`,
        isExamRescue: true,
      })
    );
    showToast('Saved to 1-Day Exam Rescue cards');
  };

  const scholarBadgeLabel =
    profile.examTarget.toLowerCase().includes('jee')
      ? 'JEE Scholar'
      : profile.examTarget.slice(0, 22);

  const greetingName =
    profile.displayName.charAt(0).toUpperCase() + profile.displayName.slice(1);

  const renderRailButton = (item: RailNavItem) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectView(item.id)}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
          isActive
            ? 'bg-gradient-to-r from-[#7C5CFA] to-[#6344F5] text-white shadow-[0_8px_18px_-6px_rgba(124,92,250,0.48)]'
            : 'hover:bg-[var(--bg-subtle)] text-[var(--text-main)]'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              isActive ? 'bg-white/20 text-white' : item.pastelClass
            }`}
          >
            <Icon className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs sm:text-[13px] font-bold truncate">
              {item.label}
            </span>
            <span
              className={`block text-[10px] truncate ${
                isActive ? 'text-white/80' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.subtitle}
            </span>
          </span>
        </span>
        {item.count !== undefined && (
          <span
            className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
              isActive
                ? 'bg-white/20 text-white'
                : 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      <div className="aurora-bg" />

      {/* Floating XP / Sync Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed top-5 right-5 z-50 pointer-events-none transition-all duration-300 ${
          toast ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
        }`}
      >
        <div
          className={`px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 shadow-xl text-white ${
            toast?.isError ? 'bg-rose-600' : 'aura-violet-banner'
          }`}
        >
          {toast?.isError ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 shrink-0" />
          )}
          <span className="max-w-xs truncate">{toast?.message ?? '+25 XP Earned!'}</span>
        </div>
      </div>

      {/* TWO-COLUMN SPLIT WORKSPACE SHELL */}
      <div className="relative z-10 min-h-screen flex flex-col md:flex-row gap-5 lg:gap-6 max-w-[1460px] mx-auto px-3 sm:px-5 lg:px-6 pt-3 sm:pt-5">
        {isTeacherWorkspace ? (
          /* TEACHER STUDIO LEFT RAIL */
          <aside
            aria-label="Teacher studio navigation rail"
            className="hidden md:flex flex-col w-72 shrink-0 md:sticky md:top-5 md:max-h-[calc(100vh-2.5rem)]"
          >
            <div className="bento-card p-4 flex flex-col justify-between gap-4 h-full overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-2xl aura-violet-banner flex items-center justify-center text-white font-extrabold text-base shrink-0">
                      L
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-base tracking-tight whitespace-nowrap">
                        LIFE OS
                      </div>
                      <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 truncate">
                        Teacher Studio
                      </p>
                    </div>
                  </div>
                </div>

                <nav className="space-y-1.5" aria-label="Teacher workspace navigation">
                  {(
                    [
                      { id: 'classes', label: 'Classes & Roster', subtitle: 'Join codes & XP stats', icon: Users },
                      { id: 'builder', label: 'Lesson Builder', subtitle: 'AI & structured decks', icon: BookOpen },
                      { id: 'live', label: 'Live Chalkboard', subtitle: 'Smartboard present mode', icon: Presentation },
                      { id: 'assign', label: 'Assign & Review', subtitle: 'Homework & weak spots', icon: ClipboardCheck },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = !teacherVaultOpen && activeTeacherTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTeacherVaultOpen(false);
                          setActiveTeacherTab(item.id);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-[#7C5CFA] to-[#6344F5] text-white shadow-[0_8px_18px_-6px_rgba(124,92,250,0.48)]'
                            : 'hover:bg-[var(--bg-subtle)] text-[var(--text-main)]'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            active ? 'bg-white/20 text-white' : 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs sm:text-[13px] font-bold truncate">
                            {item.label}
                          </span>
                          <span className={`block text-[10px] truncate ${active ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                            {item.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}

                  <div className="pt-3 border-t border-[var(--border-glass)]">
                    <button
                      type="button"
                      onClick={() => setTeacherVaultOpen(true)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                        teacherVaultOpen
                          ? 'bg-gradient-to-r from-[#7C5CFA] to-[#6344F5] text-white shadow-[0_8px_18px_-6px_rgba(124,92,250,0.48)]'
                          : 'hover:bg-[var(--bg-subtle)] text-[var(--text-main)]'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          teacherVaultOpen ? 'bg-white/20 text-white' : 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300'
                        }`}
                      >
                        <Library className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs sm:text-[13px] font-bold truncate">
                          Study Sources Vault
                        </span>
                        <span className={`block text-[10px] truncate ${teacherVaultOpen ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                          NCERT, SCERT &amp; publish
                        </span>
                      </span>
                    </button>
                  </div>
                </nav>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[var(--border-glass)]">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="w-full subtle-surface px-3 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#7C5CFA]" />
                  Profile &amp; Mode Switch
                </button>
              </div>
            </div>
          </aside>
        ) : (
          /* LEFT COLUMN (OPTIONS & STUDY RAIL - Crisp white rounded-3xl panel on >= 768px) */
          <aside
            aria-label="Study options rail"
            className="hidden md:flex flex-col w-72 shrink-0 md:sticky md:top-5 md:max-h-[calc(100vh-2.5rem)]"
          >
            <div className="bento-card p-4 flex flex-col justify-between gap-4 h-full overflow-y-auto">
              <div className="space-y-4">
                {/* Brand Header */}
                <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-2xl aura-violet-banner flex items-center justify-center text-white font-extrabold text-base shrink-0">
                      L
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-base tracking-tight whitespace-nowrap">
                        LIFE OS
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Study Options Rail
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(true)}
                    aria-label="Quick add"
                    title="Quick add"
                    className="w-8 h-8 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 flex items-center justify-center hover:scale-105 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* 1-5 Core Study Options */}
                <nav className="space-y-1" aria-label="Core study navigation">
                  {coreStudyItems.map(renderRailButton)}
                </nav>

                {/* More Divider Group */}
                <div className="pt-3 border-t border-[var(--border-glass)] space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    More
                  </p>
                  <nav className="space-y-1" aria-label="More study modules">
                    {moreItems.map(renderRailButton)}
                  </nav>
                </div>
              </div>

              {/* AI Co-Pilot Shortcut + Scholar Rank Card */}
              <div className="space-y-3 pt-2 border-t border-[var(--border-glass)]">
                <button
                  type="button"
                  onClick={() => setAiDrawerOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-2xl subtle-surface text-xs font-bold hover:text-[var(--accent-text)] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Bot className="w-4 h-4 text-[#7C5CFA] shrink-0" />
                    AI Study Co-Pilot
                  </span>
                  <span className="text-[11px] font-bold text-[#6344F5] dark:text-violet-300 bg-[#F3EEFF] dark:bg-violet-500/20 px-2 py-0.5 rounded-full">
                    Ask
                  </span>
                </button>

                <div className="subtle-surface rounded-2xl p-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Scholar Rank
                    </span>
                    <span className="text-[11px] font-mono-num font-bold text-[var(--accent-text)]">
                      LVL {rank.level}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--ring-track)] overflow-hidden mb-1.5">
                    <div
                      className="h-full bg-gradient-to-r from-[#7C5CFA] to-[#6344F5] transition-all duration-500 rounded-full"
                      style={{ width: `${rank.progressPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono-num text-[var(--text-muted)]">
                    <span>{profile.xp.toLocaleString()} XP</span>
                    <span>{rank.nextMilestoneXp.toLocaleString()} XP</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* RIGHT COLUMN (ACTIVE STUDY WORKSPACE CONTENT - Full width + generous safe-area mobile clearance) */}
        <main className="flex-1 min-w-0 space-y-6 pb-32 md:pb-28">
          {/* COMPACT TOP BAR: Mobile ☰ Menu + Greeting on left | Plan + Theme + AI + Avatar on right */}
          <header className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
              {/* Top-left Mobile Options Button (< 768px) */}
              {!isTeacherWorkspace && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open options menu"
                  className="md:hidden px-3.5 py-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-glass)] text-xs font-bold text-[var(--text-main)] inline-flex items-center gap-1.5 shadow-xs hover:border-[#7C5CFA]/40 transition cursor-pointer shrink-0"
                >
                  <Menu className="w-4 h-4 text-[#7C5CFA]" />
                  <span>Options</span>
                </button>
              )}

              <span className="font-bold text-sm sm:text-base text-[var(--text-main)] truncate">
                Hey {greetingName}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#EAE4FD] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0">
                {isTeacherWorkspace ? 'Teacher Studio' : scholarBadgeLabel}
              </span>

              {/* Plan / Verification Status Badge */}
              {!isTeacherWorkspace && (
                <button
                  type="button"
                  onClick={() =>
                    handleOpenUpgrade(profile.plan === 'plus' ? 'pro' : 'plus')
                  }
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition shrink-0 ${
                    pendingPayment
                      ? 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      : profile.plan === 'pro'
                        ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : profile.plan === 'plus'
                          ? 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300'
                          : 'subtle-surface text-[var(--text-main)] hover:text-[#6344F5]'
                  }`}
                >
                  {pendingPayment ? (
                    <>
                      <Clock className="w-3 h-3" />
                      Pending Verification
                    </>
                  ) : (
                    <>
                      <Crown className="w-3 h-3" />
                      {profile.plan === 'pro'
                        ? 'Pro Scholar'
                        : profile.plan === 'plus'
                          ? 'Plus Scholar'
                          : 'Free · Upgrade'}
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />

              {/* Quick Light/Dark Toggle */}
              <button
                type="button"
                onClick={() => void handleThemeSwitch(theme === 'light' ? 'obsidian' : 'light')}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Aura Light'}
                className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-glass)] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center shadow-xs transition cursor-pointer"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              {/* Quick AI Co-Pilot Icon Button */}
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                aria-label="Open AI Study Co-Pilot"
                title="AI Study Co-Pilot"
                className="w-10 h-10 rounded-full aura-violet-banner text-white flex items-center justify-center hover:opacity-95 transition cursor-pointer"
              >
                <Bot className="w-4 h-4" />
              </button>

              {/* Circular Profile Avatar */}
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                aria-label="Open profile and settings"
                title="Profile, Theme & Welcome Tour"
                className="w-10 h-10 rounded-full bg-[#EAE4FD] dark:bg-violet-500/25 border-2 border-white dark:border-violet-400/40 text-[#6344F5] dark:text-violet-200 font-extrabold text-xs flex items-center justify-center shadow-xs hover:scale-105 transition cursor-pointer"
              >
                {profile.initials}
              </button>
            </div>
          </header>

          {/* ACTIVE WORKSPACE VIEW */}
          {isTeacherWorkspace ? (
            teacherVaultOpen ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setTeacherVaultOpen(false)}
                  className="subtle-surface px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                >
                  ← Back to Teacher Studio
                </button>
                <StudyResourcesView
                  profile={profile}
                  customResources={studyResources}
                  onCreateResource={async (input) => {
                    await runMutation(() => createStudyResource(uid, input));
                    showToast('Official study source added');
                  }}
                  onDeleteResource={(id) => runMutation(() => deleteStudyResource(id))}
                />
              </div>
            ) : (
              <TeacherStudioView
                profile={profile}
                activeTab={activeTeacherTab}
                onSelectTab={setActiveTeacherTab}
                classrooms={teacherClassrooms}
                members={teacherMembers}
                lessons={teacherLessons}
                onCreateClassroom={(input) => runMutation(() => createClassroom(profile, input))}
                onDeleteClassroom={(cid) => runMutation(() => deleteClassroom(cid))}
                onSaveLesson={(input, existingId) =>
                  runMutation(() => saveTeacherLesson(profile, input, existingId))
                }
                onToggleLessonLive={(lessonId, nextLive) =>
                  runMutation(() => toggleLessonLiveBoard(lessonId, nextLive))
                }
                onDeleteLesson={(lessonId) => runMutation(() => deleteTeacherLesson(lessonId))}
                onAssignHomework={(classroom, memberUids, hw) =>
                  runMutation(() => assignHomeworkToClassroom(profile, classroom, memberUids, hw))
                }
                onOpenStudyVault={() => setTeacherVaultOpen(true)}
                onNotify={showToast}
              />
            )
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  profile={profile}
                  tasks={tasks}
                  scheduleBlocks={scheduleBlocks}
                  studyLogs={studyLogs}
                  todayWellness={todayWellness}
                  classmates={classmates}
                  publicPeers={publicPeers}
                  courses={courses}
                  assessments={assessments}
                  chapterProgress={chapterProgress}
                  boardProgress={boardProgress}
                  flashcards={flashcards}
                  joinedClassrooms={joinedClassrooms}
                  classroomLessons={classroomLessons}
                  onJoinClassroom={async (code) => {
                    const cls = await runMutation(() =>
                      joinClassroomByCode(profile, code, studentMasteryStats)
                    );
                    showToast(`Joined ${cls.className}!`);
                  }}
                  onLeaveClassroom={async (classroomId) => {
                    await runMutation(() => leaveClassroom(classroomId, uid));
                    showToast('Left classroom');
                  }}
                  onSwitchView={handleSelectView}
                  onCreateTask={(input) => runMutation(() => createTask(uid, input))}
                  onToggleTask={async (task) => {
                    const awarded = await runMutation(() => toggleTaskCompletion(uid, task, profile));
                    if (awarded) showToast('+25 XP Earned!');
                  }}
                  onDeleteTask={(taskId) => runMutation(() => deleteTask(uid, taskId))}
                  onAddWater={async () => {
                    const awarded = await runMutation(() =>
                      updateTodayHydration(uid, profile, todayWellness?.waterCups ?? 0, 1)
                    );
                    if (awarded) showToast('+10 XP Hydration!');
                  }}
                  onLogFocusSession={async (input) => {
                    await runMutation(() => logFocusStudySession(uid, profile, input));
                    showToast(`+${input.xpReward} XP Deep Focus!`);
                  }}
                  onToggleScheduleComplete={(block) =>
                    runMutation(() => toggleScheduleBlockCompleted(uid, block.id, !block.completed))
                  }
                  onLiveStudyStatusChange={(subject, studying) =>
                    updateLiveStudyStatus(uid, subject, studying).catch(() => {})
                  }
                  onRequestUpgrade={handleOpenUpgrade}
                />
              )}

              {activeView === 'pyqs' && (
                <PreviousQuestionsView
                  customPyqs={customPyqs}
                  userPlan={profile.plan}
                  isAdmin={profile.role === 'admin'}
                  onRequestUpgrade={handleOpenUpgrade}
                  onCreateCustomPyq={async (input) => {
                    await runMutation(() => createCustomPyq(uid, input));
                    showToast('PYQ added to archive');
                  }}
                  onDeleteCustomPyq={(pyqId) => runMutation(() => deleteCustomPyq(uid, pyqId))}
                  onSaveAsMemoryCard={(pyq) => void handleSavePyqAsMemoryCard(pyq)}
                  onAskAiTutor={(prompt) => {
                    setActiveNoteContext(null);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                />
              )}

              {activeView === 'resources' && (
                <StudyResourcesView
                  profile={profile}
                  customResources={studyResources}
                  onCreateResource={async (input) => {
                    await runMutation(() => createStudyResource(uid, input));
                    showToast('Study resource published to Vault');
                  }}
                  onDeleteResource={(id) => runMutation(() => deleteStudyResource(id))}
                  onRequestUpgrade={handleOpenUpgrade}
                />
              )}

              {activeView === 'progress' && (
                <ProgressAnalyticsView
                  profile={profile}
                  isAdmin={profile.role === 'admin'}
                  onRequestUpgrade={handleOpenUpgrade}
                  studyLogs={studyLogs}
                  chapterProgress={chapterProgress}
                  boardProgress={boardProgress}
                  memoryNotes={memoryNotes}
                  customPyqs={customPyqs}
                  courses={courses}
                  assessments={assessments}
                  flashcards={flashcards}
                  classmates={classmates}
                  publicPeers={publicPeers}
                  onSwitchView={handleSelectView}
                  onUpsertChapterProgress={async (chapterId, status, accuracyPct, prevStatus) => {
                    const newlyMastered = await runMutation(() =>
                      upsertChapterProgress(uid, profile, chapterId, status, accuracyPct, prevStatus)
                    );
                    if (newlyMastered) showToast('+20 XP Chapter Mastered!');
                  }}
                  onUpsertBoardProgress={async (chapterId, status, prevStatus) => {
                    const newlyMastered = await runMutation(() =>
                      upsertBoardProgress(uid, profile, chapterId, status, prevStatus)
                    );
                    if (newlyMastered) showToast('+15 XP Board Chapter Mastered!');
                  }}
                  onCreateMemoryNote={async (input) => {
                    await runMutation(() => createMemoryNote(uid, input));
                    showToast('Memory rescue card saved');
                  }}
                  onToggleMemoryRescue={(noteId, nextVal) =>
                    runMutation(() => toggleMemoryNoteRescue(uid, noteId, nextVal))
                  }
                  onDeleteMemoryNote={(noteId) => runMutation(() => deleteMemoryNote(uid, noteId))}
                  onSeedStarterRescueNotes={async () => {
                    await runMutation(() => seedStarterMemoryNotes(uid));
                    showToast('Starter JEE rescue cards loaded');
                  }}
                  onCreateCustomPyq={async (input) => {
                    await runMutation(() => createCustomPyq(uid, input));
                    showToast('PYQ added to archive');
                  }}
                  onDeleteCustomPyq={(pyqId) => runMutation(() => deleteCustomPyq(uid, pyqId))}
                  onLoadDailyMock={(mockDate) => getOrCreateDailyMock(uid, mockDate)}
                  onCompleteDailyMock={async (correct, total) => {
                    await runMutation(() => awardUserXp(uid, profile, 50));
                    showToast(`+50 XP Daily Mock (${correct}/${total} correct)!`);
                  }}
                  onAskAiTutor={(prompt) => {
                    setActiveNoteContext(null);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                />
              )}

              {activeView === 'friends' && (
                <section className="space-y-5">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      Classmates Leaderboard
                    </h2>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      Compare daily XP sprints, streaks, and live study sessions
                    </p>
                  </div>
                  <LeaderboardWidget
                    profile={profile}
                    classmates={classmates}
                    publicPeers={publicPeers}
                    onAddClassmate={async (input) => {
                      await runMutation(() => addClassmatePeer(uid, input));
                      showToast('Friend added to Leaderboard');
                    }}
                    onRemoveClassmate={(peerId) => runMutation(() => removeClassmatePeer(uid, peerId))}
                  />
                </section>
              )}

              {activeView === 'flashcards' && (
                <FlashcardsView
                  profile={profile}
                  decks={flashcardDecks}
                  cards={flashcards}
                  memoryNotes={memoryNotes}
                  onCreateDeck={(input) => runMutation(() => createFlashcardDeck(uid, input))}
                  onDeleteDeck={(deckId, cardIds) =>
                    runMutation(() => deleteFlashcardDeck(uid, deckId, cardIds))
                  }
                  onCreateCard={(input) => runMutation(() => createFlashcard(uid, input))}
                  onReviewCard={async (card, rating) => {
                    const res = await runMutation(() => reviewFlashcard(uid, profile, card, rating));
                    showToast(rating === 'easy' ? '+15 XP Recall Mastered!' : '+10 XP Card Reviewed!');
                    return res;
                  }}
                  onDeleteCard={(cardId) => runMutation(() => deleteFlashcard(uid, cardId))}
                  onCreateMemoryNote={async (input) => {
                    await runMutation(() => createMemoryNote(uid, input));
                    showToast('Memory card saved');
                  }}
                  onToggleMemoryRescue={(noteId, nextVal) =>
                    runMutation(() => toggleMemoryNoteRescue(uid, noteId, nextVal))
                  }
                  onDeleteMemoryNote={(noteId) => runMutation(() => deleteMemoryNote(uid, noteId))}
                  onSeedStarterRescueNotes={async () => {
                    await runMutation(() => seedStarterMemoryNotes(uid));
                    showToast('Starter JEE mnemonics loaded');
                  }}
                  onAskAiAboutCard={(prompt) => {
                    setActiveNoteContext(null);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                  onRequestUpgrade={handleOpenUpgrade}
                />
              )}

              {activeView === 'notes' && (
                <NotesView
                  profile={profile}
                  isAdmin={profile.role === 'admin'}
                  onRequestUpgrade={handleOpenUpgrade}
                  notes={notes}
                  onCreateNote={(input) => runMutation(() => createSmartNote(uid, input))}
                  onUpdateNote={(noteId, updates) =>
                    runMutation(() => updateSmartNote(uid, noteId, updates))
                  }
                  onDeleteNote={(noteId) => runMutation(() => deleteSmartNote(uid, noteId))}
                  onOpenAiWithNote={(prompt, noteCtx) => {
                    setActiveNoteContext(noteCtx);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                />
              )}

          {activeView === 'planner' && (
            <PlannerView
              profile={profile}
              scheduleBlocks={scheduleBlocks}
              tasks={tasks}
              onCreateBlock={(input) => runMutation(() => createScheduleBlock(uid, input))}
              onToggleBlock={(block) =>
                runMutation(() => toggleScheduleBlockCompleted(uid, block.id, !block.completed))
              }
              onDeleteBlock={(blockId) => runMutation(() => deleteScheduleBlock(uid, blockId))}
              onCreateTask={(input) => runMutation(() => createTask(uid, input))}
              onToggleTask={async (task) => {
                const awarded = await runMutation(() => toggleTaskCompletion(uid, task, profile));
                if (awarded) showToast('+25 XP Earned!');
              }}
              onDeleteTask={(taskId) => runMutation(() => deleteTask(uid, taskId))}
            />
          )}

          {activeView === 'fitness' && (
            <WellnessView
              profile={profile}
              wellnessLogs={wellnessLogs}
              todayWellness={todayWellness}
              onUpdateHydration={async (delta) => {
                const awarded = await runMutation(() =>
                  updateTodayHydration(uid, profile, todayWellness?.waterCups ?? 0, delta)
                );
                if (awarded) showToast('+10 XP Hydration!');
              }}
              onUpdateSleep={async (hours, quality) => {
                await runMutation(() => updateTodaySleep(uid, hours, quality));
                showToast('Sleep log saved');
              }}
              onLogWorkout={async (minutes, type) => {
                await runMutation(() => logTodayWorkout(uid, profile, minutes, type));
                if (minutes >= 10) showToast('+20 XP Movement Logged!');
              }}
              onToggleHabit={(key, next) =>
                runMutation(() => toggleTodayWellnessHabit(uid, key, next))
              }
            />
          )}

              {(activeView === 'jee' || activeView === 'ipe' || activeView === 'rescue') && (
                <JeeHubView
                  key={`${activeView}-${viewResetNonce}`}
                  initialSubTab={
                    activeView === 'ipe'
                      ? 'boards'
                      : activeView === 'rescue'
                        ? 'memory'
                        : 'syllabus'
                  }
                  initialRescueOnly={activeView === 'rescue'}
                  profile={profile}
                  isAdmin={profile.role === 'admin'}
                  onRequestUpgrade={handleOpenUpgrade}
                  chapterProgress={chapterProgress}
                  boardProgress={boardProgress}
                  memoryNotes={memoryNotes}
                  customPyqs={customPyqs}
                  onUpsertChapterProgress={async (chapterId, status, accuracyPct, prevStatus) => {
                    const newlyMastered = await runMutation(() =>
                      upsertChapterProgress(uid, profile, chapterId, status, accuracyPct, prevStatus)
                    );
                    if (newlyMastered) showToast('+20 XP Chapter Mastered!');
                  }}
                  onUpsertBoardProgress={async (chapterId, status, prevStatus) => {
                    const newlyMastered = await runMutation(() =>
                      upsertBoardProgress(uid, profile, chapterId, status, prevStatus)
                    );
                    if (newlyMastered) showToast('+15 XP Board Chapter Mastered!');
                  }}
                  onCreateMemoryNote={async (input) => {
                    await runMutation(() => createMemoryNote(uid, input));
                    showToast('Memory rescue card saved');
                  }}
                  onToggleMemoryRescue={(noteId, nextVal) =>
                    runMutation(() => toggleMemoryNoteRescue(uid, noteId, nextVal))
                  }
                  onDeleteMemoryNote={(noteId) => runMutation(() => deleteMemoryNote(uid, noteId))}
                  onSeedStarterRescueNotes={async () => {
                    await runMutation(() => seedStarterMemoryNotes(uid));
                    showToast('Starter JEE rescue cards loaded');
                  }}
                  onCreateCustomPyq={async (input) => {
                    await runMutation(() => createCustomPyq(uid, input));
                    showToast('PYQ added to archive');
                  }}
                  onDeleteCustomPyq={(pyqId) => runMutation(() => deleteCustomPyq(uid, pyqId))}
                  onLoadDailyMock={(mockDate) => getOrCreateDailyMock(uid, mockDate)}
                  onCompleteDailyMock={async (correct, total) => {
                    await runMutation(() => awardUserXp(uid, profile, 50));
                    showToast(`+50 XP Daily Mock (${correct}/${total} correct)!`);
                  }}
                  onAskAiTutor={(prompt) => {
                    setActiveNoteContext(null);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                />
              )}

              {activeView === 'grades' && (
                <GradesGpaView
                  profile={profile}
                  courses={courses}
                  assessments={assessments}
                  onCreateCourse={async (input) => {
                    const id = await runMutation(() => createCourseGrade(uid, input));
                    showToast('Course added to GPA tracker');
                    return id;
                  }}
                  onUpdateCourse={async (courseId, updates) => {
                    await runMutation(() => updateCourseGrade(uid, courseId, updates));
                    showToast('Course updated');
                  }}
                  onDeleteCourse={async (courseId, assessmentIds) => {
                    await runMutation(() => deleteCourseGrade(uid, courseId, assessmentIds));
                    showToast('Course removed');
                  }}
                  onCreateAssessment={async (input) => {
                    await runMutation(() => createGradeAssessment(uid, profile, input));
                    showToast('+15 XP Score Logged!');
                  }}
                  onDeleteAssessment={async (assessmentId) => {
                    await runMutation(() => deleteGradeAssessment(uid, assessmentId));
                    showToast('Score removed');
                  }}
                  onSeedSamples={async () => {
                    await runMutation(() => seedSampleCoursesAndAssessments(uid));
                    showToast('Sample semester courses loaded');
                  }}
                  onAskAiTutor={(prompt) => {
                    setActiveNoteContext(null);
                    setQueuedAiPrompt(prompt);
                    setAiDrawerOpen(true);
                  }}
                />
              )}

              {activeView === 'plans' && (
                <SubscriptionPlansView
                  profile={profile}
                  paymentSettings={paymentSettings}
                  userPayments={userPayments}
                  onOpenProfile={() => setProfileModalOpen(true)}
                  onSwitchView={handleSelectView}
                  onSubmitUpiPayment={async (input) => {
                    const receipt = await runMutation(() =>
                      submitUpiPaymentForApproval(uid, profile, user?.email ?? null, input)
                    );
                    showToast('UPI UTR submitted! Pending Admin Verification.');
                    return receipt;
                  }}
                />
              )}

              {activeView === 'admin' && profile.role === 'admin' && (
                <AdminView
                  currentUser={profile}
                  paymentSettings={paymentSettings}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* SLIDE-OVER LEFT OPTIONS DRAWER (Triggered by mobile "☰ Menu" OR bottom dock "More") */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Study options and profile drawer"
          className="fixed inset-0 z-50 flex"
        >
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-zinc-950/45 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[86vw] h-full bento-surface-solid rounded-r-3xl p-5 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-glass)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl aura-violet-banner flex items-center justify-center text-white font-extrabold">
                    L
                  </div>
                  <div>
                    <div className="font-extrabold text-sm tracking-tight">LIFE OS Menu</div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {profile.displayName} · LVL {rank.level}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close study menu"
                  className="p-2 rounded-full subtle-surface text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1" aria-label="Drawer core study options">
                {coreStudyItems.map(renderRailButton)}
              </nav>

              <div className="pt-3 border-t border-[var(--border-glass)] space-y-1">
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  More
                </p>
                <nav className="space-y-1" aria-label="Drawer more modules">
                  {moreItems.map(renderRailButton)}
                </nav>
              </div>
            </div>

            {/* Profile & Settings Quick Actions at bottom of Drawer */}
            <div className="pt-4 mt-4 border-t border-[var(--border-glass)] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setProfileModalOpen(true);
                  }}
                  className="subtle-surface px-3 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#7C5CFA]" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setWelcomeTourOpen(true);
                  }}
                  className="subtle-surface px-3 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-sky-500" />
                  Tour
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAiDrawerOpen(true);
                }}
                className="w-full aura-violet-banner text-white py-2.5 px-4 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                Ask AI Study Co-Pilot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAILORED BOTTOM NAVIGATION DOCK: 4-Tab Teacher Dock OR 5-Button Student Dock */}
      {isTeacherWorkspace ? (
        <nav
          aria-label="Teacher studio bottom navigation"
          className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg md:rounded-3xl md:border md:border-[var(--border-glass)] z-40 bottom-dock px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:py-1.5 grid grid-cols-4 items-center"
        >
          {(
            [
              { id: 'classes', label: 'Classes', icon: Users },
              { id: 'builder', label: 'Lesson Builder', icon: BookOpen },
              { id: 'live', label: 'Live Board', icon: Presentation },
              { id: 'assign', label: 'Assign & Review', icon: ClipboardCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = !teacherVaultOpen && activeTeacherTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTeacherVaultOpen(false);
                  setActiveTeacherTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] cursor-pointer transition ${
                  active
                    ? 'text-[#7C5CFA] font-bold'
                    : 'text-[var(--text-muted)] font-medium hover:text-[var(--text-main)]'
                }`}
              >
                <span
                  className={`px-3 py-1 rounded-full transition ${
                    active ? 'bg-[#7C5CFA] text-white shadow-sm' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[11px] truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </nav>
      ) : (
        <nav
          aria-label="Primary bottom navigation"
          className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg md:rounded-3xl md:border md:border-[var(--border-glass)] z-40 bottom-dock px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:py-1.5 grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => handleSelectView('dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] cursor-pointer transition ${
              activeView === 'dashboard'
                ? 'text-[#7C5CFA] font-bold'
                : 'text-[var(--text-muted)] font-medium hover:text-[var(--text-main)]'
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeView === 'dashboard' ? 'bg-[#7C5CFA] text-white shadow-sm' : ''
              }`}
            >
              <Home className="w-4 h-4" />
            </span>
            <span className="text-[11px]">Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectView('jee')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] cursor-pointer transition ${
              activeView === 'jee'
                ? 'text-[#7C5CFA] font-bold'
                : 'text-[var(--text-muted)] font-medium hover:text-[var(--text-main)]'
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeView === 'jee' ? 'bg-[#7C5CFA] text-white shadow-sm' : ''
              }`}
            >
              <GraduationCap className="w-4 h-4" />
            </span>
            <span className="text-[11px]">JEE</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Quick Add"
            className="flex flex-col items-center justify-center gap-0.5 py-0.5 min-h-[44px] cursor-pointer"
          >
            <span className="w-11 h-11 -mt-5 rounded-full aura-violet-banner text-white ring-4 ring-white dark:ring-[#121626] flex items-center justify-center shadow-lg hover:scale-105 transition">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold text-[#6344F5] dark:text-violet-300">Add</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectView('ipe')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] cursor-pointer transition ${
              activeView === 'ipe'
                ? 'text-[#7C5CFA] font-bold'
                : 'text-[var(--text-muted)] font-medium hover:text-[var(--text-main)]'
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                activeView === 'ipe' ? 'bg-[#7C5CFA] text-white shadow-sm' : ''
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </span>
            <span className="text-[11px]">IPE</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] cursor-pointer transition ${
              mobileMenuOpen || !['dashboard', 'jee', 'ipe'].includes(activeView)
                ? 'text-[#7C5CFA] font-bold'
                : 'text-[var(--text-muted)] font-medium hover:text-[var(--text-main)]'
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                mobileMenuOpen || !['dashboard', 'jee', 'ipe'].includes(activeView)
                  ? 'bg-[#7C5CFA] text-white shadow-sm'
                  : ''
              }`}
            >
              <Menu className="w-4 h-4" />
            </span>
            <span className="text-[11px]">More</span>
          </button>
        </nav>
      )}

      {/* QUICK ADD MODAL */}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        profile={profile}
        onCreateTask={(input) => runMutation(() => createTask(uid, input))}
        onCreateNote={(input) => runMutation(() => createSmartNote(uid, input))}
        onLogFocusSession={async (input) => {
          await runMutation(() => logFocusStudySession(uid, profile, input));
          showToast(`+${input.xpReward} XP Focus Sprint!`);
        }}
        onAddWater={async () => {
          const awarded = await runMutation(() =>
            updateTodayHydration(uid, profile, todayWellness?.waterCups ?? 0, 1)
          );
          if (awarded) showToast('+10 XP Hydration!');
        }}
        onSwitchView={handleSelectView}
        onOpenAi={() => setAiDrawerOpen(true)}
      />

      {/* ROLE SELECTION & ACADEMIC ONBOARDING MODAL (Post-Login New Users) */}
      <OnboardingModal
        open={profile.onboardingDone === false && profile.role !== 'admin'}
        profile={profile}
        onComplete={async (updates) => {
          await runMutation(() => completeUserOnboarding(uid, profile, updates));
          showToast(
            updates.role === 'teacher'
              ? 'Welcome to Teacher Studio!'
              : 'Your Study OS workspace is ready!'
          );
        }}
      />

      {/* WELCOME / ONBOARDING TOUR MODAL */}
      <WelcomeTourModal
        open={welcomeTourOpen && profile.onboardingDone !== false}
        displayName={profile.displayName}
        onComplete={handleCompleteWelcomeTour}
      />

      {/* SLIDE-OVER AI STUDY CO-PILOT DRAWER */}
      <AiTutorDrawer
        open={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        profile={profile}
        onRequestUpgrade={handleOpenUpgrade}
        activeNoteContext={activeNoteContext}
        onClearNoteContext={() => setActiveNoteContext(null)}
        queuedPrompt={queuedAiPrompt}
        onConsumeQueuedPrompt={() => setQueuedAiPrompt(null)}
      />

      {/* STUDENT UPGRADE MODAL (Free / Plus ₹49 / Pro ₹99 + UPI QR & UTR Submission) */}
      <UpgradeModal
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        profile={profile}
        paymentSettings={paymentSettings}
        userPayments={userPayments}
        initialTier={upgradeInitialTier}
        lockedFeatureLabel={upgradeLockedFeature}
        onSubmitUpiPayment={async (input) => {
          const receipt = await runMutation(() =>
            submitUpiPaymentForApproval(uid, profile, user?.email ?? null, input)
          );
          showToast('UTR submitted! Pending Admin Verification.');
          return receipt;
        }}
      />

      {/* PROFILE & PRESET SETTINGS MODAL */}
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={profile}
        userEmail={user?.email ?? null}
        userPayments={userPayments}
        theme={theme}
        teacherPreview={teacherPreview}
        onToggleTeacherPreview={() => {
          setTeacherPreview((v) => !v);
          setTeacherVaultOpen(false);
        }}
        onSwitchWorkspaceRole={async (nextRole) => {
          await runMutation(() => switchStudentTeacherRole(uid, nextRole));
          showToast(
            nextRole === 'teacher'
              ? 'Switched to Teacher Studio'
              : 'Switched to Student Study OS'
          );
        }}
        onSwitchTheme={handleThemeSwitch}
        onOpenWelcomeTour={() => setWelcomeTourOpen(true)}
        onOpenUpgrade={handleOpenUpgrade}
        onOpenAdmin={
          profile.role === 'admin'
            ? () => {
                setTeacherPreview(false);
                handleSelectView('admin');
              }
            : undefined
        }
        onSaveProfile={async (updates) => {
          await runMutation(() => updateUserProfileSettings(uid, updates));
          showToast('Profile & subjects updated');
        }}
        onSignOut={async () => {
          setProfileModalOpen(false);
          await signOut(auth);
        }}
      />
      <OfflineIndicator />
    </>
  );
}
