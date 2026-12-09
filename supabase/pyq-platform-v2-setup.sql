-- VSH PYQ data platform v2
-- Apply only after supabase/pyq-social-setup.sql in a dedicated VSH Supabase project.
-- Correct answers and worked solutions live in a non-exposed schema.
-- Imported content defaults to draft; publish only after source/reuse-rights review.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.pyq_exams (
  id uuid primary key default gen_random_uuid(),
  exam_code text not null unique,
  exam_name text not null,
  organizer text not null,
  created_at timestamptz not null default now(),
  constraint pyq_exams_code check (exam_code in ('jee-main','jee-advanced','aieee','iit-jee','other'))
);

create table if not exists public.pyq_papers (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.pyq_exams(id) on delete restrict,
  year smallint not null check (year between 2006 and 2026),
  session text not null default 'annual',
  paper_code text not null,
  paper_name text not null,
  paper_type text not null default 'Paper 1',
  shift text not null default 'not-applicable',
  exam_date date,
  expected_question_count integer check (expected_question_count is null or expected_question_count > 0),
  maximum_marks numeric(7,2) check (maximum_marks is null or maximum_marks > 0),
  source_status text not null default 'source-only' check (source_status in ('source-only','partial','complete','verified')),
  created_at timestamptz not null default now(),
  unique (exam_id, year, session, paper_code, shift)
);
create index if not exists pyq_papers_filter_idx on public.pyq_papers(exam_id, year desc, session, shift);

create table if not exists public.pyq_chapters (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('Physics','Chemistry','Mathematics')),
  chapter_slug text not null,
  chapter_name text not null,
  syllabus_status text not null default 'active' check (syllabus_status in ('active','removed','reduced','review')),
  syllabus_year smallint not null default 2027,
  sort_order integer not null default 0,
  unique(subject, chapter_slug)
);
create table if not exists public.pyq_topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.pyq_chapters(id) on delete cascade,
  topic_slug text not null,
  topic_name text not null,
  sort_order integer not null default 0,
  unique(chapter_id, topic_slug)
);
create table if not exists public.pyq_subtopics (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.pyq_topics(id) on delete cascade,
  subtopic_slug text not null,
  subtopic_name text not null,
  sort_order integer not null default 0,
  unique(topic_id, subtopic_slug)
);

create table if not exists public.pyq_questions (
  id uuid primary key default gen_random_uuid(),
  question_hash char(64) not null unique,
  question_code text unique,
  subject text not null check (subject in ('Physics','Chemistry','Mathematics')),
  chapter_id uuid references public.pyq_chapters(id) on delete set null,
  topic_id uuid references public.pyq_topics(id) on delete set null,
  subtopic_id uuid references public.pyq_subtopics(id) on delete set null,
  question_type text not null check (question_type in ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer','match-list','matrix-match','assertion-reason','comprehension','other')),
  difficulty text not null default 'unclassified' check (difficulty in ('easy','medium','hard','unclassified')),
  prompt text not null check (char_length(trim(prompt)) > 0),
  figure_alt_text text,
  hint text,
  language text not null default 'English',
  publication_status text not null default 'draft' check (publication_status in ('draft','review','published','withdrawn')),
  reuse_rights_status text not null default 'not-reviewed',
  source_authority text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pyq_questions_filter_idx on public.pyq_questions(subject, chapter_id, topic_id, difficulty) where publication_status = 'published';
create index if not exists pyq_questions_public_idx on public.pyq_questions(publication_status, created_at desc);

create table if not exists public.pyq_question_appearances (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.pyq_questions(id) on delete cascade,
  paper_id uuid not null references public.pyq_papers(id) on delete cascade,
  source_question_id text,
  question_number text not null,
  marks numeric(5,2),
  negative_marks numeric(5,2),
  source_url text not null,
  source_authority text not null,
  reuse_rights_status text not null default 'not-reviewed',
  language text not null default 'English',
  created_at timestamptz not null default now(),
  unique(paper_id, question_number)
);
create index if not exists pyq_appearances_question_idx on public.pyq_question_appearances(question_id);
create index if not exists pyq_appearances_paper_idx on public.pyq_question_appearances(paper_id, question_number);

create table if not exists public.pyq_question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.pyq_questions(id) on delete cascade,
  option_key text not null,
  option_text text not null,
  sort_order smallint not null,
  unique(question_id, option_key),
  unique(question_id, sort_order)
);
create index if not exists pyq_options_question_idx on public.pyq_question_options(question_id, sort_order);

create table if not exists private.pyq_answer_keys (
  question_id uuid primary key references public.pyq_questions(id) on delete cascade,
  correct_option_key text,
  numeric_answer text,
  numeric_tolerance numeric(20,10),
  accepted_numeric_values jsonb not null default '[]'::jsonb,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','source-verified','independently-double-checked')),
  answer_source_url text,
  updated_at timestamptz not null default now(),
  check (correct_option_key is not null or numeric_answer is not null or jsonb_array_length(accepted_numeric_values) > 0)
);
create table if not exists private.pyq_solutions (
  question_id uuid primary key references public.pyq_questions(id) on delete cascade,
  solution_text text not null,
  solution_steps jsonb not null default '[]'::jsonb,
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.pyq_user_question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.pyq_questions(id) on delete restrict,
  selected_option_key text,
  numeric_response text,
  is_correct boolean not null,
  mode text not null default 'practice' check (mode in ('practice','test','mock')),
  mock_session_id uuid,
  attempted_at timestamptz not null default now()
);
create index if not exists pyq_user_attempts_user_date_idx on public.pyq_user_question_attempts(user_id, attempted_at desc);
create index if not exists pyq_user_attempts_question_idx on public.pyq_user_question_attempts(question_id, attempted_at desc);

create table if not exists public.pyq_user_question_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.pyq_questions(id) on delete cascade,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0 and correct_count <= attempt_count),
  last_result boolean,
  last_attempted_at timestamptz,
  primary key(user_id, question_id)
);
create table if not exists public.pyq_daily_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_date date not null,
  attempted_count integer not null default 0 check (attempted_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0 and correct_count <= attempted_count),
  study_minutes integer not null default 0 check (study_minutes >= 0),
  updated_at timestamptz not null default now(),
  primary key(user_id, study_date)
);
create index if not exists pyq_daily_progress_user_date_idx on public.pyq_daily_progress(user_id, study_date desc);

create table if not exists public.pyq_mock_tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 80),
  filters jsonb not null default '{}'::jsonb,
  question_count integer not null check (question_count between 1 and 300),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 360),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.pyq_mock_test_questions (
  mock_test_id uuid not null references public.pyq_mock_tests(id) on delete cascade,
  question_id uuid not null references public.pyq_questions(id) on delete restrict,
  question_order integer not null,
  marks numeric(5,2) not null default 4,
  negative_marks numeric(5,2) not null default 1,
  primary key(mock_test_id, question_order),
  unique(mock_test_id, question_id)
);
create table if not exists public.pyq_mock_test_sessions (
  id uuid primary key default gen_random_uuid(),
  mock_test_id uuid not null references public.pyq_mock_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  score numeric(8,2),
  correct_count integer,
  incorrect_count integer,
  unattempted_count integer,
  status text not null default 'in-progress' check (status in ('in-progress','submitted','expired'))
);
create table if not exists public.pyq_mock_test_responses (
  session_id uuid not null references public.pyq_mock_test_sessions(id) on delete cascade,
  question_id uuid not null references public.pyq_questions(id) on delete cascade,
  selected_option_key text,
  numeric_response text,
  answered_at timestamptz,
  primary key(session_id, question_id)
);
create index if not exists pyq_mock_sessions_user_idx on public.pyq_mock_test_sessions(user_id, started_at desc);

-- The public weekly board stores display names only; opt-in is explicit.
alter table public.pyq_profiles
  add column if not exists leaderboard_opt_in boolean not null default false;
create table if not exists public.pyq_weekly_scores (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  display_name text not null,
  practice_points integer not null default 0 check (practice_points >= 0),
  solved_count integer not null default 0 check (solved_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0 and correct_count <= solved_count),
  updated_at timestamptz not null default now(),
  primary key(user_id, week_start)
);

-- Enable RLS on every table in the exposed public schema.
do $$
declare t text;
begin
  foreach t in array array[
    'pyq_exams','pyq_papers','pyq_chapters','pyq_topics','pyq_subtopics',
    'pyq_questions','pyq_question_appearances','pyq_question_options',
    'pyq_user_question_attempts','pyq_user_question_progress','pyq_daily_progress',
    'pyq_mock_tests','pyq_mock_test_questions','pyq_mock_test_sessions',
    'pyq_mock_test_responses','pyq_weekly_scores'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table private.pyq_answer_keys enable row level security;
alter table private.pyq_solutions enable row level security;
revoke all on all tables in schema private from public, anon, authenticated;

-- Public, read-only catalogue. RLS filters questions to reviewed publication records.
grant select on public.pyq_exams, public.pyq_papers, public.pyq_chapters,
  public.pyq_topics, public.pyq_subtopics, public.pyq_questions,
  public.pyq_question_appearances, public.pyq_question_options to anon, authenticated;
drop policy if exists "Published question catalogue is readable" on public.pyq_questions;
create policy "Published question catalogue is readable" on public.pyq_questions
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Exam catalogue is readable" on public.pyq_exams;
create policy "Exam catalogue is readable" on public.pyq_exams for select to anon, authenticated using (true);
drop policy if exists "Paper catalogue is readable" on public.pyq_papers;
create policy "Paper catalogue is readable" on public.pyq_papers for select to anon, authenticated using (true);
drop policy if exists "Chapter catalogue is readable" on public.pyq_chapters;
create policy "Chapter catalogue is readable" on public.pyq_chapters for select to anon, authenticated using (true);
drop policy if exists "Topic catalogue is readable" on public.pyq_topics;
create policy "Topic catalogue is readable" on public.pyq_topics for select to anon, authenticated using (true);
drop policy if exists "Subtopic catalogue is readable" on public.pyq_subtopics;
create policy "Subtopic catalogue is readable" on public.pyq_subtopics for select to anon, authenticated using (true);
drop policy if exists "Appearances for published questions are readable" on public.pyq_question_appearances;
create policy "Appearances for published questions are readable" on public.pyq_question_appearances
  for select to anon, authenticated using (exists (
    select 1 from public.pyq_questions q where q.id = question_id and q.publication_status = 'published'
  ));
drop policy if exists "Options for published questions are readable" on public.pyq_question_options;
create policy "Options for published questions are readable" on public.pyq_question_options
  for select to anon, authenticated using (exists (
    select 1 from public.pyq_questions q where q.id = question_id and q.publication_status = 'published'
  ));

-- User-owned progress, attempts, tests and mock sessions.
drop policy if exists "Learners read own PYQ attempts" on public.pyq_user_question_attempts;
create policy "Learners read own PYQ attempts" on public.pyq_user_question_attempts for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Learners read own PYQ progress" on public.pyq_user_question_progress;
create policy "Learners read own PYQ progress" on public.pyq_user_question_progress for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Learners read own daily progress" on public.pyq_daily_progress;
create policy "Learners read own daily progress" on public.pyq_daily_progress for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Learners read own mock tests or public tests" on public.pyq_mock_tests;
create policy "Learners read own mock tests or public tests" on public.pyq_mock_tests for select to authenticated
  using ((select auth.uid()) = owner_id or is_public = true);
drop policy if exists "Learners create own mock tests" on public.pyq_mock_tests;
create policy "Learners create own mock tests" on public.pyq_mock_tests for insert to authenticated
  with check ((select auth.uid()) = owner_id);
drop policy if exists "Learners update own mock tests" on public.pyq_mock_tests;
create policy "Learners update own mock tests" on public.pyq_mock_tests for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "Test questions readable when test visible" on public.pyq_mock_test_questions;
create policy "Test questions readable when test visible" on public.pyq_mock_test_questions for select to authenticated
  using (exists (select 1 from public.pyq_mock_tests t where t.id = mock_test_id and (t.owner_id = (select auth.uid()) or t.is_public)));
drop policy if exists "Test owners add questions" on public.pyq_mock_test_questions;
create policy "Test owners add questions" on public.pyq_mock_test_questions for insert to authenticated
  with check (exists (select 1 from public.pyq_mock_tests t where t.id = mock_test_id and t.owner_id = (select auth.uid())));
drop policy if exists "Learners read own mock sessions" on public.pyq_mock_test_sessions;
create policy "Learners read own mock sessions" on public.pyq_mock_test_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Learners create own mock sessions" on public.pyq_mock_test_sessions;
create policy "Learners create own mock sessions" on public.pyq_mock_test_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Learners update own mock sessions" on public.pyq_mock_test_sessions;
create policy "Learners update own mock sessions" on public.pyq_mock_test_sessions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Learners read own mock responses" on public.pyq_mock_test_responses;
create policy "Learners read own mock responses" on public.pyq_mock_test_responses for select to authenticated
  using (exists (select 1 from public.pyq_mock_test_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
drop policy if exists "Learners write own mock responses" on public.pyq_mock_test_responses;
create policy "Learners write own mock responses" on public.pyq_mock_test_responses for all to authenticated
  using (exists (select 1 from public.pyq_mock_test_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.pyq_mock_test_sessions s where s.id = session_id and s.user_id = (select auth.uid())));

-- Opt-in leaderboard only. Writes must be performed by the authenticated scoring RPC/backend.
grant select on public.pyq_weekly_scores to authenticated;
drop policy if exists "Opted-in weekly leaderboard is readable" on public.pyq_weekly_scores;
create policy "Opted-in weekly leaderboard is readable" on public.pyq_weekly_scores
  for select to authenticated using (
    exists (select 1 from public.pyq_profiles p where p.user_id = user_id and p.leaderboard_opt_in)
  );

-- Never grant direct client writes to the hidden answer key or solution tables.
-- Admin import uses a backend-only database connection. Do not expose service credentials.
