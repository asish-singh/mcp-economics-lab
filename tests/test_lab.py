import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import replay
from scripts import collect


class PanelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = list(replay.read_rows(replay.ROOT / "data" / "runs.csv", True))

    def test_published_sample(self):
        r = replay.simulate(self.rows)
        self.assertEqual([r[k] for k in ("n", "pass_count", "calls", "failed")], [336, 70, 5720, 4343])
        self.assertEqual((r["baseline"], r["capBill"], r["failedCapBill"]), (11440, 8570, 6570))
        self.assertEqual(r["uplift"], 41)
        self.assertEqual(sum(int(i["calls"]) == 0 for i in self.rows), 11)

    def test_source_completion_counts(self):
        for model, count in zip(collect.MODELS, (24, 5, 41)):
            r = replay.simulate([i for i in self.rows if i["model"] == model])
            self.assertEqual((r["n"], r["pass_count"]), (112, count))

    def test_holdouts(self):
        results = [replay.holdout(self.rows, i) for i in (1, 2, 3, 4)]
        self.assertEqual([r["per_call"] for r in results], [2982, 2954, 2850, 2654])
        self.assertAlmostEqual(results[3]["hybrid"], 1980 + 15 * 2196/55)
        self.assertAlmostEqual(results[3]["completions"], 15 * 8786/55)
        for rule, expected in (("hybrid", [-13.6, 16.2, 3.2, -2.8]),
                               ("completions", [-29.1, 49.9, -3.3, -9.7])):
            self.assertEqual([round(100*(r[rule]/r["per_call"]-1), 1) for r in results], expected)

    def test_site_in_sync(self):
        path = replay.ROOT / "site" / "panel.js"
        before = path.read_bytes()
        subprocess.run([sys.executable, str(replay.ROOT / "scripts" / "build.py")], check=True)
        self.assertEqual(before, path.read_bytes())

    def test_failed_attempt_with_response(self):
        messages = [dict(type="function_call", call_id="c", name="API-post-search"),
                    dict(type="function_call_output", call_id="c")]
        record = collect.summarize("v/model__notion/run-3/foo/meta.json",
                                   {"execution_result": {"success": False}}, messages)
        self.assertEqual((record["calls"], record["verified"], record["reads"]), (1, 0, 1))

    def test_unpaired_or_duplicated_calls_rejected(self):
        msg = dict(type="function_call", call_id="c", name="API-post-search")
        pair = [msg, dict(type="function_call_output", call_id="c")]
        for messages in ([msg], pair * 2):
            with self.assertRaises(ValueError):
                collect.summarize("v/model__notion/run-3/foo/meta.json", {"execution_result": {}}, messages)

    def test_no_passes(self):
        r = replay.simulate([dict(calls=7, verified=0)], cap=1, cents=3)
        self.assertIsNone(r["perPass"])
        self.assertIsNone(r["uplift"])
        self.assertEqual(r["failedCapBill"], 3)

    def test_zero_calls(self):
        r = replay.simulate([dict(calls=0, verified=1)])
        self.assertEqual((r["baseline"], r["perPass"]), (0, 0))

    def test_empty_or_invalid_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "input.csv"
            for data in ("", "calls,verified\n", "calls,verified\n-1,0",
                         "calls,verified\n1,2", "calls,verified\n1,1,extra",
                         "calls,verified,other\n1,1,extra"):
                p.write_text(data)
                with self.assertRaises(ValueError):
                    replay.simulate(replay.read_rows(p))

    def test_revenue_identity(self):
        for cap in [1, 10, 20, 37, 100]:
            r = replay.simulate(self.rows, cap=cap)
            self.assertAlmostEqual(r["capBill"] + r["uplift"] * r["pass_count"], r["baseline"])
            self.assertAlmostEqual(r["perPass"] * r["pass_count"], r["baseline"])


if __name__ == "__main__":
    unittest.main()
