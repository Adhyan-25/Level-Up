"""Small public sanity checks; add your own tests in test_regression*.py."""
import json
from pathlib import Path
import unittest

from holdledger.allocate import allocate
from holdledger.normalize import normalize
from holdledger.pipeline import reconcile
from holdledger.report import summarize

EXAMPLES = Path(__file__).resolve().parents[1] / "examples"

class PublicSmokeTests(unittest.TestCase):
    def test_empty_normalization(self):
        self.assertEqual(normalize([]), ([], []))

    def test_empty_replay(self):
        self.assertEqual(allocate([], []), ([], []))

    def test_empty_report(self):
        self.assertEqual(summarize([], []), {"tenants": [], "low_stock": []})

    def test_outage(self):
        payload = json.loads((EXAMPLES / "outage.json").read_text("utf-8"))
        expected = json.loads((EXAMPLES / "outage.expected.json").read_text("utf-8"))
        self.assertEqual(reconcile(payload), expected)
