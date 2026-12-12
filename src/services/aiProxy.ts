import { BOARD_SYLLABUS } from '../data/boardSyllabus';
import { JEE_SYLLABUS } from '../data/jeeSyllabus';
import { PREVIOUS_QUESTIONS } from '../data/previousQuestions';
import type {
  ActiveNoteContext,
  ClassLevel,
  DailyMockQuestion,
  DailyMockTest,
  LessonStep,
  UserProfile,
} from '../types';

export interface AiProxyResult {
  text: string;
  model?: string;
}

export function getAiProxyUrl(): string | null {
  const raw = import.meta.env.VITE_AI_PROXY_URL as string | undefined;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'YOUR_AI_PROXY_URL') return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

export async function callAiProxy(params: {
  prompt: string;
  systemInstruction?: string;
  signal?: AbortSignal;
}): Promise<AiProxyResult> {
  const proxyUrl = getAiProxyUrl();
  if (!proxyUrl) {
    throw new Error('VITE_AI_PROXY_URL is not configured.');
  }

  const response = await fetch(proxyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let errMsg = `AI Proxy error (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson?.error) errMsg = String(errJson.error);
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }

  const data = (await response.json()) as {
    text?: unknown;
    model?: unknown;
    modelUsed?: unknown;
  };
  if (typeof data?.text !== 'string' || !data.text.trim()) {
    throw new Error('AI Proxy returned an empty text payload.');
  }

  const rawModel =
    typeof data.model === 'string' && data.model.trim()
      ? data.model.trim()
      : typeof data.modelUsed === 'string' && data.modelUsed.trim()
        ? data.modelUsed.trim()
        : 'AI Proxy';

  return {
    text: data.text.trim(),
    model: rawModel,
  };
}

export function buildClientTutorSystemInstruction(
  profile: UserProfile,
  activeNote?: ActiveNoteContext | null
): string {
  const studentName = (profile.displayName || 'Student').slice(0, 60);
  const examTarget = (profile.examTarget || 'JEE & Board Prep').slice(0, 100);
  const subjects =
    Array.isArray(profile.subjects) && profile.subjects.length > 0
      ? profile.subjects.slice(0, 12).join(', ')
      : 'Physics, Maths, Chemistry';

  const parts: string[] = [
    `You are the LIFE OS AI Study Co-Pilot tutoring ${studentName}.`,
    `Target exam / goal: ${examTarget}. Core subjects: ${subjects}.`,
    'Style guidelines:',
    '- Be clear, concise, structured, and exam-focused (keep answers under 250 words unless a full derivation is requested).',
    '- Use clean numbered steps, bullet points, and readable math notation with Unicode superscripts/subscripts or clear equation lines.',
    '- Highlight one common exam trap or memory cue whenever explaining a theorem or formula.',
    '- When asked to quiz the student, present 2-3 sharp questions first with a short hint.',
  ];

  if (activeNote && activeNote.title) {
    parts.push(
      '',
      'Active Smart Note context the student is currently viewing:',
      `Title: ${activeNote.title.slice(0, 120)} (${String(activeNote.subject || '').slice(0, 40)})`,
      activeNote.formulaSnippet ? `Key Formula: ${activeNote.formulaSnippet.slice(0, 400)}` : '',
      activeNote.content ? `Notes:\n${activeNote.content.slice(0, 3000)}` : ''
    );
  }

  return parts.filter(Boolean).join('\n');
}

export function extractJsonObject<T>(rawText: string): T | null {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
  } catch {
    return null;
  }
}

export function buildOfflineTutorReply(
  userPrompt: string,
  activeNote?: ActiveNoteContext | null
): string {
  const q = userPrompt.toLowerCase();

  if (activeNote?.title) {
    const formulaLine = activeNote.formulaSnippet
      ? `\nKey Formula: ${activeNote.formulaSnippet}`
      : '';
    return [
      `Offline Study Recap for "${activeNote.title}" (${activeNote.subject}):${formulaLine}`,
      '',
      '1. Active Recall Prompt: Cover the formula and re-derive its units or limiting case from memory.',
      '2. Quick Self-Check: Solve one 4M SAQ or +4/-1 MCQ applying this concept under a 2-minute timer.',
      '3. Common Exam Trap: Double-check sign conventions, boundary conditions, and SI units before finalizing.',
      '',
      '(Offline fallback mode — reconnect or configure VITE_AI_PROXY_URL for live AI answers.)',
    ].join('\n');
  }

  const matchedPyq = PREVIOUS_QUESTIONS.find(
    (p) =>
      q.includes(p.chapterName.toLowerCase()) ||
      q.includes(p.subject.toLowerCase()) ||
      (q.includes('parallel') && p.chapterName.toLowerCase().includes('rotational')) ||
      (q.includes('integration') && p.chapterName.toLowerCase().includes('integration')) ||
      (q.includes('conservation') && p.chapterName.toLowerCase().includes('work'))
  );

  if (matchedPyq) {
    return [
      `Offline Vault Match · ${matchedPyq.yearTag} (${matchedPyq.marksType})`,
      `Chapter: ${matchedPyq.subject} — ${matchedPyq.chapterName}`,
      '',
      `Question: ${matchedPyq.questionText}`,
      '',
      `Solution Outline: ${matchedPyq.solutionText}`,
      '',
      '(Offline fallback mode — reconnect or configure VITE_AI_PROXY_URL for interactive follow-ups.)',
    ].join('\n');
  }

  const highYield = JEE_SYLLABUS.filter((c) => c.oneDayPriority).slice(0, 4);
  const gunshot = BOARD_SYLLABUS.filter((c) => c.isGunshot).slice(0, 3);

  return [
    'Offline Study Co-Pilot Summary (Cached Syllabus Vault):',
    '',
    'High-Yield JEE Priority Chapters:',
    ...highYield.map((c) => `- Class ${c.classLevel} ${c.subject}: ${c.chapterName}`),
    '',
    'Top TG & AP IPE Blueprint Targets:',
    ...gunshot.map((b) => `- ${b.subject} (${b.chapterName}): ${b.ipeBlueprint}`),
    '',
    '(Network unreachable — showing built-in offline study content.)',
  ].join('\n');
}

export const OFFLINE_DAILY_MOCK_QUESTIONS: DailyMockQuestion[] = [
  {
    id: 'q1',
    classLevel: '11',
    subject: 'Physics',
    chapterName: 'Rotational Motion & Moment of Inertia',
    question:
      'A solid sphere and a hollow cylindrical shell of the same mass and radius roll without slipping down an inclined plane from rest. Which reaches the bottom first?',
    options: [
      'Solid sphere',
      'Hollow cylindrical shell',
      'Both reach simultaneously',
      'Depends on the mass',
    ],
    correctIndex: 0,
    explanation:
      'Acceleration down an incline is a = g sinθ / (1 + I / mR²). Since I/mR² = 2/5 for a solid sphere and 1 for a cylindrical shell, the solid sphere has greater acceleration.',
  },
  {
    id: 'q2',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Current Electricity & Circuits',
    question:
      'A wire of resistance 16 Ω is stretched uniformly to double its original length while keeping volume constant. What is its new resistance?',
    options: ['32 Ω', '64 Ω', '8 Ω', '16 Ω'],
    correctIndex: 1,
    explanation:
      'For constant volume, R ∝ L². Doubling length makes area halve and resistance increase by a factor of 2² = 4, giving 64 Ω.',
  },
  {
    id: 'q3',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'Chemical Bonding & Molecular Structure',
    question: 'Which of the following molecules has a non-zero dipole moment?',
    options: ['BF₃', 'CO₂', 'NH₃', 'CCl₄'],
    correctIndex: 2,
    explanation:
      'NH₃ has a trigonal pyramidal geometry due to one lone pair on nitrogen, giving a net dipole moment, whereas BF₃, CO₂, and CCl₄ are symmetric with zero net dipole.',
  },
  {
    id: 'q4',
    classLevel: '12',
    subject: 'Chemistry',
    chapterName: 'Chemical Kinetics',
    question:
      'For a first-order reaction, how does the half-life t₁/₂ depend on the initial reactant concentration [A]₀?',
    options: [
      'Directly proportional to [A]₀',
      'Inversely proportional to [A]₀',
      'Independent of [A]₀',
      'Proportional to [A]₀²',
    ],
    correctIndex: 2,
    explanation:
      'For first-order kinetics, t₁/₂ = ln(2) / k, which depends only on the rate constant k and not on initial concentration.',
  },
  {
    id: 'q5',
    classLevel: '11',
    subject: 'Mathematics',
    chapterName: 'Sequences & Series (AP, GP, HP)',
    question:
      'If the sum of an infinite geometric series with first term a = 6 is 9, what is its common ratio r?',
    options: ['1/3', '2/3', '1/2', '3/4'],
    correctIndex: 0,
    explanation:
      'Using S_∞ = a / (1 - r): 9 = 6 / (1 - r), so 1 - r = 6/9 = 2/3, giving r = 1/3.',
  },
  {
    id: 'q6',
    classLevel: '12',
    subject: 'Mathematics',
    chapterName: 'Indefinite & Definite Integration',
    question:
      'What is the value of the definite integral ∫₀^(π/2) [sin(x) / (sin(x) + cos(x))] dx?',
    options: ['π / 2', 'π / 4', 'π / 8', '1'],
    correctIndex: 1,
    explanation:
      'Applying King property f(a+b-x) replaces sin(x) with cos(x). Adding both integrals yields 2I = ∫₀^(π/2) 1 dx = π/2, so I = π/4.',
  },
  {
    id: 'q7',
    classLevel: '11',
    subject: 'Physics',
    chapterName: 'Kinematics (1D & Projectile Motion)',
    question:
      'A projectile is launched with speed u at angle θ above horizontal. What is the radius of curvature at the highest point of its trajectory?',
    options: ['u² cos²θ / g', 'u² sin²θ / g', 'u² / g', 'u² cosθ / g'],
    correctIndex: 0,
    explanation:
      'At the highest point, velocity is purely horizontal v = u cosθ and normal acceleration is g, so R = v² / g = u² cos²θ / g.',
  },
  {
    id: 'q8',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Electrostatics & Capacitance',
    question:
      'A parallel-plate capacitor charged to potential V is disconnected from the battery, and plate separation is doubled. What happens to the stored electrostatic energy?',
    options: ['Halves', 'Doubles', 'Quadruples', 'Remains unchanged'],
    correctIndex: 1,
    explanation:
      'With battery disconnected, charge Q stays constant while capacitance C halves (C = ε₀A/d). Since U = Q²/(2C), energy doubles.',
  },
  {
    id: 'q9',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Ray Optics & Wave Optics',
    question:
      'In Young’s double-slit experiment using monochromatic light of wavelength λ, what is the path difference at a point on the screen where the 3rd bright fringe is formed?',
    options: ['3λ / 2', '2λ', '3λ', '5λ / 2'],
    correctIndex: 2,
    explanation:
      'Constructive interference for the nth bright fringe occurs when path difference Δx = nλ; for n = 3, Δx = 3λ.',
  },
  {
    id: 'q10',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'Chemical & Ionic Equilibrium',
    question:
      'For the reaction N₂(g) + 3H₂(g) ⇌ 2NH₃(g), what is the relation between Kp and Kc?',
    options: ['Kp = Kc(RT)²', 'Kp = Kc(RT)⁻²', 'Kp = Kc(RT)⁻¹', 'Kp = Kc'],
    correctIndex: 1,
    explanation: 'Here Δn_g = 2 - (1 + 3) = -2, so Kp = Kc(RT)^Δn_g = Kc(RT)⁻².',
  },
  {
    id: 'q11',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'General Organic Chemistry (GOC & Isomerism)',
    question: 'Which of the following carbocations is the most stable in gas phase?',
    options: ['CH₃⁺', 'CH₃CH₂⁺', '(CH₃)₂CH⁺', '(CH₃)₃C⁺'],
    correctIndex: 3,
    explanation:
      'The tert-butyl carbocation (CH₃)₃C⁺ is stabilized by 9 hyperconjugable α-hydrogens and +I effect from three methyl groups.',
  },
  {
    id: 'q12',
    classLevel: '12',
    subject: 'Chemistry',
    chapterName: 'Coordination Compounds',
    question:
      'What is the hybridization and magnetic nature of the complex ion [Fe(CN)₆]⁴⁻ (atomic number of Fe = 26)?',
    options: [
      'sp³d², paramagnetic',
      'd²sp³, diamagnetic',
      'd²sp³, paramagnetic',
      'sp³d², diamagnetic',
    ],
    correctIndex: 1,
    explanation:
      'Fe²⁺ has a d⁶ configuration and CN⁻ is a strong-field ligand causing pairing in t₂g orbitals, resulting in d²sp³ inner-orbital hybridization with 0 unpaired electrons.',
  },
  {
    id: 'q13',
    classLevel: '11',
    subject: 'Mathematics',
    chapterName: 'Complex Numbers & Quadratic Equations',
    question: 'If ω is a non-real cube root of unity, what is the value of (1 + ω - ω²)⁷?',
    options: ['128ω', '-128ω', '128ω²', '-128ω²'],
    correctIndex: 3,
    explanation:
      'Using 1 + ω + ω² = 0, 1 + ω = -ω², so (-2ω²)⁷ = -128 ω¹⁴ = -128 ω² since ω³ = 1.',
  },
  {
    id: 'q14',
    classLevel: '12',
    subject: 'Mathematics',
    chapterName: 'Matrices & Determinants',
    question:
      'If A is a 3×3 non-singular matrix such that |A| = 5, what is the determinant |adj(A)|?',
    options: ['5', '15', '25', '125'],
    correctIndex: 2,
    explanation:
      'For an n×n matrix, |adj(A)| = |A|^(n-1). With n = 3 and |A| = 5, |adj(A)| = 5² = 25.',
  },
  {
    id: 'q15',
    classLevel: '12',
    subject: 'Mathematics',
    chapterName: 'Vectors & 3D Geometry',
    question:
      'If vectors a = 2î + ĵ - k̂ and b = î - 4ĵ + λk̂ are perpendicular, what is the value of λ?',
    options: ['-2', '2', '-6', '6'],
    correctIndex: 0,
    explanation:
      'Perpendicular vectors satisfy a · b = 0: 2(1) + 1(-4) + (-1)(λ) = 0 ⇒ -2 - λ = 0 ⇒ λ = -2.',
  },
];

export function buildOfflineDailyMock(mockDate: string, uid: string): DailyMockTest {
  return {
    mockDate,
    title: `JEE Daily Sprint · ${mockDate}`,
    activeModel: 'Built-in Offline Mock Bank',
    questions: OFFLINE_DAILY_MOCK_QUESTIONS,
    createdByUid: uid,
  };
}

export function buildOfflineRescueCramSheet(subjectLabel = 'All'): string {
  const filterLower = subjectLabel.toLowerCase();
  const showAll = filterLower === 'all';
  const sections: string[] = [];

  if (showAll || filterLower.includes('phy')) {
    sections.push(
      'PHYSICS (24H FORMULA LOCK)',
      '• Rolling without slipping: a = g sinθ / (1 + k²/R²) · Solid sphere (2/5) wins over Ring (1).',
      '• Capacitors + Dielectric K: Battery connected → V fixed (C, Q, U × K); Disconnected → Q fixed (V, U ÷ K).',
      '• TS/AP IPE 8M Gunshot: Conservation of energy (freely falling body), Simple Pendulum T = 2π√(L/g), Wheatstone Bridge P/Q = R/S.'
    );
  }

  if (showAll || filterLower.includes('chem')) {
    sections.push(
      'CHEMISTRY (HIGH-YIELD TRAPS)',
      '• Carbocation stability: Aromatic > +M Resonance > Hyperconjugation (3° > 2° > 1°) > +I.',
      '• First-order kinetics: t₁/₂ = 0.693/k (independent of [R]₀); k = (2.303/t) log₁₀([R]₀/[R]).',
      '• TS/AP IPE 8M Gunshot: Bohr model + Hydrogen spectra series, Kohlrausch law & Electrochemical cells.'
    );
  }

  if (showAll || filterLower.includes('math')) {
    sections.push(
      'MATHEMATICS (SPEED TRIGGERS)',
      '• King Property: ∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b-x)dx · Solves symmetric π/2 trig ratios in seconds.',
      '• Matrices: |adj(A)| = |A|^(n-1) · A·adj(A) = |A|·I.',
      '• TS/AP IPE 7M Gunshot: Mathematical Induction, Pair of Straight Lines theorem, Circle through 3 points, De Moivre theorem.'
    );
  }

  if (sections.length === 0) {
    sections.push(
      `${subjectLabel.toUpperCase()} (IPE & EXAM CRAM)`,
      '• Prioritize Section A/B gunshot definitions, standard 7M/8M derivations, and textbook grammar/annotations.',
      '• Write neat labeled diagrams and underline final equations with SI units.'
    );
  }

  return sections.join('\n');
}

export interface TeacherLessonDraft {
  title: string;
  coreSteps: LessonStep[];
  workedExamples: string;
  examBlueprintTips: string;
  homeworkSummary: string;
  activeModel: string;
}

export function buildOfflineTeacherLessonDraft(params: {
  subject: string;
  classLevel: ClassLevel;
  chapterName: string;
  board?: string;
}): TeacherLessonDraft {
  const safeSub = params.subject.trim() || 'Physics';
  const safeChapter = params.chapterName.trim() || 'Core Concept';
  const boardLabel = (params.board || 'State Board / JEE').replace('_', ' ');

  return {
    title: `${safeChapter} — Deep Concept & Exam Walkthrough`,
    coreSteps: [
      {
        title: '1. Hook & Real-Life Analogy',
        body: `Introduce "${safeChapter}" (${safeSub}, Class ${params.classLevel}) with a concrete classroom demonstration or everyday example so students visualize the physical/logical mechanism before seeing equations.`,
      },
      {
        title: '2. Core Law, Formula & Assumptions',
        body: `Write the governing principle clearly on the board. Explicitly circle when the formula applies (ideal assumptions, sign conventions, domain constraints, and SI units).`,
      },
      {
        title: '3. Visual / Step-by-Step Derivation',
        body: `Break the derivation into 3 checkpoint lines: (a) Setup & diagram/variables, (b) Substitution / conservation rule, (c) Final boxed expression with limiting-case check.`,
      },
      {
        title: '4. Rapid Class Check (2-Minute Poll)',
        body: `Ask the class one boundary-case question: "What happens to the final answer if the key parameter doubles?" Confirm misconceptions before moving to numericals.`,
      },
    ],
    workedExamples: [
      `Example 1 (Foundation Board Level · 4M):`,
      `State the fundamental law of ${safeChapter} and solve a direct substitution problem showing given data, formula line, intermediate units, and boxed final answer.`,
      ``,
      `Example 2 (Competitive / Application Level):`,
      `Present a multi-step variation combining two conditions in ${safeChapter}. Highlight the common sign/unit trap students make mid-calculation.`,
    ].join('\n'),
    examBlueprintTips: [
      `• ${boardLabel} Weightage Focus: Emphasize neat labeled diagrams and boxed final formulas (earns 1–2 step marks even if final arithmetic slips).`,
      `• 8M / 7M LAQ Strategy: Always state assumptions before integrating or substituting limits.`,
      `• 2M VSAQ Trap: Never omit SI units or vector direction signs in final statements.`,
    ].join('\n'),
    homeworkSummary: `Solve 5 conceptual + numerical questions on ${safeChapter} from the NCERT/SCERT exercise and log any missed formula in your Mistake Vault.`,
    activeModel: 'Offline Teaching Assistant',
  };
}

interface RawLessonDraftPayload {
  title?: unknown;
  coreSteps?: Array<{ title?: unknown; body?: unknown }>;
  workedExamples?: unknown;
  examBlueprintTips?: unknown;
  homeworkSummary?: unknown;
}

export async function generateTeacherLessonDraft(params: {
  subject: string;
  classLevel: ClassLevel;
  chapterName: string;
  board?: string;
}): Promise<TeacherLessonDraft> {
  const proxyUrl = getAiProxyUrl();
  if (!proxyUrl) {
    return buildOfflineTeacherLessonDraft(params);
  }

  try {
    const res = await callAiProxy({
      systemInstruction:
        'You are a master Indian Class 1-12 & JEE/NEET educator creating structured classroom lesson decks. Return ONLY valid JSON.',
      prompt: [
        `Draft a classroom-ready teaching lesson for Class ${params.classLevel} ${params.subject}, Chapter: "${params.chapterName}" (Board/Exam focus: ${params.board || 'State Board & Competitive'}).`,
        'Return strictly JSON matching this exact schema:',
        '{',
        '  "title": "Concise engaging lesson title",',
        '  "coreSteps": [ { "title": "1. ...", "body": "Clear teaching point with real-life analogy or formula" } ],',
        '  "workedExamples": "2 clear step-by-step worked examples or derivations using Unicode math",',
        '  "examBlueprintTips": "Common student mistakes and 8M/4M/2M marking rubric tips",',
        '  "homeworkSummary": "1 concise practice assignment"',
        '}',
        'Include 4-5 coreSteps. Keep notation crisp Unicode (x², √, ∫, →, Δ).',
      ].join('\n'),
    });

    const parsed = extractJsonObject<RawLessonDraftPayload>(res.text);
    if (!parsed || !Array.isArray(parsed.coreSteps) || parsed.coreSteps.length === 0) {
      return buildOfflineTeacherLessonDraft(params);
    }

    const coreSteps: LessonStep[] = parsed.coreSteps
      .filter((s) => s && typeof s.title === 'string' && typeof s.body === 'string')
      .slice(0, 8)
      .map((s, idx) => ({
        title: String(s.title).trim().slice(0, 120) || `Step ${idx + 1}`,
        body: String(s.body).trim().slice(0, 1000) || '',
      }))
      .filter((s) => s.body.length > 0);

    if (coreSteps.length === 0) {
      return buildOfflineTeacherLessonDraft(params);
    }

    return {
      title: String(parsed.title || `${params.chapterName} — Lesson Deck`).trim().slice(0, 160),
      coreSteps,
      workedExamples: String(parsed.workedExamples || '').trim().slice(0, 5800),
      examBlueprintTips: String(parsed.examBlueprintTips || '').trim().slice(0, 2800),
      homeworkSummary: String(parsed.homeworkSummary || '').trim().slice(0, 1800),
      activeModel: res.model || 'AI Teaching Assistant',
    };
  } catch {
    return buildOfflineTeacherLessonDraft(params);
  }
}
