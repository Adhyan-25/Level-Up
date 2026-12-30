import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

from queue_impl import Queue


class QueueRegression(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir='.')
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / 'queue.db'
        self.tokens = {'a': 'A', 'alias': 'A', 'b': 'B'}
        self.q = Queue(self.path, self.tokens)

    def test_tenant_isolation_and_alias(self):
        job = self.q.submit('a', 'k', {})[1]['job_id']
        self.assertEqual(self.q.get('b', job), (404, {}))
        reopened = Queue(self.path, self.tokens)
        self.assertEqual(reopened.get('alias', job)[1]['job_id'], job)

    def test_claim_expiry_and_lazy_death(self):
        job = self.q.submit('a', 'old', {})[1]['job_id']
        tokens = set()
        for now in (0, 10, 20):
            status, lease = self.q.claim('a', 'w', now, 10)
            self.assertEqual(status, 200)
            self.assertEqual(lease['attempt'], 1 + now // 10)
            tokens.add(lease['lease_token'])
            self.assertEqual(self.q.complete('a', job, 'wrong', now), (409, {}))
            self.assertEqual(self.q.complete('a', job, lease['lease_token'], now+10), (409, {}))
        self.assertEqual(len(tokens), 3)
        self.assertEqual(self.q.claim('b', 'w', 30, 1), (204, {}))
        self.assertEqual(self.q.get('a', job)[1]['state'], 'leased')
        self.assertEqual(self.q.claim('a', 'w', 30, 1), (204, {}))
        self.assertEqual(self.q.get('a', job)[1]['state'], 'dead')
        self.assertEqual(self.q.submit('alias', 'old', {}), (200, {'job_id': job}))

    def test_validation(self):
        for payload in ({'n': float('inf')}, {'x': [{1: 'a'}]}, {'x': (1,)}, {'x': 'é'*2048}):
            with self.subTest(payload=repr(payload)[:20]):
                self.assertEqual(self.q.submit('a', 'k', payload), (400, {}))
        self.assertEqual(self.q.claim('a', 'w', False, 1), (400, {}))
        self.assertEqual(self.q.submit('a', 'x'*65, {}), (400, {}))
        self.assertEqual(self.q.get('a', []), (400, {}))

    def test_simultaneous_new_key_and_claim(self):
        workers = 8
        barrier = Barrier(workers)
        def submit(_):
            barrier.wait()
            return self.q.submit('a', 'k', {'x':1})
        def claim(_):
            barrier.wait()
            return self.q.claim('a', 'w', 0, 100)
        with ThreadPoolExecutor(workers) as pool:
            submissions = list(pool.map(submit, range(workers)))
            grants = list(pool.map(claim, range(workers)))
        self.assertEqual(sorted(s for s,_ in submissions), [200]*7+[201])
        self.assertEqual(len({obj['job_id'] for _,obj in submissions}), 1)
        self.assertEqual(sorted(s for s,_ in grants), [200]+[204]*7)
