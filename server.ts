import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface TutorMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface TutorContext {
  displayName?: string;
  examTarget?: string;
  subjects?: string[];
  activeNote?: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet?: string;
  } | null;
}

interface TutorChatBody {
  messages?: TutorMessage[];
  context?: TutorContext;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildTutorSystemInstruction(context?: TutorContext): string {
  const studentName = (context?.displayName || 'Student').slice(0, 60);
  const examTarget = (context?.examTarget || 'JEE & Board Prep').slice(0, 100);
  const subjects =
    Array.isArray(context?.subjects) && context.subjects.length > 0
      ? context.subjects.slice(0, 12).join(', ')
      : 'Physics, Maths, Chemistry';

  const parts: string[] = [
    `You are the LIFE OS AI Study Co-Pilot tutoring ${studentName}.`,
    `Target exam / goal: ${examTarget}. Core subjects: ${subjects}.`,
    'Style guidelines:',
    '- Be clear, concise, structured, and exam-focused (keep answers under 250 words unless a full derivation is requested).',
    '- Use clean numbered steps, bullet points, and readable math notation with Unicode superscripts/subscripts or clear equation lines (avoid raw unrendered LaTeX boilerplate when clean math notation is clearer).',
    '- Highlight one common exam trap or memory cue whenever explaining a theorem or formula.',
    '- When asked to quiz the student, present 2-3 sharp questions first with a short hint and offer to check their answers.',
  ];

  if (context?.activeNote && context.activeNote.title) {
    const title = String(context.activeNote.title).slice(0, 120);
    const subject = String(context.activeNote.subject || '').slice(0, 40);
    const formula = String(context.activeNote.formulaSnippet || '').slice(0, 400);
    const content = String(context.activeNote.content || '').slice(0, 3000);
    parts.push(
      '',
      'Active Smart Note context the student is currently viewing:',
      `Title: ${title} (${subject})`,
      formula ? `Key Formula: ${formula}` : '',
      content ? `Notes:\n${content}` : ''
    );
  }

  return parts.filter(Boolean).join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/ads.txt', (_req: Request, res: Response) => {
    const publicAds = path.resolve(__dirname, 'public', 'ads.txt');
    const distAds = path.resolve(__dirname, 'dist', 'ads.txt');
    const target = fs.existsSync(publicAds) ? publicAds : distAds;
    if (fs.existsSync(target)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.sendFile(target);
      return;
    }
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send('google.com, pub-9275202082369920, DIRECT, f08c47fec0942fa0\n');
  });

  app.post('/api/tutor/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as TutorChatBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];

    const sanitized = rawMessages
      .filter(
        (m): m is TutorMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-16)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.trim().slice(0, 4000) }],
      }));

    if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Please enter a study question to ask the AI Co-Pilot.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Gemini API client unavailable.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const systemInstruction = buildTutorSystemInstruction(body.context);

      const FREE_MODEL_CHAIN = [
        {
          id: 'gemini-4-hydrogen',
          label: '4 Hydrogen',
          thinkingLevel: ThinkingLevel.LOW,
        },
        {
          id: 'gemini-3.1-flash-lite',
          label: '3.1 Flash-Lite',
          thinkingLevel: undefined,
        },
      ] as const;

      let completed = false;
      let hitRateLimitOnAll = false;

      for (const tier of FREE_MODEL_CHAIN) {
        let wroteAnyChunk = false;
        try {
          const stream = await ai.models.generateContentStream({
            model: tier.id,
            contents: sanitized,
            config: {
              systemInstruction,
              ...(tier.thinkingLevel
                ? { thinkingConfig: { thinkingLevel: tier.thinkingLevel } }
                : {}),
            },
          });

          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) {
              if (!wroteAnyChunk) {
                writeEvent({ meta: { activeModel: tier.label } });
              }
              wroteAnyChunk = true;
              writeEvent({ delta: text });
            }
          }

          if (!wroteAnyChunk) {
            writeEvent({ meta: { activeModel: tier.label } });
          }
          completed = true;
          break;
        } catch (tierErr) {
          const msg = tierErr instanceof Error ? tierErr.message : String(tierErr);
          const lower = msg.toLowerCase();
          const isAuthError =
            msg.includes('API_KEY_INVALID') ||
            msg.includes('PERMISSION_DENIED') ||
            lower.includes('api key not valid');

          if (wroteAnyChunk || isAuthError) {
            throw tierErr;
          }
          hitRateLimitOnAll =
            msg.includes('429') ||
            msg.includes('503') ||
            msg.includes('RESOURCE_EXHAUSTED') ||
            lower.includes('quota');
        }
      }

      if (!completed && hitRateLimitOnAll) {
        writeEvent({
          error:
            'Daily free API quota reached across all free-tier models. Quotas reset at midnight Pacific Time.',
        });
        res.end();
        return;
      }

      writeEvent({ done: true });
      res.end();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Gemini AI Study Co-Pilot.';
      let friendly = message;
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        friendly = 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.';
      } else if (
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('429') ||
        message.toLowerCase().includes('quota')
      ) {
        friendly =
          'Daily free API quota reached across all free-tier models. Quotas reset at midnight Pacific Time.';
      }
      writeEvent({ error: friendly });
      res.end();
    }
  });

  app.post('/api/jee/daily-mock', async (req: Request, res: Response) => {
    const mockDate =
      typeof req.body?.mockDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.mockDate)
        ? req.body.mockDate
        : new Date().toISOString().slice(0, 10);

    const FALLBACK_QUESTIONS = [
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
        question:
          'Which of the following molecules has a non-zero dipole moment?',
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
        chapterName: 'Chemical Equilibrium & Ionic Equilibrium',
        question:
          'For the reaction N₂(g) + 3H₂(g) ⇌ 2NH₃(g), what is the relation between Kp and Kc?',
        options: ['Kp = Kc(RT)²', 'Kp = Kc(RT)⁻²', 'Kp = Kc(RT)⁻¹', 'Kp = Kc'],
        correctIndex: 1,
        explanation:
          'Here Δn_g = 2 - (1 + 3) = -2, so Kp = Kc(RT)^Δn_g = Kc(RT)⁻².',
      },
      {
        id: 'q11',
        classLevel: '11',
        subject: 'Chemistry',
        chapterName: 'General Organic Chemistry (GOC & Isomerism)',
        question:
          'Which of the following carbocations is the most stable in gas phase?',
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
        question:
          'If ω is a non-real cube root of unity, what is the value of (1 + ω - ω²)⁷?',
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

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch {
      res.json({
        mockDate,
        title: `JEE Daily Sprint · ${mockDate}`,
        activeModel: 'Curated Fallback',
        questions: FALLBACK_QUESTIONS,
      });
      return;
    }

    const FREE_MODEL_CHAIN = [
      { id: 'gemini-4-hydrogen', label: '4 Hydrogen', thinkingLevel: ThinkingLevel.LOW },
      { id: 'gemini-3.1-flash-lite', label: '3.1 Flash-Lite', thinkingLevel: undefined },
    ] as const;

    for (const tier of FREE_MODEL_CHAIN) {
      try {
        const response = await ai.models.generateContent({
          model: tier.id,
          contents: `Generate a fresh 15-question JEE Main daily practice mock test for date ${mockDate}. Include exactly 5 Physics, 5 Chemistry, and 5 Mathematics questions spanning Class 11 and Class 12 high-weightage chapters. Keep notation clean Unicode (e.g. x², ∫, →) and concise 1-2 sentence explanations.`,
          config: {
            ...(tier.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: tier.thinkingLevel } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      classLevel: { type: Type.STRING },
                      subject: { type: Type.STRING },
                      chapterName: { type: Type.STRING },
                      question: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                    },
                    required: [
                      'id',
                      'classLevel',
                      'subject',
                      'chapterName',
                      'question',
                      'options',
                      'correctIndex',
                      'explanation',
                    ],
                  },
                },
              },
              required: ['title', 'questions'],
            },
          },
        });

        const parsed = JSON.parse(response.text || '{}') as {
          title?: string;
          questions?: Array<{
            id?: string;
            classLevel?: string;
            subject?: string;
            chapterName?: string;
            question?: string;
            options?: string[];
            correctIndex?: number;
            explanation?: string;
          }>;
        };

        const validQuestions = (parsed.questions || [])
          .filter(
            (q) =>
              q &&
              typeof q.question === 'string' &&
              Array.isArray(q.options) &&
              q.options.length === 4 &&
              typeof q.correctIndex === 'number' &&
              q.correctIndex >= 0 &&
              q.correctIndex <= 3
          )
          .slice(0, 15)
          .map((q, idx) => ({
            id: String(q.id || `q${idx + 1}`).slice(0, 16),
            classLevel: q.classLevel === '12' ? '12' : '11',
            subject:
              q.subject === 'Chemistry' || q.subject === 'Mathematics'
                ? q.subject
                : 'Physics',
            chapterName: String(q.chapterName || 'Core Concept').slice(0, 100),
            question: String(q.question).slice(0, 500),
            options: [
              String(q.options![0]).slice(0, 160),
              String(q.options![1]).slice(0, 160),
              String(q.options![2]).slice(0, 160),
              String(q.options![3]).slice(0, 160),
            ],
            correctIndex: q.correctIndex!,
            explanation: String(q.explanation || '').slice(0, 400),
          }));

        if (validQuestions.length >= 3) {
          res.json({
            mockDate,
            title: String(parsed.title || `JEE Daily Sprint · ${mockDate}`).slice(0, 140),
            activeModel: tier.label,
            questions: validQuestions,
          });
          return;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isAuthError =
          msg.includes('API_KEY_INVALID') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.toLowerCase().includes('api key not valid');
        if (isAuthError) {
          break;
        }
      }
    }

    res.json({
      mockDate,
      title: `JEE Daily Sprint · ${mockDate}`,
      activeModel: 'Curated Fallback',
      questions: FALLBACK_QUESTIONS,
    });
  });

  if (!IS_PROD) {
    // HMR and WebSockets are intentionally disabled in this dev server (hmr: false, ws: false).
    // Vite 8's default /@vite/client still attempts a WebSocket connection on load, so we serve
    // a lightweight zero-WebSocket client shim that preserves CSS injection and import.meta.hot.
    const NO_WS_VITE_CLIENT = `
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export class ErrorOverlay extends HTMLElement {}
`.trimStart();

    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(NO_WS_VITE_CLIENT);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFE OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LIFE OS server:', err);
  process.exit(1);
});
