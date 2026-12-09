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
