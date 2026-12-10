-- Owner-only read gateway; plaintext owner key is issued separately and never stored in source control.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
CREATE OR REPLACE FUNCTION private.pyq_candidate_answer_is_structurally_valid(p_question_type text, p_options jsonb, p_correct_answer jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_option_count integer;
  v_key_count integer;
  v_distinct_option_keys integer;
  v_distinct_answer_keys integer;
begin
  if p_question_type not in ('single-correct-mcq','multiple-correct-mcq')
     or p_options is null
     or pg_catalog.jsonb_typeof(p_options) <> 'array'
     or p_correct_answer is null
     or pg_catalog.jsonb_typeof(p_correct_answer) <> 'object'
     or p_correct_answer->>'kind' is distinct from 'option_keys'
     or pg_catalog.jsonb_typeof(p_correct_answer->'keys') <> 'array' then
    return false;
  end if;

  v_option_count := pg_catalog.jsonb_array_length(p_options);
  v_key_count := pg_catalog.jsonb_array_length(p_correct_answer->'keys');
  if v_option_count < 2 then return false; end if;
  if p_question_type = 'single-correct-mcq' and v_key_count <> 1 then return false; end if;
  if p_question_type = 'multiple-correct-mcq' and v_key_count < 2 then return false; end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_options) as option_item(value)
    where pg_catalog.jsonb_typeof(option_item.value) <> 'object'
       or nullif(pg_catalog.btrim(option_item.value->>'key'), '') is null
       or nullif(pg_catalog.btrim(option_item.value->>'text'), '') is null
  ) then
    return false;
  end if;

  select pg_catalog.count(distinct pg_catalog.upper(pg_catalog.btrim(option_item.value->>'key')))
    into v_distinct_option_keys
  from pg_catalog.jsonb_array_elements(p_options) as option_item(value);
  if v_distinct_option_keys <> v_option_count then return false; end if;

  select pg_catalog.count(distinct pg_catalog.upper(pg_catalog.btrim(answer_key.value)))
    into v_distinct_answer_keys
  from pg_catalog.jsonb_array_elements_text(p_correct_answer->'keys') as answer_key(value);
  if v_distinct_answer_keys <> v_key_count then return false; end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements_text(p_correct_answer->'keys') as answer_key(value)
    where not exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_options) as option_item(value)
      where pg_catalog.upper(pg_catalog.btrim(option_item.value->>'key')) =
            pg_catalog.upper(pg_catalog.btrim(answer_key.value))
    )
  ) then
    return false;
  end if;

  return true;
end;
$function$
;
revoke all on function private.pyq_candidate_answer_is_structurally_valid(text,jsonb,jsonb) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.pyq_owner_practice(p_owner_key text, p_subject text DEFAULT NULL::text, p_year integer DEFAULT NULL::integer, p_unknown_year boolean DEFAULT false, p_chapter text DEFAULT NULL::text, p_status text DEFAULT 'all-staged'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '8s'
AS $function$
declare
  v_total bigint := 0;
  v_rows jsonb := '[]'::jsonb;
  v_chapters jsonb := '[]'::jsonb;
  v_owner_key_hash constant text := '8f314f721e97a3c25cca92c7855c260e3c6ffe707c6ce4d97befd4cffdd083e7';
begin
  if p_owner_key is null
     or p_owner_key !~ '^[0-9a-f]{64}$'
     or pg_catalog.encode(
          extensions.digest(pg_catalog.convert_to(p_owner_key, 'UTF8'), 'sha256'),
          'hex'
        ) <> v_owner_key_hash then
    raise exception using errcode = '42501', message = 'Owner practice access denied';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 20
     or p_offset is null or p_offset < 0 or p_offset > 14973 then
    raise exception using errcode = '22023', message = 'Invalid page range';
  end if;
  if p_subject is not null and p_subject not in ('Physics','Chemistry','Mathematics') then
    raise exception using errcode = '22023', message = 'Invalid subject filter';
  end if;
  if p_year is not null and (p_year < 2006 or p_year > 2026) then
    raise exception using errcode = '22023', message = 'Invalid year filter';
  end if;
  if p_year is not null and p_unknown_year then
    raise exception using errcode = '22023', message = 'Year filters are mutually exclusive';
  end if;
  if p_status not in ('all-staged','text-only-complete','image-dependent','missing-answer') then
    raise exception using errcode = '22023', message = 'Invalid status filter';
  end if;

  select pg_catalog.count(*)
    into v_total
  from public.pyq_candidate_staging as c
  where (p_subject is null or c.subject = p_subject)
    and (
      (p_unknown_year and c.year is null)
      or (not p_unknown_year and (p_year is null or c.year = p_year))
    )
    and (p_chapter is null or c.chapter = p_chapter)
    and (
      p_status = 'all-staged'
      or (p_status = 'image-dependent' and c.is_image_dependent = true)
      or (
        p_status = 'text-only-complete'
        and c.is_image_dependent = false
        and private.pyq_candidate_answer_is_structurally_valid(c.question_type,c.options,c.correct_answer)
      )
      or (
        p_status = 'missing-answer'
        and not private.pyq_candidate_answer_is_structurally_valid(c.question_type,c.options,c.correct_answer)
      )
    );

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', page.id,
               'source_file', page.source_file,
               'exam_type', page.exam_type,
               'year', page.year,
               'subject', page.subject,
               'chapter', page.chapter,
               'question_type', page.question_type,
               'question_text', page.question_text,
               'options', page.options,
               'correct_answer', page.correct_answer,
               'solution', page.solution,
               'is_image_dependent', page.is_image_dependent,
               'verification_status', page.verification_status,
               'answer_verification_status', page.answer_verification_status,
               'reuse_rights_status', page.reuse_rights_status,
               'needs_manual_review', page.needs_manual_review,
               'source_url', page.source_url
             ) order by page.created_at, page.id
           ),
           '[]'::jsonb
         )
    into v_rows
  from (
    select c.id, c.source_file, c.exam_type, c.year, c.subject, c.chapter,
           c.question_type, c.question_text, c.options, c.correct_answer,
           c.solution, c.is_image_dependent, c.verification_status,
           c.answer_verification_status, c.reuse_rights_status,
           c.needs_manual_review, c.source_url, c.created_at
    from public.pyq_candidate_staging as c
    where (p_subject is null or c.subject = p_subject)
      and (
        (p_unknown_year and c.year is null)
        or (not p_unknown_year and (p_year is null or c.year = p_year))
      )
      and (p_chapter is null or c.chapter = p_chapter)
      and (
        p_status = 'all-staged'
        or (p_status = 'image-dependent' and c.is_image_dependent = true)
        or (
          p_status = 'text-only-complete'
          and c.is_image_dependent = false
          and private.pyq_candidate_answer_is_structurally_valid(c.question_type,c.options,c.correct_answer)
        )
        or (
          p_status = 'missing-answer'
          and not private.pyq_candidate_answer_is_structurally_valid(c.question_type,c.options,c.correct_answer)
        )
      )
    order by c.created_at, c.id
    limit p_limit offset p_offset
  ) as page;

  select coalesce(
           jsonb_agg(chapter_name order by chapter_name),
           '[]'::jsonb
         )
    into v_chapters
  from (
    select distinct c.chapter as chapter_name
    from public.pyq_candidate_staging as c
    where c.chapter is not null
      and (p_subject is null or c.subject = p_subject)
  ) as chapter_values;

  return jsonb_build_object(
    'count', v_total,
    'rows', v_rows,
    'chapters', v_chapters,
    'page_size', p_limit,
    'verification_notice', 'All staged records remain Draft / Unverified. This endpoint does not promote or change any row.'
  );
end;
$function$
;
revoke all on function public.pyq_owner_practice(text,text,integer,boolean,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.pyq_owner_practice(text,text,integer,boolean,text,text,integer,integer) to anon, service_role;
