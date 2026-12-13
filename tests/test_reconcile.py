import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from scripts.reconcile import compare

EX = Path(__file__).resolve().parents[1]/"examples"
RUNS, CALLS, CHARGES = [EX/f"fictional-{name}.csv" for name in ("runs", "calls", "charges")]


class ReconciliationTest(unittest.TestCase):
    def test_charges_and_contribution(self):
        result = compare(RUNS, CALLS, CHARGES)
        self.assertEqual([r["group"] for r in result], [1, 3, 2])
        self.assertEqual([r["newly_charged"] for r in result], [1, 0, 0])
        self.assertEqual(sum(r["change_usd"] for r in result), Decimal("0.30"))
        self.assertEqual(result[-1]["after_cost_usd"], Decimal("-0.25"))
        self.assertNotIn("tenant", str(result))

    def test_all_rules(self):
        for rule, expected in (("per_call", "2"), ("capped", "1.20"), ("hybrid", "2"), ("outcome", "2")):
            result = compare(RUNS, CALLS, CHARGES, rule)
            self.assertEqual(sum(r["proposed_usd"] for r in result), Decimal(expected))

    def test_missing_duplicate_invalid_unmatched_charges(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/"bill.csv"
            for tail in ("", "tenant2,1", "tenant3,-1", "tenant3,1.0001", "other,0", "tenant3,=1"):
                p.write_text("account_key,period2_usd\ntenant1,0\ntenant2,1\n"+tail)
                with self.assertRaises(ValueError):
                    compare(RUNS, CALLS, p)

    def test_no_passes_only_in_period_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/"runs.csv"
            p.write_text(RUNS.read_text().replace(",1,1,", ",1,0,"))
            with self.assertRaises(ValueError):
                compare(p, CALLS, CHARGES)
            self.assertEqual(len(compare(p, CALLS, CHARGES, "capped")), 3)
