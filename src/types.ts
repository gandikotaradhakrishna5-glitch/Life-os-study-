import type { Timestamp } from 'firebase/firestore';

export type ThemeId = 'obsidian' | 'violet' | 'light';
export type ViewId =
  | 'dashboard'
  | 'pyqs'
  | 'notes'
  | 'mistakes'
  | 'flashcards'
  | 'rescue'
  | 'jee'
  | 'ipe'
  | 'resources'
  | 'progress'
  | 'grades'
  | 'planner'
  | 'fitness'
  | 'friends'
  | 'plans'
  | 'admin';
export type PriorityLevel = 'high' | 'medium' | 'low';
export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type SleepQuality = 'great' | 'good' | 'fair' | 'poor';
export type FlashcardRating = 'new' | 'hard' | 'easy';
export type UserRole = 'student' | 'teacher' | 'admin';
export type TeacherTabId = 'classes' | 'builder' | 'live' | 'assign';
export type StudyResourceCategory =
  | 'Textbook'
  | 'PYQ & Model Papers'
  | 'Video Lectures'
  | 'Interactive Labs'
  | 'Competitive Prep';
export type StudyResourceBoardTag = 'ALL' | 'TG_STATE' | 'AP_STATE' | 'CBSE' | 'JEE_NEET';
export type UserPlan = 'free' | 'plus' | 'pro';
export type ClassLevel =
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11'
  | '12';
export type JeeClassLevel = ClassLevel;
export type AcademicStream = 'MPC' | 'BiPC' | 'Commerce';
export type JeeSubject =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Botany'
  | 'Zoology'
  | 'Biology'
  | 'Accountancy'
  | 'Economics'
  | 'Commerce'
  | 'Brain Gym';
export type MemoryNoteSubject =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Botany'
  | 'Zoology'
  | 'Biology'
  | 'Accountancy'
  | 'Economics'
  | 'Commerce'
  | 'English'
  | 'Sanskrit'
  | 'EVS'
  | 'Hindi'
  | 'Social Studies';
export type JeeWeightage = 'High' | 'Medium' | 'Core' | 'Foundation';
export type ChapterStatus = 'not_started' | 'revising' | 'mastered';
export type BoardRegion =
  | 'STATE_BOARD'
  | 'CBSE'
  | 'ICSE'
  | 'TG_STATE'
  | 'AP_STATE'
  | 'MH_STATE'
  | 'KA_STATE'
  | 'TN_STATE'
  | 'KL_STATE'
  | 'UP_STATE'
  | 'WB_STATE'
  | 'GJ_STATE'
  | 'RJ_STATE'
  | 'NCERT_STATE'
  | 'TG'
  | 'AP'
  | 'BOTH';
export type BoardSubject = string;
export type PyqExamType =
  | 'JEE'
  | 'FOUNDATION'
  | 'BRAIN_GYM'
  | 'TG_IPE'
  | 'AP_IPE'
  | 'STATE_BOARD'
  | 'CBSE'
  | 'ICSE';
export type GpaScale = '4.0' | '10.0';
export type AssessmentCategory = 'exam' | 'assignment' | 'quiz' | 'lab' | 'project';
export type MistakeErrorReason =
  | 'Formula forgotten'
  | 'Calculation error'
  | 'Concept gap'
  | 'Misread question';

export const MISTAKE_ERROR_TAGS: MistakeErrorReason[] = [
  'Formula forgotten',
  'Calculation error',
  'Concept gap',
  'Misread question',
];

export const DAYS_OF_WEEK: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const BOOTSTRAPPED_ADMIN_EMAIL = 'gandikotaradhakrishna5@gmail.com';
export const MAX_ADMINS_LIMIT = 3;

export const DEFAULT_UPI_ID = 'gandikotaradhakrishna5@okaxis';
export const DEFAULT_MERCHANT_NAME = 'LIFE OS';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email?: string;
  initials: string;
  examTarget: string;
  stateName: string;
  board: string;
  classLevel: ClassLevel;
  stream: AcademicStream;
  onboardingDone: boolean;
  role: UserRole;
  plan: UserPlan;
  activeSubject: string;
  isStudying: boolean;
  theme: ThemeId;
  xp: number;
  dailyXp: number;
  dailyXpDate: string;
  streakDays: number;
  lastActiveDate: string;
  dailyFocusGoalMinutes: number;
  dailyWaterGoal: number;
  subjects: string[];
  seeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Classroom {
  id: string;
  teacherId: string;
  teacherName: string;
  className: string;
  subject: string;
  classLevel: ClassLevel;
  stream: AcademicStream | 'ALL';
  stateName: string;
  board: string;
  joinCode: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClassroomMember {
  id: string;
  classroomId: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  studentInitials: string;
  classLevel: ClassLevel;
  xp: number;
  streakDays: number;
  masteredCount: number;
  weakChapters: string[];
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LessonStep {
  title: string;
  body: string;
}

export interface TeacherLesson {
  id: string;
  classroomId: string;
  teacherId: string;
  teacherName: string;
  subject: string;
  classLevel: ClassLevel;
  chapterName: string;
  title: string;
  coreSteps: LessonStep[];
  workedExamples: string;
  examBlueprintTips: string;
  homeworkSummary: string;
  isLiveBoard: boolean;
  published: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyResource {
  id: string;
  title: string;
  provider: string;
  category: StudyResourceCategory;
  classRange: string;
  boardTag: StudyResourceBoardTag;
  subject: string;
  resourceUrl: string;
  description: string;
  isOfficial: boolean;
  createdByUid?: string;
  createdAt?: Timestamp;
}

export interface AdminRecord {
  id: string;
  uid: string;
  displayName: string;
  grantedBy: string;
  createdAt?: Timestamp;
}

export type PaidPlanTier = 'plus' | 'pro';
export type BillingCycle = 'monthly' | 'annual' | 'exam_pass';
export type UpgradeOptionId = 'free' | 'plus' | 'pro' | 'exam_pass';
export type PaidUpgradeOptionId = 'plus' | 'pro' | 'exam_pass';
export type PaymentStatus = 'created' | 'pending' | 'paid' | 'failed';
export type PaymentMethodType = 'upi' | 'card_netbanking';

export interface PaymentSettings {
  upiId: string;
  merchantName: string;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  studentName: string;
  studentEmail?: string;
  classLevel?: string;
  stateName?: string;
  planPurchased: PaidPlanTier;
  billingCycle: BillingCycle;
  amountInr: number;
  promoCode: string;
  paymentMethod: PaymentMethodType;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  status: PaymentStatus;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  createdAt?: Timestamp;
}

export interface LeaderboardEntry {
  id: string;
  ownerId: string;
  displayName: string;
  initials: string;
  examTarget: string;
  activeSubject?: string;
  isStudying?: boolean;
  xp: number;
  dailyXp: number;
  dailyXpDate: string;
  streakDays: number;
  isPublic: boolean;
  isCurrentUser?: boolean;
  isLivePeer?: boolean;
}

export interface ClassmatePeer {
  id: string;
  ownerId: string;
  name: string;
  initials: string;
  examTarget: string;
  xp: number;
  dailyXp: number;
  streakDays: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FlashcardDeck {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FlashcardItem {
  id: string;
  ownerId: string;
  deckId: string;
  front: string;
  back: string;
  hint: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDate: string;
  lastRating: FlashcardRating;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  priority: PriorityLevel;
  dueDate: string;
  done: boolean;
  xpAwarded: boolean;
  assignedByTeacherId?: string;
  assignedByName?: string;
  classroomId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SmartNote {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  content: string;
  formulaSnippet: string;
  pinned: boolean;
  isMistake?: boolean;
  errorReason?: string;
  questionPrompt?: string;
  correctSolution?: string;
  isResolved?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScheduleBlock {
  id: string;
  ownerId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  subject: string;
  title: string;
  notes: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyLog {
  id: string;
  ownerId: string;
  date: string;
  dayLabel: DayOfWeek;
  subject: string;
  minutes: number;
  sessionTitle: string;
  createdAt?: Timestamp;
}

export interface WellnessLog {
  id: string;
  ownerId: string;
  date: string;
  waterCups: number;
  sleepHours: number;
  sleepQuality: SleepQuality;
  workoutMinutes: number;
  workoutType: string;
  habitStretch: boolean;
  habitEyeBreak: boolean;
  habitWalk: boolean;
  habitPosture: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  activeModel?: string;
  error?: boolean;
}

export interface ActiveNoteContext {
  title: string;
  subject: string;
  content: string;
  formulaSnippet?: string;
}

export interface JeeChapter {
  id: number;
  classLevel: JeeClassLevel;
  stream?: AcademicStream | 'ALL';
  subject: JeeSubject;
  chapterName: string;
  weightage: JeeWeightage;
  oneDayPriority: boolean;
}

export interface UserChapterProgress {
  ownerId: string;
  chapterId: number;
  status: ChapterStatus;
  accuracyPct: number;
  updatedAt?: Timestamp;
}

export interface BoardChapter {
  id: number;
  stateName: string;
  board: BoardRegion;
  stream?: AcademicStream | 'ALL';
  classLevel: ClassLevel;
  subject: BoardSubject;
  chapterName: string;
  ipeBlueprint: string;
  isGunshot: boolean;
}

export type ChapterMaterialMode = 'notes' | 'important_qs' | 'quiz';

export interface ChapterMaterialQuizItem {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface GeneratedSyllabusChapter {
  id: number;
  subject: string;
  chapterName: string;
  ipeBlueprint: string;
  isGunshot: boolean;
  sampleQuestion?: string;
  sampleSolution?: string;
}

export interface GeneratedSyllabusPack {
  id: string;
  ownerId: string;
  stateName: string;
  board: string;
  classLevel: ClassLevel;
  chapters: GeneratedSyllabusChapter[];
  activeModel: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserBoardProgress {
  ownerId: string;
  chapterId: number;
  status: ChapterStatus;
  updatedAt?: Timestamp;
}

export interface PreviousQuestion {
  id: string;
  examType: PyqExamType;
  classLevel: JeeClassLevel;
  subject: string;
  chapterName: string;
  yearTag: string;
  marksType: string;
  questionText: string;
  solutionText: string;
  isCustom?: boolean;
  ownerId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyMockQuestion {
  id: string;
  classLevel: JeeClassLevel;
  subject: JeeSubject;
  chapterName: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface DailyMockTest {
  mockDate: string;
  title: string;
  activeModel: string;
  questions: DailyMockQuestion[];
  createdByUid: string;
  createdAt?: Timestamp;
}

export interface MistakeRetestQuestion {
  id: string;
  subject: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  targetMistakeId?: string;
}

export interface MemoryNote {
  id: string;
  ownerId: string;
  classLevel: JeeClassLevel;
  subject: MemoryNoteSubject;
  chapterName: string;
  frontPrompt: string;
  backAnswer: string;
  memoryTrick: string;
  isExamRescue: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CourseGrade {
  id: string;
  ownerId: string;
  semester: number;
  courseCode: string;
  title: string;
  credits: number;
  fallbackPct: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeAssessment {
  id: string;
  ownerId: string;
  courseId: string;
  title: string;
  category: AssessmentCategory;
  scoreEarned: number;
  scoreMax: number;
  weightPct: number;
  date: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function addDaysToIsoDate(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + daysToAdd);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getDayLabelFromDate(date: Date = new Date()): DayOfWeek {
  const days: DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[date.getDay()];
}

export function getRecentIsoDates(count = 7): { date: string; dayLabel: DayOfWeek }[] {
  const out: { date: string; dayLabel: DayOfWeek }[] = [];
  const today = new Date();
  for (let offset = count - 1; offset >= 0; offset--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    out.push({
      date: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`,
      dayLabel: getDayLabelFromDate(dt),
    });
  }
  return out;
}

export function computeInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'ST';
  const words = trimmed.split(/\s+/);
  return words.length >= 2
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : trimmed.slice(0, 2).toUpperCase();
}

export function computeRankFromXp(xp: number) {
  const safe = Math.max(0, Math.floor(xp));
  const level = Math.floor(safe / 200) + 6;
  const into = safe % 200;
  return {
    level,
    progressPct: Math.round((into / 200) * 100),
    nextMilestoneXp: (Math.floor(safe / 200) + 1) * 200,
  };
}

export function formatMinutesToHours(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function computeNextSpacedRepetition(
  card: Pick<FlashcardItem, 'easeFactor' | 'intervalDays' | 'repetitions'>,
  rating: 'easy' | 'hard'
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDate: string;
  lastRating: 'easy' | 'hard';
} {
  const today = getTodayIsoDate();
  if (rating === 'hard') {
    const nextEase = Math.max(1.3, Number((card.easeFactor - 0.2).toFixed(2)));
    return {
      easeFactor: nextEase,
      intervalDays: 1,
      repetitions: 0,
      nextReviewDate: addDaysToIsoDate(today, 1),
      lastRating: 'hard',
    };
  }

  const nextReps = card.repetitions + 1;
  const nextEase = Math.min(3.2, Number((card.easeFactor + 0.15).toFixed(2)));
  let nextInterval = 1;
  if (nextReps === 1) {
    nextInterval = 2;
  } else if (nextReps === 2) {
    nextInterval = 6;
  } else {
    nextInterval = Math.min(180, Math.round(Math.max(1, card.intervalDays) * nextEase));
  }

  return {
    easeFactor: nextEase,
    intervalDays: nextInterval,
    repetitions: nextReps,
    nextReviewDate: addDaysToIsoDate(today, nextInterval),
    lastRating: 'easy',
  };
}

export function computeCoursePercentage(
  course: Pick<CourseGrade, 'fallbackPct'>,
  courseAssessments: Array<Pick<GradeAssessment, 'scoreEarned' | 'scoreMax' | 'weightPct'>>
): { pct: number; gradedWeightPct: number; usingFallback: boolean } {
  if (courseAssessments.length === 0) {
    return {
      pct: Math.min(100, Math.max(0, Number(course.fallbackPct.toFixed(1)))),
      gradedWeightPct: 0,
      usingFallback: true,
    };
  }

  let totalWeight = 0;
  let weightedSum = 0;
  for (const item of courseAssessments) {
    if (item.scoreMax <= 0 || item.weightPct <= 0) continue;
    const itemPct = Math.min(100, Math.max(0, (item.scoreEarned / item.scoreMax) * 100));
    totalWeight += item.weightPct;
    weightedSum += itemPct * item.weightPct;
  }

  if (totalWeight <= 0) {
    return {
      pct: Math.min(100, Math.max(0, Number(course.fallbackPct.toFixed(1)))),
      gradedWeightPct: 0,
      usingFallback: true,
    };
  }

  return {
    pct: Math.min(100, Math.max(0, Number((weightedSum / totalWeight).toFixed(1)))),
    gradedWeightPct: Math.round(totalWeight),
    usingFallback: false,
  };
}

export function percentageToGradeInfo(
  pct: number,
  scale: GpaScale
): { letter: string; points: number; maxPoints: number } {
  const safe = Math.min(100, Math.max(0, pct));
  if (scale === '10.0') {
    if (safe >= 90) return { letter: 'O', points: 10.0, maxPoints: 10 };
    if (safe >= 80) return { letter: 'A+', points: 9.0, maxPoints: 10 };
    if (safe >= 70) return { letter: 'A', points: 8.0, maxPoints: 10 };
    if (safe >= 60) return { letter: 'B+', points: 7.0, maxPoints: 10 };
    if (safe >= 50) return { letter: 'B', points: 6.0, maxPoints: 10 };
    if (safe >= 45) return { letter: 'C', points: 5.0, maxPoints: 10 };
    if (safe >= 40) return { letter: 'P', points: 4.0, maxPoints: 10 };
    return { letter: 'F', points: 0.0, maxPoints: 10 };
  }

  if (safe >= 93) return { letter: 'A', points: 4.0, maxPoints: 4 };
  if (safe >= 90) return { letter: 'A-', points: 3.7, maxPoints: 4 };
  if (safe >= 87) return { letter: 'B+', points: 3.3, maxPoints: 4 };
  if (safe >= 83) return { letter: 'B', points: 3.0, maxPoints: 4 };
  if (safe >= 80) return { letter: 'B-', points: 2.7, maxPoints: 4 };
  if (safe >= 77) return { letter: 'C+', points: 2.3, maxPoints: 4 };
  if (safe >= 73) return { letter: 'C', points: 2.0, maxPoints: 4 };
  if (safe >= 70) return { letter: 'C-', points: 1.7, maxPoints: 4 };
  if (safe >= 67) return { letter: 'D+', points: 1.3, maxPoints: 4 };
  if (safe >= 63) return { letter: 'D', points: 1.0, maxPoints: 4 };
  if (safe >= 60) return { letter: 'D-', points: 0.7, maxPoints: 4 };
  return { letter: 'F', points: 0.0, maxPoints: 4 };
}

export interface SemesterGpaBreakdown {
  semester: number;
  gpa: number;
  credits: number;
  courseCount: number;
  avgPct: number;
}

export function computeGpaSummary(
  courses: CourseGrade[],
  assessments: GradeAssessment[],
  selectedSemester: number | 'all',
  scale: GpaScale
): {
  cumulativeGpa: number;
  semesterGpa: number;
  totalCredits: number;
  semesterCredits: number;
  avgPct: number;
  semesters: SemesterGpaBreakdown[];
} {
  const byCourse = new Map<string, GradeAssessment[]>();
  for (const a of assessments) {
    const arr = byCourse.get(a.courseId);
    if (arr) {
      arr.push(a);
    } else {
      byCourse.set(a.courseId, [a]);
    }
  }

  let cumQualityPoints = 0;
  let cumCredits = 0;
  let cumWeightedPct = 0;

  let semQualityPoints = 0;
  let semCredits = 0;

  const semesterBuckets = new Map<
    number,
    { qualityPoints: number; credits: number; weightedPct: number; courseCount: number }
  >();

  for (const c of courses) {
    const credits = Math.max(0, c.credits);
    const { pct } = computeCoursePercentage(c, byCourse.get(c.id) ?? []);
    const { points } = percentageToGradeInfo(pct, scale);

    cumQualityPoints += points * credits;
    cumCredits += credits;
    cumWeightedPct += pct * credits;

    if (selectedSemester === 'all' || c.semester === selectedSemester) {
      semQualityPoints += points * credits;
      semCredits += credits;
    }

    const bucket = semesterBuckets.get(c.semester) ?? {
      qualityPoints: 0,
      credits: 0,
      weightedPct: 0,
      courseCount: 0,
    };
    bucket.qualityPoints += points * credits;
    bucket.credits += credits;
    bucket.weightedPct += pct * credits;
    bucket.courseCount += 1;
    semesterBuckets.set(c.semester, bucket);
  }

  const semesters: SemesterGpaBreakdown[] = Array.from(semesterBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([semester, bucket]) => ({
      semester,
      gpa: bucket.credits > 0 ? Number((bucket.qualityPoints / bucket.credits).toFixed(2)) : 0,
      credits: Number(bucket.credits.toFixed(1)),
      courseCount: bucket.courseCount,
      avgPct: bucket.credits > 0 ? Number((bucket.weightedPct / bucket.credits).toFixed(1)) : 0,
    }));

  return {
    cumulativeGpa: cumCredits > 0 ? Number((cumQualityPoints / cumCredits).toFixed(2)) : 0,
    semesterGpa: semCredits > 0 ? Number((semQualityPoints / semCredits).toFixed(2)) : 0,
    totalCredits: Number(cumCredits.toFixed(1)),
    semesterCredits: Number(semCredits.toFixed(1)),
    avgPct: cumCredits > 0 ? Number((cumWeightedPct / cumCredits).toFixed(1)) : 0,
    semesters,
  };
}
