import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  buildOfflineDailyMock,
  callAiProxy,
  extractJsonObject,
  getAiProxyUrl,
  OFFLINE_DAILY_MOCK_QUESTIONS,
} from './aiProxy';
import {
  syncSupabasePaymentReview,
  syncSupabasePaymentSettings,
  syncSupabasePaymentSubmission,
} from './supabaseClient';
import {
  addDaysToIsoDate,
  BOOTSTRAPPED_ADMIN_EMAIL,
  computeInitials,
  computeNextSpacedRepetition,
  DEFAULT_MERCHANT_NAME,
  DEFAULT_UPI_ID,
  getDayLabelFromDate,
  getRecentIsoDates,
  getTodayIsoDate,
  MAX_ADMINS_LIMIT,
  type AcademicStream,
  type AdminRecord,
  type AssessmentCategory,
  type BillingCycle,
  type ChapterStatus,
  type ClassLevel,
  type Classroom,
  type ClassroomMember,
  type ClassmatePeer,
  type CourseGrade,
  type DailyMockQuestion,
  type DailyMockTest,
  type DayOfWeek,
  type FlashcardDeck,
  type FlashcardItem,
  type GradeAssessment,
  type JeeClassLevel,
  type JeeSubject,
  type LeaderboardEntry,
  type LessonStep,
  type MemoryNote,
  type MemoryNoteSubject,
  type PaidPlanTier,
  type PaymentRecord,
  type PaymentSettings,
  type PriorityLevel,
  type PreviousQuestion,
  type PyqExamType,
  type ScheduleBlock,
  type SleepQuality,
  type SmartNote,
  type StudyLog,
  type StudyResource,
  type StudyResourceBoardTag,
  type StudyResourceCategory,
  type StudyTask,
  type TeacherLesson,
  type ThemeId,
  type UserBoardProgress,
  type UserChapterProgress,
  type UserPlan,
  type UserProfile,
  type UserRole,
  type WellnessLog,
} from '../types';

export async function ensureUserProfileAndSeed(
  uid: string,
  authDisplayName: string | null,
  authEmail: string | null
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const today = getTodayIsoDate();
  const todayLabel = getDayLabelFromDate();
  const isBootstrappedOwner =
    authEmail?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const defaultName = (
    isBootstrappedOwner ? 'krishna' : authDisplayName?.trim() || 'krishna'
  ).slice(0, 80);

  let profile: UserProfile | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const safeEmail = (authEmail || '').trim().slice(0, 120);

  if (!profile) {
    const newProfilePayload = {
      ownerId: uid,
      displayName: defaultName,
      email: safeEmail,
      initials: computeInitials(defaultName),
      examTarget: 'JEE & Board Prep',
      stateName: 'Telangana',
      board: 'TG_IPE',
      classLevel: '11' as ClassLevel,
      stream: 'MPC' as AcademicStream,
      onboardingDone: isBootstrappedOwner,
      role: 'student' as UserRole,
      plan: 'free' as UserPlan,
      activeSubject: 'Physics',
      isStudying: false,
      theme: 'light' as ThemeId,
      xp: 1360,
      dailyXp: 145,
      dailyXpDate: today,
      streakDays: 14,
      lastActiveDate: today,
      dailyFocusGoalMinutes: 300,
      dailyWaterGoal: 8,
      subjects: ['Physics', 'Maths', 'Chemistry'],
      seeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfilePayload);
      profile = {
        ...newProfilePayload,
        createdAt: undefined,
        updatedAt: undefined,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else if (typeof profile.onboardingDone !== 'boolean') {
    profile = {
      ...profile,
      board: profile.board || 'TG_IPE',
      stream: profile.stream || 'MPC',
      onboardingDone: true,
    };
  }

  // Backfill legacy profiles created prior to RBAC/plan/live-status fields
  const needsBackfill =
    !profile.role ||
    !profile.plan ||
    !profile.activeSubject ||
    typeof profile.isStudying !== 'boolean';
  if (needsBackfill) {
    const safeRole: UserRole = profile.role || 'student';
    const safePlan: UserPlan = profile.plan || 'free';
    const safeSubject = profile.activeSubject || profile.subjects?.[0] || 'Physics';
    const safeStudying = Boolean(profile.isStudying);
    try {
      await updateDoc(userRef, {
        role: safeRole,
        plan: safePlan,
        activeSubject: safeSubject,
        isStudying: safeStudying,
        updatedAt: serverTimestamp(),
      });
      profile = {
        ...profile,
        role: safeRole,
        plan: safePlan,
        activeSubject: safeSubject,
        isStudying: safeStudying,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  // Backfill email, classLevel, or stateName if missing on existing user doc
  if ((safeEmail && profile.email !== safeEmail) || !profile.classLevel || !profile.stateName) {
    const nextEmail = safeEmail || profile.email || '';
    const nextClassLevel: ClassLevel = profile.classLevel || '11';
    const nextStateName = profile.stateName || 'Telangana';
    try {
      await updateDoc(userRef, {
        email: nextEmail,
        classLevel: nextClassLevel,
        stateName: nextStateName,
        updatedAt: serverTimestamp(),
      });
      profile = {
        ...profile,
        email: nextEmail,
        classLevel: nextClassLevel,
        stateName: nextStateName,
      };
    } catch {
      // Non-fatal metadata backfill
    }
  }

  // Bootstrap the configured owner email into the 3-slot admin registry with Pro plan
  if (
    authEmail &&
    authEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
    (profile.role !== 'admin' || profile.plan !== 'pro')
  ) {
    try {
      const regRef = doc(db, 'config', 'adminRegistry');
      const adminDocRef = doc(db, 'admins', uid);
      const [regSnap, adminDocSnap] = await Promise.all([
        getDoc(regRef),
        getDoc(adminDocRef),
      ]);
      const currentAdminUids: string[] = regSnap.exists()
        ? ((regSnap.data()?.adminUids as string[]) ?? [])
        : [];
      const alreadyRegistered = currentAdminUids.includes(uid);
      if (alreadyRegistered || currentAdminUids.length < MAX_ADMINS_LIMIT) {
        const adminBatch = writeBatch(db);
        if (!regSnap.exists() || !alreadyRegistered) {
          const nextAdminUids = alreadyRegistered
            ? currentAdminUids
            : [...currentAdminUids, uid];
          adminBatch.set(regRef, {
            adminUids: nextAdminUids,
            updatedAt: serverTimestamp(),
          });
        }
        if (!adminDocSnap.exists()) {
          adminBatch.set(adminDocRef, {
            uid,
            displayName: profile.displayName,
            grantedBy: uid,
            createdAt: serverTimestamp(),
          });
        }
        adminBatch.update(userRef, {
          role: 'admin',
          plan: 'pro',
          updatedAt: serverTimestamp(),
        });
        await adminBatch.commit();
        profile = { ...profile, role: 'admin', plan: 'pro' };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'config/adminRegistry');
    }
  }

  if (!profile.seeded) {
    try {
      const recentDays = getRecentIsoDates(7);
      const batch1 = writeBatch(db);

      const starterTasks: Array<{
        title: string;
        subject: string;
        priority: PriorityLevel;
        done: boolean;
      }> = [
        { title: 'Solve 20 Rotational Motion PYQs', subject: 'Physics', priority: 'high', done: true },
        { title: 'Revise Definite Integration Properties', subject: 'Maths', priority: 'high', done: true },
        { title: 'Complete Organic Chemistry Name Reactions', subject: 'Chemistry', priority: 'medium', done: true },
        { title: 'Attempt 45-min Mock Mini Test', subject: 'Physics', priority: 'high', done: false },
        { title: '15-min Evening Mobility & Hydration Check', subject: 'Chemistry', priority: 'low', done: false },
      ];
      starterTasks.forEach((task, idx) => {
        const ref = doc(db, `users/${uid}/tasks`, `seed-task-${idx + 1}`);
        batch1.set(ref, {
          ownerId: uid,
          title: task.title,
          subject: task.subject,
          priority: task.priority,
          dueDate: today,
          done: task.done,
          xpAwarded: task.done,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const starterNotes = [
        {
          id: 'seed-note-1',
          title: 'Rotational Mechanics & Moment of Inertia',
          subject: 'Physics',
          formulaSnippet: 'I = I_cm + Md²  |  τ = Iα  |  L = Iω',
          content:
            'Parallel Axis Theorem applies strictly when I_cm passes through the true center of mass.\n\nKey rigid bodies:\n- Solid sphere: 2/5 MR²\n- Hollow sphere: 2/3 MR²\n- Solid cylinder / disc: 1/2 MR²\n- Thin rod (center): 1/12 ML²',
          pinned: true,
        },
        {
          id: 'seed-note-2',
          title: 'Definite Integration — King & Queen Rules',
          subject: 'Maths',
          formulaSnippet: '∫ₐᵇ f(x) dx = ∫ₐᵇ f(a + b - x) dx',
          content:
            'Whenever f(x) + f(a + b - x) simplifies to a constant or cancels the denominator, add the original and transformed integrals: 2I = (b - a).\n\nCheck symmetry on [-a, a]: odd functions integrate directly to 0.',
          pinned: true,
        },
        {
          id: 'seed-note-3',
          title: 'Aldol & Cannizzaro Reaction Conditions',
          subject: 'Chemistry',
          formulaSnippet: 'α-H present → Aldol (dil. NaOH)  |  No α-H → Cannizzaro (conc. NaOH)',
          content:
            'Aldol condensation requires at least one α-hydrogen on an aldehyde or ketone, forming a β-hydroxy carbonyl followed by dehydration on heating.\n\nCannizzaro is a disproportionation of non-enolizable aldehydes (e.g. HCHO, PhCHO) into alcohol + carboxylate salt.',
          pinned: false,
        },
      ];
      starterNotes.forEach((n) => {
        batch1.set(doc(db, `users/${uid}/notes`, n.id), {
          ownerId: uid,
          title: n.title,
          subject: n.subject,
          content: n.content,
          formulaSnippet: n.formulaSnippet,
          pinned: n.pinned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const starterBlocks = [
        {
          id: 'seed-sched-1',
          startTime: '07:30',
          endTime: '09:00',
          subject: 'Maths',
          title: 'Calculus: Definite Integration PYQs',
          notes: 'Focus on King property and Leibniz differentiation under integral.',
          completed: true,
        },
        {
          id: 'seed-sched-2',
          startTime: '17:00',
          endTime: '18:30',
          subject: 'Physics',
          title: 'Physics: Moment of Inertia & Torque',
          notes: 'HCV Chapter 10 + 15 numerical problems',
          completed: false,
        },
        {
          id: 'seed-sched-3',
          startTime: '20:30',
          endTime: '21:30',
          subject: 'Chemistry',
          title: 'Organic Chemistry: Reaction Mechanisms',
          notes: 'Review flashcard deck + named reagents sheet',
          completed: false,
        },
      ];
      starterBlocks.forEach((b) => {
        batch1.set(doc(db, `users/${uid}/schedule`, b.id), {
          ownerId: uid,
          dayOfWeek: todayLabel,
          startTime: b.startTime,
          endTime: b.endTime,
          subject: b.subject,
          title: b.title,
          notes: b.notes,
          completed: b.completed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const logDistribution: Array<{ dayIdx: number; subject: string; minutes: number; title: string }> = [
        { dayIdx: 0, subject: 'Physics', minutes: 110, title: 'Kinematics & Friction Drill' },
        { dayIdx: 0, subject: 'Maths', minutes: 95, title: 'Limits & Continuity' },
        { dayIdx: 1, subject: 'Chemistry', minutes: 85, title: 'Thermodynamics NCERT' },
        { dayIdx: 1, subject: 'Physics', minutes: 120, title: 'Work, Energy & Power' },
        { dayIdx: 2, subject: 'Maths', minutes: 130, title: 'Application of Derivatives' },
        { dayIdx: 3, subject: 'Physics', minutes: 145, title: 'Center of Mass & Collisions' },
        { dayIdx: 3, subject: 'Chemistry', minutes: 90, title: 'Chemical Equilibrium' },
        { dayIdx: 4, subject: 'Maths', minutes: 125, title: 'Indefinite Integration' },
        { dayIdx: 4, subject: 'Chemistry', minutes: 80, title: 'GOC & Isomerism' },
        { dayIdx: 5, subject: 'Physics', minutes: 150, title: 'Rotational Dynamics Mock' },
        { dayIdx: 5, subject: 'Maths', minutes: 115, title: 'Matrices & Determinants' },
        { dayIdx: 6, subject: 'Physics', minutes: 115, title: 'Rotational Mechanics Sprint' },
        { dayIdx: 6, subject: 'Maths', minutes: 95, title: 'Definite Integration PYQs' },
        { dayIdx: 6, subject: 'Chemistry', minutes: 50, title: 'Organic Name Reactions' },
      ];
      logDistribution.forEach((item, idx) => {
        const dayInfo = recentDays[item.dayIdx];
        if (!dayInfo) return;
        batch1.set(doc(db, `users/${uid}/studyLogs`, `seed-log-${idx + 1}`), {
          ownerId: uid,
          date: dayInfo.date,
          dayLabel: dayInfo.dayLabel,
          subject: item.subject,
          minutes: item.minutes,
          sessionTitle: item.title,
          createdAt: serverTimestamp(),
        });
      });

      batch1.set(doc(db, `users/${uid}/wellness`, today), {
        ownerId: uid,
        date: today,
        waterCups: 6,
        sleepHours: 7.5,
        sleepQuality: 'good',
        workoutMinutes: 25,
        workoutType: 'Morning Run & Mobility',
        habitStretch: true,
        habitEyeBreak: true,
        habitWalk: false,
        habitPosture: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starterPeers = [
        { id: 'peer-1', name: 'Riya Sharma', initials: 'RS', examTarget: 'JEE Advanced', xp: 1620, dailyXp: 215, streakDays: 21 },
        { id: 'peer-2', name: 'Kabir Verma', initials: 'KV', examTarget: 'JEE Main + Boards', xp: 1480, dailyXp: 165, streakDays: 12 },
        { id: 'peer-3', name: 'Ananya Iyer', initials: 'AI', examTarget: 'NEET & Boards', xp: 1290, dailyXp: 190, streakDays: 17 },
        { id: 'peer-4', name: 'Devansh Patel', initials: 'DP', examTarget: 'JEE Advanced', xp: 1110, dailyXp: 95, streakDays: 8 },
      ];
      starterPeers.forEach((p) => {
        batch1.set(doc(db, `users/${uid}/classmates`, p.id), {
          ownerId: uid,
          name: p.name,
          initials: p.initials,
          examTarget: p.examTarget,
          xp: p.xp,
          dailyXp: p.dailyXp,
          streakDays: p.streakDays,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch1.set(doc(db, `users/${uid}/flashcardDecks`, 'deck-physics-rot'), {
        ownerId: uid,
        title: 'Rotational Mechanics',
        subject: 'Physics',
        description: 'Moment of inertia, torque, rolling motion, and angular momentum.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch1.set(doc(db, `users/${uid}/flashcardDecks`, 'deck-chem-org'), {
        ownerId: uid,
        title: 'Organic Name Reactions',
        subject: 'Chemistry',
        description: 'High-yield carbonyl and aromatic reagents for JEE & Boards.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch1.set(doc(db, 'leaderboard', uid), {
        ownerId: uid,
        displayName: profile.displayName,
        initials: profile.initials,
        examTarget: profile.examTarget,
        activeSubject: profile.activeSubject || 'Physics',
        isStudying: Boolean(profile.isStudying),
        xp: profile.xp,
        dailyXp: profile.dailyXp,
        dailyXpDate: profile.dailyXpDate,
        streakDays: profile.streakDays,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch1.commit();

      const batch2 = writeBatch(db);
      const tomorrow = addDaysToIsoDate(today, 1);
      const starterCards = [
        {
          id: 'card-1',
          deckId: 'deck-physics-rot',
          front: 'State the Parallel Axis Theorem and its key condition.',
          back: 'I = I_cm + Md², where I_cm MUST be the moment of inertia about an axis passing strictly through the center of mass.',
          hint: 'Think center of mass + Md²',
          nextReviewDate: today,
          repetitions: 0,
          intervalDays: 0,
          lastRating: 'new',
        },
        {
          id: 'card-2',
          deckId: 'deck-physics-rot',
          front: 'What is the moment of inertia of a solid sphere about its diameter?',
          back: 'I = (2/5) MR². For a hollow spherical shell, it is (2/3) MR².',
          hint: 'Fraction between 1/3 and 1/2',
          nextReviewDate: tomorrow,
          repetitions: 2,
          intervalDays: 6,
          lastRating: 'easy',
        },
        {
          id: 'card-3',
          deckId: 'deck-physics-rot',
          front: 'Condition for pure rolling without slipping on a stationary incline?',
          back: 'v_cm = ωR and a_cm = αR, with static friction f_s ≤ μ_s N doing zero net work.',
          hint: 'Contact point velocity = 0',
          nextReviewDate: today,
          repetitions: 0,
          intervalDays: 0,
          lastRating: 'new',
        },
        {
          id: 'card-4',
          deckId: 'deck-chem-org',
          front: 'Which aldehydes undergo the Cannizzaro reaction?',
          back: 'Aldehydes lacking an α-hydrogen (e.g., HCHO, C₆H₅CHO, (CH₃)₃C-CHO) in concentrated NaOH/KOH.',
          hint: 'Opposite condition of Aldol',
          nextReviewDate: today,
          repetitions: 0,
          intervalDays: 0,
          lastRating: 'new',
        },
        {
          id: 'card-5',
          deckId: 'deck-chem-org',
          front: 'Reagent & product for Rosenmund Reduction?',
          back: 'H₂ with Pd/BaSO₄ (poisoned with sulfur/quinoline) reduces acid chlorides (RCOCl) selectively to aldehydes (RCHO).',
          hint: 'Stops before primary alcohol',
          nextReviewDate: tomorrow,
          repetitions: 1,
          intervalDays: 2,
          lastRating: 'easy',
        },
        {
          id: 'card-6',
          deckId: 'deck-chem-org',
          front: 'Distinguishing test between 1°, 2°, and 3° alcohols using ZnCl₂/conc. HCl?',
          back: 'Lucas Test: 3° gives immediate turbidity, 2° in ~5 minutes, and 1° shows no turbidity at room temperature.',
          hint: 'Carbocation stability order',
          nextReviewDate: today,
          repetitions: 0,
          intervalDays: 0,
          lastRating: 'new',
        },
      ];

      starterCards.forEach((c) => {
        batch2.set(doc(db, `users/${uid}/flashcards`, c.id), {
          ownerId: uid,
          deckId: c.deckId,
          front: c.front,
          back: c.back,
          hint: c.hint,
          easeFactor: 2.5,
          intervalDays: c.intervalDays,
          repetitions: c.repetitions,
          nextReviewDate: c.nextReviewDate,
          lastRating: c.lastRating,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch2.update(userRef, {
        seeded: true,
        updatedAt: serverTimestamp(),
      });

      await batch2.commit();
      profile = { ...profile, seeded: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  } else {
    // Backfill legacy leaderboard docs created prior to activeSubject / isStudying fields
    const lbPath = `leaderboard/${uid}`;
    try {
      const lbRef = doc(db, 'leaderboard', uid);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        const lbData = lbSnap.data();
        if (!lbData?.activeSubject || typeof lbData?.isStudying !== 'boolean') {
          await updateDoc(lbRef, {
            activeSubject: profile.activeSubject || profile.subjects?.[0] || 'Physics',
            isStudying: Boolean(profile.isStudying),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, lbPath);
    }
  }

  return profile;
}

// --- Real-time Subscriptions ---

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribeTasks(uid: string, onData: (tasks: StudyTask[]) => void): Unsubscribe {
  const path = `users/${uid}/tasks`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeNotes(uid: string, onData: (notes: SmartNote[]) => void): Unsubscribe {
  const path = `users/${uid}/notes`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SmartNote, 'id'>) }))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
        });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeSchedule(
  uid: string,
  onData: (blocks: ScheduleBlock[]) => void
): Unsubscribe {
  const path = `users/${uid}/schedule`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleBlock, 'id'>) }))
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeStudyLogs(uid: string, onData: (logs: StudyLog[]) => void): Unsubscribe {
  const path = `users/${uid}/studyLogs`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyLog, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeWellnessLogs(
  uid: string,
  onData: (logs: WellnessLog[]) => void
): Unsubscribe {
  const path = `users/${uid}/wellness`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<WellnessLog, 'id'>) }))
        .sort((a, b) => b.date.localeCompare(a.date));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeClassmates(
  uid: string,
  onData: (peers: ClassmatePeer[]) => void
): Unsubscribe {
  const path = `users/${uid}/classmates`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassmatePeer, 'id'>) }));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribePublicLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LeaderboardEntry, 'id'>),
        isLivePeer: true,
      }));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeFlashcardDecks(
  uid: string,
  onData: (decks: FlashcardDeck[]) => void
): Unsubscribe {
  const path = `users/${uid}/flashcardDecks`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FlashcardDeck, 'id'>) }))
        .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeFlashcards(
  uid: string,
  onData: (cards: FlashcardItem[]) => void
): Unsubscribe {
  const path = `users/${uid}/flashcards`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FlashcardItem, 'id'>) }))
        .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

// --- Admin Governance Queries & Mutations (Max 3 Admins Enforced) ---

export async function fetchAdminGovernanceData(): Promise<{
  admins: AdminRecord[];
  scholars: UserProfile[];
}> {
  try {
    const [adminsSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'admins'), limit(10))),
      getDocs(query(collection(db, 'users'), limit(50))),
    ]);
    return {
      admins: adminsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) })),
      scholars: usersSnap.docs.map((d) => d.data() as UserProfile),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRoleAndPlan(
  actorUid: string,
  targetUser: UserProfile,
  nextRole: UserRole,
  nextPlan: UserPlan
): Promise<void> {
  const regRef = doc(db, 'config', 'adminRegistry');
  const targetUserRef = doc(db, 'users', targetUser.ownerId);
  const targetAdminRef = doc(db, 'admins', targetUser.ownerId);

  try {
    if (nextRole === (targetUser.role || 'student')) {
      await updateDoc(targetUserRef, {
        role: nextRole,
        plan: nextPlan,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const regSnap = await getDoc(regRef);
    const currentUids: string[] = regSnap.exists()
      ? ((regSnap.data()?.adminUids as string[]) ?? [])
      : [];

    let nextAdminUids = [...currentUids];

    if (nextRole === 'admin') {
      if (!nextAdminUids.includes(targetUser.ownerId)) {
        if (nextAdminUids.length >= MAX_ADMINS_LIMIT) {
          throw new Error(
            'Security Policy: Maximum of 3 authorized administrators allowed.'
          );
        }
        nextAdminUids.push(targetUser.ownerId);
      }
    } else {
      nextAdminUids = nextAdminUids.filter((id) => id !== targetUser.ownerId);
      if (nextAdminUids.length === 0) {
        throw new Error('At least 1 administrator must remain authorized.');
      }
    }

    const batch = writeBatch(db);
    batch.set(regRef, {
      adminUids: nextAdminUids,
      updatedAt: serverTimestamp(),
    });
    if (nextRole === 'admin') {
      batch.set(targetAdminRef, {
        uid: targetUser.ownerId,
        displayName: targetUser.displayName,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(targetAdminRef);
    }
    batch.update(targetUserRef, {
      role: nextRole,
      plan: nextPlan,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Security Policy:')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.ownerId}`);
  }
}

export function subscribePaymentSettings(
  onData: (settings: PaymentSettings) => void
): Unsubscribe {
  const path = 'config/paymentSettings';
  return onSnapshot(
    doc(db, 'config', 'paymentSettings'),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data() as Partial<PaymentSettings>;
        onData({
          upiId: raw.upiId?.trim() || DEFAULT_UPI_ID,
          merchantName: raw.merchantName?.trim() || DEFAULT_MERCHANT_NAME,
          updatedBy: raw.updatedBy,
          updatedAt: raw.updatedAt,
        });
      } else {
        onData({
          upiId: DEFAULT_UPI_ID,
          merchantName: DEFAULT_MERCHANT_NAME,
        });
      }
    },
    () => {
      onData({
        upiId: DEFAULT_UPI_ID,
        merchantName: DEFAULT_MERCHANT_NAME,
      });
    }
  );
}

export async function savePaymentSettings(
  adminUid: string,
  input: { upiId: string; merchantName: string }
): Promise<PaymentSettings> {
  const path = 'config/paymentSettings';
  const safeUpiId = input.upiId.trim().slice(0, 100);
  const safeMerchant = input.merchantName.trim().slice(0, 60) || DEFAULT_MERCHANT_NAME;
  if (safeUpiId.length < 3 || !safeUpiId.includes('@')) {
    throw new Error('Please enter a valid UPI ID (e.g., name@okaxis).');
  }

  try {
    await setDoc(doc(db, 'config', 'paymentSettings'), {
      upiId: safeUpiId,
      merchantName: safeMerchant,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    void syncSupabasePaymentSettings({ upiId: safeUpiId, merchantName: safeMerchant });
    return {
      upiId: safeUpiId,
      merchantName: safeMerchant,
      updatedBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitUpiPaymentForApproval(
  uid: string,
  profile: UserProfile,
  userEmail: string | null,
  input: {
    planPurchased: PaidPlanTier;
    billingCycle?: BillingCycle;
    amountInr: number;
    utrReference: string;
    promoCode?: string;
  }
): Promise<PaymentRecord> {
  const payRef = doc(collection(db, 'payments'));
  const cleanUtr = input.utrReference.trim().replace(/\s+/g, '').slice(0, 80);
  if (cleanUtr.length < 6) {
    throw new Error('Please enter a valid 12-digit UPI Transaction ID / UTR reference number.');
  }

  const safeName = profile.displayName.trim().slice(0, 80) || 'Scholar';
  const safeEmail = (userEmail || profile.email || '').trim().slice(0, 120);
  const safeClass = String(profile.classLevel || '11').slice(0, 8);
  const safeState = (profile.stateName || 'Telangana').trim().slice(0, 60);
  const safeOrderId = `LIFEOS-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  const safeAmount = Math.min(50000, Math.max(1, Math.round(input.amountInr)));
  const safePromo = (input.promoCode || '').trim().toUpperCase().slice(0, 24);
  const billingCycle: BillingCycle = input.billingCycle || 'monthly';

  const payload = {
    userId: uid,
    studentName: safeName,
    studentEmail: safeEmail,
    classLevel: safeClass,
    stateName: safeState,
    planPurchased: input.planPurchased,
    billingCycle,
    amountInr: safeAmount,
    promoCode: safePromo,
    paymentMethod: 'upi' as const,
    gatewayOrderId: safeOrderId,
    gatewayPaymentId: cleanUtr,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(payRef, payload);
    void syncSupabasePaymentSubmission({
      planPurchased: input.planPurchased,
      billingCycle,
      amountInr: safeAmount,
      gatewayOrderId: safeOrderId,
      gatewayPaymentId: cleanUtr,
      promoCode: safePromo,
    });
    return {
      id: payRef.id,
      ...payload,
      createdAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payments/${payRef.id}`);
  }
}

export async function adminApprovePayment(
  adminUid: string,
  payment: PaymentRecord
): Promise<void> {
  const payRef = doc(db, 'payments', payment.id);
  const userRef = doc(db, 'users', payment.userId);
  try {
    const batch = writeBatch(db);
    batch.update(payRef, {
      status: 'paid',
      reviewedBy: adminUid,
      reviewedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      plan: payment.planPurchased,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void syncSupabasePaymentReview({
      gatewayOrderId: payment.gatewayOrderId,
      status: 'paid',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export async function adminRejectPayment(
  adminUid: string,
  payment: PaymentRecord
): Promise<void> {
  const payRef = doc(db, 'payments', payment.id);
  try {
    await updateDoc(payRef, {
      status: 'failed',
      reviewedBy: adminUid,
      reviewedAt: serverTimestamp(),
    });
    void syncSupabasePaymentReview({
      gatewayOrderId: payment.gatewayOrderId,
      status: 'failed',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export function subscribeUserPayments(
  uid: string,
  onData: (payments: PaymentRecord[]) => void
): Unsubscribe {
  const path = 'payments';
  const q = query(collection(db, path), where('userId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeAllPaymentsForAdmin(
  onData: (payments: PaymentRecord[]) => void
): Unsubscribe {
  const path = 'payments';
  const q = query(collection(db, path), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function fetchAllPaymentRecords(): Promise<PaymentRecord[]> {
  const path = 'payments';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Live Studying Status ---

export async function updateLiveStudyStatus(
  uid: string,
  activeSubject: string,
  isStudying: boolean
): Promise<void> {
  const safeSubject = activeSubject.trim().slice(0, 40) || 'Physics';
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeSubject: safeSubject,
      isStudying,
      updatedAt: serverTimestamp(),
    });
    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, {
        activeSubject: safeSubject,
        isStudying,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Standard User Mutations ---

export async function awardUserXp(
  uid: string,
  profile: UserProfile,
  deltaXp: number
): Promise<void> {
  const today = getTodayIsoDate();
  const nextXp = Math.min(1000000, Math.max(0, profile.xp + deltaXp));
  const nextDailyXp =
    profile.dailyXpDate === today
      ? Math.min(50000, profile.dailyXp + deltaXp)
      : Math.min(50000, deltaXp);
  const nextStreak =
    profile.lastActiveDate === today ? profile.streakDays : profile.streakDays + 1;

  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      xp: nextXp,
      dailyXp: nextDailyXp,
      dailyXpDate: today,
      streakDays: nextStreak,
      lastActiveDate: today,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  const lbPath = `leaderboard/${uid}`;
  try {
    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      const lbData = lbSnap.data();
      const lbUpdates: Record<string, unknown> = {
        xp: nextXp,
        dailyXp: nextDailyXp,
        dailyXpDate: today,
        streakDays: nextStreak,
        updatedAt: serverTimestamp(),
      };
      if (!lbData?.activeSubject || typeof lbData?.isStudying !== 'boolean') {
        lbUpdates.activeSubject = profile.activeSubject || 'Physics';
        lbUpdates.isStudying = Boolean(profile.isStudying);
      }
      await updateDoc(lbRef, lbUpdates);
    } else {
      await setDoc(lbRef, {
        ownerId: uid,
        displayName: profile.displayName,
        initials: profile.initials,
        examTarget: profile.examTarget,
        activeSubject: profile.activeSubject || 'Physics',
        isStudying: Boolean(profile.isStudying),
        xp: nextXp,
        dailyXp: nextDailyXp,
        dailyXpDate: today,
        streakDays: nextStreak,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function updateUserTheme(uid: string, theme: ThemeId): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: {
    displayName: string;
    examTarget: string;
    classLevel?: ClassLevel;
    stateName?: string;
    dailyFocusGoalMinutes: number;
    dailyWaterGoal: number;
    subjects: string[];
  }
): Promise<void> {
  const displayName = updates.displayName.trim().slice(0, 80) || 'Student';
  const initials = computeInitials(displayName);
  const examTarget = updates.examTarget.trim().slice(0, 100) || 'Study Prep';
  const dailyFocusGoalMinutes = Math.min(960, Math.max(15, Math.round(updates.dailyFocusGoalMinutes)));
  const dailyWaterGoal = Math.min(20, Math.max(1, Math.round(updates.dailyWaterGoal)));
  const subjects = updates.subjects
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);
  const safeSubjects = subjects.length > 0 ? subjects : ['Physics', 'Maths', 'Chemistry'];

  const payload: Record<string, unknown> = {
    displayName,
    initials,
    examTarget,
    dailyFocusGoalMinutes,
    dailyWaterGoal,
    subjects: safeSubjects,
    updatedAt: serverTimestamp(),
  };
  if (updates.classLevel) {
    payload.classLevel = updates.classLevel;
  }
  if (typeof updates.stateName === 'string' && updates.stateName.trim()) {
    payload.stateName = updates.stateName.trim().slice(0, 60);
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), payload);

    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      const lbData = lbSnap.data();
      const lbUpdates: Record<string, unknown> = {
        displayName,
        initials,
        examTarget,
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      if (!lbData?.activeSubject || typeof lbData?.isStudying !== 'boolean') {
        lbUpdates.activeSubject = safeSubjects[0] || 'Physics';
        lbUpdates.isStudying = false;
      }
      await updateDoc(lbRef, lbUpdates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTask(
  uid: string,
  input: { title: string; subject: string; priority: PriorityLevel; dueDate: string }
): Promise<void> {
  const path = `users/${uid}/tasks`;
  const title = input.title.trim().slice(0, 160);
  if (!title) return;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      title,
      subject: input.subject.trim().slice(0, 40) || 'Study',
      priority: input.priority,
      dueDate: input.dueDate.slice(0, 10),
      done: false,
      xpAwarded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTaskCompletion(
  uid: string,
  task: StudyTask,
  profile: UserProfile
): Promise<boolean> {
  const path = `users/${uid}/tasks/${task.id}`;
  const nextDone = !task.done;
  const shouldAwardXp = nextDone && !task.xpAwarded;
  try {
    await updateDoc(doc(db, path), {
      done: nextDone,
      xpAwarded: task.xpAwarded || shouldAwardXp,
      updatedAt: serverTimestamp(),
    });
    if (shouldAwardXp) {
      await awardUserXp(uid, profile, 25);
    }
    return shouldAwardXp;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSmartNote(
  uid: string,
  input: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
    isMistake?: boolean;
    errorReason?: string;
    isResolved?: boolean;
  }
): Promise<string> {
  const path = `users/${uid}/notes`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: input.title.trim().slice(0, 120) || 'Untitled Note',
    subject: input.subject.trim().slice(0, 40) || 'General',
    content: input.content.slice(0, 12000),
    formulaSnippet: input.formulaSnippet.slice(0, 500),
    pinned: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof input.isMistake === 'boolean') payload.isMistake = input.isMistake;
  if (typeof input.errorReason === 'string' && input.errorReason.trim()) {
    payload.errorReason = input.errorReason.trim().slice(0, 80);
  }
  if (typeof input.isResolved === 'boolean') payload.isResolved = input.isResolved;

  try {
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSmartNote(
  uid: string,
  noteId: string,
  updates: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
    pinned: boolean;
    isMistake?: boolean;
    errorReason?: string;
    isResolved?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  const payload: Record<string, unknown> = {
    title: updates.title.trim().slice(0, 120) || 'Untitled Note',
    subject: updates.subject.trim().slice(0, 40) || 'General',
    content: updates.content.slice(0, 12000),
    formulaSnippet: updates.formulaSnippet.slice(0, 500),
    pinned: updates.pinned,
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.isMistake === 'boolean') payload.isMistake = updates.isMistake;
  if (typeof updates.errorReason === 'string') {
    payload.errorReason = updates.errorReason.trim().slice(0, 80);
  }
  if (typeof updates.isResolved === 'boolean') payload.isResolved = updates.isResolved;

  try {
    await updateDoc(doc(db, path), payload);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error);
    if (code === 'not-found' || msg.includes('No document to update')) {
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSmartNote(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createScheduleBlock(
  uid: string,
  input: {
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    subject: string;
    title: string;
    notes: string;
  }
): Promise<void> {
  const path = `users/${uid}/schedule`;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime.slice(0, 5),
      endTime: input.endTime.slice(0, 5),
      subject: input.subject.trim().slice(0, 40) || 'Study',
      title: input.title.trim().slice(0, 120) || 'Study Block',
      notes: input.notes.trim().slice(0, 240),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleScheduleBlockCompleted(
  uid: string,
  blockId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/schedule/${blockId}`;
  try {
    await updateDoc(doc(db, path), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScheduleBlock(uid: string, blockId: string): Promise<void> {
  const path = `users/${uid}/schedule/${blockId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logFocusStudySession(
  uid: string,
  profile: UserProfile,
  input: { subject: string; minutes: number; sessionTitle: string; xpReward: number }
): Promise<void> {
  const path = `users/${uid}/studyLogs`;
  const today = getTodayIsoDate();
  const safeMinutes = Math.min(480, Math.max(1, Math.round(input.minutes)));
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      date: today,
      dayLabel: getDayLabelFromDate(),
      subject: input.subject.trim().slice(0, 40) || 'Physics',
      minutes: safeMinutes,
      sessionTitle: input.sessionTitle.trim().slice(0, 120) || 'Deep Focus Sprint',
      createdAt: serverTimestamp(),
    });
    if (input.xpReward > 0) {
      await awardUserXp(uid, profile, input.xpReward);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function ensureTodayWellnessDoc(uid: string, date: string): Promise<void> {
  const ref = doc(db, `users/${uid}/wellness`, date);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      ownerId: uid,
      date,
      waterCups: 0,
      sleepHours: 7,
      sleepQuality: 'good',
      workoutMinutes: 0,
      workoutType: '',
      habitStretch: false,
      habitEyeBreak: false,
      habitWalk: false,
      habitPosture: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function updateTodayHydration(
  uid: string,
  profile: UserProfile,
  currentCups: number,
  delta: number
): Promise<boolean> {
  const today = getTodayIsoDate();
  const path = `users/${uid}/wellness/${today}`;
  const nextCups = Math.min(30, Math.max(0, currentCups + delta));
  if (nextCups === currentCups) return false;

  try {
    await ensureTodayWellnessDoc(uid, today);
    await updateDoc(doc(db, path), {
      waterCups: nextCups,
      updatedAt: serverTimestamp(),
    });
    const awarded = delta > 0 && nextCups <= profile.dailyWaterGoal;
    if (awarded) {
      await awardUserXp(uid, profile, 10);
    }
    return awarded;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTodaySleep(
  uid: string,
  sleepHours: number,
  sleepQuality: SleepQuality
): Promise<void> {
  const today = getTodayIsoDate();
  const path = `users/${uid}/wellness/${today}`;
  try {
    await ensureTodayWellnessDoc(uid, today);
    await updateDoc(doc(db, path), {
      sleepHours: Math.min(24, Math.max(0, Number(sleepHours.toFixed(1)))),
      sleepQuality,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function logTodayWorkout(
  uid: string,
  profile: UserProfile,
  workoutMinutes: number,
  workoutType: string
): Promise<void> {
  const today = getTodayIsoDate();
  const path = `users/${uid}/wellness/${today}`;
  const safeMins = Math.min(300, Math.max(0, Math.round(workoutMinutes)));
  try {
    await ensureTodayWellnessDoc(uid, today);
    await updateDoc(doc(db, path), {
      workoutMinutes: safeMins,
      workoutType: workoutType.trim().slice(0, 60),
      updatedAt: serverTimestamp(),
    });
    if (safeMins >= 10) {
      await awardUserXp(uid, profile, 20);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTodayWellnessHabit(
  uid: string,
  habitKey: 'habitStretch' | 'habitEyeBreak' | 'habitWalk' | 'habitPosture',
  nextValue: boolean
): Promise<void> {
  const today = getTodayIsoDate();
  const path = `users/${uid}/wellness/${today}`;
  try {
    await ensureTodayWellnessDoc(uid, today);
    await updateDoc(doc(db, path), {
      [habitKey]: nextValue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addClassmatePeer(
  uid: string,
  input: { name: string; examTarget: string; xp: number; dailyXp: number; streakDays: number }
): Promise<void> {
  const path = `users/${uid}/classmates`;
  const name = input.name.trim().slice(0, 80);
  if (!name) return;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      name,
      initials: computeInitials(name),
      examTarget: input.examTarget.trim().slice(0, 80) || 'JEE & Board Prep',
      xp: Math.min(1000000, Math.max(0, Math.round(input.xp))),
      dailyXp: Math.min(50000, Math.max(0, Math.round(input.dailyXp))),
      streakDays: Math.min(3650, Math.max(0, Math.round(input.streakDays))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeClassmatePeer(uid: string, peerId: string): Promise<void> {
  const path = `users/${uid}/classmates/${peerId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFlashcardDeck(
  uid: string,
  input: { title: string; subject: string; description: string }
): Promise<string> {
  const path = `users/${uid}/flashcardDecks`;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      title: input.title.trim().slice(0, 100) || 'New Study Deck',
      subject: input.subject.trim().slice(0, 40) || 'Physics',
      description: input.description.trim().slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFlashcardDeck(
  uid: string,
  deckId: string,
  deckCardIds: string[]
): Promise<void> {
  const path = `users/${uid}/flashcardDecks/${deckId}`;
  try {
    const batch = writeBatch(db);
    deckCardIds.forEach((cid) => {
      batch.delete(doc(db, `users/${uid}/flashcards`, cid));
    });
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFlashcard(
  uid: string,
  input: { deckId: string; front: string; back: string; hint: string }
): Promise<void> {
  const path = `users/${uid}/flashcards`;
  const front = input.front.trim().slice(0, 400);
  const back = input.back.trim().slice(0, 800);
  if (!front || !back) return;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      deckId: input.deckId,
      front,
      back,
      hint: input.hint.trim().slice(0, 240),
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewDate: getTodayIsoDate(),
      lastRating: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewFlashcard(
  uid: string,
  profile: UserProfile,
  card: FlashcardItem,
  rating: 'easy' | 'hard'
): Promise<{ intervalDays: number; nextReviewDate: string }> {
  const path = `users/${uid}/flashcards/${card.id}`;
  const next = computeNextSpacedRepetition(card, rating);
  try {
    await updateDoc(doc(db, path), {
      easeFactor: next.easeFactor,
      intervalDays: next.intervalDays,
      repetitions: next.repetitions,
      nextReviewDate: next.nextReviewDate,
      lastRating: next.lastRating,
      updatedAt: serverTimestamp(),
    });
    await awardUserXp(uid, profile, rating === 'easy' ? 15 : 10);
    return { intervalDays: next.intervalDays, nextReviewDate: next.nextReviewDate };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFlashcard(uid: string, cardId: string): Promise<void> {
  const path = `users/${uid}/flashcards/${cardId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- JEE Syllabus Mastery, Cached Daily Mock & Memory Rescue Notes ---

export function subscribeChapterProgress(
  uid: string,
  onData: (progress: UserChapterProgress[]) => void
): Unsubscribe {
  const path = `users/${uid}/chapterProgress`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as UserChapterProgress);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function upsertChapterProgress(
  uid: string,
  profile: UserProfile,
  chapterId: number,
  status: ChapterStatus,
  accuracyPct: number,
  prevStatus?: ChapterStatus
): Promise<boolean> {
  const path = `users/${uid}/chapterProgress/${chapterId}`;
  const ref = doc(db, path);
  const safeAcc = Math.min(100, Math.max(0, Math.round(accuracyPct)));
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status,
        accuracyPct: safeAcc,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        chapterId,
        status,
        accuracyPct: safeAcc,
        updatedAt: serverTimestamp(),
      });
    }
    const newlyMastered = status === 'mastered' && prevStatus !== 'mastered';
    if (newlyMastered) {
      await awardUserXp(uid, profile, 20);
    }
    return newlyMastered;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMemoryNotes(
  uid: string,
  onData: (notes: MemoryNote[]) => void
): Unsubscribe {
  const path = `users/${uid}/memoryNotes`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<MemoryNote, 'id'>) }))
        .sort((a, b) => {
          if (a.isExamRescue !== b.isExamRescue) return a.isExamRescue ? -1 : 1;
          return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
        });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createMemoryNote(
  uid: string,
  input: {
    classLevel: JeeClassLevel;
    subject: MemoryNoteSubject;
    chapterName: string;
    frontPrompt: string;
    backAnswer: string;
    memoryTrick: string;
    isExamRescue: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/memoryNotes`;
  const frontPrompt = input.frontPrompt.trim().slice(0, 400);
  const backAnswer = input.backAnswer.trim().slice(0, 800);
  if (!frontPrompt || !backAnswer) return;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      classLevel: input.classLevel,
      subject: input.subject,
      chapterName: input.chapterName.trim().slice(0, 120) || 'Core Chapter',
      frontPrompt,
      backAnswer,
      memoryTrick: input.memoryTrick.trim().slice(0, 300),
      isExamRescue: Boolean(input.isExamRescue),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleMemoryNoteRescue(
  uid: string,
  noteId: string,
  isExamRescue: boolean
): Promise<void> {
  const path = `users/${uid}/memoryNotes/${noteId}`;
  try {
    await updateDoc(doc(db, path), {
      isExamRescue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemoryNote(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/memoryNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterMemoryNotes(uid: string): Promise<void> {
  const path = `users/${uid}/memoryNotes`;
  try {
    const batch = writeBatch(db);
    const starters: Array<{
      id: string;
      classLevel: JeeClassLevel;
      subject: JeeSubject;
      chapterName: string;
      frontPrompt: string;
      backAnswer: string;
      memoryTrick: string;
      isExamRescue: boolean;
    }> = [
      {
        id: 'rescue-phy-11',
        classLevel: '11',
        subject: 'Physics',
        chapterName: 'Rotational Motion & Moment of Inertia',
        frontPrompt: 'Rolling velocity & acceleration down an incline of angle θ without slipping?',
        backAnswer: 'a = g sinθ / (1 + k²/R²), v = √(2gh / (1 + k²/R²)). Smaller k²/R² wins the race down!',
        memoryTrick: 'Order of arrival: Solid Sphere (2/5) → Solid Cylinder (1/2) → Hollow Sphere (2/3) → Ring (1).',
        isExamRescue: true,
      },
      {
        id: 'rescue-phy-12',
        classLevel: '12',
        subject: 'Physics',
        chapterName: 'Electrostatics & Capacitance',
        frontPrompt: 'What happens to C, Q, V, and Energy U when a dielectric K is inserted with battery CONNECTED vs DISCONNECTED?',
        backAnswer: 'Battery Connected: V stays constant; C, Q, U all multiply by K. Battery Disconnected: Q stays constant; V & U divide by K while C multiplies by K.',
        memoryTrick: 'Battery = Voltage Guardian (keeps V fixed). Isolated = Charge Guardian (keeps Q fixed).',
        isExamRescue: true,
      },
      {
        id: 'rescue-chem-11',
        classLevel: '11',
        subject: 'Chemistry',
        chapterName: 'General Organic Chemistry (GOC & Isomerism)',
        frontPrompt: 'Priority order for Inductive (-I) & Resonance stability in Carbocations?',
        backAnswer: 'Carbocation stability: Aromatic > Resonance (+M) > Hyperconjugation (3° > 2° > 1° > CH₃⁺) > +I.',
        memoryTrick: 'Watch out for bridgehead carbocations (Bredt’s Rule): non-planar so extremely unstable!',
        isExamRescue: true,
      },
      {
        id: 'rescue-math-12',
        classLevel: '12',
        subject: 'Mathematics',
        chapterName: 'Indefinite & Definite Integration',
        frontPrompt: 'King Property & Queen Property for definite integrals on [a, b] and [0, 2a]?',
        backAnswer: 'King: ∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b-x)dx. Queen: ∫₀²ᵃ f(x)dx = 2∫₀ᵃ f(x)dx if f(2a-x) = f(x), else 0 if f(2a-x) = -f(x).',
        memoryTrick: 'Whenever limits look symmetric or trig denominator stays unchanged under π/2 - x, try King first.',
        isExamRescue: true,
      },
    ];
    starters.forEach((item) => {
      batch.set(doc(db, path, item.id), {
        ownerId: uid,
        classLevel: item.classLevel,
        subject: item.subject,
        chapterName: item.chapterName,
        frontPrompt: item.frontPrompt,
        backAnswer: item.backAnswer,
        memoryTrick: item.memoryTrick,
        isExamRescue: item.isExamRescue,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

interface RawMockPayload {
  title?: unknown;
  questions?: Array<{
    id?: unknown;
    classLevel?: unknown;
    subject?: unknown;
    chapterName?: unknown;
    question?: unknown;
    options?: unknown;
    correctIndex?: unknown;
    explanation?: unknown;
  }>;
}

function normalizeMockQuestions(
  rawQuestions: RawMockPayload['questions']
): DailyMockQuestion[] | null {
  if (!Array.isArray(rawQuestions)) return null;

  const valid = rawQuestions
    .filter(
      (q) =>
        q &&
        typeof q.question === 'string' &&
        q.question.trim().length > 0 &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0) &&
        typeof q.correctIndex === 'number' &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
    )
    .slice(0, 15)
    .map((q, idx): DailyMockQuestion => {
      const opts = q.options as string[];
      return {
        id: String(q.id || `q${idx + 1}`).slice(0, 16),
        classLevel: q.classLevel === '12' ? '12' : '11',
        subject:
          q.subject === 'Chemistry' || q.subject === 'Mathematics'
            ? q.subject
            : 'Physics',
        chapterName: String(q.chapterName || 'Core Concept').slice(0, 100),
        question: String(q.question).trim().slice(0, 500),
        options: [
          opts[0].trim().slice(0, 160),
          opts[1].trim().slice(0, 160),
          opts[2].trim().slice(0, 160),
          opts[3].trim().slice(0, 160),
        ],
        correctIndex: q.correctIndex as number,
        explanation: String(q.explanation || 'Review standard NCERT & JEE concept.').slice(0, 400),
      };
    });

  if (valid.length < 5) return null;

  if (valid.length < 15) {
    const usedIds = new Set(valid.map((item) => item.id));
    for (const fallbackQ of OFFLINE_DAILY_MOCK_QUESTIONS) {
      if (valid.length >= 15) break;
      const uniqueId = usedIds.has(fallbackQ.id) ? `fb-${valid.length + 1}` : fallbackQ.id;
      usedIds.add(uniqueId);
      valid.push({ ...fallbackQ, id: uniqueId });
    }
  }

  return valid;
}

export async function getOrCreateDailyMock(
  uid: string,
  mockDate: string
): Promise<DailyMockTest> {
  const path = `dailyMocks/${mockDate}`;
  const ref = doc(db, path);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      return existingSnap.data() as DailyMockTest;
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('missing or insufficient')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return buildOfflineDailyMock(mockDate, uid);
  }

  let generated: {
    title: string;
    activeModel: string;
    questions: DailyMockQuestion[];
  } | null = null;
  let usedOfflineFallback = false;

  const proxyUrl = getAiProxyUrl();
  if (proxyUrl) {
    try {
      const proxyRes = await callAiProxy({
        systemInstruction:
          'You are a JEE Main exam paper generator. Return ONLY valid JSON with no markdown commentary outside the JSON object.',
        prompt: [
          `Generate a fresh 15-question JEE Main daily practice mock test for date ${mockDate}.`,
          'Include 5 Physics, 5 Chemistry, and 5 Mathematics questions spanning Class 11 and Class 12 high-weightage chapters.',
          'Keep math notation clean Unicode (e.g. x², ∫, →, √) and concise 1-2 sentence explanations.',
          'Return JSON strictly matching this shape:',
          '{ "title": "JEE Daily Sprint · YYYY-MM-DD", "questions": [ { "id": "q1", "classLevel": "11", "subject": "Physics", "chapterName": "...", "question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "..." } ] }',
        ].join('\n'),
      });

      const parsed = extractJsonObject<RawMockPayload>(proxyRes.text);
      const validQuestions = parsed ? normalizeMockQuestions(parsed.questions) : null;
      if (parsed && validQuestions) {
        generated = {
          title: String(parsed.title || `JEE Daily Sprint · ${mockDate}`).slice(0, 140),
          activeModel: (proxyRes.model || 'AI Proxy').slice(0, 60),
          questions: validQuestions,
        };
      }
    } catch {
      generated = null;
    }
  } else {
    try {
      const res = await fetch('/api/jee/daily-mock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mockDate }),
      });
      if (res.ok) {
        const apiData = (await res.json()) as {
          title?: string;
          activeModel?: string;
          questions?: DailyMockQuestion[];
        };
        const validQuestions = normalizeMockQuestions(apiData.questions);
        if (validQuestions) {
          generated = {
            title: String(apiData.title || `JEE Daily Sprint · ${mockDate}`).slice(0, 140),
            activeModel: String(apiData.activeModel || 'Gemini').slice(0, 60),
            questions: validQuestions,
          };
        }
      }
    } catch {
      generated = null;
    }
  }

  if (!generated) {
    usedOfflineFallback = true;
    const offlineMock = buildOfflineDailyMock(mockDate, uid);
    generated = {
      title: offlineMock.title,
      activeModel: offlineMock.activeModel,
      questions: offlineMock.questions,
    };
  }

  if (!usedOfflineFallback) {
    try {
      await setDoc(ref, {
        mockDate,
        title: generated.title,
        activeModel: generated.activeModel,
        questions: generated.questions,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Another user may have written the daily mock concurrently — read the cached one
      try {
        const retrySnap = await getDoc(ref);
        if (retrySnap.exists()) {
          return retrySnap.data() as DailyMockTest;
        }
      } catch {
        // Return generated mock directly if read fallback fails
      }
    }
  }

  return {
    mockDate,
    title: generated.title,
    activeModel: generated.activeModel,
    questions: generated.questions,
    createdByUid: uid,
  };
}

// --- Grade & GPA Tracker Subscriptions & Mutations ---

export function subscribeCourses(
  uid: string,
  onData: (items: CourseGrade[]) => void
): Unsubscribe {
  const path = `users/${uid}/courses`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CourseGrade[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CourseGrade, 'id'>),
      }));
      items.sort((a, b) => a.semester - b.semester || a.courseCode.localeCompare(b.courseCode));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAssessments(
  uid: string,
  onData: (items: GradeAssessment[]) => void
): Unsubscribe {
  const path = `users/${uid}/assessments`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GradeAssessment[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GradeAssessment, 'id'>),
      }));
      items.sort((a, b) => b.date.localeCompare(a.date));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function createCourseGrade(
  uid: string,
  input: {
    semester: number;
    courseCode: string;
    title: string;
    credits: number;
    fallbackPct: number;
  }
): Promise<string> {
  const path = `users/${uid}/courses`;
  const semester = Math.min(40, Math.max(1, Math.round(input.semester)));
  const courseCode = input.courseCode.trim().slice(0, 24) || 'COURSE';
  const title = input.title.trim().slice(0, 100) || 'Untitled Course';
  const credits = Math.min(12, Math.max(0.5, Number(input.credits.toFixed(1))));
  const fallbackPct = Math.min(100, Math.max(0, Number(input.fallbackPct.toFixed(1))));

  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      semester,
      courseCode,
      title,
      credits,
      fallbackPct,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCourseGrade(
  uid: string,
  courseId: string,
  updates: {
    semester?: number;
    courseCode?: string;
    title?: string;
    credits?: number;
    fallbackPct?: number;
  }
): Promise<void> {
  const path = `users/${uid}/courses/${courseId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.semester === 'number') {
    payload.semester = Math.min(40, Math.max(1, Math.round(updates.semester)));
  }
  if (typeof updates.courseCode === 'string') {
    payload.courseCode = updates.courseCode.trim().slice(0, 24) || 'COURSE';
  }
  if (typeof updates.title === 'string') {
    payload.title = updates.title.trim().slice(0, 100) || 'Untitled Course';
  }
  if (typeof updates.credits === 'number') {
    payload.credits = Math.min(12, Math.max(0.5, Number(updates.credits.toFixed(1))));
  }
  if (typeof updates.fallbackPct === 'number') {
    payload.fallbackPct = Math.min(100, Math.max(0, Number(updates.fallbackPct.toFixed(1))));
  }

  try {
    await updateDoc(doc(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCourseGrade(
  uid: string,
  courseId: string,
  assessmentIds: string[]
): Promise<void> {
  const path = `users/${uid}/courses/${courseId}`;
  try {
    const batch = writeBatch(db);
    assessmentIds.forEach((aid) => {
      batch.delete(doc(db, `users/${uid}/assessments/${aid}`));
    });
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGradeAssessment(
  uid: string,
  profile: UserProfile,
  input: {
    courseId: string;
    title: string;
    category: AssessmentCategory;
    scoreEarned: number;
    scoreMax: number;
    weightPct: number;
    date: string;
  }
): Promise<void> {
  const path = `users/${uid}/assessments`;
  const title = input.title.trim().slice(0, 120) || 'Graded Item';
  const scoreMax = Math.min(10000, Math.max(1, Number(input.scoreMax.toFixed(2))));
  const scoreEarned = Math.min(10000, Math.max(0, Number(input.scoreEarned.toFixed(2))));
  const weightPct = Math.min(100, Math.max(1, Number(input.weightPct.toFixed(1))));
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : getTodayIsoDate();

  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      courseId: input.courseId,
      title,
      category: input.category,
      scoreEarned,
      scoreMax,
      weightPct,
      date: validDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await awardUserXp(uid, profile, 15);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGradeAssessment(uid: string, assessmentId: string): Promise<void> {
  const path = `users/${uid}/assessments/${assessmentId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleCoursesAndAssessments(uid: string): Promise<void> {
  const coursesPath = `users/${uid}/courses`;
  const assessmentsPath = `users/${uid}/assessments`;
  const today = getTodayIsoDate();
  try {
    const batch = writeBatch(db);
    const c1 = doc(collection(db, coursesPath));
    const c2 = doc(collection(db, coursesPath));
    const c3 = doc(collection(db, coursesPath));

    batch.set(c1, {
      ownerId: uid,
      semester: 1,
      courseCode: 'PHY-101',
      title: 'Classical Mechanics & Thermodynamics',
      credits: 4,
      fallbackPct: 88,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(c2, {
      ownerId: uid,
      semester: 1,
      courseCode: 'MTH-102',
      title: 'Calculus & Linear Algebra',
      credits: 4,
      fallbackPct: 92,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(c3, {
      ownerId: uid,
      semester: 2,
      courseCode: 'CHM-201',
      title: 'Organic Structure & Kinetics',
      credits: 3,
      fallbackPct: 85,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const sampleAssessments: Array<{
      courseId: string;
      title: string;
      category: AssessmentCategory;
      scoreEarned: number;
      scoreMax: number;
      weightPct: number;
      date: string;
    }> = [
      {
        courseId: c1.id,
        title: 'Midterm Exam 1 — Rotational Dynamics',
        category: 'exam',
        scoreEarned: 88,
        scoreMax: 100,
        weightPct: 40,
        date: addDaysToIsoDate(today, -18),
      },
      {
        courseId: c1.id,
        title: 'Problem Set 3 — Work & Energy',
        category: 'assignment',
        scoreEarned: 46,
        scoreMax: 50,
        weightPct: 20,
        date: addDaysToIsoDate(today, -9),
      },
      {
        courseId: c2.id,
        title: 'Integration & Differential Quiz',
        category: 'quiz',
        scoreEarned: 28,
        scoreMax: 30,
        weightPct: 25,
        date: addDaysToIsoDate(today, -12),
      },
      {
        courseId: c2.id,
        title: 'Midterm Exam — Vector Spaces',
        category: 'exam',
        scoreEarned: 91,
        scoreMax: 100,
        weightPct: 45,
        date: addDaysToIsoDate(today, -4),
      },
      {
        courseId: c3.id,
        title: 'Spectroscopy Lab Report',
        category: 'lab',
        scoreEarned: 43,
        scoreMax: 50,
        weightPct: 30,
        date: addDaysToIsoDate(today, -2),
      },
    ];

    sampleAssessments.forEach((item) => {
      const aRef = doc(collection(db, assessmentsPath));
      batch.set(aRef, {
        ownerId: uid,
        courseId: item.courseId,
        title: item.title,
        category: item.category,
        scoreEarned: item.scoreEarned,
        scoreMax: item.scoreMax,
        weightPct: item.weightPct,
        date: item.date,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, coursesPath);
  }
}

// --- TG & AP Intermediate (Class 11 & 12) Board Syllabus Mastery ---

export function subscribeBoardProgress(
  uid: string,
  onData: (progress: UserBoardProgress[]) => void
): Unsubscribe {
  const path = `users/${uid}/boardProgress`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as UserBoardProgress);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function upsertBoardProgress(
  uid: string,
  profile: UserProfile,
  chapterId: number,
  status: ChapterStatus,
  prevStatus?: ChapterStatus
): Promise<boolean> {
  const safeId = Math.min(200, Math.max(1, Math.round(chapterId)));
  const path = `users/${uid}/boardProgress/${safeId}`;
  const ref = doc(db, path);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        chapterId: safeId,
        status,
        updatedAt: serverTimestamp(),
      });
    }
    const newlyMastered = status === 'mastered' && prevStatus !== 'mastered';
    if (newlyMastered) {
      await awardUserXp(uid, profile, 15);
    }
    return newlyMastered;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Custom Previous Year Questions (JEE + TG/AP IPE) ---

export function subscribeCustomPyqs(
  uid: string,
  onData: (pyqs: PreviousQuestion[]) => void
): Unsubscribe {
  const path = `users/${uid}/customPyqs`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          isCustom: true,
          ...(d.data() as Omit<PreviousQuestion, 'id' | 'isCustom'>),
        }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createCustomPyq(
  uid: string,
  input: {
    examType: PyqExamType;
    classLevel: JeeClassLevel;
    subject: string;
    chapterName: string;
    yearTag: string;
    marksType: string;
    questionText: string;
    solutionText: string;
  }
): Promise<void> {
  const path = `users/${uid}/customPyqs`;
  const questionText = input.questionText.trim().slice(0, 2000);
  const solutionText = input.solutionText.trim().slice(0, 4000);
  if (!questionText || !solutionText) return;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      examType: input.examType,
      classLevel: input.classLevel,
      subject: input.subject.trim().slice(0, 40) || 'Physics',
      chapterName: input.chapterName.trim().slice(0, 120) || 'Core Chapter',
      yearTag: input.yearTag.trim().slice(0, 60) || 'Recent Paper',
      marksType: input.marksType.trim().slice(0, 40) || '4M SAQ',
      questionText,
      solutionText,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomPyq(uid: string, pyqId: string): Promise<void> {
  const path = `users/${uid}/customPyqs/${pyqId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Onboarding Role Selection & Student/Teacher Switcher ---

export async function completeUserOnboarding(
  uid: string,
  profile: UserProfile,
  updates: {
    role: 'student' | 'teacher';
    displayName: string;
    classLevel: ClassLevel;
    stateName: string;
    board: string;
    stream: AcademicStream;
    examTarget: string;
    subjects: string[];
  }
): Promise<void> {
  const path = `users/${uid}`;
  const displayName = updates.displayName.trim().slice(0, 80) || profile.displayName || 'Scholar';
  const initials = computeInitials(displayName);
  const examTarget = updates.examTarget.trim().slice(0, 100) || 'JEE & Board Prep';
  const stateName = updates.stateName.trim().slice(0, 60) || 'Telangana';
  const board = updates.board.trim().slice(0, 40) || 'TG_IPE';
  const safeSubjects =
    updates.subjects
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 12);
  const subjects =
    safeSubjects.length > 0 ? safeSubjects : ['Physics', 'Maths', 'Chemistry'];

  // Never overwrite an admin's DB role via onboarding
  const effectiveRole: UserRole =
    profile.role === 'admin' ? 'admin' : updates.role;

  try {
    await updateDoc(doc(db, 'users', uid), {
      role: effectiveRole,
      onboardingDone: true,
      displayName,
      initials,
      examTarget,
      classLevel: updates.classLevel,
      stateName,
      board,
      stream: updates.stream,
      subjects,
      updatedAt: serverTimestamp(),
    });

    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, {
        displayName,
        initials,
        examTarget,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function switchStudentTeacherRole(
  uid: string,
  nextRole: 'student' | 'teacher'
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Teacher Studio: Classrooms, Roster, Structured Lessons & Homework ---

function buildJoinCode(subject: string, classLevel: ClassLevel): string {
  const prefix = (subject.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3) || 'CLS');
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  const raw = `${prefix}-${classLevel}${suffix}`.replace(/[^A-Z0-9-]/g, '');
  return raw.slice(0, 12);
}

export function subscribeTeacherClassrooms(
  teacherUid: string,
  onData: (classrooms: Classroom[]) => void
): Unsubscribe {
  const path = 'classrooms';
  const q = query(collection(db, path), where('teacherId', '==', teacherUid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Classroom, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeTeacherClassroomMembers(
  teacherUid: string,
  onData: (members: ClassroomMember[]) => void
): Unsubscribe {
  const path = 'classroomMembers';
  const q = query(collection(db, path), where('teacherId', '==', teacherUid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ClassroomMember, 'id'>) }))
        .sort((a, b) => b.xp - a.xp);
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeTeacherLessons(
  teacherUid: string,
  onData: (lessons: TeacherLesson[]) => void
): Unsubscribe {
  const path = 'lessons';
  const q = query(collection(db, path), where('teacherId', '==', teacherUid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherLesson, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createClassroom(
  teacherProfile: UserProfile,
  input: {
    className: string;
    subject: string;
    classLevel: ClassLevel;
    stream: AcademicStream | 'ALL';
    stateName: string;
    board: string;
  }
): Promise<Classroom> {
  const path = 'classrooms';
  const ref = doc(collection(db, path));
  const className = input.className.trim().slice(0, 100) || 'Class Batch';
  const subject = input.subject.trim().slice(0, 40) || 'Physics';
  const joinCode = buildJoinCode(subject, input.classLevel);
  const payload = {
    teacherId: teacherProfile.ownerId,
    teacherName: teacherProfile.displayName.trim().slice(0, 80) || 'Educator',
    className,
    subject,
    classLevel: input.classLevel,
    stream: input.stream,
    stateName: input.stateName.trim().slice(0, 60) || 'Telangana',
    board: input.board.trim().slice(0, 40) || 'TG_IPE',
    joinCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return {
      id: ref.id,
      ...payload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${ref.id}`);
  }
}

export async function deleteClassroom(classroomId: string): Promise<void> {
  const path = `classrooms/${classroomId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTeacherLesson(
  teacherProfile: UserProfile,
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
): Promise<string> {
  const safeSteps = input.coreSteps
    .map((s, idx) => ({
      title: s.title.trim().slice(0, 120) || `Step ${idx + 1}`,
      body: s.body.trim().slice(0, 1200),
    }))
    .filter((s) => s.body.length > 0)
    .slice(0, 12);

  if (safeSteps.length === 0) {
    safeSteps.push({
      title: '1. Core Concept Overview',
      body: 'Introduce the foundational definition, assumptions, and units clearly.',
    });
  }

  const basePayload = {
    teacherName: teacherProfile.displayName.trim().slice(0, 80) || 'Educator',
    subject: input.subject.trim().slice(0, 40) || 'Physics',
    classLevel: input.classLevel,
    chapterName: input.chapterName.trim().slice(0, 140) || 'Core Chapter',
    title: input.title.trim().slice(0, 160) || 'Classroom Lesson',
    coreSteps: safeSteps,
    workedExamples: input.workedExamples.trim().slice(0, 6000),
    examBlueprintTips: input.examBlueprintTips.trim().slice(0, 3000),
    homeworkSummary: input.homeworkSummary.trim().slice(0, 2000),
    isLiveBoard: Boolean(input.isLiveBoard),
    published: Boolean(input.published),
    updatedAt: serverTimestamp(),
  };

  if (existingLessonId) {
    const path = `lessons/${existingLessonId}`;
    try {
      await updateDoc(doc(db, path), basePayload);
      return existingLessonId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const path = 'lessons';
    const ref = doc(collection(db, path));
    try {
      await setDoc(ref, {
        classroomId: input.classroomId,
        teacherId: teacherProfile.ownerId,
        ...basePayload,
        createdAt: serverTimestamp(),
      });
      return ref.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${path}/${ref.id}`);
    }
  }
}

export async function toggleLessonLiveBoard(
  lessonId: string,
  isLiveBoard: boolean
): Promise<void> {
  const path = `lessons/${lessonId}`;
  try {
    await updateDoc(doc(db, path), {
      isLiveBoard,
      published: isLiveBoard ? true : undefined,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherLesson(lessonId: string): Promise<void> {
  const path = `lessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function assignHomeworkToClassroom(
  teacherProfile: UserProfile,
  classroom: Classroom,
  memberStudentUids: string[],
  homework: { title: string; subject: string; priority: PriorityLevel; dueDate: string }
): Promise<number> {
  const uniqueUids = Array.from(new Set(memberStudentUids)).filter(Boolean);
  if (uniqueUids.length === 0) return 0;

  const safeTitle = homework.title.trim().slice(0, 160);
  if (!safeTitle) return 0;
  const safeSubject = homework.subject.trim().slice(0, 40) || classroom.subject;
  const safeDue = /^\d{4}-\d{2}-\d{2}$/.test(homework.dueDate)
    ? homework.dueDate
    : getTodayIsoDate();
  const safeTeacherName = teacherProfile.displayName.trim().slice(0, 80) || 'Teacher';

  try {
    // Process in chunks of 400 to respect Firestore 500-op batch limits
    for (let i = 0; i < uniqueUids.length; i += 400) {
      const chunk = uniqueUids.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const studentUid of chunk) {
        const taskRef = doc(collection(db, `users/${studentUid}/tasks`));
        batch.set(taskRef, {
          ownerId: studentUid,
          title: safeTitle,
          subject: safeSubject,
          priority: homework.priority,
          dueDate: safeDue,
          done: false,
          xpAwarded: false,
          assignedByTeacherId: teacherProfile.ownerId,
          assignedByName: safeTeacherName,
          classroomId: classroom.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return uniqueUids.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classrooms/${classroom.id}/homework`);
  }
}

// --- Student "My Classes" Join, Subscriptions & Metric Sync ---

export function subscribeStudentMemberships(
  studentUid: string,
  onData: (memberships: ClassroomMember[]) => void
): Unsubscribe {
  const path = 'classroomMembers';
  const q = query(collection(db, path), where('studentId', '==', studentUid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ClassroomMember, 'id'>),
      }));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function fetchClassroomsByIds(
  classroomIds: string[]
): Promise<Classroom[]> {
  const uniqueIds = Array.from(new Set(classroomIds)).filter(Boolean);
  if (uniqueIds.length === 0) return [];
  const results = await Promise.all(
    uniqueIds.map(async (cid) => {
      try {
        const snap = await getDoc(doc(db, 'classrooms', cid));
        if (!snap.exists()) return null;
        return { id: snap.id, ...(snap.data() as Omit<Classroom, 'id'>) };
      } catch {
        return null;
      }
    })
  );
  return results.filter((c): c is Classroom => c !== null);
}

export function subscribeLessonsForClassroom(
  classroomId: string,
  onData: (lessons: TeacherLesson[]) => void
): Unsubscribe {
  const path = 'lessons';
  const q = query(collection(db, path), where('classroomId', '==', classroomId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherLesson, 'id'>) }))
        .filter((l) => l.published || l.isLiveBoard)
        .sort((a, b) => {
          if (a.isLiveBoard !== b.isLiveBoard) return a.isLiveBoard ? -1 : 1;
          return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
        });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function joinClassroomByCode(
  studentProfile: UserProfile,
  rawCode: string,
  stats: { masteredCount: number; weakChapters: string[] }
): Promise<Classroom> {
  const normalizedCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  if (normalizedCode.length < 4) {
    throw new Error('Enter a valid Class Join Code (e.g., PHY-11A).');
  }

  let classroom: Classroom | null = null;
  try {
    const snap = await getDocs(
      query(collection(db, 'classrooms'), where('joinCode', '==', normalizedCode), limit(1))
    );
    if (!snap.empty) {
      const d = snap.docs[0];
      classroom = { id: d.id, ...(d.data() as Omit<Classroom, 'id'>) };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classrooms');
  }

  if (!classroom) {
    throw new Error(`No classroom found with join code "${normalizedCode}".`);
  }

  const memberId = `${classroom.id}_${studentProfile.ownerId}`;
  const memberRef = doc(db, 'classroomMembers', memberId);
  const safeWeak = stats.weakChapters
    .map((w) => w.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 15);

  try {
    await setDoc(memberRef, {
      classroomId: classroom.id,
      teacherId: classroom.teacherId,
      studentId: studentProfile.ownerId,
      studentName: studentProfile.displayName.trim().slice(0, 80) || 'Student',
      studentInitials: studentProfile.initials || computeInitials(studentProfile.displayName),
      classLevel: studentProfile.classLevel || '11',
      xp: Math.min(1000000, Math.max(0, Math.round(studentProfile.xp))),
      streakDays: Math.min(3650, Math.max(0, Math.round(studentProfile.streakDays))),
      masteredCount: Math.min(500, Math.max(0, Math.round(stats.masteredCount))),
      weakChapters: safeWeak,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return classroom;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classroomMembers/${memberId}`);
  }
}

export async function leaveClassroom(
  classroomId: string,
  studentUid: string
): Promise<void> {
  const memberId = `${classroomId}_${studentUid}`;
  const path = `classroomMembers/${memberId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncStudentClassroomMetrics(
  profile: UserProfile,
  memberships: ClassroomMember[],
  masteredCount: number,
  weakChapters: string[]
): Promise<void> {
  if (memberships.length === 0) return;
  const safeWeak = weakChapters
    .map((w) => w.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 15);
  const safeMastered = Math.min(500, Math.max(0, Math.round(masteredCount)));
  const safeXp = Math.min(1000000, Math.max(0, Math.round(profile.xp)));
  const safeStreak = Math.min(3650, Math.max(0, Math.round(profile.streakDays)));

  const staleMembers = memberships.filter(
    (m) =>
      m.xp !== safeXp ||
      m.streakDays !== safeStreak ||
      m.masteredCount !== safeMastered ||
      m.studentName !== profile.displayName ||
      JSON.stringify(m.weakChapters || []) !== JSON.stringify(safeWeak)
  );

  if (staleMembers.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const m of staleMembers) {
      batch.update(doc(db, 'classroomMembers', m.id), {
        studentName: profile.displayName.trim().slice(0, 80) || 'Student',
        studentInitials: profile.initials || computeInitials(profile.displayName),
        classLevel: profile.classLevel || '11',
        xp: safeXp,
        streakDays: safeStreak,
        masteredCount: safeMastered,
        weakChapters: safeWeak,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // Non-fatal background sync
  }
}

// --- Curated Study Sources & Textbook Vault ---

export function subscribeStudyResources(
  onData: (resources: StudyResource[]) => void
): Unsubscribe {
  const path = 'studyResources';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyResource, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    () => {
      // Fallback to seeded official resources if listener fails
      onData([]);
    }
  );
}

export async function createStudyResource(
  uid: string,
  input: {
    title: string;
    provider: string;
    category: StudyResourceCategory;
    classRange: string;
    boardTag: StudyResourceBoardTag;
    subject: string;
    resourceUrl: string;
    description: string;
    isOfficial?: boolean;
  }
): Promise<StudyResource> {
  const trimmedUrl = input.resourceUrl.trim().slice(0, 500);
  if (!trimmedUrl.startsWith('https://')) {
    throw new Error('Resource URL must start strictly with https:// for security.');
  }

  const ref = doc(collection(db, 'studyResources'));
  const payload = {
    title: input.title.trim().slice(0, 160) || 'Study Resource',
    provider: input.provider.trim().slice(0, 100) || 'Educator Portal',
    category: input.category,
    classRange: input.classRange.trim().slice(0, 20) || '1-12',
    boardTag: input.boardTag,
    subject: input.subject.trim().slice(0, 60) || 'All Subjects',
    resourceUrl: trimmedUrl,
    description: input.description.trim().slice(0, 500),
    isOfficial: Boolean(input.isOfficial),
    createdByUid: uid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return {
      id: ref.id,
      ...payload,
      createdAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `studyResources/${ref.id}`);
  }
}

export async function deleteStudyResource(resourceId: string): Promise<void> {
  const path = `studyResources/${resourceId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
