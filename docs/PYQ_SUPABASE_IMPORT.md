# VSH PYQ Supabase staging import

## Repository audit result

At main revision 5255ce08f635a4704819990d64dabf2532fd76df, the repository does not contain the 11,899 extracted candidate question rows as JSON, JSONL or CSV. The tracked PYQ JSON files are source indexes/manifests and the official 2026 question-ID/key register. The extraction ran temporarily in GitHub Actions as .pyq-work/hostserver-v007-questions.jsonl. Historical runs uploaded only a 787-byte aggregate audit artifact, not the question rows.

The extractor emits these keys:

- exam_code, exam_name, organizer, year, session, paper_code, paper_name, paper_type, shift, exam_date
- subject, chapter_name, topic_name, question_type, difficulty, question_number, source_question_id
- prompt, options_json, correct_option_key, numeric_answer, answer_payload_json, solution_text, language
- source_url, source_authority, reuse_rights_status, publication_status, verification_status, answer_source_url

No real candidate samples are available in the repository or historical Actions artifacts. Do not use test fixtures as production samples.

The recorded v007 audit reports 11,899 text-only rows passing the VSH data-contract validation, 2,214 image-dependent question/option records held back, 860 unknown/out-of-range-year records held back, and zero exact normalized content-hash duplicates among the extracted rows. These figures do not establish that all 11,899 have an answer: the existing audit does not publish a missing-answer breakdown, and its schema permits an "other" question type without an answer. The exact count of fully self-contained records with an answer therefore remains unknown until the source cache is re-extracted and classified. All 11,899 extracted rows remain reuse-rights-unreviewed and answer-unverified; none is academically verified or publicly published.

## Existing schema decision

The repository already defines public.pyq_questions in supabase/pyq-platform-v2-setup.sql. It is a normalized public catalogue table linked to papers, chapters, appearances and options. Correct answers live in private.pyq_answer_keys and solutions in private.pyq_solutions. The frontend reads public.pyq_practice_questions, which omits answer keys.

Do not create a second public.pyq_questions table or add correct_answer to the browser-readable table. Apply supabase/pyq-candidate-ingest.sql. It creates:

- public.pyq_candidate_staging: service-role-only intake table containing answer data and review metadata.
- public.pyq_verified_questions: read-only browser view that omits correct_answer and includes only verified, rights-cleared and non-image-dependent rows.

Structural checks do not prove academic correctness or content-reuse permission. A candidate is verified only when it has a valid answer, no image/diagram dependency, a known year and chapter, reviewed reuse rights, and answer verification marked source-verified or independently-double-checked. The current HostServer001 v007 rows are marked not-reviewed/unverified, so they should remain drafts.

## Supabase setup

1. Create or select a dedicated VSH Supabase project. Do not use KIARAA or AWPL Store.
2. Open Supabase Dashboard → SQL Editor → New query.
3. Paste the complete contents of supabase/pyq-candidate-ingest.sql and click Run.
4. Verify public.pyq_candidate_staging and public.pyq_verified_questions exist.

## GitHub repository secrets

Open the repository → Settings → Secrets and variables → Actions → New repository secret.

Create:
- SUPABASE_URL = the dedicated VSH project URL.
- SUPABASE_SERVICE_ROLE_KEY = the service_role secret key.

Never place the service-role key in JavaScript, HTML, Git commits or uploaded artifacts.

## Configure the browser publishable key

Open vsh-pyq-config.js in the GitHub web editor and set:

    window.VSH_SUPABASE_CONFIG = {
      url: "https://YOUR-PROJECT.supabase.co",
      publishableKey: "YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY"
    };

This is public browser configuration only. Do not put the service-role key here.

## Run from GitHub without Termux

1. Open the repository Actions tab.
2. Select Import PYQ candidates to Supabase.
3. Click Run workflow and select main.
4. Keep dry_run checked for the first run.
5. Open the completed run and download hostserver-v007-pyq-import-audit. It contains aggregate counts only.
6. After applying the SQL migration and adding both repository secrets, run again with dry_run unchecked. Rows are upserted in batches of 250 into restricted staging.
7. Unreviewed candidates remain drafts. They will not appear in the verified browser view.

The workflow downloads a pinned v007 cache, verifies SHA-256, uses the existing restricted unpickler, and deletes .pyq-work at the end. It does not commit question text or upload candidate records as an artifact.

## Frontend

pyq-verified.html is a static HTML page. It calls only public.pyq_verified_questions with the browser publishable key, filters subject/year/chapter and fetches 20 rows per page. Question text/options/solutions use textContent; no question-supplied HTML is executed. Answer keys are not returned. Missing solutions are labelled. Image-dependent records are excluded from the verified view.

The existing PYQ practice workspace links to this page. index.html, projectile.html, the simulation catalogue and the existing 27-question offline starter bank are not rewritten.
