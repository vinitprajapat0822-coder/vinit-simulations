#!/usr/bin/env python3
"""Classify real VSH PYQ extraction rows and upsert to restricted Supabase staging.

Structural completeness is necessary but is NOT proof of academic correctness
or content-reuse permission. Only records with explicit answer verification and
cleared reuse rights can receive verification_status=verified.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import time
import uuid
from collections import Counter
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

DEFAULT_INPUT = Path(".pyq-work/hostserver-v007-questions.jsonl")
ALLOWED_RIGHTS = {"verified-permitted", "open-license", "public-domain", "permission-granted"}
ANSWER_VERIFICATION = {"unverified", "source-verified", "independently-double-checked"}
EXAM_TYPES = {"jee-main", "jee-advanced", "aieee", "iit-jee", "other"}
VERIFIABLE_EXAM_TYPES = {"jee-main", "jee-advanced", "aieee", "iit-jee"}
OFFICIAL_DOMAINS = {
    "jee-main": ("nta.ac.in", "nta.nic.in"),
    "jee-advanced": ("jeeadv.ac.in",),
    "aieee": ("cbse.gov.in", "cbse.nic.in", "cbseacademic.nic.in"),
    "iit-jee": ("jeeadv.ac.in",),
}

def is_official_source_url(value: str, exam_type: str) -> bool:
    """Accept only HTTPS URLs on the exam's official authority domains."""
    try:
        parsed = urlsplit(value)
        host = (parsed.hostname or "").lower().rstrip(".")
        port = parsed.port
    except ValueError:
        return False
    if parsed.scheme.lower() != "https" or not host or not parsed.path.startswith("/") or parsed.username or parsed.password:
        return False
    if port not in (None, 443):
        return False
    roots = OFFICIAL_DOMAINS.get(exam_type, ())
    return any(host == root or host.endswith("." + root) for root in roots)

def truthy_flag(value: Any) -> bool:
    return value is True or clean(value).lower() in {"1", "true", "yes"}
SUBJECT_ALIASES = {
    "physics": "Physics", "chemistry": "Chemistry",
    "math": "Mathematics", "maths": "Mathematics", "mathematics": "Mathematics",
}
MCQ_TYPES = {"single-correct-mcq", "multiple-correct-mcq"}
NUMERIC_TYPES = {"numerical-value", "integer"}
VERIFIABLE_QUESTION_TYPES = MCQ_TYPES | NUMERIC_TYPES
NUMERIC_RE = re.compile(r"^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$")
IMAGE_RE = re.compile(r"\b(?:figure|fig\.|diagram|image|graph|plot|circuit|shown below|given below)\b", re.I)
RETRYABLE_HTTP = {408, 425, 429, 500, 502, 503, 504}


class CandidateError(ValueError):
    pass


def clean(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value)).strip() if value is not None else ""


def parse_json(value: Any, default: Any) -> Any:
    if value is None or value == "":
        return default
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(str(value))
    except (TypeError, json.JSONDecodeError) as exc:
        raise CandidateError("invalid JSON field") from exc


def canonical(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def normalize_options(raw: Any) -> list[dict[str, str]]:
    values = parse_json(raw, [])
    if not isinstance(values, list):
        raise CandidateError("options must be an array")
    result = []
    seen = set()
    for index, item in enumerate(values):
        if not isinstance(item, dict):
            raise CandidateError("option must be an object")
        key = clean(item.get("key") or item.get("option_key") or chr(65 + index)).upper()
        text = clean(item.get("text") or item.get("option_text") or item.get("content"))
        if not key or not text or key in seen:
            raise CandidateError("option key/text is empty or duplicated")
        seen.add(key)
        result.append({"key": key, "text": text})
    return result


def make_answer(row: dict[str, Any], qtype: str, options: list[dict[str, str]]) -> tuple[dict[str, Any], bool]:
    valid_keys = {item["key"] for item in options}
    keys = sorted({part.strip().upper() for part in clean(row.get("correct_option_key")).split(",") if part.strip()})
    numeric = clean(row.get("numeric_answer")).replace(",", "")
    payload = parse_json(row.get("answer_payload_json"), {})
    if not isinstance(payload, dict):
        raise CandidateError("answer_payload_json must be an object")
    if qtype == "single-correct-mcq":
        valid = len(options) >= 2 and len(keys) == 1 and set(keys).issubset(valid_keys)
        return ({"kind": "option_keys", "keys": keys} if keys else {}), valid
    if qtype == "multiple-correct-mcq":
        valid = len(options) >= 2 and len(keys) >= 2 and set(keys).issubset(valid_keys)
        return ({"kind": "option_keys", "keys": keys} if keys else {}), valid
    if qtype in NUMERIC_TYPES:
        valid = bool(numeric and NUMERIC_RE.fullmatch(numeric))
        return ({"kind": "numeric", "value": numeric} if valid else {}), valid
    if keys and set(keys).issubset(valid_keys):
        return {"kind": "option_keys", "keys": keys}, True
    if numeric and NUMERIC_RE.fullmatch(numeric):
        return {"kind": "numeric", "value": numeric}, True
    if payload and any(key in payload for key in ("answer", "correct_answer", "value", "accepted_answers")):
        return {"kind": "payload", "value": payload}, True
    return {}, False


def normalize_candidate(raw: dict[str, Any], source_file: str, row_number: int):
    if not isinstance(raw, dict):
        return None, "rejected", "row_is_not_an_object"
    subject = SUBJECT_ALIASES.get(clean(raw.get("subject")).casefold(), "")
    question = clean(raw.get("prompt") or raw.get("question_text") or raw.get("question"))
    if not question:
        return None, "rejected", "missing_question_text"
    if len(question) > 50000:
        return None, "rejected", "question_text_too_long"
    if not subject:
        return None, "rejected", "unsupported_or_missing_subject"

    try:
        options = normalize_options(raw.get("options_json", raw.get("options", [])))
    except CandidateError as exc:
        return None, "rejected", str(exc).replace(" ", "_")

    reasons = []
    exam_type = clean(raw.get("exam_code") or raw.get("exam_type") or "other").lower()
    if exam_type not in EXAM_TYPES:
        exam_type = "other"
        reasons.append("exam_identity_needs_review")

    try:
        year = int(clean(raw.get("year"))) if clean(raw.get("year")) else None
    except ValueError:
        year = None
    if year is not None and not 2006 <= year <= 2026:
        year = None
    if year is None:
        reasons.append("unknown_or_out_of_range_year")

    chapter = clean(raw.get("chapter_name") or raw.get("chapter"))
    if not chapter:
        reasons.append("missing_chapter")

    qtype = clean(raw.get("question_type") or raw.get("type") or "other").lower().replace("_", "-")
    answer, answer_present = make_answer(raw, qtype, options)
    if qtype not in VERIFIABLE_QUESTION_TYPES:
        reasons.append("unsupported_question_type")
    if not answer_present:
        reasons.append("missing_or_invalid_answer")
    if qtype in MCQ_TYPES and len(options) < 2:
        reasons.append("incomplete_mcq_options")

    image_url = clean(raw.get("image_url") or raw.get("figure_url") or raw.get("diagram_url"))
    image_dependent = bool(
        truthy_flag(raw.get("is_image_dependent")) or
        truthy_flag(raw.get("image_dependent")) or
        IMAGE_RE.search(question + " " + " ".join(o["text"] for o in options)) or image_url
    )
    if image_dependent:
        reasons.append("image_or_diagram_reference")

    rights = clean(raw.get("reuse_rights_status") or "not-reviewed").lower()
    if rights not in ALLOWED_RIGHTS:
        reasons.append("reuse_rights_not_reviewed")

    answer_status = clean(raw.get("answer_verification_status") or raw.get("verification_status") or "unverified").lower()
    if answer_status == "final-key-verified":
        answer_status = "source-verified"
    if answer_status not in ANSWER_VERIFICATION:
        answer_status = "unverified"
    if answer_status == "unverified":
        reasons.append("answer_not_independently_verified")

    source_url = clean(raw.get("source_url"))
    answer_source_url = clean(raw.get("answer_source_url"))
    if exam_type not in VERIFIABLE_EXAM_TYPES:
        reasons.append("exam_type_not_verifiable")
    if not is_official_source_url(source_url, exam_type):
        reasons.append("source_url_not_official_for_exam")
    if not is_official_source_url(answer_source_url, exam_type):
        reasons.append("answer_source_url_missing_or_not_official")
    source_authority = clean(raw.get("source_authority"))
    if not source_authority:
        reasons.append("source_authority_missing")

    source_question_id = clean(raw.get("source_question_id") or raw.get("question_id"))
    session = clean(raw.get("session"))
    paper_code = clean(raw.get("paper_code"))
    shift = clean(raw.get("shift"))
    question_number = clean(raw.get("question_number"))
    content_material = {
        "exam_type": exam_type, "year": year, "subject": subject,
        "chapter": chapter, "question": question.casefold(), "options": options,
    }
    content_hash = hashlib.sha256(canonical(content_material).encode("utf-8")).hexdigest()
    identity = {
        "source_file": Path(source_file).name, "exam_type": exam_type, "year": year,
        "session": session, "paper_code": paper_code, "shift": shift,
        "source_question_id": source_question_id or question_number or content_hash,
    }
    source_record_key = hashlib.sha256(canonical(identity).encode("utf-8")).hexdigest()
    row_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "vsh-pyq:" + source_record_key))
    verified = not reasons

    candidate = {
        "id": row_id,
        "source_file": Path(source_file).name,
        "source_record_key": source_record_key,
        "exam_type": exam_type,
        "year": year,
        "subject": subject,
        "chapter": chapter or None,
        "question_type": qtype,
        "question_text": question,
        "options": options,
        "correct_answer": answer,
        "solution": clean(raw.get("solution_text") or raw.get("solution")) or None,
        "verification_status": "verified" if verified else "draft",
        "needs_manual_review": not verified,
        "is_image_dependent": image_dependent,
        "source_question_id": source_question_id or None,
        "session": session or None,
        "paper_code": paper_code or None,
        "shift": shift or None,
        "source_url": source_url or None,
        "answer_source_url": answer_source_url or None,
        "source_authority": source_authority or None,
        "reuse_rights_status": rights,
        "answer_verification_status": answer_status,
        "content_hash": content_hash,
    }
    return candidate, candidate["verification_status"], ("verified" if verified else ",".join(sorted(set(reasons))))


def read_records(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        raise FileNotFoundError("candidate input file not found: " + str(path))
    if path.suffix.lower() == ".jsonl":
        rows = []
        with path.open("r", encoding="utf-8-sig") as stream:
            for line in stream:
                if line.strip():
                    value = json.loads(line)
                    rows.append(value if isinstance(value, dict) else {"_invalid": value})
        return rows
    if path.suffix.lower() == ".json":
        value = json.loads(path.read_text(encoding="utf-8-sig"))
        if isinstance(value, dict):
            value = value.get("questions")
        if not isinstance(value, list):
            raise ValueError("JSON must be an array or contain questions[]")
        return value
    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as stream:
            return list(csv.DictReader(stream))
    raise ValueError("input must be JSONL, JSON or CSV")


def classify_records(records: list[dict[str, Any]], source_file: str):
    rows = []
    counts = Counter()
    reasons = Counter()
    seen = set()
    seen_content = set()
    content_duplicates = 0
    for number, raw in enumerate(records, start=1):
        row, status, reason = normalize_candidate(raw, source_file, number)
        if status == "rejected" or row is None:
            counts["rejected"] += 1
            reasons[reason] += 1
            continue
        content_identity = {
            "subject": row["subject"],
            "question_type": row["question_type"],
            "prompt": row["question_text"].casefold(),
            "options": sorted(row["options"], key=lambda item: (item["key"], item["text"].casefold())),
        }
        content_fingerprint = hashlib.sha256(canonical(content_identity).encode("utf-8")).hexdigest()
        if content_fingerprint in seen_content:
            content_duplicates += 1
        else:
            seen_content.add(content_fingerprint)
        key = row["source_record_key"]
        if key in seen:
            counts["skipped"] += 1
            reasons["duplicate_source_appearance"] += 1
            continue
        seen.add(key)
        counts[status] += 1
        for item in reason.split(","):
            reasons[item] += 1
        rows.append(row)
    clean_text_math = sum(
        1 for row in rows
        if not row["is_image_dependent"]
        and row["year"] is not None
        and bool(row["chapter"])
        and row["question_type"] in VERIFIABLE_QUESTION_TYPES
        and bool(row["correct_answer"])
    )
    report = {
        "input_records": len(records),
        "total_candidates": len(records),
        "clean_text_math_candidates": clean_text_math,
        "image_dependent_candidates": sum(1 for row in rows if row["is_image_dependent"]),
        "unknown_year_candidates": sum(1 for row in rows if row["year"] is None),
        "duplicate_candidates": content_duplicates,
        "duplicate_source_appearance_skips": counts["skipped"],
        "missing_answer_candidates": reasons["missing_or_invalid_answer"],
        "verified": counts["verified"],
        "draft": counts["draft"],
        "rejected": counts["rejected"],
        "skipped": counts["skipped"],
        "reason_counts": dict(sorted(reasons.items())),
        "staging_rows": len(rows),
        "inserted_rows": 0,
        "updated_rows": 0,
        "upserted_rows": 0,
    }
    return rows, report


def rest_request(url: str, method: str, headers: dict[str, str], payload: Any = None, attempts: int = 4):
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    for attempt in range(1, attempts + 1):
        try:
            with urlopen(Request(url, data=body, headers=headers, method=method), timeout=40) as response:
                raw = response.read()
                return json.loads(raw.decode("utf-8")) if raw else []
        except HTTPError as exc:
            message = exc.read().decode("utf-8", errors="replace")[:1000]
            if exc.code in RETRYABLE_HTTP and attempt < attempts:
                time.sleep(min(8, 2 ** (attempt - 1)))
                continue
            raise RuntimeError("Supabase HTTP " + str(exc.code) + ": " + message) from exc
        except URLError as exc:
            if attempt < attempts:
                time.sleep(min(8, 2 ** (attempt - 1)))
                continue
            raise RuntimeError("Supabase network error: " + str(exc.reason)) from exc
    raise RuntimeError("Supabase request exhausted retries")


def upsert_batch(base_url: str, service_key: str, rows: list[dict[str, Any]]) -> tuple[int, int]:
    headers = {
        "apikey": service_key,
        "Authorization": "Bearer " + service_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    ids = [row["id"] for row in rows]
    lookup = urlencode({"select": "id", "id": "in.(" + ",".join(ids) + ")"})
    existing = rest_request(base_url + "/rest/v1/pyq_candidate_staging?" + lookup, "GET", headers)
    existing_ids = {str(row["id"]) for row in existing if isinstance(row, dict) and row.get("id")}

    upsert_url = base_url + "/rest/v1/pyq_candidate_staging?" + urlencode({"on_conflict": "id"})
    upsert_headers = {**headers, "Prefer": "resolution=merge-duplicates,return=representation"}
    result = rest_request(upsert_url, "POST", upsert_headers, rows)
    returned_ids = {str(row["id"]) for row in result if isinstance(row, dict) and row.get("id")} if isinstance(result, list) else set()
    if len(returned_ids) != len(rows):
        raise RuntimeError("Supabase did not return all upserted row IDs; check the table migration and service-role permissions.")
    return len(returned_ids - existing_ids), len(returned_ids & existing_ids)


def main() -> int:
    parser = argparse.ArgumentParser(description="Safely classify and stage real VSH PYQ candidates.")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--chunk-size", type=int, default=250)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    if args.chunk_size < 1 or args.chunk_size > 500:
        parser.error("--chunk-size must be between 1 and 500")
    try:
        raw = read_records(args.input)
        rows, report = classify_records(raw, args.input.name)
        if not args.dry_run:
            base_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
            service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
            if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", base_url, re.I):
                raise RuntimeError("SUPABASE_URL must be the HTTPS URL of the dedicated VSH Supabase project.")
            if not service_key:
                raise RuntimeError("SUPABASE_SERVICE_ROLE_KEY is missing.")
            for start in range(0, len(rows), args.chunk_size):
                inserted, updated = upsert_batch(base_url, service_key, rows[start:start + args.chunk_size])
                report["inserted_rows"] += inserted
                report["updated_rows"] += updated
            report["upserted_rows"] = report["inserted_rows"] + report["updated_rows"]
        report["dry_run"] = bool(args.dry_run)
        report["source_file"] = args.input.name
        report["batch_size"] = args.chunk_size
        rendered = json.dumps(report, ensure_ascii=False, indent=2)
        print(rendered)
        if args.report:
            args.report.parent.mkdir(parents=True, exist_ok=True)
            args.report.write_text(rendered + "\n", encoding="utf-8")
        return 0
    except Exception as exc:
        print("PYQ import stopped safely: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
