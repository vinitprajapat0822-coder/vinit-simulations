-- Deterministic promotion gate for manually reviewed VSH candidates.
-- Run only after an authorized reviewer has populated official question/answer
-- source URLs, cleared reuse rights, and marked the answer as source-verified
-- or independently-double-checked. No source text or answers are invented here.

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
update public.pyq_candidate_staging as c
set verification_status = 'verified',
    needs_manual_review = false,
    updated_at = now()
where c.id in (select id from eligible_candidates)
returning c.id, c.exam_type, c.year, c.subject, c.chapter, c.question_type;
