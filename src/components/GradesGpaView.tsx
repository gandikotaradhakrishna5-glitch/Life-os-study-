import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Edit3,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  computeCoursePercentage,
  computeGpaSummary,
  getTodayIsoDate,
  percentageToGradeInfo,
  type AssessmentCategory,
  type CourseGrade,
  type GpaScale,
  type GradeAssessment,
  type UserProfile,
} from '../types';

interface GradesGpaViewProps {
  profile: UserProfile;
  courses: CourseGrade[];
  assessments: GradeAssessment[];
  onCreateCourse: (input: {
    semester: number;
    courseCode: string;
    title: string;
    credits: number;
    fallbackPct: number;
  }) => Promise<string>;
  onUpdateCourse: (
    courseId: string,
    updates: {
      semester?: number;
      courseCode?: string;
      title?: string;
      credits?: number;
      fallbackPct?: number;
    }
  ) => Promise<void>;
  onDeleteCourse: (courseId: string, assessmentIds: string[]) => Promise<void>;
  onCreateAssessment: (input: {
    courseId: string;
    title: string;
    category: AssessmentCategory;
    scoreEarned: number;
    scoreMax: number;
    weightPct: number;
    date: string;
  }) => Promise<void>;
  onDeleteAssessment: (assessmentId: string) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  onAskAiTutor: (prompt: string) => void;
}

const GPA_RING_R = 52;
const GPA_RING_CIRC = 2 * Math.PI * GPA_RING_R;

const CATEGORY_LABELS: Record<AssessmentCategory, string> = {
  exam: 'Exam',
  assignment: 'Assignment',
  quiz: 'Quiz',
  lab: 'Lab',
  project: 'Project',
};

const CATEGORY_COLORS: Record<AssessmentCategory, string> = {
  exam: 'text-rose-600 dark:text-rose-400',
  assignment: 'text-sky-600 dark:text-sky-400',
  quiz: 'text-amber-600 dark:text-amber-400',
  lab: 'text-emerald-600 dark:text-emerald-400',
  project: 'text-violet-600 dark:text-violet-400',
};

export function GradesGpaView({
  profile,
  courses,
  assessments,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onCreateAssessment,
  onDeleteAssessment,
  onSeedSamples,
  onAskAiTutor,
}: GradesGpaViewProps) {
  const today = getTodayIsoDate();

  const [scale, setScale] = useState<GpaScale>('4.0');
  const [selectedSemester, setSelectedSemester] = useState<number | 'all'>('all');
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseGrade | null>(null);

  // Course modal fields
  const [courseSemester, setCourseSemester] = useState('1');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCredits, setCourseCredits] = useState('4');
  const [courseFallbackPct, setCourseFallbackPct] = useState('85');
  const [submitting, setSubmitting] = useState(false);

  // Per-course UI states
  const [activeLogCourseId, setActiveLogCourseId] = useState<string | null>(null);
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

  // Inline assessment form state
  const [assessTitle, setAssessTitle] = useState('');
  const [assessCategory, setAssessCategory] = useState<AssessmentCategory>('exam');
  const [assessEarned, setAssessEarned] = useState('');
  const [assessMax, setAssessMax] = useState('100');
  const [assessWeight, setAssessWeight] = useState('25');
  const [assessDate, setAssessDate] = useState(today);

  const summary = useMemo(
    () => computeGpaSummary(courses, assessments, selectedSemester, scale),
    [courses, assessments, selectedSemester, scale]
  );

  const assessmentsByCourse = useMemo(() => {
    const map = new Map<string, GradeAssessment[]>();
    for (const a of assessments) {
      const list = map.get(a.courseId);
      if (list) {
        list.push(a);
      } else {
        map.set(a.courseId, [a]);
      }
    }
    return map;
  }, [assessments]);

  const filteredCourses = useMemo(() => {
    if (selectedSemester === 'all') return courses;
    return courses.filter((c) => c.semester === selectedSemester);
  }, [courses, selectedSemester]);

  const [targetGpaInput, setTargetGpaInput] = useState('3.8');
  const [remainingCreditsInput, setRemainingCreditsInput] = useState('12');

  const maxScaleVal = scale === '10.0' ? 10 : 4;
  const displayGpa = selectedSemester === 'all' ? summary.cumulativeGpa : summary.semesterGpa;
  const gpaProgressRatio = maxScaleVal > 0 ? Math.min(1, Math.max(0, displayGpa / maxScaleVal)) : 0;
  const ringDashOffset = GPA_RING_CIRC * (1 - gpaProgressRatio);

  const scaleTableRows = useMemo(
    () =>
      scale === '10.0'
        ? [
            { label: '90–100%', letter: 'O', points: '10.0' },
            { label: '80–89%', letter: 'A+', points: '9.0' },
            { label: '70–79%', letter: 'A', points: '8.0' },
            { label: '60–69%', letter: 'B+', points: '7.0' },
            { label: '50–59%', letter: 'B', points: '6.0' },
            { label: '45–49%', letter: 'C', points: '5.0' },
            { label: '40–44%', letter: 'P', points: '4.0' },
            { label: '< 40%', letter: 'F', points: '0.0' },
          ]
        : [
            { label: '93–100%', letter: 'A', points: '4.0' },
            { label: '90–92%', letter: 'A-', points: '3.7' },
            { label: '87–89%', letter: 'B+', points: '3.3' },
            { label: '83–86%', letter: 'B', points: '3.0' },
            { label: '80–82%', letter: 'B-', points: '2.7' },
            { label: '73–79%', letter: 'C/C+', points: '2.0–2.3' },
            { label: '60–72%', letter: 'D/C-', points: '0.7–1.7' },
            { label: '< 60%', letter: 'F', points: '0.0' },
          ],
    [scale]
  );

  const whatIfAnalysis = useMemo(() => {
    const desired = Math.min(maxScaleVal, Math.max(0, Number(targetGpaInput) || 0));
    const remCr = Math.max(0.5, Number(remainingCreditsInput) || 0);
    const currentQuality = summary.cumulativeGpa * summary.totalCredits;
    const requiredQuality = desired * (summary.totalCredits + remCr) - currentQuality;
    const neededGpa = requiredQuality / remCr;
    return {
      desired,
      remCr,
      neededGpa: Number(neededGpa.toFixed(2)),
      achievable: neededGpa <= maxScaleVal,
    };
  }, [maxScaleVal, targetGpaInput, remainingCreditsInput, summary.cumulativeGpa, summary.totalCredits]);

  const openAddCourseModal = () => {
    setEditingCourse(null);
    const nextSem =
      selectedSemester !== 'all'
        ? selectedSemester
        : summary.semesters[summary.semesters.length - 1]?.semester ?? 1;
    setCourseSemester(String(nextSem));
    setCourseCode('');
    setCourseTitle('');
    setCourseCredits('4');
    setCourseFallbackPct('85');
    setShowCourseModal(true);
  };

  const openEditCourseModal = (course: CourseGrade) => {
    setEditingCourse(course);
    setCourseSemester(String(course.semester));
    setCourseCode(course.courseCode);
    setCourseTitle(course.title);
    setCourseCredits(String(course.credits));
    setCourseFallbackPct(String(course.fallbackPct));
    setShowCourseModal(true);
  };

  const handleSaveCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim() || !courseCode.trim() || submitting) return;
    setSubmitting(true);
    try {
      const parsedSemester = Number(courseSemester);
      const parsedCredits = Number(courseCredits);
      const parsedFallback = Number(courseFallbackPct);
      const payload = {
        semester:
          courseSemester.trim() !== '' && Number.isFinite(parsedSemester) && parsedSemester >= 1
            ? parsedSemester
            : 1,
        courseCode: courseCode.trim().toUpperCase(),
        title: courseTitle.trim(),
        credits:
          courseCredits.trim() !== '' && Number.isFinite(parsedCredits) && parsedCredits >= 0.5
            ? parsedCredits
            : 3,
        fallbackPct:
          courseFallbackPct.trim() !== '' && Number.isFinite(parsedFallback)
            ? Math.min(100, Math.max(0, parsedFallback))
            : 80,
      };
      if (editingCourse) {
        await onUpdateCourse(editingCourse.id, payload);
      } else {
        await onCreateCourse(payload);
      }
      setShowCourseModal(false);
      setEditingCourse(null);
    } finally {
      setSubmitting(false);
    }
  };

  const openLogAssessmentForm = (courseId: string) => {
    if (activeLogCourseId === courseId) {
      setActiveLogCourseId(null);
      return;
    }
    setActiveLogCourseId(courseId);
    setAssessTitle('');
    setAssessCategory('exam');
    setAssessEarned('');
    setAssessMax('100');
    setAssessWeight('25');
    setAssessDate(today);
    setExpandedCourses((prev) => ({ ...prev, [courseId]: true }));
  };

  const handleSaveAssessment = async (e: React.FormEvent, courseId: string) => {
    e.preventDefault();
    const earned = Number(assessEarned);
    const max = Number(assessMax);
    const weight = Number(assessWeight);
    if (!assessTitle.trim() || Number.isNaN(earned) || Number.isNaN(max) || max <= 0 || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onCreateAssessment({
        courseId,
        title: assessTitle.trim(),
        category: assessCategory,
        scoreEarned: Math.max(0, earned),
        scoreMax: Math.max(1, max),
        weightPct: Math.min(100, Math.max(1, Number.isNaN(weight) ? 20 : weight)),
        date: assessDate || today,
      });
      setActiveLogCourseId(null);
      setAssessTitle('');
      setAssessEarned('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* TOP HERO SUMMARY + SEMESTER BREAKDOWN */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* GPA Command Card (8 cols) */}
        <div className="bento-card p-6 lg:col-span-8 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Academic Performance
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                Grade &amp; GPA Tracker
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Log weighted exams, assignments, and credit hours for {profile.displayName}.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Scale Switcher */}
              <div
                role="group"
                aria-label="GPA grading scale"
                className="flex items-center p-1 rounded-xl subtle-surface"
              >
                {(['4.0', '10.0'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setScale(s);
                      setTargetGpaInput(s === '10.0' ? '9.0' : '3.8');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono-num transition cursor-pointer ${
                      scale === s
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {s} Scale
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openAddCourseModal}
                className="glow-pill text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Course</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Circular SVG GPA Ring */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r={GPA_RING_R}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth="10"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={GPA_RING_R}
                  fill="none"
                  stroke="url(#gpaRingGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={GPA_RING_CIRC}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-700"
                />
                <defs>
                  <linearGradient id="gpaRingGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#818CF8" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold font-mono-num tracking-tight">
                  {displayGpa.toFixed(2)}
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)] font-mono-num">
                  / {maxScaleVal.toFixed(1)} {selectedSemester === 'all' ? 'CGPA' : `S${selectedSemester}`}
                </span>
              </div>
            </div>

            {/* 4 Key Metrics Grid */}
            <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="subtle-surface p-3.5 rounded-2xl">
                <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Cumulative GPA
                </p>
                <p className="text-xl font-extrabold font-mono-num mt-1 text-sky-600 dark:text-sky-400">
                  {summary.cumulativeGpa.toFixed(2)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono-num mt-0.5">
                  All semesters
                </p>
              </div>

              <div className="subtle-surface p-3.5 rounded-2xl">
                <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  {selectedSemester === 'all' ? 'Term GPA' : `Sem ${selectedSemester} GPA`}
                </p>
                <p className="text-xl font-extrabold font-mono-num mt-1 text-indigo-600 dark:text-indigo-400">
                  {summary.semesterGpa.toFixed(2)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono-num mt-0.5">
                  {summary.semesterCredits} cr active
                </p>
              </div>

              <div className="subtle-surface p-3.5 rounded-2xl">
                <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Total Credits
                </p>
                <p className="text-xl font-extrabold font-mono-num mt-1">
                  {summary.totalCredits}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono-num mt-0.5">
                  {courses.length} {courses.length === 1 ? 'course' : 'courses'}
                </p>
              </div>

              <div className="subtle-surface p-3.5 rounded-2xl">
                <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Weighted Avg
                </p>
                <p className="text-xl font-extrabold font-mono-num mt-1 text-emerald-600 dark:text-emerald-400">
                  {summary.avgPct.toFixed(1)}%
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono-num mt-0.5">
                  {assessments.length} logged
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Semester Breakdown Card (4 cols) */}
        <div className="bento-card p-6 lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h3 className="font-bold text-sm">Semester Progression</h3>
              </div>
              {selectedSemester !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedSemester('all')}
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  Show All
                </button>
              )}
            </div>

            {summary.semesters.length === 0 ? (
              <div className="subtle-surface p-4 rounded-2xl text-center">
                <Calculator className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2" />
                <p className="text-xs text-[var(--text-muted)]">
                  Add courses to compare semester GPA trends side by side.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {summary.semesters.map((sem) => {
                  const pctBar = Math.min(100, Math.round((sem.gpa / maxScaleVal) * 100));
                  const isActive = selectedSemester === sem.semester;
                  return (
                    <button
                      key={sem.semester}
                      type="button"
                      onClick={() =>
                        setSelectedSemester(isActive ? 'all' : sem.semester)
                      }
                      className={`w-full text-left p-3 rounded-2xl transition cursor-pointer border ${
                        isActive
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-primary)]/40'
                          : 'subtle-surface border-transparent hover:border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-bold">
                          Semester {sem.semester}{' '}
                          <span className="text-[var(--text-muted)] font-normal">
                            · {sem.courseCount} courses · {sem.credits} cr
                          </span>
                        </span>
                        <span className="font-mono-num font-extrabold text-sky-600 dark:text-sky-400">
                          {sem.gpa.toFixed(2)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--ring-track)] overflow-hidden">
                        <div
                          className="h-full glow-pill rounded-full transition-all duration-500"
                          style={{ width: `${pctBar}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onAskAiTutor(
                `My current cumulative GPA is ${summary.cumulativeGpa.toFixed(2)}/${maxScaleVal.toFixed(1)} across ${summary.totalCredits} credits (${summary.avgPct.toFixed(1)}% weighted average). Help me plan a study strategy to raise my lowest weighted courses.`
              )
            }
            className="mt-4 w-full subtle-surface hover:bg-[var(--accent-soft)] text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Analyze GPA Boost Plan with AI</span>
          </button>
        </div>
      </section>

      {/* SEMESTER FILTER TABS */}
      {courses.length > 0 && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedSemester('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                selectedSemester === 'all'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                  : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              All Semesters ({courses.length})
            </button>
            {summary.semesters.map((sem) => (
              <button
                key={sem.semester}
                type="button"
                onClick={() => setSelectedSemester(sem.semester)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold font-mono-num transition whitespace-nowrap cursor-pointer ${
                  selectedSemester === sem.semester
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/35'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                Sem {sem.semester} ({sem.courseCount})
              </button>
            ))}
          </div>

          <p className="text-xs text-[var(--text-muted)] font-mono-num">
            Showing {filteredCourses.length} of {courses.length} courses
          </p>
        </div>
      )}

      {/* EMPTY STATE OR MULTI-COLUMN COURSE WORKSPACE + GPA SIDEBAR COLUMN */}
      {courses.length === 0 ? (
        <div className="bento-card p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl glow-pill text-white flex items-center justify-center mx-auto">
            <Award className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-lg font-extrabold">Track Every Exam, Assignment &amp; Credit</h3>
            <p className="text-sm text-[var(--text-muted)]">
              Add your semester courses and log weighted exams or assignments to automatically compute
              your course grades, semester GPA, and cumulative GPA.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
            <button
              type="button"
              onClick={openAddCourseModal}
              className="glow-pill text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Course</span>
            </button>
            <button
              type="button"
              onClick={() => void onSeedSamples()}
              className="subtle-surface px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-[var(--accent-soft)] transition cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Load Sample Semesters</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT MAIN COLUMNS (8 cols): Course Cards + Multi-Column Gradebook Ledger */}
          <div className="xl:col-span-8 space-y-5 min-w-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCourses.map((course) => {
                const courseAssessments = assessmentsByCourse.get(course.id) ?? [];
                const { pct, gradedWeightPct, usingFallback } = computeCoursePercentage(
                  course,
                  courseAssessments
                );
                const gradeInfo = percentageToGradeInfo(pct, scale);
                const isLogging = activeLogCourseId === course.id;
                const isExpanded = expandedCourses[course.id] ?? true;

                return (
                  <article key={course.id} className="bento-card p-5 space-y-4 flex flex-col justify-between">
                    {/* Course Header */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider font-mono-num flex-wrap">
                            <span className="text-sky-600 dark:text-sky-400">Sem {course.semester}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-indigo-600 dark:text-indigo-400">{course.courseCode}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-muted)]">{course.credits} Cr</span>
                          </div>
                          <h3 className="text-base font-extrabold tracking-tight mt-1 truncate">
                            {course.title}
                          </h3>
                        </div>

                        {/* Score, Letter Grade & GPA Readout */}
                        <div className="text-right shrink-0">
                          <div className="flex items-baseline justify-end gap-2">
                            <span className="text-xl font-extrabold font-mono-num">
                              {pct.toFixed(1)}%
                            </span>
                            <span className="text-base font-extrabold font-mono-num text-sky-600 dark:text-sky-400">
                              {gradeInfo.letter}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-bold">
                            GPA {gradeInfo.points.toFixed(2)} / {gradeInfo.maxPoints.toFixed(1)}
                          </p>
                        </div>
                      </div>

                      {/* Course Progress Bar */}
                      <div>
                        <div className="w-full h-2 rounded-full bg-[var(--ring-track)] overflow-hidden">
                          <div
                            className="h-full glow-pill rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-1.5 gap-2">
                          <span className="truncate">
                            {usingFallback
                              ? `Baseline (${course.fallbackPct}%)`
                              : `${gradedWeightPct}% wt · ${courseAssessments.length} items`}
                          </span>
                          <span className="font-mono-num font-semibold shrink-0">
                            {(course.credits * gradeInfo.points).toFixed(1)} q-pts
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Course Action Strip */}
                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openLogAssessmentForm(course.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            isLogging
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'glow-pill text-white hover:opacity-95'
                          }`}
                        >
                          {isLogging ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{isLogging ? 'Cancel' : 'Log Score'}</span>
                        </button>

                        {courseAssessments.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCourses((prev) => ({
                                ...prev,
                                [course.id]: !isExpanded,
                              }))
                            }
                            className="subtle-surface px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                          >
                            <span>Scores ({courseAssessments.length})</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onAskAiTutor(
                              `In ${course.courseCode} (${course.title}, Semester ${course.semester}), my current grade is ${pct.toFixed(1)}% (${gradeInfo.letter}). What high-impact study tactics or exam prep should I prioritize next?`
                            )
                          }
                          title="Ask AI Tutor about this course"
                          className="subtle-surface p-2 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-[var(--accent-soft)] transition cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCourseModal(course)}
                          title="Edit course details"
                          className="subtle-surface p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onDeleteCourse(
                              course.id,
                              courseAssessments.map((a) => a.id)
                            )
                          }
                          title="Delete course and its logged scores"
                          className="subtle-surface p-2 rounded-xl text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Log Exam / Assignment Form */}
                    {isLogging && (
                      <form
                        onSubmit={(e) => void handleSaveAssessment(e, course.id)}
                        className="subtle-surface p-4 rounded-2xl space-y-3 border border-[var(--accent-primary)]/30"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            required
                            maxLength={120}
                            placeholder="Title (e.g. Midterm Exam)"
                            value={assessTitle}
                            onChange={(e) => setAssessTitle(e.target.value)}
                            className="sm:col-span-2 bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs font-medium outline-none focus:border-sky-400"
                          />
                          <select
                            value={assessCategory}
                            onChange={(e) => setAssessCategory(e.target.value as AssessmentCategory)}
                            className="bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-sky-400"
                          >
                            <option value="exam">Exam</option>
                            <option value="assignment">Assignment</option>
                            <option value="quiz">Quiz</option>
                            <option value="lab">Lab</option>
                            <option value="project">Project</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <label className="block">
                            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                              Earned
                            </span>
                            <input
                              type="number"
                              required
                              min={0}
                              max={10000}
                              step="0.5"
                              placeholder="85"
                              value={assessEarned}
                              onChange={(e) => setAssessEarned(e.target.value)}
                              className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                              Max Score
                            </span>
                            <input
                              type="number"
                              required
                              min={1}
                              max={10000}
                              step="0.5"
                              value={assessMax}
                              onChange={(e) => setAssessMax(e.target.value)}
                              className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                              Weight %
                            </span>
                            <input
                              type="number"
                              required
                              min={1}
                              max={100}
                              step="1"
                              value={assessWeight}
                              onChange={(e) => setAssessWeight(e.target.value)}
                              className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                              Date
                            </span>
                            <input
                              type="date"
                              required
                              value={assessDate}
                              onChange={(e) => setAssessDate(e.target.value)}
                              className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                            />
                          </label>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={submitting}
                            className="glow-pill text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {submitting ? 'Saving...' : 'Save Score (+15 XP)'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Logged Assessments List */}
                    {isExpanded && courseAssessments.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {courseAssessments.map((item) => {
                          const itemPct =
                            item.scoreMax > 0
                              ? Math.min(100, (item.scoreEarned / item.scoreMax) * 100)
                              : 0;
                          return (
                            <div
                              key={item.id}
                              className="subtle-surface px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                                  <span className={CATEGORY_COLORS[item.category]}>
                                    {CATEGORY_LABELS[item.category]}
                                  </span>
                                  <span className="text-[var(--text-muted)] font-mono-num">
                                    · {item.date}
                                  </span>
                                  <span className="text-[var(--text-muted)] font-mono-num">
                                    · wt {item.weightPct}%
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold truncate mt-0.5">
                                  {item.title}
                                </p>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-right font-mono-num">
                                  <p className="text-xs font-bold">
                                    {item.scoreEarned} / {item.scoreMax}
                                  </p>
                                  <p className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold">
                                    {itemPct.toFixed(1)}%
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteAssessment(item.id)}
                                  title="Remove score"
                                  className="text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* MULTI-COLUMN TRANSCRIPT & GRADEBOOK TABLE */}
            <div className="bento-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base tracking-tight">
                    Course Transcript &amp; GPA Ledger
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Detailed breakdown across exams, coursework, credits, and GPA points
                  </p>
                </div>
                <span className="text-xs font-mono-num font-bold text-sky-600 dark:text-sky-400">
                  {scale} Scale · {filteredCourses.length} courses
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3">Sem</th>
                      <th className="py-2.5 px-3">Course</th>
                      <th className="py-2.5 px-3 text-right">Credits</th>
                      <th className="py-2.5 px-3 text-right">Exams</th>
                      <th className="py-2.5 px-3 text-right">Coursework</th>
                      <th className="py-2.5 px-3 text-right">Graded Wt</th>
                      <th className="py-2.5 px-3 text-right">Score %</th>
                      <th className="py-2.5 px-3 text-center">Grade</th>
                      <th className="py-2.5 px-3 text-right text-sky-600 dark:text-sky-400">GPA</th>
                      <th className="py-2.5 pl-3 text-right">Q-Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/60 text-xs">
                    {filteredCourses.map((course) => {
                      const courseAssessments = assessmentsByCourse.get(course.id) ?? [];
                      const { pct, gradedWeightPct } = computeCoursePercentage(
                        course,
                        courseAssessments
                      );
                      const gradeInfo = percentageToGradeInfo(pct, scale);
                      const exams = courseAssessments.filter((a) => a.category === 'exam');
                      const coursework = courseAssessments.filter((a) => a.category !== 'exam');

                      const avgListPct = (items: GradeAssessment[]) => {
                        if (items.length === 0) return null;
                        const totalW = items.reduce((s, i) => s + i.weightPct, 0);
                        if (totalW <= 0) return null;
                        const wSum = items.reduce(
                          (s, i) => s + (i.scoreEarned / Math.max(1, i.scoreMax)) * 100 * i.weightPct,
                          0
                        );
                        return wSum / totalW;
                      };

                      const examAvg = avgListPct(exams);
                      const cwAvg = avgListPct(coursework);

                      return (
                        <tr
                          key={course.id}
                          className="hover:bg-[var(--bg-subtle)]/50 transition"
                        >
                          <td className="py-3 pr-3 font-mono-num font-bold text-[var(--text-muted)]">
                            S{course.semester}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-[var(--text-main)] truncate max-w-[200px]">
                              {course.title}
                            </div>
                            <div className="text-[10px] font-mono-num text-indigo-600 dark:text-indigo-400">
                              {course.courseCode}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num">
                            {course.credits.toFixed(1)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[var(--text-muted)]">
                            {examAvg !== null ? `${examAvg.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[var(--text-muted)]">
                            {cwAvg !== null ? `${cwAvg.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-[var(--text-muted)]">
                            {gradedWeightPct}%
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num font-bold">
                            {pct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-3 text-center font-mono-num font-extrabold text-indigo-600 dark:text-indigo-400">
                            {gradeInfo.letter}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num font-extrabold text-sky-600 dark:text-sky-400">
                            {gradeInfo.points.toFixed(2)}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono-num font-semibold">
                            {(course.credits * gradeInfo.points).toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[var(--border-subtle)] text-xs font-extrabold font-mono-num">
                      <td colSpan={2} className="py-3 pr-3 font-sans">
                        {selectedSemester === 'all'
                          ? 'Cumulative Totals'
                          : `Semester ${selectedSemester} Totals`}
                      </td>
                      <td className="py-3 px-3 text-right">{summary.semesterCredits.toFixed(1)}</td>
                      <td colSpan={3} className="py-3 px-3 text-right text-[var(--text-muted)] font-sans font-normal">
                        Weighted Avg
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400">
                        {summary.avgPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 text-center text-indigo-600 dark:text-indigo-400">
                        {percentageToGradeInfo(summary.avgPct, scale).letter}
                      </td>
                      <td className="py-3 px-3 text-right text-sky-600 dark:text-sky-400">
                        {displayGpa.toFixed(2)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {(displayGpa * summary.semesterCredits).toFixed(1)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* RIGHT GPA SIDEBAR COLUMN (4 cols — beside the course contents below) */}
          <aside className="xl:col-span-4 space-y-5 xl:sticky xl:top-6">
            {/* Course GPA Contribution Column */}
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <h3 className="font-bold text-sm">Course GPA Column</h3>
                </div>
                <span className="text-xs font-mono-num font-extrabold text-sky-600 dark:text-sky-400">
                  {displayGpa.toFixed(2)} / {maxScaleVal.toFixed(1)}
                </span>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredCourses.map((course) => {
                  const courseAssessments = assessmentsByCourse.get(course.id) ?? [];
                  const { pct } = computeCoursePercentage(course, courseAssessments);
                  const gradeInfo = percentageToGradeInfo(pct, scale);
                  const barWidth = Math.min(100, Math.round((gradeInfo.points / maxScaleVal) * 100));
                  return (
                    <div key={course.id} className="subtle-surface p-3 rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                            {course.courseCode}
                          </span>
                          <span className="text-[var(--text-muted)]"> · {course.credits} cr</span>
                        </div>
                        <div className="font-mono-num font-extrabold shrink-0 flex items-center gap-2">
                          <span className="text-[var(--text-muted)]">{gradeInfo.letter}</span>
                          <span className="text-sky-600 dark:text-sky-400">{gradeInfo.points.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--ring-track)] overflow-hidden">
                        <div
                          className="h-full glow-pill rounded-full transition-all duration-500"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Target GPA What-If Calculator */}
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-sm">Target GPA Planner</h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                    Goal CGPA
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={maxScaleVal}
                    step="0.05"
                    value={targetGpaInput}
                    onChange={(e) => setTargetGpaInput(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
                    Next Credits
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step="1"
                    value={remainingCreditsInput}
                    onChange={(e) => setRemainingCreditsInput(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1.5 text-xs font-mono-num outline-none focus:border-sky-400"
                  />
                </label>
              </div>
              <div className="subtle-surface p-3 rounded-xl flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">Required Avg GPA</span>
                <span
                  className={`text-base font-extrabold font-mono-num ${
                    whatIfAnalysis.achievable ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {Math.max(0, whatIfAnalysis.neededGpa).toFixed(2)} / {maxScaleVal.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Grading Scale Legend Column */}
            <div className="bento-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm">{scale} Grading Scale</h3>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  % → Grade → GPA
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs font-mono-num">
                {scaleTableRows.map((row) => (
                  <div
                    key={row.letter}
                    className="subtle-surface px-2.5 py-1.5 rounded-lg flex items-center justify-between"
                  >
                    <span className="text-[var(--text-muted)] text-[11px]">{row.label}</span>
                    <span className="font-bold text-sky-600 dark:text-sky-400">
                      {row.letter} · {row.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ADD / EDIT COURSE MODAL */}
      {showCourseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingCourse ? 'Edit course' : 'Add new course'}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bento-card w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="text-lg font-extrabold">
                  {editingCourse ? 'Edit Course' : 'Add Course'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCourseModal(false)}
                className="subtle-surface p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveCourseSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                    Semester #
                  </span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={40}
                    value={courseSemester}
                    onChange={(e) => setCourseSemester(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm font-mono-num outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                    Course Code
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    placeholder="e.g. PHY-101"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm font-mono-num uppercase outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                  Course Title
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g. Electromagnetism & Optics"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm outline-none focus:border-sky-400"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                    Credit Hours
                  </span>
                  <input
                    type="number"
                    required
                    min={0.5}
                    max={12}
                    step="0.5"
                    value={courseCredits}
                    onChange={(e) => setCourseCredits(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm font-mono-num outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[var(--text-muted)] block mb-1.5">
                    Baseline Target %
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100}
                    step="0.5"
                    value={courseFallbackPct}
                    onChange={(e) => setCourseFallbackPct(e.target.value)}
                    className="w-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm font-mono-num outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCourseModal(false)}
                  className="subtle-surface px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="glow-pill text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingCourse
                      ? 'Save Changes'
                      : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
