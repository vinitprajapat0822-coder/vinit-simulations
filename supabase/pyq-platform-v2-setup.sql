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
  correct_option_keys jsonb not null default '[]'::jsonb,
  answer_payload jsonb not null default '{}'::jsonb,
  numeric_answer text,
  numeric_tolerance numeric(20,10),
  accepted_numeric_values jsonb not null default '[]'::jsonb,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','source-verified','independently-double-checked')),
  answer_source_url text,
  updated_at timestamptz not null default now(),
  constraint pyq_answer_keys_answer_check check (
    verification_status='unverified'
    or correct_option_key is not null
    or jsonb_array_length(correct_option_keys) > 0
    or numeric_answer is not null
    or jsonb_array_length(accepted_numeric_values) > 0
    or answer_payload <> '{}'::jsonb
  )
);
alter table private.pyq_answer_keys
  add column if not exists answer_payload jsonb not null default '{}'::jsonb;
alter table private.pyq_answer_keys drop constraint if exists pyq_answer_keys_check;
alter table private.pyq_answer_keys drop constraint if exists pyq_answer_keys_answer_check;
alter table private.pyq_answer_keys add constraint pyq_answer_keys_answer_check check (
  verification_status='unverified'
  or correct_option_key is not null
  or jsonb_array_length(correct_option_keys) > 0
  or numeric_answer is not null
  or jsonb_array_length(accepted_numeric_values) > 0
  or answer_payload <> '{}'::jsonb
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
  appearance_id uuid references public.pyq_question_appearances(id) on delete restrict,
  question_order integer not null,
  marks numeric(5,2) not null,
  negative_marks numeric(5,2) not null,
  primary key(mock_test_id, question_order),
  unique(mock_test_id, question_id),
  unique(mock_test_id, appearance_id)
);
alter table public.pyq_mock_test_questions
  add column if not exists appearance_id uuid references public.pyq_question_appearances(id) on delete restrict;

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
alter table public.pyq_mock_test_responses
  add column if not exists is_correct boolean not null default false,
  add column if not exists marks numeric(5,2) not null default 4,
  add column if not exists negative_marks numeric(5,2) not null default 1;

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


-- Browser-safe catalogue view. Answers remain in the private schema.
-- security_invoker makes the underlying RLS policies apply to the caller.
create or replace view public.pyq_practice_questions
with (security_invoker = true)
as
select
  q.id as question_id,
  q.question_code,
  a.id as appearance_id,
  e.exam_code,
  e.exam_name,
  q.subject,
  c.chapter_name,
  t.topic_name,
  st.subtopic_name,
  q.question_type,
  q.difficulty,
  q.prompt,
  q.hint,
  q.language,
  p.year,
  p.session,
  p.shift,
  p.paper_name,
  p.paper_type,
  a.question_number,
  a.marks,
  a.negative_marks,
  a.source_url,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'option_key', o.option_key,
        'option_text', o.option_text,
        'sort_order', o.sort_order
      ) order by o.sort_order
    ) filter (where o.id is not null),
    '[]'::jsonb
  ) as options
from public.pyq_questions q
join public.pyq_question_appearances a on a.question_id=q.id
join public.pyq_papers p on p.id=a.paper_id
join public.pyq_exams e on e.id=p.exam_id
left join public.pyq_chapters c on c.id=q.chapter_id
left join public.pyq_topics t on t.id=q.topic_id
left join public.pyq_subtopics st on st.id=q.subtopic_id
left join public.pyq_question_options o on o.question_id=q.id
where q.publication_status='published'
group by q.id,e.id,c.id,t.id,st.id,p.id,a.id;

grant select on public.pyq_practice_questions to anon, authenticated;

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
drop policy if exists "Learners read own mock sessions" on public.pyq_mock_test_sessions;
create policy "Learners read own mock sessions" on public.pyq_mock_test_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Learners create own mock sessions" on public.pyq_mock_test_sessions;
create policy "Learners create own mock sessions" on public.pyq_mock_test_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Learners update own mock sessions" on public.pyq_mock_test_sessions;
drop policy if exists "Learners read own mock responses" on public.pyq_mock_test_responses;
create policy "Learners read own mock responses" on public.pyq_mock_test_responses for select to authenticated
  using (exists (select 1 from public.pyq_mock_test_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
drop policy if exists "Learners write own mock responses" on public.pyq_mock_test_responses;

-- Opt-in leaderboard only. Writes must be performed by the authenticated scoring RPC/backend.
grant select on public.pyq_weekly_scores to authenticated;
create index if not exists pyq_weekly_scores_board_idx
  on public.pyq_weekly_scores(week_start desc, practice_points desc, correct_count desc);
drop policy if exists "Opted-in weekly leaderboard is readable" on public.pyq_weekly_scores;
create policy "Opted-in weekly leaderboard is readable" on public.pyq_weekly_scores
  for select to authenticated using (
    exists (
      select 1 from public.pyq_profiles p
      where p.user_id = public.pyq_weekly_scores.user_id and p.leaderboard_opt_in
    )
  );

-- Explicit grants are required on new public tables in current Supabase projects.
grant select on public.pyq_user_question_attempts, public.pyq_user_question_progress,
  public.pyq_daily_progress, public.pyq_mock_tests, public.pyq_mock_test_questions,
  public.pyq_mock_test_sessions, public.pyq_mock_test_responses to authenticated;
grant insert, update on public.pyq_mock_tests to authenticated;
revoke insert, update, delete on public.pyq_mock_test_questions from authenticated;
revoke insert, update, delete on public.pyq_mock_test_sessions from authenticated;
grant insert (mock_test_id,user_id) on public.pyq_mock_test_sessions to authenticated;
revoke insert, update, delete on public.pyq_mock_test_responses from authenticated;

-- Shared room attempts are visible only to members of that same room so Postgres Changes
-- can deliver each participant's new score to the other participant.
drop policy if exists "Members can read their own room attempts" on public.pyq_room_attempts;
drop policy if exists "Room members can read shared room attempts" on public.pyq_room_attempts;
create policy "Room members can read shared room attempts"
  on public.pyq_room_attempts for select to authenticated
  using (exists (
    select 1 from public.pyq_room_members m
    where m.room_id = public.pyq_room_attempts.room_id
      and m.user_id = (select auth.uid())
  ));

do $
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'pyq_room_attempts'
     ) then
    alter publication supabase_realtime add table public.pyq_room_attempts;
  end if;
end $;

-- Server-side grading: the browser submits a response, never a claimed correctness value.
create or replace function public.submit_pyq_answer(
  p_question_id uuid,
  p_selected_option_keys text[] default null,
  p_numeric_response text default null,
  p_mode text default 'practice',
  p_room_id uuid default null,
  p_mock_session_id uuid default null
)
returns table (is_correct boolean, verification_status text, solution_text text)
language plpgsql
security definer
set search_path = ''
as $vsh_pyq_fn$
declare
  v_user uuid := auth.uid();
  v_question_type text;
  v_correct_key text;
  v_correct_keys jsonb;
  v_numeric_answer text;
  v_tolerance numeric;
  v_accepted jsonb;
  v_verified text;
  v_expected_keys text[];
  v_selected_keys text[];
  v_correct boolean := false;
  v_expected_numeric numeric;
  v_response_numeric numeric;
  v_solution text;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if p_mode not in ('practice','test','mock') then
    raise exception 'Invalid practice mode' using errcode = '22023';
  end if;
  select q.question_type into v_question_type
  from public.pyq_questions q
  where q.id = p_question_id and q.publication_status = 'published';
  if not found then
    raise exception 'Question is not available for online grading' using errcode = 'P0002';
  end if;
  select a.correct_option_key,a.correct_option_keys,a.numeric_answer,a.numeric_tolerance,
         a.accepted_numeric_values,a.verification_status
    into v_correct_key,v_correct_keys,v_numeric_answer,v_tolerance,v_accepted,v_verified
  from private.pyq_answer_keys a
  where a.question_id = p_question_id
    and a.verification_status in ('source-verified','independently-double-checked');
  if not found then
    raise exception 'This question has no verified answer key' using errcode = 'P0002';
  end if;

  if v_question_type in ('single-correct-mcq','multiple-correct-mcq') then
    if p_selected_option_keys is null or cardinality(p_selected_option_keys) = 0 then
      raise exception 'Select an option first' using errcode = '22023';
    end if;
    if jsonb_array_length(v_correct_keys) > 0 then
      select array_agg(value order by value) into v_expected_keys
      from jsonb_array_elements_text(v_correct_keys) as k(value);
    elsif v_correct_key is not null then
      v_expected_keys := array[v_correct_key];
    else
      raise exception 'No correct option is configured' using errcode = 'P0002';
    end if;
    select array_agg(value order by value) into v_selected_keys
    from unnest(p_selected_option_keys) as selected(value);
    v_correct := v_expected_keys = v_selected_keys;
  elsif v_question_type in ('numerical-value','integer') then
    if p_numeric_response is null or btrim(p_numeric_response) = '' then
      raise exception 'Enter a numerical answer first' using errcode = '22023';
    end if;
    begin
      v_response_numeric := btrim(p_numeric_response)::numeric;
    exception when invalid_text_representation then
      raise exception 'Numerical answer is invalid' using errcode = '22023';
    end;
    if v_numeric_answer is not null then
      v_expected_numeric := v_numeric_answer::numeric;
      v_correct := abs(v_response_numeric - v_expected_numeric) <= coalesce(v_tolerance,0.001);
    end if;
    if not v_correct and jsonb_array_length(v_accepted) > 0 then
      select exists (
        select 1 from jsonb_array_elements_text(v_accepted) a(value)
        where abs(v_response_numeric - a.value::numeric) <= coalesce(v_tolerance,0.001)
      ) into v_correct;
    end if;
  else
    raise exception 'This question type is not yet supported for automatic grading' using errcode = '0A000';
  end if;

  if p_room_id is not null and not exists (
    select 1 from public.pyq_room_members m
    where m.room_id = p_room_id and m.user_id = v_user
  ) then
    raise exception 'You are not a member of this study room' using errcode = '42501';
  end if;

  if p_mock_session_id is not null and not exists (
    select 1
    from public.pyq_mock_test_sessions s
    join public.pyq_mock_tests mt on mt.id=s.mock_test_id
    join public.pyq_mock_test_questions tq on tq.mock_test_id=s.mock_test_id
    where s.id=p_mock_session_id
      and s.user_id=v_user
      and s.status='in-progress'
      and s.started_at + make_interval(mins => coalesce(mt.duration_minutes,360)) >= now()
      and tq.question_id=p_question_id
  ) then
    raise exception 'Mock-test session is invalid, expired or does not contain this question' using errcode = '42501';
  end if;

  select s.solution_text into v_solution
  from private.pyq_solutions s
  where s.question_id = p_question_id and s.published = true;

  insert into public.pyq_user_question_attempts(
    user_id,question_id,selected_option_key,numeric_response,is_correct,mode,mock_session_id
  ) values (
    v_user,p_question_id,
    case when p_selected_option_keys is null then null else array_to_string(p_selected_option_keys,',') end,
    p_numeric_response,v_correct,p_mode,p_mock_session_id
  );

  insert into public.pyq_user_question_progress(user_id,question_id,attempt_count,correct_count,last_result,last_attempted_at)
  values (v_user,p_question_id,1,case when v_correct then 1 else 0 end,v_correct,now())
  on conflict(user_id,question_id) do update set
    attempt_count=public.pyq_user_question_progress.attempt_count+1,
    correct_count=public.pyq_user_question_progress.correct_count+case when v_correct then 1 else 0 end,
    last_result=excluded.last_result,last_attempted_at=now();

  insert into public.pyq_daily_progress(user_id,study_date,attempted_count,correct_count)
  values (v_user,current_date,1,case when v_correct then 1 else 0 end)
  on conflict(user_id,study_date) do update set
    attempted_count=public.pyq_daily_progress.attempted_count+1,
    correct_count=public.pyq_daily_progress.correct_count+case when v_correct then 1 else 0 end,
    updated_at=now();

  if exists (select 1 from public.pyq_profiles p where p.user_id=v_user and p.leaderboard_opt_in) then
    insert into public.pyq_weekly_scores(user_id,week_start,display_name,practice_points,solved_count,correct_count)
    select v_user,date_trunc('week',current_date)::date,p.display_name,
      case when v_correct then 10 else 0 end,1,case when v_correct then 1 else 0 end
    from public.pyq_profiles p where p.user_id=v_user
    on conflict(user_id,week_start) do update set
      display_name=excluded.display_name,
      practice_points=public.pyq_weekly_scores.practice_points+excluded.practice_points,
      solved_count=public.pyq_weekly_scores.solved_count+1,
      correct_count=public.pyq_weekly_scores.correct_count+excluded.correct_count,
      updated_at=now();
  end if;

  if p_mock_session_id is not null then
    insert into public.pyq_mock_test_responses(
      session_id,question_id,selected_option_key,numeric_response,is_correct,marks,negative_marks,answered_at
    )
    select p_mock_session_id,p_question_id,
      case when p_selected_option_keys is null then null else array_to_string(p_selected_option_keys,',') end,
      p_numeric_response,v_correct,tq.marks,tq.negative_marks,now()
    from public.pyq_mock_test_sessions ms
    join public.pyq_mock_test_questions tq
      on tq.mock_test_id=ms.mock_test_id and tq.question_id=p_question_id
    where ms.id=p_mock_session_id and ms.user_id=v_user and ms.status='in-progress'
    on conflict(session_id,question_id) do update set
      selected_option_key=excluded.selected_option_key,
      numeric_response=excluded.numeric_response,
      is_correct=excluded.is_correct,
      marks=excluded.marks,
      negative_marks=excluded.negative_marks,
      answered_at=excluded.answered_at;

    update public.pyq_mock_test_sessions ms set
      score=coalesce((select sum(case when r.is_correct then r.marks else -r.negative_marks end)
        from public.pyq_mock_test_responses r where r.session_id=ms.id),0),
      correct_count=(select count(*) from public.pyq_mock_test_responses r where r.session_id=ms.id and r.is_correct),
      incorrect_count=(select count(*) from public.pyq_mock_test_responses r where r.session_id=ms.id and not r.is_correct),
      unattempted_count=(
        select count(*) from public.pyq_mock_test_questions tq where tq.mock_test_id=ms.mock_test_id
      )-(select count(*) from public.pyq_mock_test_responses r where r.session_id=ms.id)
    where ms.id=p_mock_session_id and ms.user_id=v_user and ms.status='in-progress';
  end if;

  if p_room_id is not null then
    insert into public.pyq_room_attempts(room_id,user_id,question_id,is_correct,answered_at)
    values (p_room_id,v_user,p_question_id::text,v_correct,now())
    on conflict(room_id,user_id,question_id) do update set
      is_correct=excluded.is_correct,answered_at=excluded.answered_at;
  end if;

  return query select v_correct,v_verified,v_solution;
end;
$vsh_pyq_fn$;

revoke all on function public.submit_pyq_answer(uuid,text[],text,text,uuid,uuid) from public, anon;
grant execute on function public.submit_pyq_answer(uuid,text[],text,text,uuid,uuid) to authenticated;


create or replace function public.start_pyq_mock_test(
  p_title text,
  p_filters jsonb,
  p_question_appearance_ids uuid[],
  p_duration_minutes integer default 60
)
returns table (mock_test_id uuid, session_id uuid)
language plpgsql
security definer
set search_path = ''
as $vsh_start_mock$
declare
  v_user uuid := auth.uid();
  v_count integer;
  v_test uuid;
  v_session uuid;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if p_title is null or char_length(trim(p_title)) not between 2 and 80 then
    raise exception 'Test title must be 2 to 80 characters' using errcode = '22023';
  end if;
  if p_question_appearance_ids is null
     or cardinality(p_question_appearance_ids) < 1
     or cardinality(p_question_appearance_ids) > 300 then
    raise exception 'Select between 1 and 300 questions' using errcode = '22023';
  end if;
  if cardinality(p_question_appearance_ids) <> (
    select count(distinct x) from unnest(p_question_appearance_ids) x
  ) then
    raise exception 'Duplicate paper appearance in test selection' using errcode = '22023';
  end if;
  if p_duration_minutes is null or p_duration_minutes not between 1 and 360 then
    raise exception 'Duration must be between 1 and 360 minutes' using errcode = '22023';
  end if;

  select count(*) into v_count
  from unnest(p_question_appearance_ids) selected(appearance_id)
  join public.pyq_question_appearances a on a.id=selected.appearance_id
  join public.pyq_questions q on q.id=a.question_id and q.publication_status='published'
  where a.marks is not null and a.negative_marks is not null;
  if v_count <> cardinality(p_question_appearance_ids) then
    raise exception 'Every selected question needs a published paper appearance with verified marking metadata' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(p_question_appearance_ids) selected(appearance_id)
    join public.pyq_question_appearances a on a.id=selected.appearance_id
    join public.pyq_questions q on q.id=a.question_id
    where q.question_type not in ('single-correct-mcq','numerical-value','integer')
  ) then
    raise exception 'This mock test contains a question format that is not supported for automatic scoring' using errcode = '0A000';
  end if;

  insert into public.pyq_mock_tests(owner_id,title,filters,question_count,duration_minutes,is_public)
  values (v_user,trim(p_title),coalesce(p_filters,'{}'::jsonb),cardinality(p_question_appearance_ids),p_duration_minutes,false)
  returning id into v_test;

  insert into public.pyq_mock_test_questions(
    mock_test_id,question_id,appearance_id,question_order,marks,negative_marks
  )
  select v_test,a.question_id,a.id,selected.ordinality::integer,a.marks,a.negative_marks
  from unnest(p_question_appearance_ids) with ordinality selected(appearance_id,ordinality)
  join public.pyq_question_appearances a on a.id=selected.appearance_id
  order by selected.ordinality;

  insert into public.pyq_mock_test_sessions(mock_test_id,user_id)
  values (v_test,v_user)
  returning id into v_session;

  return query select v_test,v_session;
end;
$vsh_start_mock$;

revoke all on function public.start_pyq_mock_test(text,jsonb,uuid[],integer) from public, anon;
grant execute on function public.start_pyq_mock_test(text,jsonb,uuid[],integer) to authenticated;

create or replace function public.finish_pyq_mock_test(p_session_id uuid)
returns table (
  session_id uuid,
  score numeric,
  correct_count integer,
  incorrect_count integer,
  unattempted_count integer,
  submitted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $vsh_finish_mock$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  update public.pyq_mock_test_sessions s
  set
    status='submitted',
    submitted_at=now(),
    score=coalesce((select sum(case when r.is_correct then r.marks else -r.negative_marks end)
      from public.pyq_mock_test_responses r where r.session_id=s.id),0),
    correct_count=(select count(*) from public.pyq_mock_test_responses r where r.session_id=s.id and r.is_correct),
    incorrect_count=(select count(*) from public.pyq_mock_test_responses r where r.session_id=s.id and not r.is_correct),
    unattempted_count=(
      select count(*) from public.pyq_mock_test_questions tq where tq.mock_test_id=s.mock_test_id
    )-(select count(*) from public.pyq_mock_test_responses r where r.session_id=s.id)
  where s.id=p_session_id and s.user_id=v_user and s.status='in-progress';
  if not found then
    raise exception 'Mock test session not found or already submitted' using errcode = 'P0002';
  end if;
  return query
  select s.id,s.score,s.correct_count,s.incorrect_count,s.unattempted_count,s.submitted_at
  from public.pyq_mock_test_sessions s where s.id=p_session_id and s.user_id=v_user;
end;
$vsh_finish_mock$;

revoke all on function public.finish_pyq_mock_test(uuid) from public, anon;
grant execute on function public.finish_pyq_mock_test(uuid) to authenticated;

-- Never grant direct client writes to the hidden answer key or solution tables.
-- Admin import uses a backend-only database connection. Do not expose service credentials.
