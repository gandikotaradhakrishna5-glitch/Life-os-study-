import type { JeeChapter } from '../types';

export const JEE_SYLLABUS: JeeChapter[] = [
  // CLASS 11 PHYSICS
  { id: 1, classLevel: '11', subject: 'Physics', chapterName: 'Units, Dimensions & Error Analysis', weightage: 'High', oneDayPriority: true },
  { id: 2, classLevel: '11', subject: 'Physics', chapterName: 'Kinematics (1D & Projectile Motion)', weightage: 'Medium', oneDayPriority: false },
  { id: 3, classLevel: '11', subject: 'Physics', chapterName: 'Laws of Motion & Friction', weightage: 'High', oneDayPriority: true },
  { id: 4, classLevel: '11', subject: 'Physics', chapterName: 'Work, Energy & Power', weightage: 'High', oneDayPriority: true },
  { id: 5, classLevel: '11', subject: 'Physics', chapterName: 'Rotational Motion & Moment of Inertia', weightage: 'High', oneDayPriority: true },
  { id: 6, classLevel: '11', subject: 'Physics', chapterName: 'Gravitation', weightage: 'Medium', oneDayPriority: true },
  { id: 7, classLevel: '11', subject: 'Physics', chapterName: 'Mechanical Properties of Solids & Fluids', weightage: 'Medium', oneDayPriority: false },
  { id: 8, classLevel: '11', subject: 'Physics', chapterName: 'Thermodynamics & Kinetic Theory of Gases', weightage: 'High', oneDayPriority: true },
  { id: 9, classLevel: '11', subject: 'Physics', chapterName: 'Oscillations (SHM) & Waves', weightage: 'Medium', oneDayPriority: false },
  // CLASS 12 PHYSICS
  { id: 10, classLevel: '12', subject: 'Physics', chapterName: 'Electrostatics & Capacitance', weightage: 'High', oneDayPriority: true },
  { id: 11, classLevel: '12', subject: 'Physics', chapterName: 'Current Electricity & Circuits', weightage: 'High', oneDayPriority: true },
  { id: 12, classLevel: '12', subject: 'Physics', chapterName: 'Magnetic Effects of Current & Magnetism', weightage: 'High', oneDayPriority: true },
  { id: 13, classLevel: '12', subject: 'Physics', chapterName: 'Electromagnetic Induction & Alternating Current', weightage: 'High', oneDayPriority: true },
  { id: 14, classLevel: '12', subject: 'Physics', chapterName: 'Electromagnetic Waves', weightage: 'Medium', oneDayPriority: true },
  { id: 15, classLevel: '12', subject: 'Physics', chapterName: 'Ray Optics & Optical Instruments', weightage: 'High', oneDayPriority: true },
  { id: 16, classLevel: '12', subject: 'Physics', chapterName: 'Wave Optics', weightage: 'Medium', oneDayPriority: false },
  { id: 17, classLevel: '12', subject: 'Physics', chapterName: 'Dual Nature of Radiation & Matter', weightage: 'High', oneDayPriority: true },
  { id: 18, classLevel: '12', subject: 'Physics', chapterName: 'Atoms, Nuclei & Semiconductor Electronics', weightage: 'High', oneDayPriority: true },
  // CLASS 11 CHEMISTRY
  { id: 19, classLevel: '11', subject: 'Chemistry', chapterName: 'Mole Concept & Stoichiometry', weightage: 'High', oneDayPriority: true },
  { id: 20, classLevel: '11', subject: 'Chemistry', chapterName: 'Atomic Structure', weightage: 'High', oneDayPriority: true },
  { id: 21, classLevel: '11', subject: 'Chemistry', chapterName: 'Chemical Bonding & Molecular Structure', weightage: 'High', oneDayPriority: true },
  { id: 22, classLevel: '11', subject: 'Chemistry', chapterName: 'Chemical Thermodynamics', weightage: 'High', oneDayPriority: true },
  { id: 23, classLevel: '11', subject: 'Chemistry', chapterName: 'Chemical & Ionic Equilibrium', weightage: 'High', oneDayPriority: false },
  { id: 24, classLevel: '11', subject: 'Chemistry', chapterName: 'Redox Reactions', weightage: 'Medium', oneDayPriority: true },
  { id: 25, classLevel: '11', subject: 'Chemistry', chapterName: 'Periodic Table & Periodicity', weightage: 'Medium', oneDayPriority: true },
  { id: 26, classLevel: '11', subject: 'Chemistry', chapterName: 'General Organic Chemistry (GOC & Isomerism)', weightage: 'High', oneDayPriority: true },
  { id: 27, classLevel: '11', subject: 'Chemistry', chapterName: 'Hydrocarbons (Alkanes, Alkenes, Alkynes, Benzene)', weightage: 'High', oneDayPriority: true },
  // CLASS 12 CHEMISTRY
  { id: 28, classLevel: '12', subject: 'Chemistry', chapterName: 'Solutions & Colligative Properties', weightage: 'High', oneDayPriority: true },
  { id: 29, classLevel: '12', subject: 'Chemistry', chapterName: 'Electrochemistry', weightage: 'High', oneDayPriority: true },
  { id: 30, classLevel: '12', subject: 'Chemistry', chapterName: 'Chemical Kinetics', weightage: 'High', oneDayPriority: true },
  { id: 31, classLevel: '12', subject: 'Chemistry', chapterName: 'd- and f-Block Elements', weightage: 'High', oneDayPriority: true },
  { id: 32, classLevel: '12', subject: 'Chemistry', chapterName: 'Coordination Compounds', weightage: 'High', oneDayPriority: true },
  { id: 33, classLevel: '12', subject: 'Chemistry', chapterName: 'Haloalkanes & Haloarenes', weightage: 'Medium', oneDayPriority: false },
  { id: 34, classLevel: '12', subject: 'Chemistry', chapterName: 'Alcohols, Phenols & Ethers', weightage: 'High', oneDayPriority: true },
  { id: 35, classLevel: '12', subject: 'Chemistry', chapterName: 'Aldehydes, Ketones & Carboxylic Acids', weightage: 'High', oneDayPriority: true },
  { id: 36, classLevel: '12', subject: 'Chemistry', chapterName: 'Amines & Biomolecules', weightage: 'High', oneDayPriority: true },
  // CLASS 11 MATHEMATICS
  { id: 37, classLevel: '11', subject: 'Mathematics', chapterName: 'Sets, Relations & Functions', weightage: 'High', oneDayPriority: true },
  { id: 38, classLevel: '11', subject: 'Mathematics', chapterName: 'Trigonometric Functions & Equations', weightage: 'Medium', oneDayPriority: false },
  { id: 39, classLevel: '11', subject: 'Mathematics', chapterName: 'Complex Numbers & Quadratic Equations', weightage: 'High', oneDayPriority: true },
  { id: 40, classLevel: '11', subject: 'Mathematics', chapterName: 'Permutations & Combinations', weightage: 'High', oneDayPriority: false },
  { id: 41, classLevel: '11', subject: 'Mathematics', chapterName: 'Binomial Theorem', weightage: 'High', oneDayPriority: true },
  { id: 42, classLevel: '11', subject: 'Mathematics', chapterName: 'Sequences & Series (AP, GP, HP)', weightage: 'High', oneDayPriority: true },
  { id: 43, classLevel: '11', subject: 'Mathematics', chapterName: 'Straight Lines & Circles', weightage: 'High', oneDayPriority: true },
  { id: 44, classLevel: '11', subject: 'Mathematics', chapterName: 'Conic Sections (Parabola, Ellipse, Hyperbola)', weightage: 'High', oneDayPriority: true },
  { id: 45, classLevel: '11', subject: 'Mathematics', chapterName: 'Limits & Derivatives', weightage: 'Medium', oneDayPriority: true },
  { id: 46, classLevel: '11', subject: 'Mathematics', chapterName: 'Statistics & Basic Probability', weightage: 'Medium', oneDayPriority: true },
  // CLASS 12 MATHEMATICS
  { id: 47, classLevel: '12', subject: 'Mathematics', chapterName: 'Inverse Trigonometric Functions', weightage: 'Medium', oneDayPriority: true },
  { id: 48, classLevel: '12', subject: 'Mathematics', chapterName: 'Matrices & Determinants', weightage: 'High', oneDayPriority: true },
  { id: 49, classLevel: '12', subject: 'Mathematics', chapterName: 'Continuity, Differentiability & Differentiation', weightage: 'High', oneDayPriority: false },
  { id: 50, classLevel: '12', subject: 'Mathematics', chapterName: 'Applications of Derivatives (Maxima/Minima)', weightage: 'High', oneDayPriority: true },
  { id: 51, classLevel: '12', subject: 'Mathematics', chapterName: 'Indefinite & Definite Integration', weightage: 'High', oneDayPriority: true },
  { id: 52, classLevel: '12', subject: 'Mathematics', chapterName: 'Area Under Curves & Differential Equations', weightage: 'High', oneDayPriority: true },
  { id: 53, classLevel: '12', subject: 'Mathematics', chapterName: 'Vector Algebra', weightage: 'High', oneDayPriority: true },
  { id: 54, classLevel: '12', subject: 'Mathematics', chapterName: 'Three-Dimensional (3D) Geometry', weightage: 'High', oneDayPriority: true },
  { id: 55, classLevel: '12', subject: 'Mathematics', chapterName: 'Probability (Bayes Theorem & Distributions)', weightage: 'High', oneDayPriority: true },

  // CLASS 6 IIT FOUNDATION
  { id: 56, classLevel: '6', subject: 'Mathematics', chapterName: 'Number System, Integers, Fractions & Decimals', weightage: 'Foundation', oneDayPriority: true },
  { id: 57, classLevel: '6', subject: 'Mathematics', chapterName: 'Basic Geometrical Ideas, Mensuration & Algebra Intro', weightage: 'Foundation', oneDayPriority: true },
  { id: 58, classLevel: '6', subject: 'Physics', chapterName: 'Motion and Measurement of Distances, Light & Shadows', weightage: 'Foundation', oneDayPriority: true },
  { id: 59, classLevel: '6', subject: 'Chemistry', chapterName: 'Sorting Materials, Separation of Substances & Changes Around Us', weightage: 'Foundation', oneDayPriority: false },

  // CLASS 7 IIT FOUNDATION
  { id: 60, classLevel: '7', subject: 'Mathematics', chapterName: 'Rational Numbers, Algebraic Expressions & Simple Equations', weightage: 'Foundation', oneDayPriority: true },
  { id: 61, classLevel: '7', subject: 'Mathematics', chapterName: 'Lines and Angles, Triangles, Congruence & Exponents', weightage: 'Foundation', oneDayPriority: true },
  { id: 62, classLevel: '7', subject: 'Physics', chapterName: 'Motion and Time, Heat, Electric Current and Its Effects', weightage: 'Foundation', oneDayPriority: true },
  { id: 63, classLevel: '7', subject: 'Chemistry', chapterName: 'Acids, Bases and Salts & Physical/Chemical Changes', weightage: 'Foundation', oneDayPriority: true },

  // CLASS 8 IIT FOUNDATION
  { id: 64, classLevel: '8', subject: 'Mathematics', chapterName: 'Linear Equations, Squares, Cubes, Factorisation & Identities', weightage: 'Foundation', oneDayPriority: true },
  { id: 65, classLevel: '8', subject: 'Mathematics', chapterName: 'Mensuration, Direct/Inverse Proportions & Graphs', weightage: 'Foundation', oneDayPriority: false },
  { id: 66, classLevel: '8', subject: 'Physics', chapterName: 'Force and Pressure, Friction, Sound & Chemical Effects of Current', weightage: 'Foundation', oneDayPriority: true },
  { id: 67, classLevel: '8', subject: 'Chemistry', chapterName: 'Metals & Non-Metals, Coal, Petroleum & Combustion', weightage: 'Foundation', oneDayPriority: true },

  // CLASS 9 IIT FOUNDATION
  { id: 68, classLevel: '9', subject: 'Mathematics', chapterName: 'Number Systems, Polynomials, Linear Equations & Coordinate Geometry', weightage: 'Foundation', oneDayPriority: true },
  { id: 69, classLevel: '9', subject: 'Mathematics', chapterName: 'Triangles, Circles, Heron Formula & Surface Areas/Volumes', weightage: 'Foundation', oneDayPriority: true },
  { id: 70, classLevel: '9', subject: 'Physics', chapterName: 'Motion, Laws of Motion, Gravitation, Work/Energy & Sound', weightage: 'Foundation', oneDayPriority: true },
  { id: 71, classLevel: '9', subject: 'Chemistry', chapterName: 'Atoms & Molecules, Structure of the Atom & Mole Concept Basics', weightage: 'Foundation', oneDayPriority: true },

  // CLASS 10 IIT FOUNDATION
  { id: 72, classLevel: '10', subject: 'Mathematics', chapterName: 'Quadratic Equations, Arithmetic Progressions & Trigonometry', weightage: 'Foundation', oneDayPriority: true },
  { id: 73, classLevel: '10', subject: 'Mathematics', chapterName: 'Coordinate Geometry, Circles, Probability & Mensuration', weightage: 'Foundation', oneDayPriority: true },
  { id: 74, classLevel: '10', subject: 'Physics', chapterName: 'Light Reflection/Refraction, Electricity & Magnetic Effects', weightage: 'Foundation', oneDayPriority: true },
  { id: 75, classLevel: '10', subject: 'Chemistry', chapterName: 'Chemical Reactions, Periodic Classification & Carbon Compounds', weightage: 'Foundation', oneDayPriority: true },

  // CLASS 1–5 BRAIN GYM & OLYMPIAD MODULES
  { id: 76, classLevel: '1', subject: 'Brain Gym', chapterName: 'Number Bonds to 20, Skip Counting & Shape Patterns', weightage: 'Foundation', oneDayPriority: true },
  { id: 77, classLevel: '1', subject: 'Brain Gym', chapterName: 'Phonics Rhymes, Word Pairs & Visual Logic Puzzles', weightage: 'Foundation', oneDayPriority: true },
  { id: 78, classLevel: '2', subject: 'Brain Gym', chapterName: 'Mental Addition/Subtraction, Clock Reading & Coin Counting', weightage: 'Foundation', oneDayPriority: true },
  { id: 79, classLevel: '2', subject: 'Brain Gym', chapterName: 'Picture Series, Odd-One-Out & Spelling Bees', weightage: 'Foundation', oneDayPriority: true },
  { id: 80, classLevel: '3', subject: 'Brain Gym', chapterName: 'Times Tables Sprint (2–12), Fractions & Calendar Logic', weightage: 'Foundation', oneDayPriority: true },
  { id: 81, classLevel: '3', subject: 'Brain Gym', chapterName: 'Direction Sense, Word Analogies & IMO Starter Puzzles', weightage: 'Foundation', oneDayPriority: true },
  { id: 82, classLevel: '4', subject: 'Brain Gym', chapterName: 'Fast Multiplication Tricks, Perimeter/Area & Factors', weightage: 'Foundation', oneDayPriority: true },
  { id: 83, classLevel: '5', subject: 'Brain Gym', chapterName: 'LCM/HCF Speed Drills, Percentages, Mirror Images & Olympiad Prep', weightage: 'Foundation', oneDayPriority: true },
];
