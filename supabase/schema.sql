-- ==========================================
-- LIFE OS MASTER SCHEMA (ximdytctkkbekbnzeqjz)
-- Complete PostgreSQL / Supabase Migration + Hardened RLS + Seed Data
-- ==========================================

-- 1. Profiles & Subscription Plans
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  role text check (role in ('student', 'admin')) default 'student',
  plan text check (plan in ('free', 'plus', 'pro')) default 'free',
  xp integer default 0,
  streak_days integer default 1,
  active_subject text default 'Maths 1A',
  is_studying boolean default false,
  created_at timestamptz default now()
);

-- Helper: Security-definer admin check for RLS policies
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 2. Enforce Maximum 3 Admins at Database Level & Prevent Self-Role Escalation
create or replace function public.check_admin_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Prevent non-admin authenticated callers from elevating their own role
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Only an administrator can modify user roles.';
    end if;
  end if;

  if new.role = 'admin' and (old is null or old.role <> 'admin') then
    if (select count(*) from public.profiles where role = 'admin') >= 3 then
      raise exception 'Maximum limit of 3 admins reached.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_max_three_admins on public.profiles;
create trigger enforce_max_three_admins
before insert or update on public.profiles
for each row execute function public.check_admin_limit();

-- Prevent regular students from changing their own role or subscription plan via API
create or replace function public.protect_sensitive_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    new.role := old.role;
    new.plan := old.plan;
  end if;
  return new;
end;
$$;

drop trigger if exists lock_role_and_plan on public.profiles;
create trigger lock_role_and_plan
before update on public.profiles
for each row execute function public.protect_sensitive_profile_fields();

-- 3. Auto-create Profile on Signup (Auto-assigns Admin #1 to your email)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when lower(new.email) = 'gandikotaradhakrishna5@gmail.com' then 'admin' else 'student' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 4. Timetable Tasks & Smart Notes
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  subject text,
  due_time text,
  completed boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  subject text,
  content text not null,
  is_formula boolean default false,
  updated_at timestamptz default now()
);

-- 5. JEE Syllabus & Progress
create table if not exists public.jee_chapters (
  id serial primary key,
  class_level text check (class_level in ('11', '12')) not null,
  subject text check (subject in ('Mathematics', 'Physics', 'Chemistry')) not null,
  chapter_name text not null,
  weightage_tag text default 'Medium'
);

create table if not exists public.user_chapter_progress (
  user_id uuid references public.profiles(id) on delete cascade,
  chapter_id integer references public.jee_chapters(id) on delete cascade,
  status text check (status in ('not_started', 'revising', 'mastered')) default 'not_started',
  updated_at timestamptz default now(),
  primary key (user_id, chapter_id)
);

-- 6. TG & AP Intermediate Board Syllabus & Progress
create table if not exists public.board_chapters (
  id serial primary key,
  board text check (board in ('TG', 'AP', 'BOTH')) default 'BOTH',
  class_level text check (class_level in ('11', '12')) not null,
  subject text not null,
  chapter_name text not null,
  ipe_blueprint text not null,
  is_gunshot boolean default false
);

create table if not exists public.user_board_progress (
  user_id uuid references public.profiles(id) on delete cascade,
  chapter_id integer references public.board_chapters(id) on delete cascade,
  status text check (status in ('not_started', 'revising', 'mastered')) default 'not_started',
  updated_at timestamptz default now(),
  primary key (user_id, chapter_id)
);

-- 7. Previous Year Questions (JEE + TG/AP IPE)
create table if not exists public.previous_questions (
  id serial primary key,
  exam_type text check (exam_type in ('JEE', 'TG_IPE', 'AP_IPE')) not null,
  class_level text check (class_level in ('11', '12')) not null,
  subject text not null,
  chapter_name text not null,
  year_tag text not null,
  marks_type text not null,
  question_text text not null,
  solution_text text not null
);

-- 8. Payments Ledger (UPI QR / Razorpay) & Global Monetization Control
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  plan_purchased text check (plan_purchased in ('plus', 'pro')) not null,
  amount_inr integer not null,
  gateway_order_id text unique not null,
  gateway_payment_id text,
  status text check (status in ('created', 'pending', 'paid', 'failed')) default 'created',
  created_at timestamptz default now()
);

create table if not exists public.monetization_config (
  id integer primary key default 1 check (id = 1),
  free_tier_ads_enabled boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz default now()
);

insert into public.monetization_config (id, free_tier_ads_enabled)
values (1, true)
on conflict (id) do nothing;

-- 9. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.notes enable row level security;
alter table public.jee_chapters enable row level security;
alter table public.user_chapter_progress enable row level security;
alter table public.board_chapters enable row level security;
alter table public.user_board_progress enable row level security;
alter table public.previous_questions enable row level security;
alter table public.payments enable row level security;
alter table public.monetization_config enable row level security;

-- 10. Row-Level Security Policies
-- Profiles: users read/update own profile; admins read/manage all profiles
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id and role = 'student');

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Tasks & Notes: strict owner isolation
drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks" on public.tasks
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own notes" on public.notes;
create policy "Users manage own notes" on public.notes
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Public Curriculum Read + Admin Write
drop policy if exists "Anyone can read JEE syllabus" on public.jee_chapters;
create policy "Anyone can read JEE syllabus" on public.jee_chapters
  for select using (true);

drop policy if exists "Admins manage JEE syllabus" on public.jee_chapters;
create policy "Admins manage JEE syllabus" on public.jee_chapters
  for all using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Anyone can read board syllabus" on public.board_chapters;
create policy "Anyone can read board syllabus" on public.board_chapters
  for select using (true);

drop policy if exists "Admins manage board syllabus" on public.board_chapters;
create policy "Admins manage board syllabus" on public.board_chapters
  for all using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Anyone can read PYQs" on public.previous_questions;
create policy "Anyone can read PYQs" on public.previous_questions
  for select using (true);

drop policy if exists "Admins manage PYQs" on public.previous_questions;
create policy "Admins manage PYQs" on public.previous_questions
  for all using (public.is_admin())
  with check (public.is_admin());

-- Progress Trackers: strict owner isolation
drop policy if exists "Users manage own JEE progress" on public.user_chapter_progress;
create policy "Users manage own JEE progress" on public.user_chapter_progress
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own board progress" on public.user_board_progress;
create policy "Users manage own board progress" on public.user_board_progress
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Payments: students read & insert own; admins read & update all
drop policy if exists "Users view own payments" on public.payments;
create policy "Users view own payments" on public.payments
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users create own payments" on public.payments;
create policy "Users create own payments" on public.payments
  for insert with check (auth.uid() = user_id);

drop policy if exists "Admins update payments" on public.payments;
create policy "Admins update payments" on public.payments
  for update using (public.is_admin())
  with check (public.is_admin());

-- Global Monetization Config: signed-in read, admin write
drop policy if exists "Signed in users read monetization config" on public.monetization_config;
create policy "Signed in users read monetization config" on public.monetization_config
  for select using (auth.uid() is not null);

drop policy if exists "Admins update monetization config" on public.monetization_config;
create policy "Admins update monetization config" on public.monetization_config
  for all using (public.is_admin())
  with check (public.is_admin());

-- 11. Seed Data (Idempotent — runs cleanly once on empty tables)
do $$
begin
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
    ('12', 'Chemistry', 'Biomolecules & Practical Organic Chemistry', 'Medium');
  end if;

  if not exists (select 1 from public.board_chapters) then
    insert into public.board_chapters (board, class_level, subject, chapter_name, ipe_blueprint, is_gunshot) values
    ('BOTH', '11', 'Maths 1A', 'Functions & Mathematical Induction', '2x7M + 2x2M', true),
    ('BOTH', '11', 'Maths 1A', 'Matrices', '1x7M + 1x4M + 2x2M', true),
    ('BOTH', '11', 'Maths 1A', 'Product of Vectors & Properties of Triangles', '2x7M + 2x4M + 1x2M', true),
    ('BOTH', '11', 'Maths 1A', 'Trigonometric Ratios up to Transformations', '1x7M + 1x4M + 2x2M', true),
    ('BOTH', '11', 'Maths 1B', 'The Straight Line & Pair of Straight Lines', '3x7M + 1x4M + 2x2M', true),
    ('BOTH', '11', 'Maths 1B', 'Direction Cosines and Direction Ratios', '1x7M', true),
    ('BOTH', '11', 'Maths 1B', 'Differentiation & Applications of Derivatives', '3x7M + 2x4M + 4x2M', true),
    ('BOTH', '11', 'Physics', 'Work, Energy and Power', '1x8M + 1x2M', true),
    ('BOTH', '11', 'Physics', 'Oscillations & Thermodynamics', '2x8M + 2x2M', true),
    ('BOTH', '11', 'Physics', 'Systems of Particles and Rotational Motion', '2x4M + 1x2M', true),
    ('BOTH', '11', 'Chemistry', 'Atomic Structure & Periodic Classification', '2x8M', true),
    ('BOTH', '11', 'Chemistry', 'Chemical Bonding & Organic Chemistry Hydrocarbons', '1x8M + 3x4M + 1x2M', true),
    ('BOTH', '11', 'English', 'Prose, Poetry Annotations & Section C Grammar', 'Full Paper Blueprint', true),
    ('BOTH', '11', 'Sanskrit', 'Padyabhagah, Gadyabhagah & Sandhi/Samasa Grammar', 'Full Paper Blueprint', true),
    ('BOTH', '12', 'Maths 2A', 'Complex Numbers, De Moivre''s Theorem & Theory of Equations', '2x7M + 2x4M + 4x2M', true),
    ('BOTH', '12', 'Maths 2A', 'Binomial Theorem, Probability & Random Variables', '5x7M + 2x4M + 2x2M', true),
    ('BOTH', '12', 'Maths 2B', 'Circle, System of Circles & Conic Sections', '3x7M + 5x4M + 4x2M', true),
    ('BOTH', '12', 'Maths 2B', 'Indefinite, Definite Integration & Differential Equations', '4x7M + 2x4M + 4x2M', true),
    ('BOTH', '12', 'Physics', 'Waves, Current Electricity & Nuclei/Semiconductors', '3x8M + 2x4M + 3x2M', true),
    ('BOTH', '12', 'Chemistry', 'Electrochemistry, Chemical Kinetics & Organic Name Reactions', '2x8M + 2x4M + 3x2M', true),
    ('BOTH', '12', 'English', '2nd Year Prose, Poetry, Non-Detailed & Grammar', 'Full Paper Blueprint', true),
    ('BOTH', '12', 'Sanskrit', '2nd Year Padyam, Gadyam, Non-Detailed & Grammar', 'Full Paper Blueprint', true);
  end if;

  if not exists (select 1 from public.previous_questions) then
    insert into public.previous_questions (exam_type, class_level, subject, chapter_name, year_tag, marks_type, question_text, solution_text) values
    ('TG_IPE', '11', 'Physics', 'Work, Energy and Power', 'TS IPE Mar 2025', '8M LAQ', 'State and prove law of conservation of energy in case of a freely falling body. A machine gun fires 360 bullets per minute and each bullet travels with a velocity of 600 m/s. If the mass of each bullet is 5 gm, find the power of the machine gun.', 'Total mechanical energy E = K + U = mgh remains constant at points A, B, and C. Power P = (n·m·v²)/(2t) = (360 × 0.005 × 600²)/(2 × 60) = 5400 W = 5.4 kW.'),
    ('TG_IPE', '11', 'Maths 1B', 'Pair of Straight Lines', 'TS IPE Mar 2024', '7M LAQ', 'Show that the product of perpendicular distances from a point (α, β) to the pair of straight lines ax² + 2hxy + by² = 0 is |aα² + 2hαβ + bβ²| / √((a-b)² + 4h²).', 'Represent ax² + 2hxy + by² = (l₁x + m₁y)(l₂x + m₂y), multiply perpendicular distances p₁·p₂, and substitute l₁l₂ = a, m₁m₂ = b, l₁m₂ + l₂m₁ = 2h.'),
    ('AP_IPE', '11', 'Chemistry', 'Atomic Structure', 'AP IPE Mar 2025', '8M LAQ', 'What are the postulates of Bohr''s model of hydrogen atom? Discuss the importance of this model to explain various series of line spectra in hydrogen atom.', '1. Electrons revolve in stationary circular orbits with angular momentum mvr = nh/2π. 2. Radiation is emitted/absorbed during transitions ΔE = hν. Explains Lyman (UV), Balmer (Visible), Paschen, Brackett, and Pfund (IR) series.'),
    ('JEE', '11', 'Physics', 'Rotational Motion & Moment of Inertia', 'JEE Main 2025', '+4/-1 MCQ', 'A uniform solid cylinder of mass M and radius R rolls without slipping down an inclined plane of angle θ. Find its linear acceleration.', 'Using a = g·sinθ / (1 + I/MR²) and I = ½MR² for a solid cylinder, linear acceleration a = (2/3)g·sinθ.');
  end if;
end $$;
