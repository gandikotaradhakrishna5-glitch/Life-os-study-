-- ==========================================
-- LIFE OS MASTER SCHEMA (ximdytctkkbekbnzeqjz)
-- Complete PostgreSQL / Supabase Migration + Hardened RLS + Seed Data
-- ==========================================

-- 1. Profiles & Subscription Plans
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  class_level text default '11',
  state_name text default 'Telangana',
  role text check (role in ('student', 'teacher', 'admin')) default 'student',
  plan text check (plan in ('free', 'plus', 'pro')) default 'free',
  xp integer default 0,
  streak_days integer default 1,
  active_subject text default 'Maths 1A',
  is_studying boolean default false,
  last_study_date date,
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
  is_mistake boolean default false,
  is_resolved boolean default false,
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
  billing_cycle text check (billing_cycle in ('monthly', 'annual', 'exam_pass')) default 'monthly',
  amount_inr integer not null,
  promo_code text default '',
  payment_method text default 'upi',
  gateway_order_id text unique not null,
  gateway_payment_id text,
  status text check (status in ('created', 'pending', 'paid', 'failed')) default 'created',
  created_at timestamptz default now()
);

alter table public.payments
  add column if not exists billing_cycle text default 'monthly',
  add column if not exists promo_code text default '',
  add column if not exists payment_method text default 'upi';

create table if not exists public.monetization_config (
  id integer primary key default 1 check (id = 1),
  free_tier_ads_enabled boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz default now()
);

insert into public.monetization_config (id, free_tier_ads_enabled)
values (1, true)
on conflict (id) do nothing;

create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  upi_id text not null default 'gandikotaradhakrishna5@okaxis',
  upi_merchant_name text not null default 'LIFE OS',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz default now()
);

insert into public.app_settings (id, upi_id, upi_merchant_name)
values (1, 'gandikotaradhakrishna5@okaxis', 'LIFE OS')
on conflict (id) do nothing;

-- ==========================================
-- 9. LIFE OS AUTOMATED XP & STREAK ENGINE
-- ==========================================

-- Ensure required columns exist when upgrading an existing database
alter table public.profiles
  add column if not exists last_study_date date,
  add column if not exists class_level text default '11',
  add column if not exists state_name text default 'Telangana';

alter table public.notes
  add column if not exists is_mistake boolean default false,
  add column if not exists is_resolved boolean default false;

-- Reusable Helper Function to Award XP & Maintain Daily Streak (IST)
create or replace function public.award_student_xp(p_user_id uuid, p_xp_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last_date date;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_user_id is null or p_xp_amount <= 0 then
    return;
  end if;

  select last_study_date into v_last_date
  from public.profiles
  where id = p_user_id;

  update public.profiles
  set
    xp = coalesce(xp, 0) + p_xp_amount,
    streak_days = case
      when v_last_date = v_today then coalesce(streak_days, 1)
      when v_last_date = v_today - interval '1 day' then coalesce(streak_days, 0) + 1
      else 1
    end,
    last_study_date = v_today
  where id = p_user_id;
end;
$$;

-- Trigger on Timetable Tasks (+10 XP when marked completed)
create or replace function public.trg_task_completed_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.completed = true and (old is null or old.completed = false) then
    perform public.award_student_xp(new.user_id, 10);
  end if;
  return new;
end;
$$;

drop trigger if exists on_task_completed_xp on public.tasks;
create trigger on_task_completed_xp
after insert or update of completed on public.tasks
for each row execute function public.trg_task_completed_xp();

-- Trigger on JEE / NEET / IIT Foundation Chapter Mastery (+15 XP)
create or replace function public.trg_jee_chapter_mastered_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'mastered' and (old is null or old.status <> 'mastered') then
    perform public.award_student_xp(new.user_id, 15);
  end if;
  return new;
end;
$$;

drop trigger if exists on_jee_chapter_mastered_xp on public.user_chapter_progress;
create trigger on_jee_chapter_mastered_xp
after insert or update of status on public.user_chapter_progress
for each row execute function public.trg_jee_chapter_mastered_xp();

-- Trigger on Board / State Syllabus Chapter Mastery (+15 XP)
create or replace function public.trg_board_chapter_mastered_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'mastered' and (old is null or old.status <> 'mastered') then
    perform public.award_student_xp(new.user_id, 15);
  end if;
  return new;
end;
$$;

drop trigger if exists on_board_chapter_mastered_xp on public.user_board_progress;
create trigger on_board_chapter_mastered_xp
after insert or update of status on public.user_board_progress
for each row execute function public.trg_board_chapter_mastered_xp();

-- Trigger on Mistake Vault Resolution (+10 XP when a mistake is resolved)
create or replace function public.trg_mistake_resolved_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_mistake = true and new.is_resolved = true and (old is null or old.is_resolved = false) then
    perform public.award_student_xp(new.user_id, 10);
  end if;
  return new;
end;
$$;

drop trigger if exists on_mistake_resolved_xp on public.notes;
create trigger on_mistake_resolved_xp
after insert or update of is_resolved on public.notes
for each row execute function public.trg_mistake_resolved_xp();

-- 10. Enable Row-Level Security (RLS)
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
alter table public.app_settings enable row level security;

-- 11. Row-Level Security Policies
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

-- Payments: students read & insert own (status='pending'); admins read & update all
drop policy if exists "Users view own payments" on public.payments;
create policy "Users view own payments" on public.payments
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users create own payments" on public.payments;
create policy "Users create own payments" on public.payments
  for insert with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Admins update payments" on public.payments;
create policy "Admins update payments" on public.payments
  for update using (public.is_admin())
  with check (public.is_admin());

-- App Payment Settings (UPI ID): signed-in read, admin write
drop policy if exists "Signed in users read app settings" on public.app_settings;
create policy "Signed in users read app settings" on public.app_settings
  for select using (auth.uid() is not null);

drop policy if exists "Admins manage app settings" on public.app_settings;
create policy "Admins manage app settings" on public.app_settings
  for all using (public.is_admin())
  with check (public.is_admin());

-- Atomic Admin Payment Approval & Rejection Helpers
create or replace function public.approve_upi_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can approve payments.';
  end if;

  select * into v_payment from public.payments where id = p_payment_id;
  if not found then
    raise exception 'Payment record not found.';
  end if;

  update public.payments
  set status = 'paid'
  where id = p_payment_id;

  if v_payment.user_id is not null then
    update public.profiles
    set plan = v_payment.plan_purchased
    where id = v_payment.user_id;
  end if;
end;
$$;

create or replace function public.reject_upi_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can reject payments.';
  end if;

  update public.payments
  set status = 'failed'
  where id = p_payment_id;
end;
$$;

-- Global Monetization Config: signed-in read, admin write
drop policy if exists "Signed in users read monetization config" on public.monetization_config;
create policy "Signed in users read monetization config" on public.monetization_config
  for select using (auth.uid() is not null);

drop policy if exists "Admins update monetization config" on public.monetization_config;
create policy "Admins update monetization config" on public.monetization_config
  for all using (public.is_admin())
  with check (public.is_admin());

-- 12. Seed Data (Idempotent — runs cleanly once on empty tables)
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

-- ==========================================
-- 13. LIFE OS: CURATED STUDY SOURCES & TEXTBOOK VAULT
-- ==========================================

create table if not exists public.study_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text not null,
  category text not null check (category in ('Textbook', 'PYQ & Model Papers', 'Video Lectures', 'Interactive Labs', 'Competitive Prep')),
  class_range text not null,
  board_tag text default 'ALL',
  subject text default 'All Subjects',
  resource_url text not null,
  description text,
  is_official boolean default true,
  created_at timestamptz default now()
);

alter table public.study_resources enable row level security;

drop policy if exists "Anyone can read study resources" on public.study_resources;
create policy "Anyone can read study resources" on public.study_resources
  for select using (true);

drop policy if exists "Admins and teachers manage study resources" on public.study_resources;
create policy "Admins and teachers manage study resources" on public.study_resources
  for all using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'teacher')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'teacher')
    )
  );

do $$
begin
  if not exists (select 1 from public.study_resources) then
    insert into public.study_resources (title, provider, category, class_range, board_tag, subject, resource_url, description, is_official) values
    ('NCERT Official E-Textbooks (Class 1–12 PDF)', 'NCERT Govt of India', 'Textbook', '1-12', 'ALL', 'All Subjects', 'https://ncert.nic.in/textbook.php', 'Free chapter-wise official NCERT textbooks for Maths, Physics, Chemistry, Biology & English.', true),
    ('Telangana SCERT E-Textbooks (Class 1–10 & Inter)', 'TG SCERT', 'Textbook', '1-12', 'TG_STATE', 'All Subjects', 'https://scert.telangana.gov.in/e-Textbooks.htm', 'Official Telangana State Board textbooks in English, Telugu & Urdu mediums.', true),
    ('Andhra Pradesh SCERT Textbooks & Question Banks', 'AP SCERT', 'Textbook', '1-12', 'AP_STATE', 'All Subjects', 'https://cse.ap.gov.in/', 'Official AP State Board textbooks, blueprints, and model papers.', true),
    ('DIKSHA National Digital Infrastructure (QR Lessons)', 'Ministry of Education', 'Video Lectures', '1-12', 'ALL', 'All Subjects', 'https://diksha.gov.in/', 'State-wise & CBSE QR-linked video explanations, worksheets, and interactive quizzes.', true),
    ('NTA Abhyas & Official JEE/NEET Mock Portal', 'National Testing Agency', 'Competitive Prep', '11-12', 'JEE_NEET', 'MPC & BiPC', 'https://www.nta.ac.in/Downloads', 'Official NTA previous year question papers and CBT mock test practice.', true),
    ('TSBIE IPE Model Question Papers & Blueprints', 'TSBIE Telangana', 'PYQ & Model Papers', '11-12', 'TG_STATE', 'MPC / BiPC / Commerce', 'https://tsbie.cgg.gov.in/', 'Official 1st & 2nd Year Intermediate Public Exam model papers and weightage.', true),
    ('CBSE Academic Sample Question Papers & Marking Scheme', 'CBSE Academic', 'PYQ & Model Papers', '9-12', 'CBSE', 'All Subjects', 'https://cbseacademic.nic.in/SQP_CLASSXII_2024-25.html', 'Official CBSE sample papers with step-by-step marking schemes.', true),
    ('Khan Academy India (Class 1–12 Maths & Science)', 'Khan Academy', 'Video Lectures', '1-12', 'ALL', 'Maths & Science', 'https://www.khanacademy.org/', 'Free mastery-based practice exercises and crystal-clear concept videos.', true),
    ('PhET Interactive Science & Maths Simulations', 'University of Colorado', 'Interactive Labs', '6-12', 'ALL', 'Physics, Chemistry & Maths', 'https://phet.colorado.edu/', 'Hands-on visual simulations for circuits, optics, waves, chemical reactions, and graphs.', true),
    ('OLabs (Online Labs for Class 9–12 Practicals)', 'MeitY Govt of India', 'Interactive Labs', '9-12', 'ALL', 'Physics, Chemistry & Biology', 'https://www.olabs.edu.in/', 'Virtual lab experiments, viva voce questions, and procedure simulators for board practicals.', true),
    ('MIT OpenCourseWare — Highlights for High School', 'MIT OCW', 'Competitive Prep', '11-12', 'JEE_NEET', 'Physics & Calculus', 'https://ocw.mit.edu/high-school/', 'Deep conceptual lectures and problem-solving for JEE Advanced aspirants.', true);
  end if;
end $$;

