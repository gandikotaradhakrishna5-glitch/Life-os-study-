import type { PreviousQuestion } from '../types';

export const PREVIOUS_QUESTIONS: PreviousQuestion[] = [
  // Seeded Core PYQs (TG IPE, AP IPE & JEE)
  {
    id: 'pyq-1',
    examType: 'TG_IPE',
    classLevel: '11',
    subject: 'Physics',
    chapterName: 'Work, Energy and Power',
    yearTag: 'TS IPE Mar 2025',
    marksType: '8M LAQ',
    questionText:
      'State and prove law of conservation of energy in case of a freely falling body. A machine gun fires 360 bullets per minute and each bullet travels with a velocity of 600 m/s. If the mass of each bullet is 5 gm, find the power of the machine gun.',
    solutionText:
      'Total mechanical energy E = K + U = mgh remains constant at top (0 + mgh), intermediate height (mgx + mg(h-x)), and ground (mgh + 0). Bullet power P = (n·m·v²) / (2t) = (360 × 5×10⁻³ × 600²) / (2 × 60) = 5,400 W = 5.4 kW.',
  },
  {
    id: 'pyq-2',
    examType: 'TG_IPE',
    classLevel: '11',
    subject: 'Maths 1B',
    chapterName: 'Pair of Straight Lines',
    yearTag: 'TS IPE Mar 2024',
    marksType: '7M LAQ',
    questionText:
      'Show that the product of perpendicular distances from a point (α, β) to the pair of straight lines ax² + 2hxy + by² = 0 is |aα² + 2hαβ + bβ²| / √((a - b)² + 4h²).',
    solutionText:
      'Let ax² + 2hxy + by² = (l₁x + m₁y)(l₂x + m₂y) where l₁l₂ = a, m₁m₂ = b, and l₁m₂ + l₂m₁ = 2h. Product d₁·d₂ = |(l₁α + m₁β)(l₂α + m₂β)| / √((l₁² + m₁²)(l₂² + m₂²)) = |aα² + 2hαβ + bβ²| / √((a - b)² + 4h²).',
  },
  {
    id: 'pyq-3',
    examType: 'AP_IPE',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'Atomic Structure',
    yearTag: 'AP IPE Mar 2025',
    marksType: '8M LAQ',
    questionText:
      "What are the postulates of Bohr's model of hydrogen atom? Discuss the importance of this model to explain various series of line spectra in hydrogen atom.",
    solutionText:
      '1. Stationary circular orbits with quantized angular momentum mvr = nh/(2π). 2. Radiation occurs only during transitions ΔE = hν = E₂ - E₁. Hydrogen line series: Lyman (n₁=1, UV), Balmer (n₁=2, Visible), Paschen (n₁=3, Near IR), Brackett (n₁=4, Mid IR), Pfund (n₁=5, Far IR).',
  },
  {
    id: 'pyq-4',
    examType: 'JEE',
    classLevel: '11',
    subject: 'Physics',
    chapterName: 'Rotational Motion & Moment of Inertia',
    yearTag: 'JEE Main 2025',
    marksType: '+4/-1 MCQ',
    questionText:
      'A uniform solid cylinder of mass M and radius R rolls without slipping down an inclined plane of angle θ. Find its linear acceleration.',
    solutionText:
      'a = g·sinθ / (1 + I/(MR²)). For a solid cylinder, I = ½MR², so I/(MR²) = 1/2 and a = g·sinθ / (1 + 1/2) = (2/3)g·sinθ.',
  },

  // Additional High-Yield TG IPE, AP IPE & JEE PYQs (Class 11 & 12)
  {
    id: 'pyq-5',
    examType: 'TG_IPE',
    classLevel: '11',
    subject: 'Maths 1A',
    chapterName: 'Mathematical Induction',
    yearTag: 'TS IPE Mar 2024',
    marksType: '7M LAQ',
    questionText:
      'Using mathematical induction, prove that 1³ + 2³ + 3³ + ... + n³ = n²(n + 1)² / 4 for all positive integers n.',
    solutionText:
      'Base case n=1: LHS = 1, RHS = 1²(2)²/4 = 1. Assume true for n=k: S(k) = k²(k+1)²/4. For n=k+1: S(k+1) = k²(k+1)²/4 + (k+1)³ = (k+1)²(k² + 4k + 4)/4 = (k+1)²(k+2)²/4.',
  },
  {
    id: 'pyq-6',
    examType: 'AP_IPE',
    classLevel: '11',
    subject: 'Physics',
    chapterName: 'Oscillations',
    yearTag: 'AP IPE Mar 2024',
    marksType: '8M LAQ',
    questionText:
      "Show that the motion of a simple pendulum is simple harmonic and hence derive an equation for its time period. What is a second's pendulum?",
    solutionText:
      'Restoring torque τ = -mgL·sinθ ≈ -mgLθ for small θ, giving α = -(g/L)θ = -ω²θ with ω = √(g/L). Therefore T = 2π√(L/g). A seconds pendulum has time period T = 2 seconds (length ≈ 1 m).',
  },
  {
    id: 'pyq-7',
    examType: 'TG_IPE',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Current Electricity',
    yearTag: 'TS IPE Mar 2025',
    marksType: '8M LAQ',
    questionText:
      'State Kirchhoff’s laws for an electrical network. Using these laws deduce the condition for balance in a Wheatstone bridge.',
    solutionText:
      'KCL: Algebraic sum of currents at any junction is zero (ΣI = 0). KVL: Algebraic sum of potential changes around any closed loop is zero (ΣV = 0). At balance (Ig = 0), applying KVL to loops ABDA and BCDB yields P/Q = R/S.',
  },
  {
    id: 'pyq-8',
    examType: 'AP_IPE',
    classLevel: '12',
    subject: 'Chemistry',
    chapterName: 'Electrochemistry and Chemical Kinetics',
    yearTag: 'AP IPE Mar 2025',
    marksType: '8M LAQ',
    questionText:
      'State and explain Kohlrausch’s law of independent migration of ions. Derive the integrated rate equation for a first-order reaction and show half-life is independent of initial concentration.',
    solutionText:
      'Kohlrausch: Λ°m = ν₊λ°₊ + ν₋λ°₋ at infinite dilution. First-order rate: k = (2.303/t)·log₁₀([R]₀/[R]). Setting [R] = [R]₀/2 gives t₁/₂ = 0.693/k, independent of [R]₀.',
  },
  {
    id: 'pyq-9',
    examType: 'TG_IPE',
    classLevel: '12',
    subject: 'Maths 2A',
    chapterName: "Complex Numbers & De Moivre's Theorem",
    yearTag: 'TS IPE Mar 2024',
    marksType: '7M LAQ',
    questionText:
      'If cos α + cos β + cos γ = 0 = sin α + sin β + sin γ, then prove that cos²α + cos²β + cos²γ = 3/2 = sin²α + sin²β + sin²γ.',
    solutionText:
      'Let a = cis α, b = cis β, c = cis γ. Given a + b + c = 0 and 1/a + 1/b + 1/c = 0 ⇒ ab + bc + ca = 0. Hence a² + b² + c² = (a+b+c)² - 2(ab+bc+ca) = 0 ⇒ Σcos2α = 0 ⇒ Σ(2cos²α - 1) = 0 ⇒ Σcos²α = 3/2.',
  },
  {
    id: 'pyq-10',
    examType: 'AP_IPE',
    classLevel: '12',
    subject: 'Maths 2B',
    chapterName: 'Circle & System of Circles',
    yearTag: 'AP IPE Mar 2024',
    marksType: '7M LAQ',
    questionText:
      'Find the equation of a circle passing through the three points (1, 1), (-6, 0), and (-2, 2).',
    solutionText:
      'Substitute each point into x² + y² + 2gx + 2fy + c = 0: (1) 2g + 2f + c = -2; (2) -12g + c = -36; (3) -4g + 4f + c = -8. Solving gives g = 3, f = 1, c = 0 → x² + y² + 6x + 2y = 0.',
  },
  {
    id: 'pyq-11',
    examType: 'TG_IPE',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Ray Optics & Wave Optics',
    yearTag: 'TS IPE Mar 2025',
    marksType: '4M SAQ',
    questionText:
      'Explain the formation of a mirage with neat diagram and total internal reflection conditions.',
    solutionText:
      'TIR occurs when light travels from optically denser to rarer medium at i > i_c. Near hot road air is warmer/rarer than upper layers, so downward rays bend upward via TIR creating an inverted virtual image of sky/trees.',
  },
  {
    id: 'pyq-12',
    examType: 'AP_IPE',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'Environmental Chemistry',
    yearTag: 'AP IPE Mar 2024',
    marksType: '2M VSAQ',
    questionText: 'What is Chemical Oxygen Demand (COD) and Biochemical Oxygen Demand (BOD)?',
    solutionText:
      'COD is the amount of oxygen required to oxidize all organic matter (biodegradable and non-biodegradable) chemically. BOD is the oxygen consumed by microorganisms in decomposing biodegradable organic matter over 5 days at 20°C.',
  },
  {
    id: 'pyq-13',
    examType: 'JEE',
    classLevel: '12',
    subject: 'Physics',
    chapterName: 'Electrostatics & Capacitance',
    yearTag: 'JEE Main Jan 2025',
    marksType: '+4/-1 MCQ',
    questionText:
      'A parallel plate capacitor of capacitance C is charged to potential V and disconnected from the battery. A dielectric slab of constant K = 4 is inserted completely between the plates. What is the ratio of new stored energy to initial energy?',
    solutionText:
      'Since battery is disconnected, charge Q remains constant. U = Q²/(2C). With dielectric, C′ = KC, so U′ = U/K = U/4. Ratio U′/U = 1 : 4.',
  },
  {
    id: 'pyq-14',
    examType: 'JEE',
    classLevel: '12',
    subject: 'Chemistry',
    chapterName: 'Coordination Compounds',
    yearTag: 'JEE Main Jan 2025',
    marksType: '+4/-1 MCQ',
    questionText:
      'Determine the hybridization, geometry, and spin-only magnetic moment of [Ni(CN)₄]²⁻ (Atomic No. of Ni = 28).',
    solutionText:
      'Ni²⁺ is d⁸. CN⁻ is a strong-field ligand causing pairing of the two unpaired electrons into one d-orbital, leaving one vacant 3d orbital. Hybridization: dsp², Geometry: Square planar, Unpaired e⁻ = 0 → μ = 0 BM (diamagnetic).',
  },
  {
    id: 'pyq-15',
    examType: 'JEE',
    classLevel: '12',
    subject: 'Mathematics',
    chapterName: 'Indefinite & Definite Integration',
    yearTag: 'JEE Main Apr 2024',
    marksType: '+4/-1 MCQ',
    questionText:
      'Evaluate the definite integral I = ∫₀^(π/2) [√sin x / (√sin x + √cos x)] dx.',
    solutionText:
      'Using King Property ∫₀ᵃ f(x)dx = ∫₀ᵃ f(a-x)dx with x → π/2 - x: I = ∫₀^(π/2) [√cos x / (√cos x + √sin x)] dx. Adding both gives 2I = ∫₀^(π/2) 1 dx = π/2 ⇒ I = π/4.',
  },
  {
    id: 'pyq-16',
    examType: 'JEE',
    classLevel: '11',
    subject: 'Chemistry',
    chapterName: 'Chemical Bonding & Molecular Structure',
    yearTag: 'JEE Main Jan 2025',
    marksType: '+4/-1 MCQ',
    questionText:
      'Arrange O₂⁺, O₂, O₂⁻, and O₂²⁻ in increasing order of bond order and decreasing order of bond length.',
    solutionText:
      'By Molecular Orbital Theory: BO(O₂⁺) = 2.5, BO(O₂) = 2.0, BO(O₂⁻) = 1.5, BO(O₂²⁻) = 1.0. Increasing BO: O₂²⁻ < O₂⁻ < O₂ < O₂⁺; Bond length is inversely proportional to BO.',
  },
  {
    id: 'pyq-17',
    examType: 'FOUNDATION',
    classLevel: '10',
    subject: 'Mathematics',
    chapterName: 'Quadratic Equations, Arithmetic Progressions & Trigonometry',
    yearTag: 'IIT Foundation / NTSE',
    marksType: '4M Concept',
    questionText:
      'If the sum of the first n terms of an AP is 3n² + 5n, find its 20th term and common difference.',
    solutionText:
      'First term a₁ = S₁ = 3(1)² + 5(1) = 8. S₂ = 3(4) + 10 = 22 ⇒ a₂ = S₂ - S₁ = 14. Common difference d = a₂ - a₁ = 6. Therefore a₂₀ = a₁ + 19d = 8 + 19×6 = 122.',
  },
  {
    id: 'pyq-18',
    examType: 'FOUNDATION',
    classLevel: '9',
    subject: 'Physics',
    chapterName: 'Motion, Laws of Motion, Gravitation, Work/Energy & Sound',
    yearTag: 'Olympiad / Foundation',
    marksType: '4M Concept',
    questionText:
      'A car accelerates uniformly from 18 km/h to 72 km/h in 5 seconds. Calculate the acceleration and distance covered in that time.',
    solutionText:
      'u = 18 × (5/18) = 5 m/s, v = 72 × (5/18) = 20 m/s, t = 5 s. Acceleration a = (v - u)/t = (20 - 5)/5 = 3 m/s². Distance s = ut + ½at² = 5(5) + 0.5(3)(25) = 25 + 37.5 = 62.5 m.',
  },
  {
    id: 'pyq-19',
    examType: 'STATE_BOARD',
    classLevel: '10',
    subject: 'Mathematics',
    chapterName: 'Real Numbers, Sets, Polynomials & Quadratic Equations',
    yearTag: 'State SSC Model Paper',
    marksType: '4M SAQ',
    questionText:
      'Use Euclid’s division algorithm to find the HCF of 900 and 270, and verify that 5 - √3 is irrational.',
    solutionText:
      '900 = 270×3 + 90; 270 = 90×3 + 0 ⇒ HCF = 90. For 5 - √3: assume 5 - √3 = p/q (rational) ⇒ √3 = 5 - p/q = (5q - p)/q, which contradicts √3 being irrational.',
  },
  {
    id: 'pyq-20',
    examType: 'CBSE',
    classLevel: '10',
    subject: 'Mathematics & Science',
    chapterName: 'NCERT Full Class 10 Board Blueprint (Case Study + Competency Qs)',
    yearTag: 'CBSE Sample 2025',
    marksType: '4M Case Study',
    questionText:
      'An electric bulb is connected to a 220 V generator. The current is 0.50 A. What is the power of the bulb and energy consumed in 2 hours in kWh?',
    solutionText:
      'Power P = V × I = 220 × 0.50 = 110 W = 0.11 kW. Energy consumed in 2 hours E = P × t = 0.11 kW × 2 h = 0.22 kWh.',
  },
  {
    id: 'pyq-21',
    examType: 'BRAIN_GYM',
    classLevel: '5',
    subject: 'Brain Gym',
    chapterName: 'LCM/HCF Speed Drills, Percentages, Mirror Images & Olympiad Prep',
    yearTag: 'Primary IMO Practice',
    marksType: 'Fun Puzzle',
    questionText:
      'Riya runs around a 400 m park in 4 minutes, and Aarav runs around it in 6 minutes. If they start together at 7:00 AM, when will they meet again at the starting point?',
    solutionText:
      'Find the LCM of 4 minutes and 6 minutes. Multiples of 4: 4, 8, 12... Multiples of 6: 6, 12... So LCM(4, 6) = 12 minutes. They meet again at 7:12 AM!',
  },
  {
    id: 'pyq-22',
    examType: 'BRAIN_GYM',
    classLevel: '3',
    subject: 'Brain Gym',
    chapterName: 'Times Tables Sprint (2–12), Fractions & Calendar Logic',
    yearTag: 'Primary Brain Gym',
    marksType: 'Mental Maths',
    questionText:
      'If 1 pencil box holds 8 pencils, how many pencils are there in 7 boxes? Also, if you share them equally among 4 friends, how many does each friend get?',
    solutionText:
      'Step 1: Total pencils = 7 × 8 = 56 pencils. Step 2: Pencils per friend = 56 ÷ 4 = 14 pencils each!',
  },
];
