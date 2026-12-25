-- ============================================================================
-- IELTS ESSENCE — PREMIUM IELTS MOCK TEST PORTAL (Supabase PostgreSQL Schema)
-- Run this entire script inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Extensions
create extension if not exists "uuid-ossp";

-- 2. Custom Enums
do $$ begin
  create type public.user_role as enum ('student', 'instructor', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ielts_track as enum ('academic', 'general');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.test_mode as enum ('full', 'listening', 'reading', 'writing', 'speaking');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attempt_status as enum ('in_progress', 'submitted', 'evaluated');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.eval_status as enum ('pending', 'in_progress', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_provider as enum ('bkash', 'nagad', 'bank_transfer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'verified', 'rejected', 'refunded');
exception when duplicate_object then null; end $$;

-- 3. Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text default '',
  role public.user_role not null default 'student',
  target_band numeric(2,1) default 7.0,
  mock_credits integer not null default 0,
  evaluation_credits integer not null default 0,
  plan_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create profile on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper function to check role safely without RLS recursion
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 4. Mock Tests Catalog
create table if not exists public.mock_tests (
  id uuid primary key default uuid_generate_v4(),
  slug text not null unique,
  title text not null,
  description text default '',
  track public.ielts_track not null default 'academic',
  mode public.test_mode not null default 'full',
  difficulty text default 'Cambridge 15-21 Standard',
  is_free boolean not null default false,
  is_published boolean not null default false,
  duration_minutes integer not null default 165,
  attempt_limit integer default null,
  settings jsonb not null default '{"release_answers": true, "allow_audio_replay": false}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Test Sections (Listening 1-4, Reading Passages 1-3, Writing Task 1-2, Speaking Part 1-3)
create table if not exists public.test_sections (
  id uuid primary key default uuid_generate_v4(),
  test_id uuid not null references public.mock_tests(id) on delete cascade,
  module public.test_mode not null,
  section_number integer not null default 1,
  title text not null,
  instructions text default '',
  passage_or_prompt text default '',
  audio_url text default '',
  diagram_url text default '',
  recommended_words integer default null,
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

-- 6. Questions Bank (Answer keys stored here; NEVER expose answer_key to students until submitted)
create table if not exists public.questions (
  id uuid primary key default uuid_generate_v4(),
  section_id uuid not null references public.test_sections(id) on delete cascade,
  question_number integer not null,
  question_type text not null, -- mcq, tfng, ynng, matching, completion, short_answer, map_diagram, headings
  prompt text not null,
  options jsonb default '[]'::jsonb,
  answer_key jsonb not null default '[]'::jsonb,
  accepted_alternatives jsonb default '[]'::jsonb,
  word_limit integer default null,
  case_sensitive boolean not null default false,
  explanation text default '',
  marks numeric(3,1) not null default 1.0,
  sort_order integer not null default 1
);

-- 7. Student Test Attempts (Server-controlled timer + auto-save + immutable submission)
create table if not exists public.test_attempts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  test_id uuid not null references public.mock_tests(id) on delete cascade,
  status public.attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  server_deadline_at timestamptz not null,
  submitted_at timestamptz,
  answers jsonb not null default '{}'::jsonb,
  flagged_questions jsonb not null default '[]'::jsonb,
  listening_raw integer default 0,
  reading_raw integer default 0,
  listening_band numeric(2,1),
  reading_band numeric(2,1),
  writing_band numeric(2,1),
  speaking_band numeric(2,1),
  overall_band numeric(2,1),
  audit_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Writing & Speaking Evaluations (AI-Assisted Writing + Instructor Writing/Speaking)
create table if not exists public.evaluations (
  id uuid primary key default uuid_generate_v4(),
  attempt_id uuid not null references public.test_attempts(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  instructor_id uuid references public.profiles(id) on delete set null,
  module public.test_mode not null check (module in ('writing', 'speaking')),
  status public.eval_status not null default 'pending',
  is_ai_assisted boolean not null default false,
  score_label text not null default 'Estimated / AI-assisted Mock Test Result',
  submission_data jsonb not null default '{}'::jsonb, -- Task 1/2 essays or Speaking audio URLs
  criterion_scores jsonb not null default '{}'::jsonb, -- { task_achievement, coherence, lexical, grammar / fluency, pronunciation }
  overall_band numeric(2,1),
  feedback text default '',
  audit_history jsonb not null default '[]'::jsonb,
  evaluated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Commercial Plans & Credit Packs (Starter 3, Standard 5, Advanced 7, Professional 10, Premium Plus 20)
create table if not exists public.plans (
  id uuid primary key default uuid_generate_v4(),
  slug text not null unique,
  name text not null,
  tagline text default '',
  mock_credits integer not null default 0,
  evaluation_credits integer not null default 0,
  duration_days integer default null,
  price_bdt integer not null default 0,
  is_active boolean not null default true,
  sort_order integer not null default 1
);

-- Seed default illustrative plans
insert into public.plans (slug, name, tagline, mock_credits, evaluation_credits, duration_days, price_bdt, sort_order)
values
  ('starter-3', 'Starter (3 Mocks)', 'For beginners', 3, 1, 60, 990, 1),
  ('standard-5', 'Standard (5 Mocks)', 'Regular practice', 5, 2, 90, 1490, 2),
  ('advanced-7', 'Advanced (7 Mocks)', 'Intensive preparation', 7, 4, 120, 1990, 3),
  ('professional-10', 'Professional (10 Mocks)', 'Comprehensive practice', 10, 6, 180, 2690, 4),
  ('premium-plus-20', 'Premium Plus (Up to 20)', 'Mock credits with additional evaluation benefits', 20, 12, 365, 4490, 5)
on conflict (slug) do nothing;

-- 10. Payment Transactions (bKash, Nagad, Bank Transfer — server-verified before entitlement)
create table if not exists public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete restrict,
  provider public.payment_provider not null,
  amount_bdt integer not null,
  currency text not null default 'BDT',
  trx_id text not null,
  receipt_url text default '',
  status public.payment_status not null default 'pending',
  provider_response jsonb default '{}'::jsonb,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.mock_tests enable row level security;
alter table public.test_sections enable row level security;
alter table public.questions enable row level security;
alter table public.test_attempts enable row level security;
alter table public.evaluations enable row level security;
alter table public.plans enable row level security;
alter table public.transactions enable row level security;

-- Profiles: Users read/update own profile; Admins read/update all
create policy "Users view own profile" on public.profiles
  for select using (auth.uid() = id or public.current_user_role() in ('admin', 'instructor'));

create policy "Users update own basic profile" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins manage all profiles" on public.profiles
  for all using (public.current_user_role() = 'admin');

-- Mock Tests & Sections: Public/Students see published tests; Admins manage all
create policy "Anyone can view published tests" on public.mock_tests
  for select using (is_published = true or public.current_user_role() = 'admin');

create policy "Admins manage tests" on public.mock_tests
  for all using (public.current_user_role() = 'admin');

create policy "View sections of published tests" on public.test_sections
  for select using (
    exists (select 1 from public.mock_tests t where t.id = test_id and (t.is_published = true or public.current_user_role() = 'admin'))
  );

create policy "Admins manage sections" on public.test_sections
  for all using (public.current_user_role() = 'admin');

-- Questions: Admins manage all; Students read via secure server API (or select without answer_key in API)
create policy "Admins manage questions" on public.questions
  for all using (public.current_user_role() = 'admin');

-- Attempts: Students see/insert/update own in-progress attempts; Admins/Instructors view assigned
create policy "Students manage own attempts" on public.test_attempts
  for select using (auth.uid() = user_id or public.current_user_role() in ('admin', 'instructor'));

create policy "Students insert own attempts" on public.test_attempts
  for insert with check (auth.uid() = user_id);

create policy "Students update own in-progress attempts" on public.test_attempts
  for update using (auth.uid() = user_id and status = 'in_progress');

create policy "Admins manage all attempts" on public.test_attempts
  for all using (public.current_user_role() = 'admin');

-- Evaluations: Students see own; Instructors see assigned; Admins manage all
create policy "View relevant evaluations" on public.evaluations
  for select using (
    auth.uid() = student_id
    or auth.uid() = instructor_id
    or public.current_user_role() = 'admin'
  );

create policy "Instructors update assigned evaluations" on public.evaluations
  for update using (
    (auth.uid() = instructor_id and public.current_user_role() = 'instructor')
    or public.current_user_role() = 'admin'
  );

create policy "Admins manage evaluations" on public.evaluations
  for all using (public.current_user_role() = 'admin');

-- Plans: Anyone can view active plans; Admins manage
create policy "Anyone views active plans" on public.plans
  for select using (is_active = true or public.current_user_role() = 'admin');

create policy "Admins manage plans" on public.plans
  for all using (public.current_user_role() = 'admin');

-- Transactions: Students view/insert own; Admins verify/manage all
create policy "Students view own transactions" on public.transactions
  for select using (auth.uid() = user_id or public.current_user_role() = 'admin');

create policy "Students create pending transactions" on public.transactions
  for insert with check (auth.uid() = user_id and status = 'pending');

create policy "Admins manage transactions" on public.transactions
  for all using (public.current_user_role() = 'admin');

-- ============================================================================
-- STORAGE BUCKETS (Audio, Diagrams, Speaking Recordings, Bank Receipts)
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('ielts-audio', 'ielts-audio', false),
  ('ielts-diagrams', 'ielts-diagrams', true),
  ('ielts-speaking', 'ielts-speaking', false),
  ('payment-receipts', 'payment-receipts', false)
on conflict (id) do nothing;
