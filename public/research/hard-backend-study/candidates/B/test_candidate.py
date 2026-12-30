from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from queue_impl import Queue


def race(path, action):
    queue = Queue(path, {"one": "tenant"})
    if action == "submit":
        return queue.submit("one", "same", {"v": 1})
    return queue.claim("one", "w", 0, 10)


class QueueEdges(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory(dir=".")
        self.addCleanup(self.tmp.cleanup)
        self.path = str(Path(self.tmp.name) / "q.db")
        self.tokens = {"one": "tenant", "alias": "tenant", "two": "other"}
        self.q = Queue(self.path, self.tokens)

    def test_expiry_and_isolation(self):
        job = self.q.submit("one", "same", {})[1]["job_id"]
        other = self.q.submit("two", "same", {})[1]["job_id"]
        self.assertNotEqual(job, other)
        self.assertEqual(self.q.get("two", job), (404, {}))
        self.assertEqual(self.q.complete("two", job, "fake", 0), (404, {}))
        leases = set()
        for i in range(3):
            code, data = self.q.claim("alias", "w", i, 1)
            self.assertEqual((code, data["attempt"]), (200, i + 1))
            self.assertNotIn(data["lease_token"], leases)
            leases.add(data["lease_token"])
            self.assertEqual(self.q.complete("one", job, "fake", i), (409, {}))
            self.assertEqual(self.q.complete("one", job, data["lease_token"], i+1), (409, {}))
            self.assertEqual(self.q.get("one", job)[1]["state"], "leased")
        self.assertEqual(self.q.claim("alias", "w", 3, 1), (204, {}))
        self.assertEqual(Queue(self.path, self.tokens).get("one", job)[1]["state"], "dead")

    def test_malformed_and_bytes(self):
        self.assertEqual(self.q.claim([], None, True, -1), (401, {}))
        for args in [("w", True, 3), ("w", 0, False), ("w", 10**12+1, 1),
                     ("w", 0, 60001), ("x"*65, 0, 1)]:
            self.assertEqual(self.q.claim("one", *args), (400, {}))
        cycle = {}
        cycle["again"] = cycle
        for obj in [cycle, {"v": (1,)}, {"nest": [{3: False}]}, {"v": float("nan")},
                    {"v":"\ud800"}, {"x": "é"*2045}]:
            self.assertEqual(self.q.submit("one", "key", obj), (400, {}))
        self.assertEqual(self.q.submit("one", "key", {"x": "é"*2044})[0], 201)

    def test_parallel_submit_claim(self):
        with ProcessPoolExecutor(4) as ex:
            submissions = list(ex.map(race, [self.path]*12, ["submit"]*12))
            self.assertEqual(sorted(s for s, _ in submissions), [200]*11 + [201])
            self.assertEqual(len({d["job_id"] for _,d in submissions}), 1)
            claims = list(ex.map(race, [self.path]*12, ["claim"]*12))
            self.assertEqual(sorted(s for s, _ in claims), [200] + [204]*11)
