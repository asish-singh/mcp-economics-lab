import json
from pathlib import Path
import unittest

from scripts import refund_replay as runner
from scripts import support_report as report


class PublicSupportTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = report.archive()
        cls.b = report.experiment()

    def test_pairing(self):
        self.assertEqual((self.a['wins'], self.a['losses']), (78, 41))
        self.assertEqual(len(self.a['taskMatrix']), 114)
        self.assertEqual([r['passes'] for r in self.a['models']], [301, 338, 326, 359])
        self.assertEqual([r['reliable'] for r in self.a['models']], [44, 60, 52, 68])
        self.assertAlmostEqual(self.a['breakeven'], 20.2701088 / 37, 6)
        lo, hi = self.a['savingsPerRunAtOne']
        self.assertLess(lo, 0)
        self.assertGreater(hi, 0)

    def test_rework_changes_winner(self):
        def cheapest(price):
            return min(self.a['models'], key=lambda m: m['cost'] + (456 - m['passes']) * price)['name']
        self.assertTrue(cheapest(0.54).startswith('gpt-4.1-mini'))
        self.assertTrue(cheapest(0.55).startswith('gpt-4.1-2025'))
        self.assertTrue(cheapest(10).startswith('claude'))

    def test_amounts_match_independent_bases(self):
        rows = report.read('refund_predictions.csv')
        self.assertEqual(len({(r['task'], r['call'], r['seed'], r['view']) for r in rows}), 336)
        for r in rows:
            self.assertEqual(int(r['policy']), runner.settle({k: int(r[k]) for k in runner.FIELDS}))
            self.assertEqual(r['policy'], r['quote'])
        self.assertEqual(runner.settle(dict.fromkeys(runner.FIELDS, 1)), 0)

    def test_refund_transitions(self):
        self.assertEqual(len(self.b['taskMatrix']), 48)
        for view, n, helped in [('quote', 39, 31), ('parts', 93, 78)]:
            arm = self.b[view]
            self.assertEqual(arm['model']['mistakes'], n)
            self.assertEqual(arm['checked']['fixes'], n)
            self.assertEqual(arm['checked']['mistakes'], 0)
            self.assertEqual(arm['helped'], helped)
            self.assertEqual(arm['hurt'], 0)
            self.assertEqual(arm['checked']['passes'], 120)
            self.assertEqual(arm['checked']['allThree'], 40)

    def test_web_data_matches_public_panel(self):
        path = Path(__file__).resolve().parents[1] / 'site/support-data.js'
        observed = json.loads(path.read_text().split('const evidence = ')[1].rstrip(';\n'))
        self.assertEqual(observed, dict(archive=self.a, replay=self.b))
