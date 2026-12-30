from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from queue_impl import Queue


class QueueRegressions(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(dir=".")
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "queue.db"
        self.tokens = {"a":"first", "alias":"first", "b":"second"}
        self.q = Queue(self.path, self.tokens)

    def test_lazy_expiry(self):
        q = self.q
        job = q.submit("a", "k", {})[1]["job_id"]
        q.submit("a", "later", {})
        for attempt in (1, 2, 3):
            code, lease = q.claim("alias", "worker", attempt, 1)
            self.assertEqual((code, lease["job_id"], lease["attempt"]), (200, job, attempt))
            self.assertEqual(q.complete("a", job, "wrong", attempt), (409, {}))
            self.assertEqual(q.complete("a", job, lease["lease_token"], attempt + 1), (409, {}))
        self.assertEqual(q.get("a", job)[1]["state"], "leased")
        q.claim("b", "w", 4, 1)
        self.assertEqual(q.get("a", job)[1]["state"], "leased")
        self.assertNotEqual(q.claim("a", "w", 4, 1)[1]["job_id"], job)
        self.assertEqual(Queue(self.path,self.tokens).get("a", job)[1]["state"], "dead")

    def test_payload_contract(self):
        for payload in ({"x": float("nan")}, {"nested":[{1:"x"}]}, {"tuple":(3,)}, {"x":"é"*2045}):
            self.assertEqual(self.q.submit("a", "k", payload), (400, {}))
        code, info = self.q.submit("a", "k", {"x":"é"*2044})
        self.assertEqual(code, 201)
        self.assertEqual(self.q.get("b",info["job_id"]), (404, {}))

    def test_invalid_args(self):
        for args in (("w",False,1), ("w",0,True), ("x"*65,0,1), ("w",10**12+1,1)):
            self.assertEqual(self.q.claim("a",*args), (400,{}))
        self.assertEqual(self.q.complete("a", "x", "", 0),(400,{}))
        self.assertEqual(self.q.get("a", []),(400,{}))
        self.assertEqual(self.q.get([], []),(401,{}))

    def test_concurrent_submit_claim_complete(self):
        def parallel(fn):
            gate = Barrier(8)
            def contender(_):
                q = Queue(self.path,self.tokens)
                gate.wait()
                return fn(q)
            with ThreadPoolExecutor(max_workers=8) as pool:
                return list(pool.map(contender, range(8)))
        results = parallel(lambda q:q.submit("a","one",{}))
        self.assertCountEqual([s for s,_ in results], [201]+[200]*7)
        results = parallel(lambda q:q.claim("alias","w",10,2))
        self.assertCountEqual([s for s,_ in results], [200]+[204]*7)
        lease = next(x for s,x in results if s==200)
        results = parallel(lambda q:q.complete("a",lease["job_id"],lease["lease_token"],11))
        self.assertCountEqual([s for s,_ in results], [200]+[409]*7)
