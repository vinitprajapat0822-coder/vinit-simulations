BEGIN;
DROP TABLE IF EXISTS pg_temp.pyq_promoted_batch;
-- Deterministic promotion gate for manually reviewed VSH candidates.
-- Run only after an authorized reviewer has populated official question/answer
-- source URLs, cleared reuse rights, and marked the answer as source-verified
-- or independently-double-checked. No source text or answers are invented here.

create temp table pyq_promoted_batch on commit drop as
with eligible_candidates as (
  select c.id
  from public.pyq_candidate_staging as c
  where c.verification_status = 'draft'
    and c.needs_manual_review = true
    and c.is_image_dependent = false
    and c.exam_type in ('jee-main','jee-advanced','aieee','iit-jee')
    and c.year is not null
    and c.year between 2006 and 2026
    and c.subject in ('Physics','Chemistry','Mathematics')
    and nullif(trim(c.chapter), '') is not null
    and nullif(trim(c.question_text), '') is not null
    and c.question_type in ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer')
    and c.reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
    and c.answer_verification_status in ('source-verified','independently-double-checked')
    and nullif(trim(c.source_authority), '') is not null
    and nullif(trim(c.source_url), '') is not null
    and nullif(trim(c.answer_source_url), '') is not null
    and (
      (c.exam_type = 'jee-main'
        and c.source_url ~* '^https://([a-z0-9-]+[.])*(nta[.]ac[.]in|nta[.]nic[.]in)(/|[?#])'
        and c.answer_source_url ~* '^https://([a-z0-9-]+[.])*(nta[.]ac[.]in|nta[.]nic[.]in)(/|[?#])')
      or
      (c.exam_type in ('jee-advanced','iit-jee')
        and c.source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#])'
        and c.answer_source_url ~* '^https://([a-z0-9-]+[.])*jeeadv[.]ac[.]in(/|[?#])')
      or
      (c.exam_type = 'aieee'
        and c.source_url ~* '^https://([a-z0-9-]+[.])*(cbse[.]gov[.]in|cbse[.]nic[.]in|cbseacademic[.]nic[.]in)(/|[?#])'
        and c.answer_source_url ~* '^https://([a-z0-9-]+[.])*(cbse[.]gov[.]in|cbse[.]nic[.]in|cbseacademic[.]nic[.]in)(/|[?#])')
    )
    and (
      (c.question_type = 'single-correct-mcq'
        and c.correct_answer->>'kind' = 'option_keys'
        and jsonb_typeof(c.correct_answer->'keys') = 'array'
        and jsonb_array_length(c.correct_answer->'keys') = 1
        and jsonb_array_length(c.options) >= 2
        and not exists (
          select 1
          from jsonb_array_elements(c.options) as option_item(value)
          where jsonb_typeof(option_item.value) <> 'object'
             or nullif(trim(option_item.value->>'key'), '') is null
             or nullif(trim(option_item.value->>'text'), '') is null
        )
        and (
          select count(distinct upper(trim(option_item.value->>'key')))
          from jsonb_array_elements(c.options) as option_item(value)
        ) = jsonb_array_length(c.options)
        and (
          select count(distinct upper(trim(answer_key.value)))
          from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
        ) = jsonb_array_length(c.correct_answer->'keys'))
      or
      (c.question_type = 'multiple-correct-mcq'
        and c.correct_answer->>'kind' = 'option_keys'
        and jsonb_typeof(c.correct_answer->'keys') = 'array'
        and jsonb_array_length(c.correct_answer->'keys') >= 2
        and jsonb_array_length(c.options) >= 2
        and not exists (
          select 1
          from jsonb_array_elements(c.options) as option_item(value)
          where jsonb_typeof(option_item.value) <> 'object'
             or nullif(trim(option_item.value->>'key'), '') is null
             or nullif(trim(option_item.value->>'text'), '') is null
        )
        and (
          select count(distinct upper(trim(option_item.value->>'key')))
          from jsonb_array_elements(c.options) as option_item(value)
        ) = jsonb_array_length(c.options)
        and (
          select count(distinct upper(trim(answer_key.value)))
          from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
        ) = jsonb_array_length(c.correct_answer->'keys'))
      or
      (c.question_type in ('numerical-value','integer')
        and c.correct_answer->>'kind' = 'numeric'
        and nullif(trim(c.correct_answer->>'value'), '') is not null
        and regexp_replace(c.correct_answer->>'value', '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?', '') = '')
    )
    and not exists (
      select 1
      from jsonb_array_elements_text(
        case when jsonb_typeof(c.correct_answer->'keys') = 'array'
          then c.correct_answer->'keys' else '[]'::jsonb end
      ) as answer_key(value)
      where not exists (
        select 1
        from jsonb_array_elements(c.options) as option_item(value)
        where upper(trim(option_item.value->>'key')) = upper(trim(answer_key.value))
      )
    )
)
select
  c.id,c.exam_type,c.year,c.subject,c.chapter,c.question_type,
  c.question_text,c.options,c.session,c.paper_code,c.shift,c.correct_answer,c.created_at
from public.pyq_candidate_staging as c
join eligible_candidates as e on e.id=c.id;

-- Status promotion and public release occur together inside this transaction.
update public.pyq_candidate_staging as c
set verification_status='verified',needs_manual_review=false,updated_at=now()
where c.id in (select id from pyq_promoted_batch);

-- Public table receives only sanitized question content and approved exam metadata.
insert into public.pyq_public_questions(
  id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at
)
select id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at
from pyq_promoted_batch
on conflict(id) do update set
  exam_type=excluded.exam_type,year=excluded.year,subject=excluded.subject,chapter=excluded.chapter,
  question_type=excluded.question_type,question_text=excluded.question_text,options=excluded.options,
  session=excluded.session,paper_code=excluded.paper_code,shift=excluded.shift;

-- Correct answers stay in a non-public table for per-question server-side checking.
insert into private.pyq_public_answer_keys(question_id,question_type,correct_answer)
select id,question_type,correct_answer from pyq_promoted_batch
on conflict(question_id) do update set
  question_type=excluded.question_type,correct_answer=excluded.correct_answer;

-- Register public visibility only for this fully eligible promotion batch.
insert into private.pyq_public_release_registry(
  question_id,source_url,answer_source_url,source_authority,
  reuse_rights_status,answer_verification_status
)
select c.id,c.source_url,c.answer_source_url,c.source_authority,
       c.reuse_rights_status,c.answer_verification_status
from public.pyq_candidate_staging as c
join pyq_promoted_batch as b on b.id=c.id
on conflict(question_id) do update set
  source_url=excluded.source_url,
  answer_source_url=excluded.answer_source_url,
  source_authority=excluded.source_authority,
  reuse_rights_status=excluded.reuse_rights_status,
  answer_verification_status=excluded.answer_verification_status,
  released_at=now();

select count(*) as promoted_and_published,
  count(*) filter(where subject='Physics') as physics,
  count(*) filter(where subject='Chemistry') as chemistry,
  count(*) filter(where subject='Mathematics') as mathematics
from pyq_promoted_batch;

commit;
