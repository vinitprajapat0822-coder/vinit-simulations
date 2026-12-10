-- Applied Supabase migration: pyq_public_release_gate_rpc_result_contract.
-- Public rows remain invisible unless reuse rights and answer-release checks pass.
-- Public API returns answer correctness plus the key for ONE released question ID only.

create or replace function private.pyq_is_released(p_question_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.pyq_public_release_registry r
    where r.question_id=p_question_id
      and r.reuse_rights_status in ('verified-permitted','open-license','public-domain','permission-granted')
      and r.answer_verification_status in ('source-verified','independently-double-checked')
  );
$$;
revoke all on function private.pyq_is_released(uuid) from public;
grant usage on schema private to anon,authenticated;
grant execute on function private.pyq_is_released(uuid) to anon,authenticated;

drop policy if exists "Public reads only registry-cleared PYQs" on public.pyq_public_questions;
drop policy if exists "Public reads sanitized released PYQs" on public.pyq_public_questions;
create policy "Public reads only registry-cleared PYQs" on public.pyq_public_questions
  for select to anon,authenticated using(private.pyq_is_released(id));
drop function if exists public.pyq_is_released(uuid);

create or replace function private.check_pyq_answer_text_impl(p_question_id uuid,p_selected_answer text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare v_type text; v_correct jsonb; v_selected jsonb; v_check jsonb; v_keys text[]; v_correct_text text;
begin
  if p_question_id is null or p_selected_answer is null
     or length(btrim(p_selected_answer))=0 or length(p_selected_answer)>120
     or not private.pyq_is_released(p_question_id) then
    return jsonb_build_object('is_correct',null,'correct_answer',null);
  end if;
  select k.question_type,k.correct_answer into v_type,v_correct
  from private.pyq_public_answer_keys k join public.pyq_public_questions q on q.id=k.question_id
  where k.question_id=p_question_id;
  if not found then return jsonb_build_object('is_correct',null,'correct_answer',null); end if;
  if v_type in ('single-correct-mcq','multiple-correct-mcq') then
    select array_agg(btrim(part) order by ordinality) into v_keys
    from regexp_split_to_table(p_selected_answer,',') with ordinality parts(part,ordinality)
    where btrim(part)<>'';
    if v_keys is null or cardinality(v_keys)=0 then
      return jsonb_build_object('is_correct',false,'correct_answer',null);
    end if;
    v_selected:=jsonb_build_object('kind','option_keys','keys',to_jsonb(v_keys));
    select string_agg(a.value,', ' order by a.ordinality) into v_correct_text
    from jsonb_array_elements_text(v_correct->'keys') with ordinality a(value,ordinality);
  elsif v_type in ('numerical-value','integer') then
    v_selected:=jsonb_build_object('kind','numeric','value',btrim(p_selected_answer));
    v_correct_text:=v_correct->>'value';
  else return jsonb_build_object('is_correct',false,'correct_answer',null); end if;
  v_check:=private.check_pyq_answer_impl(p_question_id,v_selected);
  return jsonb_build_object('is_correct',coalesce((v_check->>'correct')::boolean,false),'correct_answer',v_correct_text);
end $$;

create or replace function private.report_pyq_issue_impl(p_question_id uuid,p_issue_type text,p_details text default '')
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare v_details text:=left(btrim(coalesce(p_details,'')),500); v_hash text;
begin
  if p_question_id is null or p_issue_type not in ('typo','wrong-options','formatting','answer-disagreement','other')
    or length(btrim(coalesce(p_details,'')))>500 then
    return jsonb_build_object('submitted',false,'message','Invalid issue report.');
  end if;
  if not private.pyq_is_released(p_question_id) then
    return jsonb_build_object('submitted',false,'message','This question is not available for public issue reporting.');
  end if;
  v_hash:=encode(extensions.digest(convert_to(v_details,'UTF8'),'sha256'),'hex');
  insert into public.pyq_question_issue_reports(question_id,issue_type,details,details_hash)
  values(p_question_id,p_issue_type,v_details,v_hash)
  on conflict(question_id,issue_type,details_hash) do nothing;
  return jsonb_build_object('submitted',true,'message','Thank you. The issue report has been recorded.');
end $$;

revoke all on function private.check_pyq_answer_impl(uuid,jsonb) from public,anon,authenticated;
revoke all on function private.check_pyq_answer_text_impl(uuid,text) from public;
revoke all on function private.report_pyq_issue_impl(uuid,text,text) from public;
grant execute on function private.check_pyq_answer_text_impl(uuid,text) to anon,authenticated;
grant execute on function private.report_pyq_issue_impl(uuid,text,text) to anon,authenticated;

drop function if exists public.check_pyq_answer(uuid,jsonb);
create or replace function public.check_pyq_answer(p_question_id uuid,p_selected_answer text)
returns jsonb language sql security invoker set search_path='' set statement_timeout='5s' as $$
  select private.check_pyq_answer_text_impl(p_question_id,p_selected_answer);
$$;
revoke all on function public.check_pyq_answer(uuid,text) from public,anon,authenticated;
grant execute on function public.check_pyq_answer(uuid,text) to anon,authenticated;

drop function if exists public.report_pyq_issue(uuid,text,text);
create or replace function public.report_pyq_issue(p_question_id uuid,p_issue_type text,p_notes text)
returns jsonb language sql security invoker set search_path='' set statement_timeout='5s' as $$
  select private.report_pyq_issue_impl(p_question_id,p_issue_type,p_notes);
$$;
revoke all on function public.report_pyq_issue(uuid,text,text) from public,anon,authenticated;
grant execute on function public.report_pyq_issue(uuid,text,text) to anon,authenticated;

comment on function public.check_pyq_answer(uuid,text) is 'Single-question checker returning is_correct and correct_answer for one released question only; unreleased questions return null values.';
comment on function public.report_pyq_issue(uuid,text,text) is 'Issue reporting for released questions only; allow-listed types and notes capped at 500 characters.';
notify pgrst,'reload schema';