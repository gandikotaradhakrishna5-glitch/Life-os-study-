-- ==========================================
-- LIFE OS COMBINED SYLLABUS & PYQ SEED DATA
-- Idempotent seed script for Supabase (ximdytctkkbekbnzeqjz)
-- ==========================================

do $$
begin
  -- 1. Seed JEE Main & Advanced Chapters (Class 11 & 12)
  if not exists (select 1 from public.jee_chapters) then
    insert into public.jee_chapters (class_level, subject, chapter_name, weightage_tag) values
    ('11', 'Mathematics', 'Sets, Relations and Functions', 'High'),
    ('11', 'Mathematics', 'Complex Numbers and Quadratic Equations', 'High'),
    ('11', 'Mathematics', 'Permutations, Combinations & Binomial Theorem', 'High'),
    ('11', 'Mathematics', 'Sequences and Series', 'Medium'),
    ('11', 'Mathematics', 'Straight Lines & Conic Sections (Circles, Parabola, Ellipse, Hyperbola)', 'High'),
    ('11', 'Mathematics', 'Limits, Continuity and Differentiability', 'High'),
    ('12', 'Mathematics', 'Matrices and Determinants', 'High'),
    ('12', 'Mathematics', 'Integral Calculus & Differential Equations', 'High'),
    ('12', 'Mathematics', 'Vectors and 3D Geometry', 'High'),
    ('12', 'Mathematics', 'Probability & Statistics', 'Medium'),

    ('11', 'Physics', 'Kinematics & Laws of Motion', 'Medium'),
    ('11', 'Physics', 'Work, Energy and Power', 'High'),
    ('11', 'Physics', 'Rotational Motion & Moment of Inertia', 'High'),
    ('11', 'Physics', 'Gravitation & Properties of Solids/Fluids', 'Medium'),
    ('11', 'Physics', 'Thermodynamics & Kinetic Theory of Gases', 'High'),
    ('11', 'Physics', 'Oscillations and Waves', 'Medium'),
    ('12', 'Physics', 'Electrostatics & Current Electricity', 'High'),
    ('12', 'Physics', 'Magnetic Effects of Current, EMI & AC', 'High'),
    ('12', 'Physics', 'Ray Optics & Wave Optics', 'High'),
    ('12', 'Physics', 'Modern Physics & Semiconductor Electronics', 'High'),

    ('11', 'Chemistry', 'Some Basic Concepts & Atomic Structure', 'Medium'),
    ('11', 'Chemistry', 'Chemical Bonding and Molecular Structure', 'High'),
    ('11', 'Chemistry', 'Chemical Thermodynamics & Equilibrium', 'High'),
    ('11', 'Chemistry', 'General Organic Chemistry (GOC) & Hydrocarbons', 'High'),
    ('12', 'Chemistry', 'Solutions, Electrochemistry & Chemical Kinetics', 'High'),
    ('12', 'Chemistry', 'd & f Block Elements and Coordination Compounds', 'High'),
    ('12', 'Chemistry', 'Aldehydes, Ketones, Carboxylic Acids & Amines', 'High'),
    ('12', 'Chemistry', 'Biomolecules & Practical Organic Chemistry', 'Medium'),
    -- Class 6-10 IIT Foundation
    ('6', 'Mathematics', 'Number System, Integers, Fractions & Decimals', 'Foundation'),
    ('6', 'Physics', 'Motion and Measurement of Distances, Light & Shadows', 'Foundation'),
    ('7', 'Mathematics', 'Rational Numbers, Algebraic Expressions & Simple Equations', 'Foundation'),
    ('7', 'Physics', 'Motion and Time, Heat, Electric Current and Its Effects', 'Foundation'),
    ('8', 'Mathematics', 'Linear Equations, Squares, Cubes, Factorisation & Identities', 'Foundation'),
    ('8', 'Physics', 'Force and Pressure, Friction, Sound & Chemical Effects of Current', 'Foundation'),
    ('9', 'Mathematics', 'Number Systems, Polynomials, Linear Equations & Coordinate Geometry', 'Foundation'),
    ('9', 'Physics', 'Motion, Laws of Motion, Gravitation, Work/Energy & Sound', 'Foundation'),
    ('10', 'Mathematics', 'Quadratic Equations, Arithmetic Progressions & Trigonometry', 'Foundation'),
    ('10', 'Physics', 'Light Reflection/Refraction, Electricity & Magnetic Effects', 'Foundation');
  end if;

  -- 2. Seed Class 1–12 Indian State Boards, CBSE, ICSE & IPE Chapters
  if not exists (select 1 from public.board_chapters) then
    insert into public.board_chapters (state_name, board, class_level, subject, chapter_name, ipe_blueprint, is_gunshot) values
    -- Class 1-5 Primary Starter Pack
    ('All States', 'NCERT_STATE', '1', 'Mathematics', 'Shapes & Space, Numbers 1 to 100, Addition & Subtraction', 'Activity & Worksheet', true),
    ('All States', 'NCERT_STATE', '1', 'English & EVS', 'Alphabet Phonics, My Family, Plants & Animals Around Us', 'Reading & Oral', true),
    ('All States', 'NCERT_STATE', '2', 'Mathematics', 'Counting in Tens, Patterns, Footprints & Jugs and Mugs', 'Worksheet & Mental Maths', true),
    ('All States', 'NCERT_STATE', '3', 'Mathematics', 'Where to Look From, Fun with Numbers, Give and Take & Time Goes On', 'FA / SA Exam Pattern', true),
    ('All States', 'NCERT_STATE', '3', 'EVS', 'Poonam''s Day Out, Water O Water, Our First School & Foods We Eat', 'FA / SA Exam Pattern', true),
    ('All States', 'NCERT_STATE', '4', 'Mathematics', 'Building with Bricks, Trip to Bhopal, Halves & Quarters, Tables and Shares', 'FA / SA Exam Pattern', true),
    ('All States', 'NCERT_STATE', '5', 'Mathematics', 'The Fish Tale, Shapes and Angles, Multiples & Factors, Area and Its Boundary', 'Olympiad + SA Exam', true),

    -- Class 10 Multi-State, CBSE & ICSE
    ('Telangana', 'TG_STATE', '10', 'Mathematics', 'Real Numbers, Sets, Polynomials & Quadratic Equations', 'TS SSC 8M/4M/2M', true),
    ('Andhra Pradesh', 'AP_STATE', '10', 'Mathematics', 'Real Numbers, Coordinate Geometry, Similar Triangles & Trigonometry', 'AP SSC 100M Paper', true),
    ('Maharashtra', 'MH_STATE', '10', 'Algebra & Geometry', 'Linear Equations, Quadratic Equations, Similarity & Pythagoras Theorem', 'SSC 40M+40M', true),
    ('Karnataka', 'KA_STATE', '10', 'Mathematics', 'Arithmetic Progressions, Triangles, Pair of Linear Equations & Circles', 'KSEAB SSLC 80M', true),
    ('Tamil Nadu', 'TN_STATE', '10', 'Mathematics', 'Relations and Functions, Numbers & Sequences, Algebra & Geometry', 'TN SSLC 100M', true),
    ('All States', 'CBSE', '10', 'Mathematics & Science', 'NCERT Full Class 10 Board Blueprint (Case Study + Competency Qs)', 'CBSE 80M Board', true),
    ('All States', 'ICSE', '10', 'Physics, Chemistry & Maths', 'CISCE Class 10 Board Blueprint (Section A + Section B)', 'ICSE 80M Board', true),

    -- Class 11 (1st Year)
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1A', 'Functions & Mathematical Induction', '2x7M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1A', 'Matrices', '1x7M + 1x4M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1A', 'Product of Vectors & Properties of Triangles', '2x7M + 2x4M + 1x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1A', 'Trigonometric Ratios up to Transformations', '1x7M + 1x4M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1B', 'The Straight Line & Pair of Straight Lines', '3x7M + 1x4M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1B', 'Direction Cosines and Direction Ratios', '1x7M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Maths 1B', 'Differentiation & Applications of Derivatives', '3x7M + 2x4M + 4x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Physics', 'Work, Energy and Power', '1x8M + 1x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Physics', 'Oscillations & Thermodynamics', '2x8M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Physics', 'Systems of Particles and Rotational Motion', '2x4M + 1x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Chemistry', 'Atomic Structure & Periodic Classification', '2x8M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Chemistry', 'Chemical Bonding & Organic Chemistry Hydrocarbons', '1x8M + 3x4M + 1x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'English', 'Prose, Poetry Annotations & Section C Grammar', 'Full Paper Blueprint', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '11', 'Sanskrit', 'Padyabhagah, Gadyabhagah & Sandhi/Samasa Grammar', 'Full Paper Blueprint', true),

    -- Class 12 (2nd Year)
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Maths 2A', 'Complex Numbers, De Moivre''s Theorem & Theory of Equations', '2x7M + 2x4M + 4x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Maths 2A', 'Binomial Theorem, Probability & Random Variables', '5x7M + 2x4M + 2x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Maths 2B', 'Circle, System of Circles & Conic Sections', '3x7M + 5x4M + 4x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Maths 2B', 'Indefinite, Definite Integration & Differential Equations', '4x7M + 2x4M + 4x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Physics', 'Waves, Current Electricity & Nuclei/Semiconductors', '3x8M + 2x4M + 3x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Chemistry', 'Electrochemistry, Chemical Kinetics & Organic Name Reactions', '2x8M + 2x4M + 3x2M', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'English', '2nd Year Prose, Poetry, Non-Detailed & Grammar', 'Full Paper Blueprint', true),
    ('Telangana / Andhra Pradesh', 'BOTH', '12', 'Sanskrit', '2nd Year Padyam, Gadyam, Non-Detailed & Grammar', 'Full Paper Blueprint', true);
  end if;

  -- 3. Seed Previous Year Questions (TG IPE, AP IPE, Foundation, Brain Gym & JEE Main)
  if not exists (select 1 from public.previous_questions) then
    insert into public.previous_questions (exam_type, class_level, subject, chapter_name, year_tag, marks_type, question_text, solution_text) values
    ('TG_IPE', '11', 'Physics', 'Work, Energy and Power', 'TS IPE Mar 2025', '8M LAQ', 'State and prove law of conservation of energy in case of a freely falling body. A machine gun fires 360 bullets per minute and each bullet travels with a velocity of 600 m/s. If the mass of each bullet is 5 gm, find the power of the machine gun.', 'Total mechanical energy E = K + U = mgh remains constant at points A, B, and C. Power P = (n·m·v²)/(2t) = (360 × 0.005 × 600²)/(2 × 60) = 5400 W = 5.4 kW.'),
    ('TG_IPE', '11', 'Maths 1B', 'Pair of Straight Lines', 'TS IPE Mar 2024', '7M LAQ', 'Show that the product of perpendicular distances from a point (α, β) to the pair of straight lines ax² + 2hxy + by² = 0 is |aα² + 2hαβ + bβ²| / √((a-b)² + 4h²).', 'Represent ax² + 2hxy + by² = (l₁x + m₁y)(l₂x + m₂y), multiply perpendicular distances p₁·p₂, and substitute l₁l₂ = a, m₁m₂ = b, l₁m₂ + l₂m₁ = 2h.'),
    ('AP_IPE', '11', 'Chemistry', 'Atomic Structure', 'AP IPE Mar 2025', '8M LAQ', 'What are the postulates of Bohr''s model of hydrogen atom? Discuss the importance of this model to explain various series of line spectra in hydrogen atom.', '1. Electrons revolve in stationary circular orbits with angular momentum mvr = nh/2π. 2. Radiation is emitted/absorbed during transitions ΔE = hν. Explains Lyman (UV), Balmer (Visible), Paschen, Brackett, and Pfund (IR) series.'),
    ('JEE', '11', 'Physics', 'Rotational Motion & Moment of Inertia', 'JEE Main 2025', '+4/-1 MCQ', 'A uniform solid cylinder of mass M and radius R rolls without slipping down an inclined plane of angle θ. Find its linear acceleration.', 'Using a = g·sinθ / (1 + I/MR²) and I = ½MR² for a solid cylinder, linear acceleration a = (2/3)g·sinθ.'),
    ('FOUNDATION', '10', 'Mathematics', 'Quadratic Equations, Arithmetic Progressions & Trigonometry', 'IIT Foundation / NTSE', '4M Concept', 'If the sum of the first n terms of an AP is 3n² + 5n, find its 20th term and common difference.', 'a₁ = S₁ = 8, S₂ = 22 ⇒ a₂ = 14, d = 6, so a₂₀ = 8 + 19×6 = 122.'),
    ('BRAIN_GYM', '5', 'Brain Gym', 'LCM/HCF Speed Drills', 'Primary IMO Practice', 'Fun Puzzle', 'Riya runs around a park in 4 minutes, Aarav in 6 minutes. Starting together at 7:00 AM, when do they meet again?', 'LCM(4, 6) = 12 minutes → 7:12 AM.');
  end if;
end $$;
