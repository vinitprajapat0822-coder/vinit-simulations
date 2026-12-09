# VSH PYQ Supabase staging import

## Repository audit result

At the current main revision, the repository does not contain the extracted candidate question rows as JSON, JSONL or CSV. The tracked PYQ JSON files are source indexes/manifests and the official 2026 question-ID/key register. The extraction ran temporarily in GitHub Actions as .pyq-work/hostserver-v007-questions.jsonl. Historical runs uploaded only a 787-byte aggregate audit artifact, not the question rows.

The extractor emits these keys:

- exam_code, exam_name, organizer, year, session, paper_code, paper_name, paper_type, shift, exam_date
- subject, chapter_name, topic_name, question_type, difficulty, question_number, source_question_id
- prompt, options_json, correct_option_key, numeric_answer, answer_payload_json, solution_text, language
- source_url, source_authority, reuse_rights_status, publication_status, verification_status, answer_source_url

No real candidate samples are available in the repository or historical Actions artifacts. Do not use test fixtures as production samples.

The historical v007 audit baseline reports 11,899 text-only candidates, 2,214 image-dependent question/option records and 860 unknown/out-of-range-year records held back by the earlier extractor, with zero exact normalized content-hash duplicates among the 11,899 extracted rows. It did not report a missing-answer count. The updated extractor retains candidates when source text/HTML is present, marks image-dependent records explicitly, leaves unknown years blank, and preserves incomplete-answer rows for restricted draft review. It still rejects records with no recoverable question payload or unsupported subject because staging must not contain fabricated placeholder questions. The new GitHub dry-run report provides exact post-extraction totals for total candidates, clean text/math candidates, image-dependent candidates, unknown years, duplicate appearances and missing answers. Historical counts are not substituted for a current run report.

The HostServer001 v007 cache itself is not an official examination authority and its reuse rights are unreviewed. Its original answer-source URL is absent. The importer therefore refuses to mark its records verified: verified status requires separate HTTPS question and answer-source URLs on an exam-appropriate official domain, cleared reuse rights, an independently/source-verified answer, supported question type, complete answer, known year/chapter and no image dependency. The 11,899 historical rows must not be described as verified or publishable.

## Existing schema decision

The repository already defines public.pyq_questions in supabase/pyq-platform-v2-setup.sql. It is a normalized public catalogue table linked to papers, chapters, appearances and options. Correct answers live in private.pyq_answer_keys and solutions in private.pyq_solutions. The frontend reads public.pyq_practice_questions, which omits answer keys.

Do not create a second public.pyq_questions table or add correct_answer to the browser-readable table. Apply supabase/pyq-candidate-ingest.sql. It creates:

- public.pyq_candidate_staging: service-role-only intake table containing answer data and review metadata.
- public.pyq_verified_questions: read-only browser view that omits correct_answer and includes only verified, rights-cleared and non-image-dependent rows.
- supabase/pyq-safe-promotion.sql: deterministic promotion update for rows already manually reviewed; it validates exam/year, supported type, answer shape, official question/answer URL domains, answer-key-to-option matching, reuse rights and answer-review status.

Structural checks do not prove academic correctness or content-reuse permission. A candidate is verified only when it has a valid answer, no image/diagram dependency, a known year and chapter, supported question type, official HTTPS provenance for both the question and answer key, reviewed reuse rights, and answer verification marked source-verified or independently-double-checked. Domain allowlists are exam-specific: NTA for JEE Main, jeeadv.ac.in for JEE Advanced/IIT-JEE, and CBSE domains for AIEEE. The HostServer001 v007 source URL is not an official exam source, its rights remain not-reviewed and its answer-source URL is blank, so its candidates must remain drafts.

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

This is public browser configuration only. Do not put the service-role key here. The frontend config contains only the project URL and publishable/anon key.

## Run from GitHub without Termux

1. A push to main that changes the importer, extractor or this workflow automatically starts an aggregate-only dry-run. This push path cannot write to Supabase.
2. Open the completed “Import PYQ candidates to Supabase” run and inspect the hostserver-v007-pyq-import-audit artifact. It contains aggregate counts only; question text and answer data are never uploaded as artifacts.
3. After the dedicated VSH project is migrated and both repository secrets are configured, open Actions → “Import PYQ candidates to Supabase” → Run workflow on main. Keep dry_run=true for a manual repeat audit.
4. Only an explicit workflow_dispatch with dry_run=false can write to Supabase. Rows are upserted in batches of 250 into restricted staging.
5. Unreviewed candidates remain drafts. They will not appear in the verified browser view.

The workflow downloads a pinned v007 cache, verifies SHA-256, uses the existing restricted unpickler, and deletes .pyq-work at the end. It does not commit question text or upload candidate records as an artifact. The write path requires both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY secrets; the push-triggered dry-run does not require either secret.

## Frontend

pyq-verified.html is a static HTML page. It calls only public.pyq_verified_questions with the browser publishable key, filters subject/year/chapter and fetches 20 rows per page. Question text/options/solutions use textContent; no question-supplied HTML is executed. Answer keys are not returned. Missing solutions are labelled. Image-dependent records are excluded from the verified view.

The existing PYQ practice workspace links to this page. index.html, projectile.html, the simulation catalogue and the existing 27-question offline starter bank are not rewritten.
