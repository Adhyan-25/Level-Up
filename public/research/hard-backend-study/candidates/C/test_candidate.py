import unittest
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from queue_impl import Queue

TOKENS = {"x": "A", "y": "B", "z": "A"}


def submit_or_claim(args):
    path, action = args
    q = Queue(path, TOKENS)
    if action == "submit":
        return q.submit("x", "duplicate", {"nested": [1, 1.0, "😀"]})
    if action == "claim":
        return q.claim("z", "worker", 2, 5)
    return q.complete("x", action[0], action[1], 6)


class Contract(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(dir=".")
        self.addCleanup(tmp.cleanup)
        self.path = str(Path(tmp.name) / "test.sqlite")
        self.q = Queue(self.path, TOKENS)

    def test_processes(self):
        with ProcessPoolExecutor(4) as pool:
            results = list(pool.map(submit_or_claim, [(self.path, "submit")] * 12))
            self.assertCountEqual([s for s, _ in results], [201] + [200] * 11)
            self.assertEqual(len({d["job_id"] for _, d in results}), 1)
            results = list(pool.map(submit_or_claim, [(self.path, "claim")] * 12))
            self.assertCountEqual([s for s, _ in results], [200] + [204] * 11)
            winner = next(d for s, d in results if s == 200)
            results = list(pool.map(submit_or_claim, [
                (self.path, (winner["job_id"], winner["lease_token"]))] * 12))
            self.assertCountEqual([s for s, _ in results], [200] + [409] * 11)
        self.assertEqual(Queue(self.path, TOKENS).get("z", winner["job_id"])[1]["state"], "done")

    def test_dead_only_on_valid_claim(self):
        j = self.q.submit("x", "one", {})[1]["job_id"]
        other = self.q.submit("x", "two", {})[1]["job_id"]
        grants = set()
        for t in range(3):
            lease = self.q.claim("z", "W", t, 1)[1]
            self.assertEqual((lease["attempt"], lease["job_id"]), (t + 1, j))
            grants.add(lease["lease_token"])
        self.assertEqual(len(grants), 3)
        self.assertEqual(self.q.complete("x", j, lease["lease_token"], 3), (409, {}))
        self.assertEqual(self.q.complete("y", j, lease["lease_token"], 3), (404, {}))
        self.assertEqual(self.q.get("y", j), (404, {}))
        self.assertEqual(self.q.claim("y", "W", 3, 1), (204, {}))
        self.assertEqual(self.q.claim("x", "W", 3, False), (400, {}))
        self.assertEqual(self.q.get("x", j)[1]["state"], "leased")
        self.assertEqual(self.q.claim("x", "W", 3, 1)[1]["job_id"], other)
        self.assertEqual(self.q.get("z", j)[1]["state"], "dead")

    def test_json(self):
        self.assertEqual(self.q.submit("x", "a", {"v":"é"*2044})[0], 201)
        self.assertEqual(self.q.submit("x", "b", {"v":"é"*2044+"x"})[0], 400)
        self.assertEqual(self.q.submit("x", "b", {"b": {"x": 1, "a": False}, "a": None})[0], 201)
        self.assertEqual(self.q.submit("x", "b", {"a":None,"b":{"a":False,"x":1}})[0], 200)
        self.assertEqual(self.q.submit("x", "b", {"a":None,"b":{"a":False,"x":1.0}})[0], 409)
        cycle = {}; cycle["v"] = cycle
        for v in [cycle, {"n":float("nan")}, {"a":[{1: 1}]}, {"t":(1,2)}, {"s":"\ud800"}]:
            self.assertEqual(self.q.submit("z", "bad", v), (400, {}))
        deep = 1
        for _ in range(1500):
            deep = [deep]
        j = self.q.submit("x", "deep", {"v": deep})[1]["job_id"]
        result = self.q.get("x", j)[1]["payload"]["v"]
        for _ in range(1500):
            result = result[0]
        self.assertEqual(result, 1)

    def test_auth_and_clocks(self):
        for call, args in [(self.q.submit, ([], [])), (self.q.get, ([],)),
                (self.q.complete, ([], [], [])), (self.q.claim, ([], [], []))]:
            self.assertEqual(call([], *args), (401, {}))
        for t in [-1, True, 3.0, 10**12 + 1]:
            self.assertEqual(self.q.claim("x", "W", t, 1), (400, {}))
        for d in [False, 0, 60001, 1.0]:
            self.assertEqual(self.q.claim("x", "W", 0, d), (400, {}))
