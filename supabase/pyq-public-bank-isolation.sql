-- Public PYQ separation: sanitized question rows are public; answer keys stay private.
-- Apply only after the existing PYQ staging schema and service-role-only ingest migration.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

REVOKE ALL ON TABLE public.pyq_candidate_staging FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.pyq_public_questions (
  id uuid PRIMARY KEY,
  exam_type text NOT NULL CHECK (exam_type IN ('jee-main','jee-advanced','aieee','iit-jee')),
  year integer NOT NULL CHECK (year BETWEEN 2006 AND 2026),
  subject text NOT NULL CHECK (subject IN ('Physics','Chemistry','Mathematics')),
  chapter text NOT NULL,
  question_type text NOT NULL CHECK (question_type IN ('single-correct-mcq','multiple-correct-mcq','numerical-value','integer')),
  question_text text NOT NULL CHECK (length(btrim(question_text)) > 0),
  options jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(options) = 'array'),
  session text,
  paper_code text,
  shift text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pyq_public_questions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pyq_public_questions FROM PUBLIC;
GRANT SELECT ON public.pyq_public_questions TO anon, authenticated;
GRANT ALL ON public.pyq_public_questions TO service_role;
DROP POLICY IF EXISTS "Public reads sanitized released PYQs" ON public.pyq_public_questions;
CREATE POLICY "Public reads sanitized released PYQs"
  ON public.pyq_public_questions FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS private.pyq_public_answer_keys (
  question_id uuid PRIMARY KEY,
  question_type text NOT NULL,
  correct_answer jsonb NOT NULL CHECK (jsonb_typeof(correct_answer) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.pyq_public_answer_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.pyq_public_answer_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON private.pyq_public_answer_keys TO service_role;
DROP POLICY IF EXISTS "Service role manages public answer keys" ON private.pyq_public_answer_keys;
CREATE POLICY "Service role manages public answer keys"
  ON private.pyq_public_answer_keys FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.pyq_question_issue_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.pyq_candidate_staging(id) ON DELETE CASCADE,
  issue_type text NOT NULL CHECK (issue_type IN ('typo','wrong-options','formatting','answer-disagreement','other')),
  details text NOT NULL DEFAULT '',
  details_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','dismissed')),
  CONSTRAINT pyq_question_issue_reports_dedupe UNIQUE (question_id,issue_type,details_hash)
);
ALTER TABLE public.pyq_question_issue_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pyq_question_issue_reports FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pyq_question_issue_reports TO service_role;
DROP POLICY IF EXISTS "Service role manages PYQ issue reports" ON public.pyq_question_issue_reports;
CREATE POLICY "Service role manages PYQ issue reports"
  ON public.pyq_question_issue_reports FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION private.check_pyq_answer_impl(
  p_question_id uuid,
  p_selected_answer jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET statement_timeout = '4s'
AS $function$
DECLARE
  v_type text;
  v_correct jsonb;
  v_selected text[];
  v_expected text[];
  v_submitted numeric;
  v_target numeric;
  v_raw text;
  v_is_correct boolean := false;
BEGIN
  IF p_question_id IS NULL OR p_selected_answer IS NULL
     OR pg_catalog.jsonb_typeof(p_selected_answer) <> 'object' THEN
    RETURN pg_catalog.jsonb_build_object('available', false);
  END IF;

  SELECT k.question_type, k.correct_answer
    INTO v_type, v_correct
  FROM private.pyq_public_answer_keys AS k
  JOIN public.pyq_public_questions AS q ON q.id = k.question_id
  WHERE k.question_id = p_question_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('available', false);
  END IF;

  IF v_type IN ('single-correct-mcq','multiple-correct-mcq') THEN
    IF p_selected_answer->>'kind' IS DISTINCT FROM 'option_keys'
       OR pg_catalog.jsonb_typeof(p_selected_answer->'keys') <> 'array' THEN
      RETURN pg_catalog.jsonb_build_object('available', true, 'correct', false);
    END IF;
    SELECT pg_catalog.array_agg(pg_catalog.upper(pg_catalog.btrim(k)) ORDER BY pg_catalog.upper(pg_catalog.btrim(k)))
      INTO v_selected
    FROM pg_catalog.jsonb_array_elements_text(p_selected_answer->'keys') AS s(k);
    SELECT pg_catalog.array_agg(pg_catalog.upper(pg_catalog.btrim(k)) ORDER BY pg_catalog.upper(pg_catalog.btrim(k)))
      INTO v_expected
    FROM pg_catalog.jsonb_array_elements_text(v_correct->'keys') AS a(k);

    IF v_selected IS NOT NULL
       AND pg_catalog.array_length(v_selected, 1) > 0
       AND (SELECT pg_catalog.count(DISTINCT x) FROM pg_catalog.unnest(v_selected) AS t(x)) = pg_catalog.array_length(v_selected, 1) THEN
      v_is_correct := v_selected = v_expected;
    END IF;
  ELSIF v_type IN ('numerical-value','integer') THEN
    v_raw := pg_catalog.btrim(p_selected_answer->>'value');
    IF p_selected_answer->>'kind' IS DISTINCT FROM 'numeric'
       OR v_raw IS NULL
       OR v_raw !~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$' THEN
      RETURN pg_catalog.jsonb_build_object('available', true, 'correct', false);
    END IF;
    BEGIN
      v_submitted := v_raw::numeric;
      v_target := pg_catalog.btrim(v_correct->>'value')::numeric;
    EXCEPTION WHEN others THEN
      RETURN pg_catalog.jsonb_build_object('available', true, 'correct', false);
    END;
    v_is_correct := v_submitted = v_target;
  END IF;

  RETURN pg_catalog.jsonb_build_object('available', true, 'correct', v_is_correct);
END;
$function$;

CREATE OR REPLACE FUNCTION private.report_pyq_issue_impl(
  p_question_id uuid,
  p_issue_type text,
  p_details text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET statement_timeout = '4s'
AS $function$
DECLARE
  v_details text := pg_catalog.left(pg_catalog.btrim(pg_catalog.coalesce(p_details,'')),500);
  v_hash text;
BEGIN
  IF p_question_id IS NULL
     OR p_issue_type NOT IN ('typo','wrong-options','formatting','answer-disagreement','other')
     OR pg_catalog.length(pg_catalog.btrim(pg_catalog.coalesce(p_details,''))) > 500 THEN
    RETURN pg_catalog.jsonb_build_object('submitted',false,'message','Invalid issue report.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pyq_public_questions AS q WHERE q.id=p_question_id) THEN
    RETURN pg_catalog.jsonb_build_object('submitted',false,'message','This question is not available for public issue reporting.');
  END IF;

  v_hash := pg_catalog.encode(extensions.digest(pg_catalog.convert_to(v_details,'UTF8'),'sha256'),'hex');
  INSERT INTO public.pyq_question_issue_reports(question_id,issue_type,details,details_hash)
  VALUES (p_question_id,p_issue_type,v_details,v_hash)
  ON CONFLICT (question_id,issue_type,details_hash) DO NOTHING;

  RETURN pg_catalog.jsonb_build_object('submitted',true,'message','Thank you. The issue report has been recorded.');
END;
$function$;

REVOKE ALL ON FUNCTION private.check_pyq_answer_impl(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.check_pyq_answer_impl(uuid,jsonb) TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.check_pyq_answer(p_question_id uuid,p_selected_answer jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.check_pyq_answer_impl(p_question_id,p_selected_answer); $function$;
REVOKE ALL ON FUNCTION public.check_pyq_answer(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_pyq_answer(uuid,jsonb) TO anon, authenticated;

REVOKE ALL ON FUNCTION private.report_pyq_issue_impl(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.report_pyq_issue_impl(uuid,text,text) TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.report_pyq_issue(p_question_id uuid,p_issue_type text,p_details text DEFAULT '')
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.report_pyq_issue_impl(p_question_id,p_issue_type,p_details); $function$;
REVOKE ALL ON FUNCTION public.report_pyq_issue(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_pyq_issue(uuid,text,text) TO anon, authenticated;

DROP VIEW IF EXISTS public.pyq_verified_questions;
CREATE VIEW public.pyq_verified_questions WITH (security_invoker = true, security_barrier = true)
AS
SELECT id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at
FROM public.pyq_public_questions;
REVOKE ALL ON public.pyq_verified_questions FROM PUBLIC;
GRANT SELECT ON public.pyq_verified_questions TO anon, authenticated;

COMMENT ON VIEW public.pyq_verified_questions IS
'Security-invoker question-only feed over a separate sanitized table. Answer keys, solutions and source URLs are not exposed.';
