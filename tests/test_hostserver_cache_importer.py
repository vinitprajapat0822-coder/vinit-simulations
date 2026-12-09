from __future__ import annotations
import importlib.util, os, pickle, tempfile, unittest
from pathlib import Path
from types import SimpleNamespace
SCRIPT=Path(__file__).resolve().parents[1]/"tools"/"pyq_importer"/"import_hostserver_cache.py"
SPEC=importlib.util.spec_from_file_location("vsh_host_cache_adapter",SCRIPT)
M=importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(M)

def q(**extra):
    d={"question_id":"source-1001","exam":"JEE Main","examGroup":"JEE Main","subject":"Physics",
       "chapter":"Electrostatics","year":2024,"paperTitle":"JEE Main 2024 January 27 Shift 1",
       "difficulty":"Medium","topic":"Electric field","type":"MCQ","examDate":"27-01-2024",
       "answer":None,"question":"A charge q is at distance r. Find E.",
       "options":[{"id":101,"content":"q/(4 pi epsilon r^2)"},{"id":102,"content":"q/(2 pi epsilon r^2)"}],
       "correct_options":[101],"explanation":"Use Coulomb's law."}
    d.update(extra); return SimpleNamespace(**d)

class AdapterTests(unittest.TestCase):
    def test_maps_january_shift_and_correct_option(self):
        row,err=M.make_record(q(),"Electrostatics","Physics")
        self.assertIsNone(err); self.assertEqual(row["exam_code"],"jee-main")
        self.assertEqual(row["session"],"January"); self.assertEqual(row["shift"],"Shift 1")
        self.assertEqual(row["correct_option_key"],"A")
    def test_old_year_not_guessed_as_aieee(self):
        row,err=M.make_record(q(year=2012,exam="",examGroup="",paperTitle="Unlabelled 2012"),"Electrostatics","Physics")
        self.assertIsNone(err); self.assertEqual(row["exam_code"],"other")
    def test_explicit_aieee_is_classified(self):
        row,err=M.make_record(q(year=2012,exam="AIEEE",examGroup="AIEEE",paperTitle="AIEEE 2012"),"Electrostatics","Physics")
        self.assertIsNone(err); self.assertEqual(row["exam_code"],"aieee")
    def test_missing_key_retains_question_without_fake_answer(self):
        row,err=M.make_record(q(correct_options=[]),"Electrostatics","Physics")
        self.assertIsNone(err); self.assertEqual(row["question_type"],"other")
        self.assertEqual(row["options_json"].count('"key"'),2); self.assertEqual(row["correct_option_key"],"")
    def test_image_prompt_is_skipped_not_truncated(self):
        row,err=M.make_record(q(question="See figure <img src='figure.png'>"),"Electrostatics","Physics")
        self.assertIsNone(row); self.assertEqual(err,"image_question_or_option_requires_figure_review")
    def test_unknown_subject_not_guessed(self):
        row,err=M.make_record(q(subject="Other"),"Chapter","")
        self.assertIsNone(row); self.assertEqual(err,"unknown_subject")
    def test_unexpected_pickle_global_is_blocked(self):
        data=pickle.dumps(os.system)
        with tempfile.NamedTemporaryFile() as f:
            f.write(data); f.flush()
            with open(f.name,"rb") as stream:
                with self.assertRaises(pickle.UnpicklingError): M.RestrictedUnpickler(stream).load()

if __name__=="__main__": unittest.main(verbosity=2)
