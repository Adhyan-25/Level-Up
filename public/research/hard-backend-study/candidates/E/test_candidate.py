import pathlib
import tempfile
import unittest
from concurrent.futures import ProcessPoolExecutor
from queue_impl import Queue


def op(args):
    path, action, arg = args
    q = Queue(path, {'a': 'tenant'})
    if action == 'submit':
        return q.submit('a', 'key', {'x': 'λ'})
    if action == 'claim':
        return q.claim('a', 'w', 0, 1)
    return q.complete('a', *arg, 0)


class AdditionalTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir='.')
        self.addCleanup(tmp.cleanup)
        self.path = str(pathlib.Path(tmp.name) / 'q.db')
        self.q = Queue(self.path, {'a': 'tenant', 'alias': 'tenant', 'b': 'other'})

    def test_process_races(self):
        with ProcessPoolExecutor(max_workers=6) as pool:
            def run(action, arg=None):
                return list(pool.map(op, [(self.path, action, arg)] * 12))
            subs = run('submit')
            self.assertEqual(sorted(s for s, _ in subs), [200]*11+[201])
            ids = {v['job_id'] for _, v in subs}
            self.assertEqual(len(ids), 1)
            claims = run('claim')
            self.assertEqual(sorted(s for s, _ in claims), [200]+[204]*11)
            grant = next(v for s,v in claims if s == 200)
            self.assertEqual(sorted(s for s,_ in run('complete', (ids.pop(), grant['lease_token']))),
                             [200]+[409]*11)

    def test_retry_boundary_and_tenant_sweep(self):
        q = self.q
        j = q.submit('a', 'first', {})[1]['job_id']
        grant = None
        for t in range(3):
            status, lease = q.claim('alias', 'w', t, 1)
            self.assertEqual((status, lease['attempt'], lease['job_id']), (200, t+1, j))
            if grant is not None:
                self.assertNotEqual(grant, lease['lease_token'])
                self.assertEqual(q.complete('a', j, grant, t), (409, {}))
            grant = lease['lease_token']
            self.assertEqual(q.complete('b', j, grant, t), (404, {}))
        self.assertEqual(q.complete('a', j, grant, 3), (409, {}))
        self.assertEqual(q.claim('b', 'w', 3, 1), (204, {}))
        self.assertEqual(q.get('a', j)[1]['state'], 'leased')
        self.assertEqual(q.claim('a', 'w', 3, 1), (204, {}))
        self.assertEqual(q.get('a', j)[1]['state'], 'dead')
        self.assertEqual(q.submit('a', 'first', {}), (200, {'job_id': j}))

    def test_size_canonical_types_and_auth(self):
        q = self.q
        self.assertEqual(q.submit([], '', {'bad': set()}), (401, {}))
        self.assertEqual(q.claim('a', 'w', False, 10), (400, {}))
        cycle = []; cycle.append(cycle)
        for bad in [float('nan'), (), {1: 2}, set(), cycle, '\udfff']:
            self.assertEqual(q.submit('a', 'k', {'x': bad}), (400, {}))
        self.assertEqual(q.submit('a', 'k', {'x': '😀'*1022})[0], 201)
        self.assertEqual(q.submit('a', 'k', {'x': '😀'*1022+'a'}), (400, {}))
        self.assertEqual(q.submit('a','n',{'a': 1, 'b': [True]})[0],201)
        self.assertEqual(q.submit('alias','n',{'b': [True], 'a': 1})[0],200)
        self.assertEqual(q.submit('alias','n',{'b': [True], 'a': 1.0})[0],409)

    def test_deep_json(self):
        x = 42
        for _ in range(1400): x = [x]
        j = self.q.submit('a', 'deep', {'x': x})[1]['job_id']
        obj = self.q.get('alias', j)[1]['payload']['x']
        for _ in range(1400): obj = obj[0]
        self.assertEqual(obj, 42)
