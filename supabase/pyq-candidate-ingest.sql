-- VSH PYQ candidate intake.
-- public.pyq_questions already exists in the normalized application schema.
-- Correct answers remain in restricted storage and are never selected by the browser view.

create table if not exists public.pyq_candidate_staging (
  id uuid primary key,
  source_file text not null,
  source_record_key text not null unique,
  exam_type text not null default 'other'
    check (exam_type in ('jee-main','jee-advanced','aieee','iit-jee','other')),
  year integer check (year is null or year between 2006 and 2026),
  subject text not null check (subject in ('Physics','Chemistry','Mathematics')),
  chapter text,
  question_type text not null default 'other',
  question_text text not null check (char_length(trim(question_text)) > 0),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  correct_answer jsonb not null default '{}'::jsonb check (jsonb_typeof(correct_answer) = 'object'),
  solution text,
  verification_status text not null default 'draft'
    check (verification_status in ('verified','draft','rejected')),
  needs_manual_review boolean not null default true,
  is_image_dependent boolean not null default false,
  source_question_id text,
  session text,
  paper_code text,
  shift text,
  source_url text,
  answer_source_url text,
  source_authority text,
  reuse_rights_status text not null default 'not-reviewed',
  answer_verification_status text not null default 'unverified'
    check (answer_verification_status in ('unverified','source-verified','independently-double-checked')),
  content_hash char(64) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pyq_candidate_verified_guard check (
    verification_status <> 'verified'
    or (
      needs_manual_review = false
      and is_image_dependent = false
      and reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
      and answer_verification_status in ('source-verified','independently-double-checked')
    )
  )
);


-- Keep older installations compatible while enforcing official provenance for
-- any row marked verified. The staging table and all answer-bearing fields stay
-- inaccessible to anon/authenticated roles.
alter table public.pyq_candidate_staging
  add column if not exists question_type text not null default 'other',
  add column if not exists answer_source_url text;

do $
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.pyq_candidate_staging'::regclass
      and conname = 'pyq_candidate_verified_provenance_guard'
  ) then
    alter table public.pyq_candidate_staging
      add constraint pyq_candidate_verified_provenance_guard
      check (
        verification_status <> 'verified'
        or (
          exam_type in ('jee-main','jee-advanced','aieee','iit-jee')
          and year between 2006 and 2026
          and subject in ('Physics','Chemistry','Mathematics')
          and nullif(trim(chapter), '') is not null
          and nullif(trim(question_text), '') is not null
          and question_type in ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer')
          and needs_manual_review = false
          and is_image_dependent = false
          and reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
          and answer_verification_status in ('source-verified','independently-double-checked')
          and nullif(trim(source_url), '') is not null
          and nullif(trim(answer_source_url), '') is not null
          and source_authority is not null
          and (
            (exam_type = 'jee-main'
              and source_url ~* '^https://([a-z0-9-]+[.])*(nta[.]ac[.]in|nta[.]nic[.]in)(/|[?#]|$)'
              and answer_source_url ~* '^https://([a-z0-9-]+[.])*(nta[.]ac[.]in|nta[.]nic[.]in)(/|[?#]|$)')
            or
            (exam_type = 'jee-advanced'
              and source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#]|$)'
              and answer_source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#]|$)')
            or
            (exam_type = 'iit-jee'
              and source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#]|$)'
              and answer_source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#]|$)')
            or
            (exam_type = 'aieee'
              and source_url ~* '^https://([a-z0-9-]+[.])*(cbse[.]gov[.]in|cbse[.]nic[.]in|cbseacademic[.]nic[.]in)(/|[?#]|$)'
              and answer_source_url ~* '^https://([a-z0-9-]+[.])*(cbse[.]gov[.]in|cbse[.]nic[.]in|cbseacademic[.]nic[.]in)(/|[?#]|$)')
          )
          and (
            (question_type = 'single-correct-mcq'
              and correct_answer->>'kind' = 'option_keys'
              and jsonb_typeof(correct_answer->'keys') = 'array'
              and jsonb_array_length(correct_answer->'keys') = 1
              and jsonb_array_length(options) >= 2)
            or
            (question_type = 'multiple-correct-mcq'
              and correct_answer->>'kind' = 'option_keys'
              and jsonb_typeof(correct_answer->'keys') = 'array'
              and jsonb_array_length(correct_answer->'keys') >= 2
              and jsonb_array_length(options) >= 2)
            or
            (question_type in ('numerical-value','integer')
              and correct_answer->>'kind' = 'numeric'
              and correct_answer->>'value' ~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?
  on public.pyq_candidate_staging(subject, year, chapter)
  where verification_status = 'verified' and needs_manual_review = false and is_image_dependent = false;
create index if not exists pyq_candidate_source_idx
  on public.pyq_candidate_staging(source_file, created_at desc);

alter table public.pyq_candidate_staging enable row level security;
revoke all on table public.pyq_candidate_staging from public, anon, authenticated;
grant select, insert, update, delete on table public.pyq_candidate_staging to service_role;

drop policy if exists "Service role manages PYQ candidate staging" on public.pyq_candidate_staging;
create policy "Service role manages PYQ candidate staging"
  on public.pyq_candidate_staging for all to service_role
  using (true) with check (true);

-- The browser feed intentionally excludes correct_answer.
create or replace view public.pyq_verified_questions
with (security_barrier = true) as
select
  id, exam_type, year, subject, chapter, question_text, options, solution,
  source_file, source_url, verification_status, is_image_dependent, created_at
from public.pyq_candidate_staging
where verification_status = 'verified'
  and needs_manual_review = false
  and is_image_dependent = false
  and reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
  and answer_verification_status in ('source-verified','independently-double-checked');

revoke all on public.pyq_verified_questions from public;
grant select on public.pyq_verified_questions to anon, authenticated;

comment on table public.pyq_candidate_staging is
  'Restricted candidate intake. Contains correct answers; service-role only.';
comment on view public.pyq_verified_questions is
  'Safe browser feed: verified, rights-cleared and self-contained; correct_answer is not exposed.';
)
          )
        )
      );
  end if;
end $;

create index if not exists pyq_candidate_filter_idx
  on public.pyq_candidate_staging(subject, year, chapter)
  where verification_status = 'verified' and needs_manual_review = false and is_image_dependent = false;
create index if not exists pyq_candidate_source_idx
  on public.pyq_candidate_staging(source_file, created_at desc);

alter table public.pyq_candidate_staging enable row level security;
revoke all on table public.pyq_candidate_staging from public, anon, authenticated;
grant select, insert, update, delete on table public.pyq_candidate_staging to service_role;

drop policy if exists "Service role manages PYQ candidate staging" on public.pyq_candidate_staging;
create policy "Service role manages PYQ candidate staging"
  on public.pyq_candidate_staging for all to service_role
  using (true) with check (true);

-- The browser feed intentionally excludes correct_answer.
create or replace view public.pyq_verified_questions
with (security_barrier = true) as
select
  id, exam_type, year, subject, chapter, question_text, options, solution,
  source_file, source_url, verification_status, is_image_dependent, created_at
from public.pyq_candidate_staging
where verification_status = 'verified'
  and needs_manual_review = false
  and is_image_dependent = false
  and reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
  and answer_verification_status in ('source-verified','independently-double-checked');

revoke all on public.pyq_verified_questions from public;
grant select on public.pyq_verified_questions to anon, authenticated;

comment on table public.pyq_candidate_staging is
  'Restricted candidate intake. Contains correct answers; service-role only.';
comment on view public.pyq_verified_questions is
  'Safe browser feed: verified, rights-cleared and self-contained; correct_answer is not exposed.';
