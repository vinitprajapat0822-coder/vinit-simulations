from __future__ import annotations

import importlib.util
from pathlib import Path
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "import_pyqs_to_supabase.py"
SPEC = importlib.util.spec_from_file_location("vsh_pyq_supabase_import", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)


def candidate(**changes):
    row = {
        "exam_code": "jee-main",
        "year": "2024",
        "subject": "Physics",
        "chapter_name": "Test-only chapter",
        "question_type": "single-correct-mcq",
        "question_number": "TEST-ONLY-001",
        "source_question_id": "TEST-ONLY-SOURCE-ID",
        "prompt": "TEST FIXTURE ONLY: synthetic text used to test importer logic; not a real PYQ.",
        "options_json": '[{"key":"A","text":"TEST OPTION A"},{"key":"B","text":"TEST OPTION B"}]',
        "correct_option_key": "A",
        "numeric_answer": "",
        "answer_payload_json": "{}",
        "solution_text": "",
        "session": "January",
        "paper_code": "test-only-paper",
        "shift": "Shift 1",
        "source_url": "https://jeemain.nta.nic.in/test-fixture-question",
        "answer_source_url": "https://nta.ac.in/test-fixture-answer-key",
        "source_authority": "TEST FIXTURE ONLY; not a real PYQ source",
        "reuse_rights_status": "not-reviewed",
        "verification_status": "unverified",
    }
    row.update(changes)
    return row


class SupabaseCandidateImportTests(unittest.TestCase):
    def test_complete_but_unreviewed_candidate_stays_draft(self):
        row, status, reason = MODULE.normalize_candidate(candidate(), "test.jsonl", 1)
        self.assertEqual(status, "draft")
        self.assertTrue(row["needs_manual_review"])
        self.assertFalse(row["is_image_dependent"])
        self.assertEqual(row["correct_answer"]["keys"], ["A"])
        self.assertIn("reuse_rights_not_reviewed", reason)
        self.assertIn("answer_not_independently_verified", reason)

    def test_rights_and_answer_review_can_make_self_contained_row_verified(self):
        row, status, reason = MODULE.normalize_candidate(
            candidate(reuse_rights_status="open-license", verification_status="independently-double-checked"),
            "reviewed-test.jsonl", 1,
        )
        self.assertEqual(status, "verified")
        self.assertFalse(row["needs_manual_review"])
        self.assertFalse(row["is_image_dependent"])
        self.assertEqual(reason, "verified")

    def test_figure_reference_stays_draft(self):
        row, status, reason = MODULE.normalize_candidate(
            candidate(prompt="TEST FIXTURE ONLY: refer to the diagram before answering."),
            "test.jsonl", 1,
        )
        self.assertEqual(status, "draft")
        self.assertTrue(row["is_image_dependent"])
        self.assertTrue(row["needs_manual_review"])
        self.assertIn("image_or_diagram_reference", reason)

    def test_missing_answer_stays_draft(self):
        row, status, reason = MODULE.normalize_candidate(candidate(correct_option_key=""), "test.jsonl", 1)
        self.assertEqual(status, "draft")
        self.assertTrue(row["needs_manual_review"])
        self.assertIn("missing_or_invalid_answer", reason)

    def test_unknown_year_is_not_guessed(self):
        row, status, reason = MODULE.normalize_candidate(candidate(year=""), "test.jsonl", 1)
        self.assertEqual(status, "draft")
        self.assertIsNone(row["year"])
        self.assertIn("unknown_or_out_of_range_year", reason)

    def test_non_official_source_cannot_be_verified(self):
        row, status, reason = MODULE.normalize_candidate(
            candidate(
                reuse_rights_status="open-license",
                verification_status="independently-double-checked",
                source_url="https://example.invalid/not-official",
            ),
            "reviewed-test.jsonl", 1,
        )
        self.assertEqual(status, "draft")
        self.assertTrue(row["needs_manual_review"])
        self.assertIn("source_url_not_official_for_exam", reason)

    def test_missing_official_answer_source_cannot_be_verified(self):
        row, status, reason = MODULE.normalize_candidate(
            candidate(
                reuse_rights_status="open-license",
                verification_status="independently-double-checked",
                answer_source_url="",
            ),
            "reviewed-test.jsonl", 1,
        )
        self.assertEqual(status, "draft")
        self.assertTrue(row["needs_manual_review"])
        self.assertIn("answer_source_url_missing_or_not_official", reason)

    def test_explicit_image_dependency_flag_stays_draft(self):
        row, status, reason = MODULE.normalize_candidate(
            candidate(is_image_dependent=True),
            "test.jsonl", 1,
        )
        self.assertEqual(status, "draft")
        self.assertTrue(row["is_image_dependent"])
        self.assertIn("image_or_diagram_reference", reason)

    def test_empty_prompt_is_rejected(self):
        row, status, reason = MODULE.normalize_candidate(candidate(prompt=""), "test.jsonl", 1)
        self.assertIsNone(row)
        self.assertEqual(status, "rejected")
        self.assertEqual(reason, "missing_question_text")

    def test_classification_report_includes_safety_counts(self):
        records = [
            candidate(prompt="TEST FIXTURE ONLY: clean text question.", source_question_id="TEST-CLEAN"),
            candidate(prompt="TEST FIXTURE ONLY: see the diagram.", source_question_id="TEST-IMAGE"),
            candidate(prompt="TEST FIXTURE ONLY: unknown year question.", year="", source_question_id="TEST-UNKNOWN-YEAR"),
            candidate(prompt="TEST FIXTURE ONLY: answer missing question.", correct_option_key="", source_question_id="TEST-MISSING-ANSWER"),
        ]
        rows, report = MODULE.classify_records(records, "test.jsonl")
        self.assertEqual(report["total_candidates"], 4)
        self.assertEqual(report["image_dependent_candidates"], 1)
        self.assertEqual(report["unknown_year_candidates"], 1)
        self.assertEqual(report["missing_answer_candidates"], 1)
        self.assertEqual(report["clean_text_math_candidates"], 1)
        self.assertEqual(report["duplicate_candidates"], 0)

    def test_duplicate_source_appearance_is_skipped(self):
        rows, report = MODULE.classify_records([candidate(), candidate()], "test.jsonl")
        self.assertEqual(len(rows), 1)
        self.assertEqual(report["skipped"], 1)
        self.assertEqual(report["draft"], 1)
        self.assertEqual(report["duplicate_candidates"], 1)
        self.assertEqual(report["duplicate_source_appearance_skips"], 1)

    def test_exact_content_duplicate_across_papers_is_counted_but_retained(self):
        first = candidate(source_question_id="TEST-SOURCE-A", paper_code="paper-a")
        second = candidate(source_question_id="TEST-SOURCE-B", paper_code="paper-b")
        rows, report = MODULE.classify_records([first, second], "test.jsonl")
        self.assertEqual(len(rows), 2)
        self.assertEqual(report["duplicate_candidates"], 1)
        self.assertEqual(report["duplicate_source_appearance_skips"], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
