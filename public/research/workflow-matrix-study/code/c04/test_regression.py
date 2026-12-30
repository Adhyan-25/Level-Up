from copy import deepcopy
import unittest

from board.api import handle

P = '/boards/main/tasks'

def put(id='A', rev=1, title='One'):
    return dict(id=id, rev=rev, op='put', title=title)

def delete(id='A', rev=1):
    return dict(id=id, rev=rev, op='delete')

def post(store, *changes):
    return handle(store, 'POST', P, {'changes': list(changes)})

class DispatchRegression(unittest.TestCase):
    def test_exact_routes_and_method_precedence(self):
        for path in ('boards/X/tasks', '/boards/A/tasks/', '//boards/X/tasks',
                     '/boards/é/tasks', '/boards/0/tasks', '/boards//tasks',
                     '/boards/A/tasks?x', '/boards/' + 'X'*33 + '/tasks'):
            with self.subTest(path=path):
                self.assertEqual(handle({}, 'post', path, None), (404, {'error': 'route'}))
        self.assertEqual(handle({}, 'post', '/boards/A-0_b/tasks', None), (405, {'error': 'method'}))

    def test_sorted_detached_legacy_read(self):
        s = {'main': [{'id': x, 'text': x, 'done': x == 'B'} for x in ('C','B','A')]}
        snapshot = deepcopy(s)
        status, data = handle(s, 'GET', P)
        self.assertEqual(status, 200)
        self.assertEqual(data['tasks'], [dict(id=x,title=x,rev=1) for x in ('A','C')])
        data['tasks'][0]['title'] = 'edited'
        self.assertEqual(s, snapshot)

    def test_invalid_envelope(self):
        for body in (None, [], {}, {'changes': {}}, {'changes': []},
                     {'changes': [put()] * 21}, {'changes': [put()], 'x': 0}):
            with self.subTest(body=body):
                s = {}
                self.assertEqual(handle(s, 'POST', P, body), (422, {'error':'invalid'}))
                self.assertEqual(s, {})

    def test_structure_before_conflicts(self):
        for item in (None, [], {}, put('é'), put('A'*33), put('A\n'),
                     put(rev=True), put(rev=1.0), put(rev=0), put(title=4),
                     put(title=' \t'), put(title='🙂'*81), dict(delete(),title='x'),
                     dict(put(),op=[]), dict(put(),extra=None)):
            with self.subTest(item=item):
                s = {}
                self.assertEqual(post(s, delete(), item), (422, {'error':'invalid'}))
                self.assertEqual(s, {})

    def test_boundaries_and_request_detachment(self):
        s = {}
        tid = 'A' * 32
        title = '🙂' * 80
        event = put(tid, 1, ' '+title+' ')
        self.assertEqual(post(s, *([event]*20)), (200, {'applied':1,'replayed':19}))
        event['title'] = 'edited'
        self.assertEqual(handle(s,'GET',P), (200,{'tasks':[dict(id=tid,title=title,rev=1)]}))

    def test_tombstone_fence_and_revival(self):
        s = {}
        self.assertEqual(post(s, put(), delete(rev=2), delete(rev=2), delete(rev=3)),
                         (200, {'applied':3,'replayed':1}))
        self.assertEqual(s['main']['rows']['A'], {'title':'One','rev':3,'deleted':True})
        self.assertEqual(post(s, put(rev=3)), (409,{'error':'conflict','id':'A','current':3}))
        self.assertEqual(post(s, put(rev=4,title='  Two  '), put(rev=4,title='Two')),
                         (200, {'applied':1,'replayed':1}))

    def test_replay_only_migrates_own_board(self):
        legacy = [dict(id='A',text='One',done=True)]
        s = {'other':legacy, 'main':legacy}
        self.assertEqual(post(s, delete()), (200,{'applied':0,'replayed':1}))
        self.assertEqual(s, {'other':legacy, 'main':{'schema':2,'rows':{
            'A':dict(title='One', rev=1, deleted=True)}}})
        self.assertIs(s['other'], legacy)

    def test_batch_rolls_back_to_original_representation(self):
        for existing in ([dict(id='A',text='One',done=False)],
                         {'schema':2,'rows':{'A':dict(title='One',rev=1,deleted=False)}}):
            with self.subTest(existing=existing):
                s = {'main':existing,'other':existing}
                snapshot = deepcopy(s)
                self.assertEqual(post(s, put(rev=2), put('B'), put('B',title='changed'), delete('K')),
                                 (409,{'error':'conflict','id':'B','current':1}))
                self.assertEqual(s, snapshot)
                self.assertIs(s['main'], existing)

    def test_missing_delete_and_stale_change(self):
        s = {}
        self.assertEqual(post(s,delete()), (409,{'error':'conflict','id':'A','current':0}))
        self.assertEqual(post(s,put(),put(rev=2)), (200,{'applied':2,'replayed':0}))
        self.assertEqual(post(s,put()), (409,{'error':'conflict','id':'A','current':2}))
