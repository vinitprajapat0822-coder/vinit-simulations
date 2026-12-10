-- Public PYQ release registry gate.
-- The pyq_verified_questions view definition remains unchanged. Its security_invoker
-- behavior is constrained by RLS on pyq_public_questions, using this private allowlist.
BEGIN;
CREATE TABLE IF NOT EXISTS private.pyq_public_release_registry (
  question_id uuid PRIMARY KEY REFERENCES public.pyq_public_questions(id) ON DELETE CASCADE,
  source_url text NOT NULL CHECK (length(btrim(source_url)) > 0),
  answer_source_url text NOT NULL CHECK (length(btrim(answer_source_url)) > 0),
  source_authority text NOT NULL CHECK (length(btrim(source_authority)) > 0),
  reuse_rights_status text NOT NULL CHECK (reuse_rights_status IN ('verified-permitted','open-license','public-domain','permission-granted')),
  answer_verification_status text NOT NULL CHECK (answer_verification_status IN ('source-verified','independently-double-checked')),
  released_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.pyq_public_release_registry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.pyq_public_release_registry FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.pyq_public_release_registry TO service_role;
DROP POLICY IF EXISTS "Service role manages public release registry" ON private.pyq_public_release_registry;
CREATE POLICY "Service role manages public release registry" ON private.pyq_public_release_registry
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.pyq_is_released(p_question_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM private.pyq_public_release_registry AS r
    WHERE r.question_id = p_question_id
      AND r.reuse_rights_status IN ('verified-permitted','open-license','public-domain','permission-granted')
      AND r.answer_verification_status IN ('source-verified','independently-double-checked')
  );
$function$;
REVOKE ALL ON FUNCTION public.pyq_is_released(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pyq_is_released(uuid) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Public reads sanitized released PYQs" ON public.pyq_public_questions;
DROP POLICY IF EXISTS "Public reads only registry-cleared PYQs" ON public.pyq_public_questions;
CREATE POLICY "Public reads only registry-cleared PYQs" ON public.pyq_public_questions
  FOR SELECT TO anon, authenticated USING (public.pyq_is_released(id));

CREATE OR REPLACE FUNCTION public.check_pyq_answer(p_question_id uuid,p_selected_answer text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' SET statement_timeout = '5s'
AS $function$
  SELECT CASE
    WHEN public.pyq_is_released(p_question_id) THEN
      jsonb_build_object(
        'available',true,
        'correct',COALESCE(
          (private.check_pyq_answer_text_impl(p_question_id,p_selected_answer)->>'is_correct')::boolean,
          false
        )
      )
    ELSE jsonb_build_object('available',false,'correct',false)
  END;
$function$;

CREATE OR REPLACE FUNCTION public.report_pyq_issue(p_question_id uuid,p_issue_type text,p_notes text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' SET statement_timeout = '5s'
AS $function$
  SELECT CASE
    WHEN public.pyq_is_released(p_question_id) THEN
      private.report_pyq_issue_impl(p_question_id,p_issue_type,p_notes)
    ELSE jsonb_build_object('submitted',false,'message','This question is not available for public issue reporting.')
  END;
$function$;
REVOKE ALL ON FUNCTION public.check_pyq_answer(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.report_pyq_issue(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_pyq_answer(uuid,text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.report_pyq_issue(uuid,text,text) TO anon, authenticated, service_role;
COMMENT ON TABLE private.pyq_public_release_registry IS
  'Private allowlist for question IDs eligible for public release. Rows are written only by the rights- and answer-verified promotion transaction.';
COMMIT;
