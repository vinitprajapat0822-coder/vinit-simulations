-- Supabase migration: Community / Unverified Key Practice.
-- Public table/view contain sanitized question text and options only.
-- Answer keys stay in private.pyq_public_answer_keys; staging remains restricted.
-- No solution or third-party source metadata is copied.

create schema if not exists private;

-- Repair structural validator (NULLIF is SQL syntax, not pg_catalog.nullif).
create or replace function private.pyq_candidate_answer_is_structurally_valid(p_question_type text,p_options jsonb,p_correct_answer jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare
  v_option_count integer; v_key_count integer; v_distinct_option_keys integer; v_distinct_answer_keys integer;
  v_numeric_text text; v_numeric_value numeric;
begin
  if p_question_type in ('numerical-value','integer') then
    if p_correct_answer is null or jsonb_typeof(p_correct_answer)<>'object' or p_correct_answer->>'kind'<>'numeric' then return false; end if;
    v_numeric_text:=btrim(p_correct_answer->>'value');
    if v_numeric_text is null or v_numeric_text !~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$' then return false; end if;
    begin v_numeric_value:=v_numeric_text::numeric; exception when others then return false; end;
    if p_question_type='integer' and v_numeric_value<>trunc(v_numeric_value) then return false; end if;
    return true;
  end if;
  if p_question_type not in ('single-correct-mcq','multiple-correct-mcq') or p_options is null or jsonb_typeof(p_options)<>'array'
     or p_correct_answer is null or jsonb_typeof(p_correct_answer)<>'object' or p_correct_answer->>'kind'<>'option_keys'
     or jsonb_typeof(p_correct_answer->'keys')<>'array' then return false; end if;
  v_option_count:=jsonb_array_length(p_options); v_key_count:=jsonb_array_length(p_correct_answer->'keys');
  if v_option_count<2 then return false; end if;
  if p_question_type='single-correct-mcq' and v_key_count<>1 then return false; end if;
  if p_question_type='multiple-correct-mcq' and (v_key_count<2 or v_key_count>v_option_count) then return false; end if;
  if exists(select 1 from jsonb_array_elements(p_options) o where jsonb_typeof(o)<>'object' or nullif(btrim(o->>'key'),'') is null or nullif(btrim(o->>'text'),'') is null) then return false; end if;
  select count(distinct upper(btrim(o->>'key'))) into v_distinct_option_keys from jsonb_array_elements(p_options) o;
  if v_distinct_option_keys<>v_option_count then return false; end if;
  select count(distinct upper(btrim(k))) into v_distinct_answer_keys from jsonb_array_elements_text(p_correct_answer->'keys') k;
  if v_distinct_answer_keys<>v_key_count then return false; end if;
  if exists(select 1 from jsonb_array_elements_text(p_correct_answer->'keys') k where not exists(select 1 from jsonb_array_elements(p_options) o where upper(btrim(o->>'key'))=upper(btrim(k)))) then return false; end if;
  return true;
end $$;

with eligible as (
  select s.* from public.pyq_candidate_staging s
  where s.is_image_dependent=false and s.year between 2006 and 2026
    and s.subject in ('Physics','Chemistry','Mathematics')
    and s.exam_type in ('jee-main','jee-advanced','aieee','iit-jee')
    and s.question_type in ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer')
    and nullif(btrim(s.chapter),'') is not null and nullif(btrim(s.question_text),'') is not null
    and s.question_text !~* '<\s*(img|svg|table|video|iframe|object|script|style)\b'
    and s.question_text !~* '\[(image|diagram|figure)\s*(required|attached|missing)?\]'
    and private.pyq_candidate_answer_is_structurally_valid(s.question_type,s.options,s.correct_answer)
    and not exists(select 1 from jsonb_array_elements(s.options) opt where opt->>'text' ~* '<\s*(img|svg|table|video|iframe|object|script|style)\b')
)
insert into public.pyq_public_questions(id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift)
select e.id,e.exam_type,e.year,e.subject,btrim(e.chapter),e.question_type,
  btrim(regexp_replace(replace(replace(replace(replace(replace(regexp_replace(e.question_text,'<[^>]*>',' ','g'),'&nbsp;',' '),'&quot;','"'),'&#39;',''''),'&lt;','<'),'&gt;','>'),'[[:space:]]+',' ','g')),
  coalesce((select jsonb_agg(jsonb_build_object('key',o.value->>'key','text',btrim(regexp_replace(replace(replace(replace(replace(replace(regexp_replace(o.value->>'text','<[^>]*>',' ','g'),'&nbsp;',' '),'&quot;','"'),'&#39;',''''),'&lt;','<'),'&gt;','>'),'[[:space:]]+',' ','g'))) order by o.ordinality) from jsonb_array_elements(e.options) with ordinality o(value,ordinality)),'[]'::jsonb),
  e.session,e.paper_code,e.shift
from eligible e
on conflict(id) do update set exam_type=excluded.exam_type,year=excluded.year,subject=excluded.subject,chapter=excluded.chapter,
  question_type=excluded.question_type,question_text=excluded.question_text,options=excluded.options,session=excluded.session,paper_code=excluded.paper_code,shift=excluded.shift;

alter table private.pyq_public_answer_keys enable row level security;
revoke all on table private.pyq_public_answer_keys from public,anon,authenticated;
grant select,insert,update,delete on table private.pyq_public_answer_keys to service_role;
insert into private.pyq_public_answer_keys(question_id,question_type,correct_answer)
select q.id,s.question_type,s.correct_answer from public.pyq_public_questions q join public.pyq_candidate_staging s on s.id=q.id
where s.is_image_dependent=false and s.year between 2006 and 2026 and s.subject in ('Physics','Chemistry','Mathematics')
  and s.exam_type in ('jee-main','jee-advanced','aieee','iit-jee') and s.question_type in ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer')
  and nullif(btrim(s.chapter),'') is not null and nullif(btrim(s.question_text),'') is not null
  and s.question_text !~* '<\s*(img|svg|table|video|iframe|object|script|style)\b'
  and s.question_text !~* '\[(image|diagram|figure)\s*(required|attached|missing)?\]'
  and private.pyq_candidate_answer_is_structurally_valid(s.question_type,s.options,s.correct_answer)
  and not exists(select 1 from jsonb_array_elements(s.options) opt where opt->>'text' ~* '<\s*(img|svg|table|video|iframe|object|script|style)\b')
on conflict(question_id) do update set question_type=excluded.question_type,correct_answer=excluded.correct_answer;

alter table public.pyq_public_questions enable row level security;
drop policy if exists "Public reads sanitized released PYQs" on public.pyq_public_questions;
create policy "Public reads sanitized released PYQs" on public.pyq_public_questions for select to anon,authenticated using(true);
revoke all on table public.pyq_public_questions from public,anon,authenticated;
grant select on table public.pyq_public_questions to anon,authenticated;
create or replace view public.pyq_verified_questions with (security_invoker=true,security_barrier=true) as
select id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at,'Community / Unverified Key Practice'::text practice_label
from public.pyq_public_questions;
grant select on public.pyq_verified_questions to anon,authenticated;

revoke all on function private.check_pyq_answer_impl(uuid,jsonb) from public,anon,authenticated;
revoke all on function private.report_pyq_issue_impl(uuid,text,text) from public,anon,authenticated;

create or replace function private.check_pyq_answer_text_impl(p_question_id uuid,p_selected_answer text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare v_type text; v_correct jsonb; v_selected jsonb; v_check jsonb; v_keys text[]; v_correct_text text;
begin
  if p_question_id is null or p_selected_answer is null or length(btrim(p_selected_answer))=0 or length(p_selected_answer)>120 then
    return jsonb_build_object('is_correct',false,'correct_answer',null); end if;
  select k.question_type,k.correct_answer into v_type,v_correct from private.pyq_public_answer_keys k join public.pyq_public_questions q on q.id=k.question_id where k.question_id=p_question_id;
  if not found then return jsonb_build_object('is_correct',false,'correct_answer',null); end if;
  if v_type in ('single-correct-mcq','multiple-correct-mcq') then
    select array_agg(btrim(part) order by ordinality) into v_keys from regexp_split_to_table(p_selected_answer,',') with ordinality parts(part,ordinality) where btrim(part)<>'';
    if v_keys is null or cardinality(v_keys)=0 then return jsonb_build_object('is_correct',false,'correct_answer',null); end if;
    v_selected:=jsonb_build_object('kind','option_keys','keys',to_jsonb(v_keys));
    select string_agg(a.value,', ' order by a.ordinality) into v_correct_text from jsonb_array_elements_text(v_correct->'keys') with ordinality a(value,ordinality);
  elsif v_type in ('numerical-value','integer') then v_selected:=jsonb_build_object('kind','numeric','value',btrim(p_selected_answer));v_correct_text:=v_correct->>'value';
  else return jsonb_build_object('is_correct',false,'correct_answer',null); end if;
  v_check:=private.check_pyq_answer_impl(p_question_id,v_selected);
  return jsonb_build_object('is_correct',coalesce((v_check->>'correct')::boolean,false),'correct_answer',v_correct_text);
end $$;
revoke all on function private.check_pyq_answer_text_impl(uuid,text) from public;
grant execute on function private.check_pyq_answer_text_impl(uuid,text) to anon,authenticated;

drop function if exists public.check_pyq_answer(uuid,jsonb);
create function public.check_pyq_answer(p_question_id uuid,p_selected_answer text) returns jsonb language sql security invoker set search_path='' set statement_timeout='5s' as $$
  select private.check_pyq_answer_text_impl(p_question_id,p_selected_answer);
$$;
revoke all on function public.check_pyq_answer(uuid,text) from public,anon,authenticated;
grant execute on function public.check_pyq_answer(uuid,text) to anon,authenticated;
drop function if exists public.report_pyq_issue(uuid,text,text);
create function public.report_pyq_issue(p_question_id uuid,p_issue_type text,p_notes text) returns jsonb language sql security invoker set search_path='' set statement_timeout='5s' as $$
  select private.report_pyq_issue_impl(p_question_id,p_issue_type,p_notes);
$$;
revoke all on function public.report_pyq_issue(uuid,text,text) from public,anon,authenticated;
grant execute on function public.report_pyq_issue(uuid,text,text) to anon,authenticated;
grant usage on schema private to anon,authenticated;
grant execute on function private.report_pyq_issue_impl(uuid,text,text) to anon,authenticated;
revoke all on function private.check_pyq_answer_impl(uuid,jsonb) from public,anon,authenticated;
revoke all on function private.check_pyq_answer_text_impl(uuid,text) from public;
revoke all on function private.report_pyq_issue_impl(uuid,text,text) from public;
comment on function public.check_pyq_answer(uuid,text) is 'Single-question Community / Unverified Key Practice answer check; no bulk answer-key access.';
comment on function public.report_pyq_issue(uuid,text,text) is 'Issue reporting restricted to a published question, allow-listed issue type, and 500-character notes.';
notify pgrst,'reload schema';
