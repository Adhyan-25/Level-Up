import pathlib
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from queue_impl import Queue


class Regression(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(dir=".")
        self.addCleanup(directory.cleanup)
        self.db = pathlib.Path(directory.name) / "queue.db"
        self.tokens = {"a": "A", "alias": "A", "b": "B"}
        self.q = Queue(self.db, self.tokens)

    def test_retries_and_lazy_death(self):
        _, result = self.q.submit("a", "first", {})
        job = result["job_id"]
        self.q.submit("a", "second", {})
        grants = set()
        for now in (0, 1, 2):
            code, claim = self.q.claim("alias", "w", now, 1)
            self.assertEqual((code, claim["job_id"], claim["attempt"]), (200, job, now + 1))
            grants.add(claim["lease_token"])
            self.assertEqual(self.q.complete("a", job, claim["lease_token"], now + 1), (409, {}))
        self.assertEqual(len(grants), 3)
        self.assertEqual(self.q.get("a", job)[1]["state"], "leased")
        self.q.claim("b", "w", 3, 1)
        self.assertEqual(self.q.get("a", job)[1]["state"], "leased")
        self.assertNotEqual(self.q.claim("a", "w", 3, 1)[1]["job_id"], job)
        self.assertEqual(self.q.get("a", job)[1]["state"], "dead")

    def test_isolation_and_wrong_lease(self):
        job = self.q.submit("a", "first", {})[1]["job_id"]
        self.assertEqual(self.q.get("b", job), (404, {}))
        self.q.claim("a", "w", 1, 5)
        self.assertEqual(self.q.complete("b", job, "x", 2), (404, {}))
        self.assertEqual(self.q.complete("a", job, "x", 2), (409, {}))

    def test_validation(self):
        for bad in [{1: 2}, {"a": [("tuple",)]}, {"x": float("nan")}, {"x": "é" * 2050}]:
            self.assertEqual(self.q.submit("a", "k", bad), (400, {}))
        self.assertEqual(self.q.claim("a", "w", False, 1), (400, {}))
        self.assertEqual(self.q.complete("a", [], None, None), (400, {}))
        self.assertEqual(self.q.get([], []), (401, {}))

    def test_interleaved_clients(self):
        barrier = Barrier(8)
        def client(_):
            q = Queue(self.db, self.tokens)
            barrier.wait()
            return q.submit("a", "shared", {})[0]
        with ThreadPoolExecutor(8) as pool:
            self.assertEqual(sorted(pool.map(client, range(8))), [200] * 7 + [201])
