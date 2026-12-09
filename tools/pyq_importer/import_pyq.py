#!/usr/bin/env python3
"""Idempotent bulk importer for verified VSH JEE PYQ CSV/JSON datasets.

Required environment:
  DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/postgres?sslmode=require

Run:
  python tools/pyq_importer/import_pyq.py --input questions.csv
  python tools/pyq_importer/import_pyq.py --input questions.json --chunk-size 500

The source file must contain real question content. This script never creates sample questions.
Unreviewed-rights records are imported as draft and are not visible through the public question API.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

REQUIRED = (
    "exam_code", "exam_name", "organizer", "year", "session", "paper_code",
    "paper_name", "shift", "subject", "chapter_name", "question_type",
    "question_number", "prompt", "source_url", "source_authority",
    "reuse_rights_status",
)
EXAMS = {"jee-main", "jee-advanced", "aieee", "iit-jee", "other"}
SUBJECTS = {"Physics", "Chemistry", "Mathematics"}
QUESTION_TYPES = {
    "single-correct-mcq", "multiple-correct-mcq", "numerical-value",
    "integer", "match-list", "matrix-match", "assertion-reason",
    "comprehension", "other",
}
DIFFICULTIES = {"easy", "medium", "hard", "unclassified"}
PUBLICATION = {"draft", "review", "published", "withdrawn"}
VERIFIED_REUSE = {"verified-permitted", "open-license", "public-domain", "permission-granted"}
ANSWER_VERIFICATION = {"unverified", "source-verified", "independently-double-checked"}


class ImportValidationError(ValueError):
    """Raised when a row is malformed or lacks provenance."""


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def slugify(value: str) -> str:
    value = clean_text(value).lower()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def parse_json_value(value: Any, default: Any) -> Any:
    if value is None or value == "":
        return default
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(str(value))
    except json.JSONDecodeError as exc:
        raise ImportValidationError(f"Invalid JSON field: {exc.msg}") from exc


def canonical_hash(subject: str, question_type: str, prompt: str, options: list[dict[str, str]]) -> str:
    canonical = {
        "subject": subject,
        "question_type": question_type,
        "prompt": clean_text(prompt).casefold(),
        "options": sorted(
            [{"key": clean_text(o["key"]).upper(), "text": clean_text(o["text"]).casefold()} for o in options],
            key=lambda x: (x["key"], x["text"]),
        ),
    }
    payload = json.dumps(canonical, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def normalize_record(raw: dict[str, Any], row_number: int) -> dict[str, Any]:
    row = {str(k).strip(): v for k, v in raw.items()}
    missing = [name for name in REQUIRED if clean_text(row.get(name)) == ""]
    if missing:
        raise ImportValidationError(f"Row {row_number}: missing required field(s): {', '.join(missing)}")

    exam_code = clean_text(row["exam_code"]).lower()
    subject = clean_text(row["subject"]).title()
    question_type = clean_text(row["question_type"]).lower()
    difficulty = clean_text(row.get("difficulty") or "unclassified").lower()
    publication_status = clean_text(row.get("publication_status") or "draft").lower()
    reuse_status = clean_text(row["reuse_rights_status"]).lower()
    verification = clean_text(row.get("verification_status") or "unverified").lower()
    prompt = clean_text(row["prompt"])
    chapter_name = clean_text(row["chapter_name"])
    options = parse_json_value(row.get("options_json"), [])

    if exam_code not in EXAMS:
        raise ImportValidationError(f"Row {row_number}: unsupported exam_code {exam_code!r}")
    if subject not in SUBJECTS:
        raise ImportValidationError(f"Row {row_number}: subject must be Physics, Chemistry or Mathematics")
    if question_type not in QUESTION_TYPES:
        raise ImportValidationError(f"Row {row_number}: unsupported question_type {question_type!r}")
    if difficulty not in DIFFICULTIES:
        raise ImportValidationError(f"Row {row_number}: unsupported difficulty {difficulty!r}")
    if publication_status not in PUBLICATION:
        raise ImportValidationError(f"Row {row_number}: invalid publication_status {publication_status!r}")
    if verification not in ANSWER_VERIFICATION:
        raise ImportValidationError(f"Row {row_number}: invalid verification_status {verification!r}")
    if not prompt or not chapter_name:
        raise ImportValidationError(f"Row {row_number}: prompt and chapter_name cannot be empty")
    if len(prompt) > 50000:
        raise ImportValidationError(f"Row {row_number}: prompt exceeds 50,000 characters")
    if not clean_text(row["source_url"]).startswith(("https://", "http://")):
        raise ImportValidationError(f"Row {row_number}: source_url must be an http(s) URL")
    if publication_status == "published" and reuse_status not in VERIFIED_REUSE:
        raise ImportValidationError(
            f"Row {row_number}: publication_status=published requires a reviewed reuse_rights_status"
        )

    if not isinstance(options, list):
        raise ImportValidationError(f"Row {row_number}: options_json must be a JSON array")
    normalized_options: list[dict[str, str]] = []
    seen_keys: set[str] = set()
    for index, option in enumerate(options):
        if not isinstance(option, dict):
            raise ImportValidationError(f"Row {row_number}: option {index + 1} must be an object")
        key = clean_text(option.get("key")).upper()
        text = clean_text(option.get("text"))
        if not key or not text or key in seen_keys:
            raise ImportValidationError(f"Row {row_number}: every option needs a unique key and non-empty text")
        seen_keys.add(key)
        normalized_options.append({"key": key, "text": text})
    if question_type in {"single-correct-mcq", "multiple-correct-mcq"} and len(normalized_options) < 2:
        raise ImportValidationError(f"Row {row_number}: MCQ requires at least two real options")

    correct_key = clean_text(row.get("correct_option_key")).upper() or None
    correct_keys = sorted(item.strip().upper() for item in (correct_key or "").split(",") if item.strip())
    numeric_answer = clean_text(row.get("numeric_answer")) or None
    if any(key not in seen_keys for key in correct_keys):
        raise ImportValidationError(f"Row {row_number}: correct_option_key contains a key not present in options_json")
    if question_type == "single-correct-mcq" and len(correct_keys) != 1:
        raise ImportValidationError(f"Row {row_number}: single-correct-mcq needs exactly one correct option key")
    if question_type == "multiple-correct-mcq" and len(correct_keys) < 2:
        raise ImportValidationError(f"Row {row_number}: multiple-correct-mcq needs at least two comma-separated correct option keys")
    if question_type in {"numerical-value", "integer"} and not numeric_answer:
        raise ImportValidationError(f"Row {row_number}: numerical/integer question needs numeric_answer")

    year = int(row["year"])
    question_number = clean_text(row["question_number"])
    if not 2006 <= year <= 2026:
        raise ImportValidationError(f"Row {row_number}: year must be between 2006 and 2026")
    if not question_number or len(question_number) > 30:
        raise ImportValidationError(f"Row {row_number}: invalid question_number")

    question_hash = canonical_hash(subject, question_type, prompt, normalized_options)
    question_code = clean_text(row.get("question_code")) or question_hash[:24]
    topic_name = clean_text(row.get("topic_name"))
    subtopic_name = clean_text(row.get("subtopic_name"))
    steps = parse_json_value(row.get("solution_steps_json"), [])
    accepted = parse_json_value(row.get("accepted_numeric_values_json"), [])
    answer_payload = parse_json_value(row.get("answer_payload_json"), {})
    if not isinstance(steps, list) or not isinstance(accepted, list) or not isinstance(answer_payload, dict):
        raise ImportValidationError(f"Row {row_number}: solution_steps_json and accepted_numeric_values_json must be arrays")

    try:
        numeric_tolerance = float(row.get("numeric_tolerance") or 0.001)
        marks = float(row.get("marks") or 0)
        negative_marks = float(row.get("negative_marks") or 0)
        expected_count = int(row.get("expected_question_count") or 0)
        maximum_marks = float(row.get("maximum_marks") or 0)
    except (TypeError, ValueError) as exc:
        raise ImportValidationError(f"Row {row_number}: invalid numeric metadata") from exc
    if numeric_tolerance < 0 or marks < 0 or negative_marks < 0:
        raise ImportValidationError(f"Row {row_number}: marks/tolerance cannot be negative")

    date_value = clean_text(row.get("exam_date")) or None
    session = clean_text(row["session"]) or "annual"
    shift = clean_text(row["shift"]) or "not-applicable"
    paper_type = clean_text(row.get("paper_type")) or clean_text(row["paper_code"])
    source_language = clean_text(row.get("language")) or "English"

    return {
        "exam_code": exam_code,
        "exam_name": clean_text(row["exam_name"]),
        "organizer": clean_text(row["organizer"]),
        "year": year,
        "session": session,
        "paper_code": clean_text(row["paper_code"]),
        "paper_name": clean_text(row["paper_name"]),
        "paper_type": paper_type,
        "shift": shift,
        "exam_date": date_value,
        "expected_question_count": expected_count or None,
        "maximum_marks": maximum_marks or None,
        "subject": subject,
        "chapter_slug": slugify(clean_text(row.get("chapter_slug") or chapter_name)),
        "chapter_name": chapter_name,
        "topic_slug": slugify(clean_text(row.get("topic_slug") or topic_name)) if topic_name else None,
        "topic_name": topic_name or None,
        "subtopic_slug": slugify(clean_text(row.get("subtopic_slug") or subtopic_name)) if subtopic_name else None,
        "subtopic_name": subtopic_name or None,
        "question_code": question_hash,
        "question_hash": question_hash,
        "question_type": question_type,
        "difficulty": difficulty,
        "prompt": prompt,
        "hint": clean_text(row.get("hint")) or None,
        "figure_alt_text": clean_text(row.get("figure_alt_text")) or None,
        "language": source_language,
        "publication_status": publication_status,
        "reuse_rights_status": reuse_status,
        "source_authority": clean_text(row["source_authority"]),
        "question_number": question_number,
        "source_question_id": clean_text(row.get("source_question_id")) or None,
        "source_url": clean_text(row["source_url"]),
        "marks": marks or None,
        "negative_marks": negative_marks or None,
        "options_json": json.dumps(normalized_options, ensure_ascii=False),
        "correct_option_key": correct_key,
        "correct_option_keys_json": json.dumps(correct_keys, ensure_ascii=False),
        "numeric_answer": numeric_answer,
        "numeric_tolerance": numeric_tolerance,
        "accepted_numeric_values_json": json.dumps(accepted, ensure_ascii=False),
        "answer_payload_json": json.dumps(answer_payload, ensure_ascii=False, sort_keys=True),
        "verification_status": verification,
        "answer_source_url": clean_text(row.get("answer_source_url")) or None,
        "solution_text": clean_text(row.get("solution_text")) or None,
        "solution_steps_json": json.dumps(steps, ensure_ascii=False),
    }


def normalize_records(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized = []
    for index, raw in enumerate(records, start=2):
        try:
            normalized.append(normalize_record(raw, index))
        except ImportValidationError:
            raise
        except Exception as exc:
            raise ImportValidationError(f"Row {index}: {exc}") from exc
    if not normalized:
        raise ImportValidationError("Input contains no question records.")
    answers_by_hash: dict[str, dict[str, str]] = {}
    answer_fields = ("correct_option_keys_json","numeric_answer","accepted_numeric_values_json","answer_payload_json")
    for record in normalized:
        values = {field: record[field] for field in answer_fields}
        existing = answers_by_hash.get(record["question_hash"])
        if existing:
            for field in answer_fields:
                left = existing[field]
                right = values[field]
                if left not in ("", "[]", "{}") and right not in ("", "[]", "{}") and left != right:
                    raise ImportValidationError(
                        "Conflicting verified answer payloads for repeated question content. "
                        "Check source question identity and answer-key provenance."
                    )
                if left in ("", "[]", "{}") and right not in ("", "[]", "{}"):
                    existing[field] = right
        else:
            answers_by_hash[record["question_hash"]] = values
    return normalized


def read_input(input_path: Path) -> list[dict[str, Any]]:
    suffix = input_path.suffix.lower()
    if suffix == ".csv":
        import pandas as pd
        frame = pd.read_csv(input_path, dtype=str, keep_default_na=False)
        return frame.to_dict(orient="records")
    if suffix in {".json", ".jsonl"}:
        if suffix == ".jsonl":
            with input_path.open("r", encoding="utf-8") as handle:
                return [json.loads(line) for line in handle if line.strip()]
        with input_path.open("r", encoding="utf-8") as handle:
            payload = json.load(handle)
        if isinstance(payload, dict):
            payload = payload.get("questions")
        if not isinstance(payload, list):
            raise ImportValidationError("JSON must be an array of question objects or {\"questions\": [...]} .")
        return payload
    raise ImportValidationError("Input file must be .csv, .json or .jsonl")


STAGE_COLUMNS = [
    "exam_code","exam_name","organizer","year","session","paper_code","paper_name","paper_type",
    "shift","exam_date","expected_question_count","maximum_marks","subject","chapter_slug",
    "chapter_name","topic_slug","topic_name","subtopic_slug","subtopic_name","question_code",
    "question_hash","question_type","difficulty","prompt","hint","figure_alt_text","language",
    "publication_status","reuse_rights_status","source_authority","question_number",
    "source_question_id","source_url","marks","negative_marks","options_json","correct_option_key",
    "correct_option_keys_json","numeric_answer","numeric_tolerance","accepted_numeric_values_json","answer_payload_json","verification_status",
    "answer_source_url","solution_text","solution_steps_json",
]


def bulk_insert(records: list[dict[str, Any]], database_url: str, chunk_size: int = 500) -> dict[str, int]:
    import pandas as pd
    from sqlalchemy import create_engine, text

    engine = create_engine(database_url, pool_pre_ping=True, future=True)
    frame = pd.DataFrame(records, columns=STAGE_COLUMNS)
    inserted: dict[str, int] = {}
    try:
        with engine.begin() as conn:
            conn.execute(text("""
              create temporary table pyq_import_stage (
                exam_code text, exam_name text, organizer text, year integer,
                session text, paper_code text, paper_name text, paper_type text,
                shift text, exam_date text, expected_question_count integer, maximum_marks numeric,
                subject text, chapter_slug text, chapter_name text, topic_slug text, topic_name text,
                subtopic_slug text, subtopic_name text, question_code text, question_hash text,
                question_type text, difficulty text, prompt text, hint text, figure_alt_text text,
                language text, publication_status text, reuse_rights_status text, source_authority text,
                question_number text, source_question_id text, source_url text, marks numeric,
                negative_marks numeric, options_json text, correct_option_key text, correct_option_keys_json text,
                numeric_answer text, numeric_tolerance numeric, accepted_numeric_values_json text, answer_payload_json text, verification_status text,
                answer_source_url text, solution_text text, solution_steps_json text
              ) on commit drop
            """))
            frame.to_sql("pyq_import_stage", conn, if_exists="append", index=False,
                         chunksize=chunk_size, method="multi")

            statements = [
              ("exams", """
                insert into public.pyq_exams(exam_code,exam_name,organizer)
                select distinct exam_code,exam_name,organizer from pyq_import_stage
                on conflict(exam_code) do update set exam_name=excluded.exam_name, organizer=excluded.organizer
              """),
              ("papers", """
                insert into public.pyq_papers(exam_id,year,session,paper_code,paper_name,paper_type,shift,exam_date,expected_question_count,maximum_marks,source_status)
                select distinct e.id,s.year,s.session,s.paper_code,s.paper_name,s.paper_type,s.shift,
                  nullif(s.exam_date,'')::date,nullif(s.expected_question_count,0),nullif(s.maximum_marks,0),'partial'
                from pyq_import_stage s join public.pyq_exams e using(exam_code)
                on conflict(exam_id,year,session,paper_code,shift) do update set
                  expected_question_count=coalesce(excluded.expected_question_count,public.pyq_papers.expected_question_count),
                  maximum_marks=coalesce(excluded.maximum_marks,public.pyq_papers.maximum_marks),
                  source_status=case when public.pyq_papers.source_status='complete' then 'complete' else 'partial' end
              """),
              ("chapters", """
                insert into public.pyq_chapters(subject,chapter_slug,chapter_name)
                select distinct subject,chapter_slug,chapter_name from pyq_import_stage
                on conflict(subject,chapter_slug) do update set chapter_name=excluded.chapter_name
              """),
              ("topics", """
                insert into public.pyq_topics(chapter_id,topic_slug,topic_name)
                select distinct c.id,s.topic_slug,s.topic_name from pyq_import_stage s
                join public.pyq_chapters c on c.subject=s.subject and c.chapter_slug=s.chapter_slug
                where nullif(s.topic_slug,'') is not null and nullif(s.topic_name,'') is not null
                on conflict(chapter_id,topic_slug) do update set topic_name=excluded.topic_name
              """),
              ("subtopics", """
                insert into public.pyq_subtopics(topic_id,subtopic_slug,subtopic_name)
                select distinct t.id,s.subtopic_slug,s.subtopic_name from pyq_import_stage s
                join public.pyq_chapters c on c.subject=s.subject and c.chapter_slug=s.chapter_slug
                join public.pyq_topics t on t.chapter_id=c.id and t.topic_slug=s.topic_slug
                where nullif(s.subtopic_slug,'') is not null and nullif(s.subtopic_name,'') is not null
                on conflict(topic_id,subtopic_slug) do update set subtopic_name=excluded.subtopic_name
              """),
              ("questions", """
                insert into public.pyq_questions(question_hash,question_code,subject,chapter_id,topic_id,subtopic_id,question_type,difficulty,prompt,hint,figure_alt_text,language,publication_status,reuse_rights_status,source_authority)
                select distinct on (s.question_hash) s.question_hash,s.question_code,s.subject,c.id,t.id,st.id,
                  s.question_type,s.difficulty,s.prompt,nullif(s.hint,''),nullif(s.figure_alt_text,''),s.language,
                  s.publication_status,s.reuse_rights_status,s.source_authority
                from pyq_import_stage s
                left join public.pyq_chapters c on c.subject=s.subject and c.chapter_slug=s.chapter_slug
                left join public.pyq_topics t on t.chapter_id=c.id and t.topic_slug=s.topic_slug
                left join public.pyq_subtopics st on st.topic_id=t.id and st.subtopic_slug=s.subtopic_slug
                order by s.question_hash,
                  case s.publication_status when 'published' then 1 when 'review' then 2 when 'draft' then 3 else 4 end,
                  case s.verification_status when 'independently-double-checked' then 1 when 'source-verified' then 2 else 3 end
                on conflict(question_hash) do update set updated_at=now()
              """),
              ("appearances", """
                insert into public.pyq_question_appearances(question_id,paper_id,source_question_id,question_number,marks,negative_marks,source_url,source_authority,reuse_rights_status,language)
                select q.id,p.id,nullif(s.source_question_id,''),s.question_number,s.marks,s.negative_marks,s.source_url,s.source_authority,s.reuse_rights_status,s.language
                from pyq_import_stage s
                join public.pyq_exams e using(exam_code)
                join public.pyq_papers p on p.exam_id=e.id and p.year=s.year and p.session=s.session and p.paper_code=s.paper_code and p.shift=s.shift
                join public.pyq_questions q on q.question_hash=s.question_hash
                on conflict(paper_id,question_number) do update set
                  question_id=excluded.question_id,source_url=excluded.source_url,
                  source_authority=excluded.source_authority,reuse_rights_status=excluded.reuse_rights_status
              """),
              ("options", """
                insert into public.pyq_question_options(question_id,option_key,option_text,sort_order)
                select distinct on (q.id,o.option->>'key')
                  q.id,o.option->>'key',o.option->>'text',o.ordinality::smallint
                from pyq_import_stage s join public.pyq_questions q on q.question_hash=s.question_hash
                cross join lateral jsonb_array_elements(s.options_json::jsonb) with ordinality as o(option,ordinality)
                order by q.id,o.option->>'key',o.ordinality
                on conflict(question_id,option_key) do update set option_text=excluded.option_text,sort_order=excluded.sort_order
              """),
              ("answer_key_conflict_guard", """
                do $pyq_answer_guard$
                begin
                  if exists (
                    select 1
                    from pyq_import_stage s
                    join public.pyq_questions q on q.question_hash=s.question_hash
                    join private.pyq_answer_keys a on a.question_id=q.id
                    where
                      case s.verification_status
                        when 'independently-double-checked' then 1
                        when 'source-verified' then 2
                        else 3
                      end =
                      case a.verification_status
                        when 'independently-double-checked' then 1
                        when 'source-verified' then 2
                        else 3
                      end
                      and (
                        coalesce(a.correct_option_key,'') <> coalesce(nullif(s.correct_option_key,''),'')
                        or a.correct_option_keys <> s.correct_option_keys_json::jsonb
                        or a.numeric_answer is distinct from nullif(s.numeric_answer,'')
                        or a.accepted_numeric_values <> s.accepted_numeric_values_json::jsonb
                        or a.answer_payload <> s.answer_payload_json::jsonb
                      )
                  ) then
                    raise exception 'Conflicting answer key for an existing canonical PYQ question. Review source identity and provenance before importing.';
                  end if;
                end
                $pyq_answer_guard$;
              """),
              ("answer_keys", """
                insert into private.pyq_answer_keys(question_id,correct_option_key,correct_option_keys,answer_payload,numeric_answer,numeric_tolerance,accepted_numeric_values,verification_status,answer_source_url)
                select distinct on (q.id)
                  q.id,nullif(s.correct_option_key,''),s.correct_option_keys_json::jsonb,
                  s.answer_payload_json::jsonb,nullif(s.numeric_answer,''),s.numeric_tolerance,
                  s.accepted_numeric_values_json::jsonb,s.verification_status,nullif(s.answer_source_url,'')
                from pyq_import_stage s join public.pyq_questions q on q.question_hash=s.question_hash
                where nullif(s.correct_option_key,'') is not null
                  or jsonb_array_length(s.correct_option_keys_json::jsonb) > 0
                  or nullif(s.numeric_answer,'') is not null
                  or s.answer_payload_json::jsonb <> '{}'::jsonb
                order by q.id,
                  case s.verification_status when 'independently-double-checked' then 1 when 'source-verified' then 2 else 3 end,
                  s.year desc,s.paper_code,s.question_number
                on conflict(question_id) do update set
                  correct_option_key=excluded.correct_option_key,correct_option_keys=excluded.correct_option_keys,
                  answer_payload=excluded.answer_payload,numeric_answer=excluded.numeric_answer,
                  numeric_tolerance=excluded.numeric_tolerance,accepted_numeric_values=excluded.accepted_numeric_values,
                  verification_status=excluded.verification_status,answer_source_url=excluded.answer_source_url,updated_at=now()
                where case excluded.verification_status
                  when 'independently-double-checked' then 1 when 'source-verified' then 2 else 3 end
                  <= case private.pyq_answer_keys.verification_status
                  when 'independently-double-checked' then 1 when 'source-verified' then 2 else 3 end
              """),
              ("solutions", """
                insert into private.pyq_solutions(question_id,solution_text,solution_steps,published)
                select distinct on (q.id) q.id,s.solution_text,s.solution_steps_json::jsonb,s.publication_status='published'
                from pyq_import_stage s join public.pyq_questions q on q.question_hash=s.question_hash
                where nullif(s.solution_text,'') is not null
                order by q.id,
                  case when s.publication_status='published' then 1 else 2 end,
                  case s.verification_status when 'independently-double-checked' then 1 when 'source-verified' then 2 else 3 end,
                  s.year desc,s.paper_code,s.question_number
                on conflict(question_id) do update set solution_text=excluded.solution_text,
                  solution_steps=excluded.solution_steps,published=excluded.published,updated_at=now()
              """),
            ]
            for name, statement in statements:
                result = conn.execute(text(statement))
                inserted[name] = int(result.rowcount if result.rowcount is not None and result.rowcount >= 0 else 0)
        return {"input_rows": len(records), "distinct_question_hashes": len({r["question_hash"] for r in records}), **inserted}
    finally:
        engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(description="Bulk import verified PYQ CSV/JSON records into VSH Supabase.")
    parser.add_argument("--input", required=True, type=Path, help="CSV, JSON or JSONL file containing real questions.")
    parser.add_argument("--chunk-size", type=int, default=500)
    parser.add_argument("--validate-only", action="store_true", help="Validate and hash records without connecting to Supabase.")
    args = parser.parse_args()
    if not args.input.is_file():
        parser.error(f"Input file not found: {args.input}")
    if not 1 <= args.chunk_size <= 1000:
        parser.error("--chunk-size must be between 1 and 1000")

    try:
        records = normalize_records(read_input(args.input))
        unique_hashes = len({r["question_hash"] for r in records})
        print(json.dumps({
            "validated_rows": len(records),
            "unique_question_hashes": unique_hashes,
            "duplicate_question_appearances": len(records) - unique_hashes,
            "published_rows": sum(r["publication_status"] == "published" for r in records),
            "draft_rows": sum(r["publication_status"] == "draft" for r in records),
            "validation": "PASS"
        }, indent=2))
        if args.validate_only:
            return 0
        database_url = os.environ.get("DATABASE_URL", "").strip()
        if not database_url:
            raise RuntimeError("DATABASE_URL is required; do not put a database password in the repository.")
        counts = bulk_insert(records, database_url, args.chunk_size)
        print(json.dumps({"database_import": "PASS", **counts}, indent=2))
        return 0
    except Exception as exc:
        print(f"PYQ import failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
