# VSH PYQ bulk importer

This importer is a data pipeline, not a question generator. It reads real question records from CSV, JSON or JSONL, validates provenance and answer format, computes a canonical SHA-256 hash, and bulk-loads records into the v2 Supabase schema.

## 1. Prepare the dedicated database

Apply these files in order in a dedicated VSH Supabase project:

1. `supabase/pyq-social-setup.sql`
2. `supabase/pyq-platform-v2-setup.sql`

Do not apply them to KIARAA or AWPL Store projects. The VSH Supabase project has not been provisioned in the connected account yet.

## 2. Install dependencies

```bash
python -m venv .venv
# activate the virtual environment
pip install -r tools/pyq_importer/requirements.txt
```

## 3. Supply an actual dataset

Use the empty header template at `tools/pyq_importer/pyq-import-template.csv`. One row describes one paper appearance of a question. Repeated wording across multiple papers is deduplicated by a canonical content hash; every paper/shift appearance is still recorded separately.

For MCQs, `options_json` is an array such as:

```json
[{"key":"A","text":"first option"},{"key":"B","text":"second option"}]
```

Single-correct answer: `correct_option_key=A`. Multiple-correct answers: `correct_option_key=A,C`. Numerical questions use `numeric_answer` and `numeric_tolerance`.

Required provenance: `source_url`, `source_authority` and `reuse_rights_status`. Records default to `publication_status=draft`. To publish a record, set a reviewed `reuse_rights_status` such as `verified-permitted`, `open-license`, `public-domain` or `permission-granted`. The importer rejects a published row when rights are not reviewed.

## 4. Validate without connecting

```bash
python tools/pyq_importer/import_pyq.py --input /path/to/real-questions.csv --validate-only
```

## 5. Bulk import

Set `DATABASE_URL` only in a trusted server/administrative environment, never in browser code or a committed file:

```bash
export DATABASE_URL='postgresql+psycopg://...'
python tools/pyq_importer/import_pyq.py --input /path/to/real-questions.csv --chunk-size 500
```

The importer uses a temporary staging table and set-based Postgres inserts. It keeps question content separate from paper appearances, stores options outside the answer key, and stores correct answers/solutions in the non-exposed `private` schema.

## Import format

Core columns: exam/paper identity, subject, chapter/topic taxonomy, question type/number, prompt, option JSON, answer, marks, source URL/authority, reuse rights status and answer verification status. Unknown/unreviewed source rights must remain draft.

## Important boundary

No 17,000-question source dataset was supplied with this request. The importer does not manufacture questions and this repository currently does not contain 17,000 imported questions. A successful run requires a real, validated CSV/JSON source and a dedicated VSH database.


## HostServer001 v007 source intake

A restricted adapter is available at \`import_hostserver_cache.py\`. It reads the pinned v007 release cache without importing the source repository's Python package, rejects unexpected pickle globals, converts text-only records to temporary JSONL, and leaves every candidate as a draft with unreviewed rights and unverified answers.

The \`.github/workflows/pyq-source-intake.yml\` workflow downloads the cache, runs the adapter, validates all rows with this importer, and exposes only an aggregate audit artifact. It does not write question content to Git, publish a question shard, or write to Supabase. The audited result is documented in \`docs/HOSTSERVER_V007_IMPORT_AUDIT.md\`.

The source intake count must not be treated as complete 2006–2026 coverage: v007 contains 2006–2025 records only, includes AIEEE/JEE Main but not JEE Advanced, and has image-bearing and unknown-year records held back.
