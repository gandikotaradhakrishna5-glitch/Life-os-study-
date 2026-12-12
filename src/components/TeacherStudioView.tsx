import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Edit3,
  Flame,
  GraduationCap,
  Library,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Presentation,
  Radio,
  Save,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { BOARD_SYLLABUS } from '../data/boardSyllabus';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import { generateTeacherLessonDraft } from '../services/aiProxy';
import {
  getTodayIsoDate,
  type AcademicStream,
  type ClassLevel,
  type Classroom,
  type ClassroomMember,
  type LessonStep,
  type PriorityLevel,
  type TeacherLesson,
  type TeacherTabId,
  type UserProfile,
} from '../types';
import { PWAInstallBanner } from './PWAInstallBanner';

interface TeacherStudioViewProps {
  profile: UserProfile;
  activeTab: TeacherTabId;
  onSelectTab: (tab: TeacherTabId) => void;
  classrooms: Classroom[];
  members: ClassroomMember[];
  lessons: TeacherLesson[];
  onCreateClassroom: (input: {
    className: string;
    subject: string;
    classLevel: ClassLevel;
    stream: AcademicStream | 'ALL';
    stateName: string;
    board: string;
  }) => Promise<Classroom>;
  onDeleteClassroom: (classroomId: string) => Promise<void>;
  onSaveLesson: (
    input: {
      classroomId: string;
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
    },
    existingLessonId?: string
  ) => Promise<string>;
  onToggleLessonLive: (lessonId: string, isLiveBoard: boolean) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onAssignHomework: (
    classroom: Classroom,
    memberUids: string[],
    homework: { title: string; subject: string; priority: PriorityLevel; dueDate: string }
  ) => Promise<number>;
  onOpenStudyVault: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CLASS_LEVELS: ClassLevel[] = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
];

const INITIAL_STEPS: LessonStep[] = [
  {
    title: '1. Core Concept & Real-Life Analogy',
    body: '',
  },
  {
    title: '2. Governing Formula & Derivation',
    body: '',
  },
];

export function TeacherStudioView({
  profile,
  activeTab,
  onSelectTab,
  classrooms,
  members,
  lessons,
  onCreateClassroom,
  onDeleteClassroom,
  onSaveLesson,
  onToggleLessonLive,
  onDeleteLesson,
  onAssignHomework,
  onOpenStudyVault,
  onNotify,
}: TeacherStudioViewProps) {
  // --- Tab 1: Classes & Roster state ---
  const [newClassName, setNewClassName] = useState('');
  const [newSubject, setNewSubject] = useState(profile.subjects[0] || 'Physics');
  const [newClassLevel, setNewClassLevel] = useState<ClassLevel>(profile.classLevel || '11');
  const [newStream, setNewStream] = useState<AcademicStream | 'ALL'>(profile.stream || 'MPC');
  const [creatingClass, setCreatingClass] = useState(false);
  const [selectedRosterClassId, setSelectedRosterClassId] = useState<string>('all');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // --- Tab 2: Lesson Builder state ---
  const [editingLessonId, setEditingLessonId] = useState<string | undefined>(undefined);
  const [builderClassroomId, setBuilderClassroomId] = useState<string>(classrooms[0]?.id ?? '');
  const [builderSubject, setBuilderSubject] = useState<string>(profile.subjects[0] || 'Physics');
  const [builderClassLevel, setBuilderClassLevel] = useState<ClassLevel>(profile.classLevel || '11');
  const [builderChapter, setBuilderChapter] = useState('Rotational Motion & Moment of Inertia');
  const [builderTitle, setBuilderTitle] = useState('');
  const [coreSteps, setCoreSteps] = useState<LessonStep[]>(INITIAL_STEPS);
  const [workedExamples, setWorkedExamples] = useState('');
  const [examBlueprintTips, setExamBlueprintTips] = useState('');
  const [homeworkSummary, setHomeworkSummary] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);

  // --- Tab 3: Live Chalkboard / Present Mode state ---
  const [presentLessonId, setPresentLessonId] = useState<string>(lessons[0]?.id ?? '');
  const [isFullscreenBoard, setIsFullscreenBoard] = useState(false);
  const [chalkboardDark, setChalkboardDark] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);

  // --- Tab 4: Assign & Review state ---
  const [hwClassroomId, setHwClassroomId] = useState<string>(classrooms[0]?.id ?? '');
  const [hwTitle, setHwTitle] = useState('');
  const [hwSubject, setHwSubject] = useState(profile.subjects[0] || 'Physics');
  const [hwPriority, setHwPriority] = useState<PriorityLevel>('high');
  const [hwDueDate, setHwDueDate] = useState(getTodayIsoDate());
  const [pushingHw, setPushingHw] = useState(false);

  useEffect(() => {
    if (!builderClassroomId && classrooms[0]) {
      setBuilderClassroomId(classrooms[0].id);
    }
    if (!hwClassroomId && classrooms[0]) {
      setHwClassroomId(classrooms[0].id);
      setHwSubject(classrooms[0].subject);
    }
  }, [classrooms, builderClassroomId, hwClassroomId]);

  useEffect(() => {
    if (!presentLessonId && lessons[0]) {
      setPresentLessonId(lessons[0].id);
    }
  }, [lessons, presentLessonId]);

  const chapterSuggestions = useMemo(() => {
    const jeeChapters = JEE_SYLLABUS.filter(
      (c) =>
        c.classLevel === builderClassLevel &&
        c.subject.toLowerCase().includes(builderSubject.toLowerCase().slice(0, 4))
    ).map((c) => c.chapterName);

    const boardChapters = BOARD_SYLLABUS.filter(
      (b) =>
        b.classLevel === builderClassLevel &&
        b.subject.toLowerCase().includes(builderSubject.toLowerCase().slice(0, 4))
    ).map((b) => b.chapterName);

    return Array.from(new Set([...jeeChapters, ...boardChapters])).slice(0, 40);
  }, [builderClassLevel, builderSubject]);

  const membersByClass = useMemo(() => {
    const map = new Map<string, ClassroomMember[]>();
    for (const m of members) {
      const list = map.get(m.classroomId) ?? [];
      list.push(m);
      map.set(m.classroomId, list);
    }
    return map;
  }, [members]);

  const visibleRoster = useMemo(() => {
    if (selectedRosterClassId === 'all') return members;
    return members.filter((m) => m.classroomId === selectedRosterClassId);
  }, [members, selectedRosterClassId]);

  const weakChapterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of members) {
      if (selectedRosterClassId !== 'all' && m.classroomId !== selectedRosterClassId) {
        continue;
      }
      for (const ch of m.weakChapters || []) {
        counts.set(ch, (counts.get(ch) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([chapter, studentCount]) => ({ chapter, studentCount }))
      .sort((a, b) => b.studentCount - a.studentCount);
  }, [members, selectedRosterClassId]);

  const activePresentLesson = useMemo(
    () => lessons.find((l) => l.id === presentLessonId) ?? lessons[0] ?? null,
    [lessons, presentLessonId]
  );

  const handleCopyCode = async (classId: string, code: string) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCodeId(classId);
      window.setTimeout(() => setCopiedCodeId(null), 1800);
      onNotify(`Invite code ${code} copied!`);
    } catch {
      // ignore restricted clipboard
    }
  };

  const handleCreateClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setCreatingClass(true);
    try {
      const created = await onCreateClassroom({
        className: newClassName.trim(),
        subject: newSubject.trim() || 'Physics',
        classLevel: newClassLevel,
        stream: newStream,
        stateName: profile.stateName || 'Telangana',
        board: profile.board || 'TG_IPE',
      });
      setNewClassName('');
      setBuilderClassroomId(created.id);
      setHwClassroomId(created.id);
      onNotify(`Classroom "${created.className}" created! Code: ${created.joinCode}`);
    } finally {
      setCreatingClass(false);
    }
  };

  const handleLoadLessonForEdit = (lesson: TeacherLesson) => {
    setEditingLessonId(lesson.id);
    setBuilderClassroomId(lesson.classroomId);
    setBuilderSubject(lesson.subject);
    setBuilderClassLevel(lesson.classLevel);
    setBuilderChapter(lesson.chapterName);
    setBuilderTitle(lesson.title);
    setCoreSteps(lesson.coreSteps.length > 0 ? lesson.coreSteps : INITIAL_STEPS);
    setWorkedExamples(lesson.workedExamples);
    setExamBlueprintTips(lesson.examBlueprintTips);
    setHomeworkSummary(lesson.homeworkSummary);
    setPublishNow(lesson.published);
    onSelectTab('builder');
  };

  const handleResetBuilder = () => {
    setEditingLessonId(undefined);
    setBuilderTitle('');
    setCoreSteps(INITIAL_STEPS);
    setWorkedExamples('');
    setExamBlueprintTips('');
    setHomeworkSummary('');
    setPublishNow(true);
  };

  const handleAiTeachingAssistant = async () => {
    setAiDrafting(true);
    try {
      const draft = await generateTeacherLessonDraft({
        subject: builderSubject,
        classLevel: builderClassLevel,
        chapterName: builderChapter,
        board: profile.board || 'TG_IPE',
      });
      setBuilderTitle(draft.title);
      setCoreSteps(draft.coreSteps);
      setWorkedExamples(draft.workedExamples);
      setExamBlueprintTips(draft.examBlueprintTips);
      setHomeworkSummary(draft.homeworkSummary);
      onNotify(`Lesson drafted via ${draft.activeModel}`);
    } finally {
      setAiDrafting(false);
    }
  };

  const handleSaveLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderClassroomId) {
      onNotify('Create a classroom first in the Classes tab before saving a lesson.', true);
      onSelectTab('classes');
      return;
    }
    setSavingLesson(true);
    try {
      const existingLesson = lessons.find((l) => l.id === editingLessonId);
      const savedId = await onSaveLesson(
        {
          classroomId: builderClassroomId,
          subject: builderSubject,
          classLevel: builderClassLevel,
          chapterName: builderChapter,
          title: builderTitle.trim() || `${builderChapter} — Teaching Deck`,
          coreSteps,
          workedExamples,
          examBlueprintTips,
          homeworkSummary,
          isLiveBoard: existingLesson?.isLiveBoard ?? false,
          published: publishNow,
        },
        editingLessonId
      );
      setEditingLessonId(savedId);
      setPresentLessonId(savedId);
      onNotify(publishNow ? 'Lesson published to your classroom!' : 'Lesson draft saved.');
    } finally {
      setSavingLesson(false);
    }
  };

  const handlePushHomeworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = classrooms.find((c) => c.id === hwClassroomId);
    if (!targetClass) {
      onNotify('Select a classroom first.', true);
      return;
    }
    const classMembers = membersByClass.get(targetClass.id) ?? [];
    if (classMembers.length === 0) {
      onNotify('No students enrolled in this classroom yet. Share your Join Code first!', true);
      return;
    }
    if (!hwTitle.trim()) return;

    setPushingHw(true);
    try {
      const count = await onAssignHomework(
        targetClass,
        classMembers.map((m) => m.studentId),
        {
          title: hwTitle.trim(),
          subject: hwSubject.trim() || targetClass.subject,
          priority: hwPriority,
          dueDate: hwDueDate,
        }
      );
      setHwTitle('');
      onNotify(`Homework pushed to ${count} student(s) in ${targetClass.className}!`);
    } finally {
      setPushingHw(false);
    }
  };

  // Presentation slides computed from active lesson
  const presentationSlides = useMemo(() => {
    if (!activePresentLesson) return [];
    const slides: Array<{ badge: string; heading: string; content: string; highlight?: boolean }> =
      activePresentLesson.coreSteps.map((s, idx) => ({
        badge: `Concept Step ${idx + 1} of ${activePresentLesson.coreSteps.length}`,
        heading: s.title,
        content: s.body,
      }));

    if (activePresentLesson.workedExamples) {
      slides.push({
        badge: 'Worked Examples & Derivations',
        heading: 'Step-by-Step Board Solution',
        content: activePresentLesson.workedExamples,
        highlight: true,
      });
    }
    if (activePresentLesson.examBlueprintTips) {
      slides.push({
        badge: 'Exam Blueprint & Traps',
        heading: '8M / 4M / 2M Scoring Tips',
        content: activePresentLesson.examBlueprintTips,
      });
    }
    if (activePresentLesson.homeworkSummary) {
      slides.push({
        badge: 'Class Practice Assignment',
        heading: 'Homework & Follow-up',
        content: activePresentLesson.homeworkSummary,
      });
    }
    return slides;
  }, [activePresentLesson]);

  const safeSlideIdx = Math.min(slideIdx, Math.max(0, presentationSlides.length - 1));
  const currentSlide = presentationSlides[safeSlideIdx] ?? null;

  return (
    <section className="space-y-6">
      {/* Teacher Studio Top Hero & Tab Pills */}
      <div className="bento-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Teacher Studio
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                {classrooms.length} classroom{classrooms.length === 1 ? '' : 's'} ·{' '}
                {members.length} enrolled student{members.length === 1 ? '' : 's'} ·{' '}
                {lessons.length} lesson deck{lessons.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenStudyVault}
              className="subtle-surface px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:text-[#6344F5]"
            >
              <Library className="w-3.5 h-3.5 text-[#7C5CFA]" />
              Study Sources Vault
            </button>
          </div>
        </div>

        <div role="tablist" aria-label="Teacher Studio sections" className="flex flex-wrap gap-2">
          {(
            [
              { id: 'classes', label: 'Classes', icon: Users },
              { id: 'builder', label: 'Lesson Builder', icon: BookOpen },
              { id: 'live', label: 'Live Chalkboard', icon: Presentation },
              { id: 'assign', label: 'Assign & Review', icon: ClipboardCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#7C5CFA] text-white shadow-[0_6px_14px_-4px_rgba(124,92,250,0.45)]'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CLASSES & ROSTER */}
      {activeTab === 'classes' && (
        <div className="space-y-6">
          <PWAInstallBanner />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Create Classroom Card */}
            <div className="lg:col-span-5 bento-card p-6 space-y-4">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#7C5CFA]" />
                Create Classroom Batch
              </h3>
              <form onSubmit={handleCreateClassSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                    Classroom Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="e.g., Class 11 MPC — Batch A"
                    className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={newSubject}
                      onChange={(e) => setNewSubject(e.target.value)}
                      placeholder="Physics"
                      className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                      Class (1–12)
                    </label>
                    <select
                      value={newClassLevel}
                      onChange={(e) => setNewClassLevel(e.target.value as ClassLevel)}
                      className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    >
                      {CLASS_LEVELS.map((cls) => (
                        <option key={cls} value={cls}>
                          Class {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                      Stream
                    </label>
                    <select
                      value={newStream}
                      onChange={(e) => setNewStream(e.target.value as AcademicStream | 'ALL')}
                      className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      <option value="MPC">MPC</option>
                      <option value="BiPC">BiPC</option>
                      <option value="Commerce">Commerce</option>
                      <option value="ALL">General / All</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={creatingClass}
                      className="w-full aura-violet-banner text-white py-2.5 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {creatingClass ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      Create &amp; Get Code
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Existing Classrooms with Join Codes */}
            <div className="lg:col-span-7 space-y-4">
              {classrooms.length === 0 ? (
                <div className="bento-card p-8 text-center space-y-2">
                  <GraduationCap className="w-8 h-8 text-[#7C5CFA] mx-auto" />
                  <p className="font-bold text-sm">No classrooms yet</p>
                  <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                    Create your first classroom batch on the left to generate a 6-character Join Code for your students.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {classrooms.map((cls) => {
                    const count = (membersByClass.get(cls.id) ?? []).length;
                    return (
                      <div key={cls.id} className="bento-card p-5 space-y-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-[11px] font-bold">
                              Class {cls.classLevel} · {cls.subject}
                            </span>
                            <h4 className="font-extrabold text-sm sm:text-base mt-2 truncate">
                              {cls.className}
                            </h4>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {cls.stateName} · {cls.stream} · {count} student{count === 1 ? '' : 's'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteClassroom(cls.id)}
                            aria-label={`Delete ${cls.className}`}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="bento-pastel-lavender rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              Student Join Code
                            </p>
                            <p className="font-mono-num text-base font-extrabold text-[#6344F5] dark:text-violet-300 select-all">
                              {cls.joinCode}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(cls.id, cls.joinCode)}
                            className="px-3 py-1.5 rounded-full bg-white/90 dark:bg-zinc-900/70 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:text-[#6344F5]"
                          >
                            {copiedCodeId === cls.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Invite Code
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Live Enrolled Student Roster */}
          <div className="bento-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#7C5CFA]" />
                  Live Student Roster ({visibleRoster.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Track each enrolled student&apos;s XP, daily streak, and mastered syllabus chapters.
                </p>
              </div>
              <select
                aria-label="Filter roster by classroom"
                value={selectedRosterClassId}
                onChange={(e) => setSelectedRosterClassId(e.target.value)}
                className="life-input px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                <option value="all">All Classrooms</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} ({c.joinCode})
                  </option>
                ))}
              </select>
            </div>

            {visibleRoster.length === 0 ? (
              <div className="subtle-surface rounded-2xl p-6 text-center text-xs text-[var(--text-muted)]">
                Share a Class Join Code with your students — once they join from their &ldquo;My Classes&rdquo; card on Home, their XP, streak, and mastery progress appear live here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {visibleRoster.map((student) => (
                  <div
                    key={student.id}
                    className="subtle-surface rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#EAE4FD] dark:bg-violet-500/25 text-[#6344F5] dark:text-violet-200 font-extrabold text-xs flex items-center justify-center shrink-0">
                        {student.studentInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{student.studentName}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Class {student.classLevel} ·{' '}
                          <span className="font-mono-num font-semibold">
                            {student.masteredCount} mastered
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-xs font-extrabold text-[#6344F5] dark:text-violet-300">
                        {student.xp.toLocaleString()} XP
                      </p>
                      <p className="font-mono-num text-[11px] font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-0.5 justify-end">
                        <Flame className="w-3 h-3" />
                        {student.streakDays}d
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LESSON BUILDER */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Structured Lesson Deck Editor */}
          <form onSubmit={handleSaveLessonSubmit} className="lg:col-span-8 bento-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-glass)]">
              <div>
                <h3 className="font-extrabold text-base">
                  {editingLessonId ? 'Edit Structured Lesson Deck' : 'Build Detailed Teaching Deck'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Craft step-by-step explanations, worked derivations, board blueprint tips, and homework.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {editingLessonId && (
                  <button
                    type="button"
                    onClick={handleResetBuilder}
                    className="subtle-surface px-3 py-2 rounded-full text-xs font-bold cursor-pointer"
                  >
                    + New Deck
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiDrafting}
                  onClick={() => void handleAiTeachingAssistant()}
                  className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 disabled:opacity-60"
                >
                  {aiDrafting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Drafting Lesson...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Teaching Assistant
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Classroom, Class, Subject, Chapter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
                  Target Classroom
                </label>
                <select
                  value={builderClassroomId}
                  onChange={(e) => {
                    setBuilderClassroomId(e.target.value);
                    const cls = classrooms.find((c) => c.id === e.target.value);
                    if (cls) {
                      setBuilderSubject(cls.subject);
                      setBuilderClassLevel(cls.classLevel);
                    }
                  }}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {classrooms.length === 0 && <option value="">Create class first</option>}
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.className}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
                  Class
                </label>
                <select
                  value={builderClassLevel}
                  onChange={(e) => setBuilderClassLevel(e.target.value as ClassLevel)}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {CLASS_LEVELS.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={builderSubject}
                  onChange={(e) => setBuilderSubject(e.target.value)}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-1">
                  Quick Syllabus Pick
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setBuilderChapter(e.target.value);
                  }}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs cursor-pointer"
                >
                  <option value="">Choose chapter...</option>
                  {chapterSuggestions.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Chapter Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={builderChapter}
                  onChange={(e) => setBuilderChapter(e.target.value)}
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Lesson Deck Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={builderTitle}
                  onChange={(e) => setBuilderTitle(e.target.value)}
                  placeholder="e.g., Parallel Axis Theorem & Pure Rolling"
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            {/* Section 1: Core Concept & Visual Breakdown */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-text)]">
                  1. Core Concept &amp; Visual Breakdown Steps
                </span>
                <button
                  type="button"
                  onClick={() =>
                    coreSteps.length < 10 &&
                    setCoreSteps((prev) => [
                      ...prev,
                      { title: `${prev.length + 1}. Key Point`, body: '' },
                    ])
                  }
                  className="subtle-surface px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Step
                </button>
              </div>

              <div className="space-y-2.5">
                {coreSteps.map((step, idx) => (
                  <div key={idx} className="subtle-surface rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={step.title}
                        onChange={(e) =>
                          setCoreSteps((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                          )
                        }
                        placeholder={`Step ${idx + 1} heading`}
                        className="life-input flex-1 px-3 py-1.5 rounded-xl text-xs font-bold"
                      />
                      {coreSteps.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCoreSteps((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                          aria-label={`Remove step ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      required
                      maxLength={1200}
                      value={step.body}
                      onChange={(e) =>
                        setCoreSteps((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s))
                        )
                      }
                      placeholder="Write step explanation, analogy, or key formula..."
                      className="life-input w-full px-3 py-2 rounded-xl text-xs leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: Worked Examples / Derivations */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--accent-text)] mb-1.5">
                2. Worked Examples / Derivations
              </label>
              <textarea
                rows={4}
                maxLength={6000}
                value={workedExamples}
                onChange={(e) => setWorkedExamples(e.target.value)}
                placeholder="Write step-by-step solved numericals or derivations using Unicode notation (x², ∫, √, Δ)..."
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono-num leading-relaxed"
              />
            </div>

            {/* Section 3: Exam Blueprint & Common Student Mistakes */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1.5">
                3. Exam Blueprint &amp; Common Student Mistakes (8M / 4M / 2M)
              </label>
              <textarea
                rows={3}
                maxLength={3000}
                value={examBlueprintTips}
                onChange={(e) => setExamBlueprintTips(e.target.value)}
                placeholder="Marking scheme checkpoints, common sign/unit mistakes, and gunshot tips..."
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm leading-relaxed"
              />
            </div>

            {/* Section 4: Homework / Practice Assignment */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1.5">
                4. Homework / Practice Assignment Summary
              </label>
              <input
                type="text"
                maxLength={2000}
                value={homeworkSummary}
                onChange={(e) => setHomeworkSummary(e.target.value)}
                placeholder="e.g., Solve Ex 7.2 Q1–Q8 and review rotational inertia table"
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-glass)]">
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishNow}
                  onChange={(e) => setPublishNow(e.target.checked)}
                  className="rounded accent-[#7C5CFA]"
                />
                Publish immediately to enrolled students
              </label>

              <button
                type="submit"
                disabled={savingLesson}
                className="aura-violet-banner text-white px-6 py-2.5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingLesson ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {editingLessonId ? 'Update Lesson Deck' : 'Save & Publish Lesson'}
              </button>
            </div>
          </form>

          {/* Saved Lesson Decks Sidebar */}
          <div className="lg:col-span-4 bento-card p-5 space-y-4">
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#7C5CFA]" />
              Your Lesson Decks ({lessons.length})
            </h3>
            {lessons.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] subtle-surface rounded-2xl p-4 text-center">
                No lessons created yet. Use AI Teaching Assistant to draft a full deck in one click!
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {lessons.map((l) => (
                  <div
                    key={l.id}
                    className="subtle-surface rounded-2xl p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300">
                            Class {l.classLevel} · {l.subject}
                          </span>
                          {l.isLiveBoard && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                              LIVE
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-xs sm:text-sm mt-1 truncate">
                          {l.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {l.chapterName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteLesson(l.id)}
                        aria-label={`Delete ${l.title}`}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadLessonForEdit(l)}
                        className="flex-1 py-1.5 rounded-xl bg-[var(--bg-surface)] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer hover:text-[#6344F5]"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPresentLessonId(l.id);
                          setSlideIdx(0);
                          onSelectTab('live');
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-[#7C5CFA] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Presentation className="w-3 h-3" />
                        Present
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LIVE CHALKBOARD / PRESENT MODE */}
      {activeTab === 'live' && (
        <div
          className={
            isFullscreenBoard
              ? `fixed inset-0 z-50 flex flex-col justify-between p-5 sm:p-10 overflow-y-auto ${
                  chalkboardDark
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F8FAFC] text-zinc-900'
                }`
              : 'bento-card p-6 space-y-5'
          }
        >
          {/* Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-glass)]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <select
                aria-label="Choose lesson to present"
                value={activePresentLesson?.id ?? ''}
                onChange={(e) => {
                  setPresentLessonId(e.target.value);
                  setSlideIdx(0);
                }}
                className="life-input px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer max-w-xs"
              >
                {lessons.length === 0 && <option value="">No lessons saved yet</option>}
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.subject})
                  </option>
                ))}
              </select>

              {activePresentLesson && (
                <button
                  type="button"
                  onClick={() =>
                    void onToggleLessonLive(
                      activePresentLesson.id,
                      !activePresentLesson.isLiveBoard
                    )
                  }
                  className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    activePresentLesson.isLiveBoard
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'subtle-surface text-[var(--text-main)] hover:text-rose-600'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {activePresentLesson.isLiveBoard ? 'Live Now (Pinned for Students)' : 'Pin as Live Now'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isFullscreenBoard && (
                <button
                  type="button"
                  onClick={() => setChalkboardDark((v) => !v)}
                  className="px-3.5 py-2 rounded-full bg-white/15 border border-white/20 text-xs font-bold cursor-pointer"
                >
                  {chalkboardDark ? 'Light Projector' : 'Chalkboard Dark'}
                </button>
              )}
              <button
                type="button"
                disabled={!activePresentLesson}
                onClick={() => setIsFullscreenBoard((v) => !v)}
                className="aura-violet-banner text-white px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isFullscreenBoard ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    Exit Fullscreen
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    Smartboard Fullscreen
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Slide Canvas */}
          {!activePresentLesson || !currentSlide ? (
            <div className="py-12 text-center space-y-2">
              <Presentation className="w-10 h-10 text-[#7C5CFA] mx-auto" />
              <p className="font-bold text-sm">No lesson selected for Live Chalkboard</p>
              <p className="text-xs text-[var(--text-muted)]">
                Draft or save a lesson in Lesson Builder first, then present it slide-by-slide here.
              </p>
            </div>
          ) : (
            <div className="space-y-6 flex-1 flex flex-col justify-center max-w-4xl mx-auto w-full py-4">
              <div className="space-y-2">
                <span className="px-3 py-1 rounded-full bg-[#7C5CFA]/20 text-[#7C5CFA] dark:text-violet-300 text-xs font-extrabold">
                  {currentSlide.badge} · Slide {safeSlideIdx + 1} / {presentationSlides.length}
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                  {currentSlide.heading}
                </h2>
                <p className="text-xs sm:text-sm opacity-75">
                  {activePresentLesson.title} · Class {activePresentLesson.classLevel}{' '}
                  {activePresentLesson.subject}
                </p>
              </div>

              <div
                className={`rounded-3xl p-6 sm:p-8 border ${
                  currentSlide.highlight
                    ? 'border-[#7C5CFA] bg-[#7C5CFA]/10'
                    : isFullscreenBoard && chalkboardDark
                      ? 'border-white/15 bg-white/5'
                      : 'border-[var(--border-glass)] bg-[var(--bg-subtle)]/70'
                }`}
              >
                <p className="text-base sm:text-xl leading-relaxed whitespace-pre-line font-medium">
                  {currentSlide.content}
                </p>
              </div>

              {/* Slide Stepper */}
              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  disabled={safeSlideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="px-5 py-3 rounded-full subtle-surface text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous Step
                </button>

                <div className="flex items-center gap-1.5">
                  {presentationSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Jump to slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === safeSlideIdx
                          ? 'w-7 bg-[#7C5CFA]'
                          : 'w-2 bg-[var(--text-muted)]/40'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={safeSlideIdx >= presentationSlides.length - 1}
                  onClick={() =>
                    setSlideIdx((i) => Math.min(presentationSlides.length - 1, i + 1))
                  }
                  className="aura-violet-banner text-white px-5 py-3 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  Next Step
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ASSIGN & REVIEW */}
      {activeTab === 'assign' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Push Homework Directly to Student Tasks */}
          <form onSubmit={handlePushHomeworkSubmit} className="lg:col-span-6 bento-card p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Send className="w-4 h-4 text-[#7C5CFA]" />
              <div>
                <h3 className="font-extrabold text-base">Push Homework to Student Tasks</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Assigned tasks appear directly inside every enrolled student&apos;s Study Queue &amp; Planner.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Classroom Batch
              </label>
              <select
                value={hwClassroomId}
                onChange={(e) => {
                  setHwClassroomId(e.target.value);
                  const cls = classrooms.find((c) => c.id === e.target.value);
                  if (cls) setHwSubject(cls.subject);
                }}
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {classrooms.length === 0 && <option value="">No classrooms created</option>}
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} ({(membersByClass.get(c.id) ?? []).length} students)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Assignment / Homework Task
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={hwTitle}
                onChange={(e) => setHwTitle(e.target.value)}
                placeholder="e.g., Solve 15 Parallel Axis Theorem PYQs"
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={hwSubject}
                  onChange={(e) => setHwSubject(e.target.value)}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Priority
                </label>
                <select
                  value={hwPriority}
                  onChange={(e) => setHwPriority(e.target.value as PriorityLevel)}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={hwDueDate}
                  onChange={(e) => setHwDueDate(e.target.value)}
                  className="life-input w-full px-3 py-2 rounded-xl text-xs font-mono-num"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={pushingHw || classrooms.length === 0}
              className="w-full aura-violet-banner text-white py-3 px-5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {pushingHw ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Assign Homework to Enrolled Students
            </button>
          </form>

          {/* Class-Wide Weak Chapters & Struggling Topics */}
          <div className="lg:col-span-6 bento-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <div>
                  <h3 className="font-extrabold text-base">Class-Wide Weak Chapters</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Chapters marked &ldquo;Revising&rdquo; across your enrolled students.
                  </p>
                </div>
              </div>
            </div>

            {weakChapterCounts.length === 0 ? (
              <div className="subtle-surface rounded-2xl p-6 text-center space-y-1.5">
                <Lightbulb className="w-6 h-6 text-[#7C5CFA] mx-auto" />
                <p className="font-bold text-xs sm:text-sm">
                  No weak-chapter flags reported yet
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  As joined students mark syllabus chapters as revising, class revision hotspots appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {weakChapterCounts.slice(0, 10).map((item) => (
                  <div
                    key={item.chapter}
                    className="bento-pastel-amber rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate">
                      {item.chapter}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                        {item.studentCount} student{item.studentCount === 1 ? '' : 's'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBuilderChapter(item.chapter);
                          onSelectTab('builder');
                        }}
                        className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-zinc-900/70 text-[11px] font-bold text-[#6344F5] cursor-pointer"
                      >
                        Build Lesson
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
