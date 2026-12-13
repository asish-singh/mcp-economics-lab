import tempfile
import unittest
from pathlib import Path

from scripts.prepare import prepare, write_files

ROOT = Path(__file__).resolve().parents[1]


class PreparationTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name) / "outputs"
        self.runs = self.out.parent / "run.csv"
        self.calls = self.out.parent / "call.csv"
        self.runs.write_text("run_key,account_key,period,verified,cost_usd\n"
                             "a,private,2,0,0.001\nb,private,1,1,0.01\n")
        self.calls.write_text("run_key,attempt_key\na,X\na,X\na,Y\n")

    def test_demo_matches_website(self):
        rows, duplicates = prepare(ROOT/"examples/fictional-runs.csv", ROOT/"examples/fictional-calls.csv")
        self.assertEqual(duplicates, 1)
        write_files(rows, self.out)
        self.assertEqual((self.out/"groups.csv").read_text(), (ROOT/"site/groups.csv").read_text())
        with self.assertRaises(FileExistsError):
            write_files(rows, self.out)

    def test_keep_zero_calls_and_retries_without_keys(self):
        rows, duplicates = prepare(self.runs, self.calls)
        self.assertEqual(duplicates, 1)
        self.assertEqual(rows, [("1", 1, 0, "1", "0.01"), ("2", 1, 2, "0", "0.001")])
        write_files(rows, self.out)
        self.assertEqual((self.out/"runs.csv").read_text(), "calls,verified\n0,1\n2,0\n")
        self.assertNotIn("private", (self.out/"groups.csv").read_text())

    def test_orphans_and_sensitive_columns(self):
        for contents in ("run_key,attempt_key\nmissing,x", "run_key,attempt_key,payload\na,x,p"):
            self.calls.write_text(contents)
            with self.assertRaises(ValueError):
                prepare(self.runs, self.calls)

    def test_no_inference_or_double_counting(self):
        original = self.runs.read_text()
        for extra in ("a,private,1,1,1", "c,x,1,unknown,1", "c,x,2,1,-2", "c,x,2,1,"):
            self.runs.write_text(original+extra)
            with self.assertRaises(ValueError):
                prepare(self.runs, self.calls)

    def test_size_limit_applies_before_write(self):
        with self.assertRaises(ValueError):
            write_files([("2", 9999, 1000000, "0", "99999.999999")]*50000, self.out)
        self.assertFalse(self.out.exists())
