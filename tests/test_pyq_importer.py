from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "tools" / "pyq_importer" / "import_pyq.py"
SPEC = importlib.util.spec_from_file_location("vsh_pyq_importer", SCRIPT)
IMPORTER = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(IMPORTER)


def base_row(**overrides):
    row = {
        "exam_code": "jee-main",
        "exam_name": "JEE Main",
        "organizer": "NTA",
        "year": "2026",
        "session": "April",
        "paper_code": "paper-1",
        "paper_name": "B.E./B.Tech",
        "shift": "Shift 1",
        "subject": "Physics",
        "chapter_name": "Electrostatics",
        "question_type": "single-correct-mcq",
        "question_number": "26",
        "prompt": "The dimensional formula of electric energy density is M^a L^b T^c. Find 2a-b+c.",
        "options_json": '[{"key":"A","text":"0"},{"key":"B","text":"1"},{"key":"C","text":"-1"},{"key":"D","text":"2"}]',
        "correct_option_key": "B",
        "source_url": "https://example.org/paper.pdf",
        "source_authority": "Test publisher",
        "reuse_rights_status": "not-reviewed",
        "publication_status": "draft",
        "verification_status": "source-verified",
    }
    row.update(overrides)
    return row


class ImporterValidationTests(unittest.TestCase):
    def test_normalizes_and_hashes_real_question(self):
        q = IMPORTER.normalize_record(base_row(), 2)
        self.assertEqual(q["subject"], "Physics")
        self.assertEqual(q["correct_option_key"], "B")
        self.assertEqual(q["correct_option_keys_json"], '["B"]')
        self.assertEqual(len(q["question_hash"]), 64)
        self.assertEqual(q["question_code"], q["question_hash"])
        self.assertEqual(q["publication_status"], "draft")

    def test_hash_is_repeat_safe_across_paper_appearances(self):
        first = IMPORTER.normalize_record(base_row(), 2)
        second = IMPORTER.normalize_record(base_row(question_number="27", shift="Shift 2"), 3)
        self.assertEqual(first["question_hash"], second["question_hash"])

    def test_multi_correct_requires_multiple_valid_option_keys(self):
        q = IMPORTER.normalize_record(base_row(
            question_type="multiple-correct-mcq",
            correct_option_key="A,C",
        ), 2)
        self.assertEqual(q["correct_option_keys_json"], '["A", "C"]')

    def test_rejects_key_that_is_not_an_option(self):
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_record(base_row(correct_option_key="E"), 2)

    def test_normalizes_structured_answer_payload_for_other_question_formats(self):
        q = IMPORTER.normalize_record(base_row(
            question_type="match-list",
            correct_option_key="",
            options_json="[]",
            answer_payload_json='{"pairs":{"A":"2","B":"1"}}',
            verification_status="source-verified",
        ), 2)
        self.assertEqual(q["answer_payload_json"], '{"pairs": {"A": "2", "B": "1"}}')

    def test_rejects_published_content_without_reuse_review(self):
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_record(base_row(publication_status="published"), 2)

    def test_allows_publish_only_with_explicit_reviewed_reuse_status(self):
        q = IMPORTER.normalize_record(base_row(
            publication_status="published",
            reuse_rights_status="permission-granted",
        ), 2)
        self.assertEqual(q["publication_status"], "published")

    def test_numeric_questions_require_numeric_answer(self):
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_record(base_row(
                question_type="numerical-value",
                correct_option_key="",
                options_json="[]",
                numeric_answer="",
            ), 2)
        q = IMPORTER.normalize_record(base_row(
            question_type="numerical-value",
            correct_option_key="",
            options_json="[]",
            numeric_answer="171",
        ), 2)
        self.assertEqual(q["numeric_answer"], "171")

    def test_rejects_empty_or_missing_source_content(self):
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_record(base_row(prompt=" "), 2)
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_record(base_row(source_url=""), 2)

    def test_dedup_count_is_not_question_count(self):
        rows = IMPORTER.normalize_records([
            base_row(question_number="26"),
            base_row(question_number="27", shift="Shift 2"),
        ])
        self.assertEqual(len(rows), 2)
        self.assertEqual(len({r["question_hash"] for r in rows}), 1)

    def test_rejects_conflicting_answer_keys_for_identical_question_content(self):
        with self.assertRaises(IMPORTER.ImportValidationError):
            IMPORTER.normalize_records([
                base_row(question_number="26", correct_option_key="B"),
                base_row(question_number="27", shift="Shift 2", correct_option_key="C"),
            ])


if __name__ == "__main__":
    unittest.main(verbosity=2)
