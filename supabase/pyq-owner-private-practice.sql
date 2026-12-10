-- Private owner-only practice access to staged PYQ candidates.
-- The staging table and public verified-question view remain unchanged.
-- Only service_role may execute the private review RPCs.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.vsh_owner_access_keys (
  key_hash text primary key,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint vsh_owner_access_key_hash_format
    check (key_hash ~ '^[0-9a-f]{64}$')
);

alter table private.vsh_owner_access_keys enable row level security;
revoke all on table private.vsh_owner_access_keys from public, anon, authenticated;
grant select on table private.vsh_owner_access_keys to service_role;

do $policy$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'private'
      and tablename = 'vsh_owner_access_keys'
      and policyname = 'Service role reads owner access hashes'
  ) then
    create policy "Service role reads owner access hashes"
      on private.vsh_owner_access_keys
      for select
      to service_role
      using (true);
  end if;
end;
$policy$;

grant select on table public.pyq_candidate_staging to service_role;

create or replace function public.vsh_owner_key_valid(p_key_hash text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select exists (
    select 1
    from private.vsh_owner_access_keys as owner_key
    where owner_key.key_hash = p_key_hash
      and owner_key.is_active = true
  );
$function$;

revoke all on function public.vsh_owner_key_valid(text) from public, anon, authenticated;
grant execute on function public.vsh_owner_key_valid(text) to service_role;

create or replace function public.vsh_owner_private_questions(
  p_subject text default null,
  p_year integer default null,
  p_chapter text default null,
  p_status text default 'all-staged',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  exam_type text,
  year integer,
  subject text,
  chapter text,
  question_type text,
  question_text text,
  options jsonb,
  correct_answer jsonb,
  solution text,
  is_image_dependent boolean,
  needs_manual_review boolean,
  verification_status text,
  reuse_rights_status text,
  answer_verification_status text,
  source_url text,
  has_candidate_answer boolean,
  is_structurally_complete boolean,
  total_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 20), 20));
begin
  if p_status is null
     or p_status not in ('all-staged', 'text-only-complete', 'image-dependent', 'missing-answer') then
    raise exception 'Invalid private practice status filter' using errcode = '22023';
  end if;

  if p_subject is not null
     and p_subject not in ('Physics', 'Chemistry', 'Mathematics') then
    raise exception 'Invalid subject filter' using errcode = '22023';
  end if;

  if p_year is not null and p_year not between 2006 and 2026 then
    raise exception 'Year filter must be between 2006 and 2026' using errcode = '22023';
  end if;

  if p_chapter is not null and length(trim(p_chapter)) > 120 then
    raise exception 'Chapter filter is too long' using errcode = '22023';
  end if;

  if p_offset is null or p_offset < 0 or p_offset > 1000000 then
    raise exception 'Invalid page offset' using errcode = '22023';
  end if;

  return query
  with evaluated as (
    select
      c.*,
      case
        when c.question_type = 'single-correct-mcq'
          and jsonb_typeof(c.options) = 'array'
          and jsonb_array_length(c.options) >= 2
          and c.correct_answer->>'kind' = 'option_keys'
          and jsonb_typeof(c.correct_answer->'keys') = 'array'
          and jsonb_array_length(c.correct_answer->'keys') = 1
          and not exists (
            select 1
            from jsonb_array_elements(c.options) as opt(value)
            where jsonb_typeof(opt.value) <> 'object'
               or nullif(trim(opt.value->>'key'), '') is null
               or nullif(trim(opt.value->>'text'), '') is null
          )
          and (
            select count(distinct upper(trim(opt.value->>'key')))
            from jsonb_array_elements(c.options) as opt(value)
          ) = jsonb_array_length(c.options)
          and (
            select count(distinct upper(trim(answer_key.value)))
            from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
          ) = jsonb_array_length(c.correct_answer->'keys')
          and not exists (
            select 1
            from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
            where not exists (
              select 1
              from jsonb_array_elements(c.options) as opt(value)
              where upper(trim(opt.value->>'key')) = upper(trim(answer_key.value))
            )
          )
          then true
        when c.question_type = 'multiple-correct-mcq'
          and jsonb_typeof(c.options) = 'array'
          and jsonb_array_length(c.options) >= 2
          and c.correct_answer->>'kind' = 'option_keys'
          and jsonb_typeof(c.correct_answer->'keys') = 'array'
          and jsonb_array_length(c.correct_answer->'keys') >= 2
          and not exists (
            select 1
            from jsonb_array_elements(c.options) as opt(value)
            where jsonb_typeof(opt.value) <> 'object'
               or nullif(trim(opt.value->>'key'), '') is null
               or nullif(trim(opt.value->>'text'), '') is null
          )
          and (
            select count(distinct upper(trim(opt.value->>'key')))
            from jsonb_array_elements(c.options) as opt(value)
          ) = jsonb_array_length(c.options)
          and (
            select count(distinct upper(trim(answer_key.value)))
            from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
          ) = jsonb_array_length(c.correct_answer->'keys')
          and not exists (
            select 1
            from jsonb_array_elements_text(c.correct_answer->'keys') as answer_key(value)
            where not exists (
              select 1
              from jsonb_array_elements(c.options) as opt(value)
              where upper(trim(opt.value->>'key')) = upper(trim(answer_key.value))
            )
          )
          then true
        else false
      end as has_candidate_answer
    from public.pyq_candidate_staging as c
  ),
  classified as (
    select
      e.*,
      (
        e.has_candidate_answer
        and e.is_image_dependent = false
        and position('<img' in lower(e.question_text)) = 0
        and e.exam_type in ('jee-main', 'jee-advanced', 'aieee', 'iit-jee')
        and e.year between 2006 and 2026
        and e.subject in ('Physics', 'Chemistry', 'Mathematics')
        and nullif(trim(e.chapter), '') is not null
        and nullif(trim(e.question_text), '') is not null
      ) as is_structurally_complete
    from evaluated as e
  ),
  filtered as (
    select f.*
    from classified as f
    where (p_subject is null or f.subject = p_subject)
      and (p_year is null or f.year = p_year)
      and (p_chapter is null or f.chapter ilike '%' || trim(p_chapter) || '%')
      and case p_status
        when 'all-staged' then true
        when 'text-only-complete' then f.is_structurally_complete
        when 'image-dependent' then f.is_image_dependent
        when 'missing-answer' then not f.has_candidate_answer
        else false
      end
  )
  select
    f.id,
    f.exam_type,
    f.year,
    f.subject,
    f.chapter,
    f.question_type,
    f.question_text,
    f.options,
    f.correct_answer,
    f.solution,
    f.is_image_dependent,
    f.needs_manual_review,
    f.verification_status,
    f.reuse_rights_status,
    f.answer_verification_status,
    f.source_url,
    f.has_candidate_answer,
    f.is_structurally_complete,
    count(*) over ()::bigint as total_count
  from filtered as f
  order by f.year desc nulls last, f.created_at asc, f.id asc
  limit v_limit
  offset p_offset;
end;
$function$;

revoke all on function public.vsh_owner_private_questions(text, integer, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.vsh_owner_private_questions(text, integer, text, text, integer, integer)
  to service_role;

comment on function public.vsh_owner_private_questions(text, integer, text, text, integer, integer)
  is 'Service-role-only paginated private practice feed; callable only from the owner-key protected Edge Function. Candidate answers remain unverified.';

notify pgrst, 'reload schema';
