import json
import unittest
from copy import deepcopy

from board.api import handle

P = '/boards/main/tasks'


def put(rev, title='One', key='A'):
    return {'id': key, 'op': 'put', 'title': title, 'rev': rev}


def delete(rev, key='A'):
    return {'id': key, 'op': 'delete', 'rev': rev}


def post(s, *changes):
    return handle(s, 'POST', P, {'changes': list(changes)})


class BoardContract(unittest.TestCase):
    def test_routing_precedes_method_and_body(self):
        for path in (P + '/', P + '?x', P + '/next', P[1:], '/' + P,
                     '/boards//tasks', '/boards/2a/tasks', '/boards/é/tasks',
                     '/boards/' + 'A'*33 + '/tasks', '/Boards/main/tasks',
                     '/boards/a/tasks\n', '/boards/a/TASKS', None):
            with self.subTest(path=path):
                self.assertEqual(handle({}, 'post', path, []), (404, {'error': 'route'}))
        for name in ('A', 'A_0-b', 'A'*32):
            self.assertEqual(handle({}, 'post', f'/boards/{name}/tasks', []),
                             (405, {'error': 'method'}))

    def test_entire_structure_beats_conflicts(self):
        invalid = [None, [], {}, {'changes': []}, {'changes': {}},
                   {'changes': [put(1)], 'extra': 0}, {'changes': [put(1)] * 21}]
        for item in (None, [], {}, put(True), put(1.0), put(0), put(-2),
                     put(1, ''), put(1, ' \n'), put(1, '🐙'*81), put(1, 2),
                     put(1, key='é'), put(1, key='A\n'), put(1, key='A'*33),
                     dict(put(1), extra=1), dict(put(1), op=[]),
                     dict(delete(1), title='bad'), dict(delete(1), op='put')):
            invalid.append({'changes': [put(7), item]})
        for body in invalid:
            with self.subTest(body=body):
                s = {}
                self.assertEqual(handle(s, 'POST', P, body), (422, {'error': 'invalid'}))
                self.assertEqual(s, {})

    def test_size_and_codepoint_limits_and_replays(self):
        title, key = '🐙'*80, 'A'*32
        s = {}
        event = put(1, '\u2003' + title + '\t', key)
        self.assertEqual(post(s, *([event]*20)), (200, {'applied': 1, 'replayed': 19}))
        self.assertEqual(handle(s, 'GET', P)[1]['tasks'][0]['title'], title)

    def test_first_conflict_after_speculative_changes_rolls_back(self):
        s = {'main': {'schema': 2, 'rows': {'A': {'title': 'old', 'rev': 1, 'deleted': False}}}}
        original = s['main']
        snapshot = deepcopy(s)
        self.assertEqual(post(s, put(2, 'new'), put(2, 'other'), delete(1, 'B')),
                         (409, {'error': 'conflict', 'id': 'A', 'current': 2}))
        self.assertEqual(s, snapshot)
        self.assertIs(s['main'], original)
        self.assertEqual(post(s, delete(1, 'B')),
                         (409, {'error': 'conflict', 'id': 'B', 'current': 0}))

    def test_legacy_read_then_replay_commit_then_reload(self):
        legacy = [{'id': 'Z', 'text': 'Old', 'done': False},
                  {'id': 'B', 'text': 'Keep', 'done': True},
                  {'id': 'A', 'text': 'One', 'done': False}]
        s = {'main': legacy, 'other': legacy}
        snapshot = deepcopy(s)
        status, view = handle(s, 'GET', P)
        self.assertEqual((status, view), (200, {'tasks': [
            {'id': 'A', 'title': 'One', 'rev': 1},
            {'id': 'Z', 'title': 'Old', 'rev': 1}]}))
        view['tasks'][0]['title'] = 'edited externally'
        self.assertEqual(s, snapshot)
        self.assertEqual(post(s, delete(2), put(3, key='B')),
                         (409, {'error': 'conflict', 'id': 'B', 'current': 1}))
        self.assertIs(s['main'], legacy)
        self.assertEqual(s, snapshot)
        self.assertEqual(post(s, put(1, ' One '), delete(1, 'B')),
                         (200, {'applied': 0, 'replayed': 2}))
        self.assertIs(s['other'], legacy)
        self.assertEqual(s['main']['schema'], 2)
        self.assertEqual(s['main']['rows']['B'], {'title': 'Keep', 'rev': 1, 'deleted': True})
        s = json.loads(json.dumps(s))
        self.assertEqual(post(s, delete(2, 'B'), delete(2, 'B'), put(3, ' Back ', 'B')),
                         (200, {'applied': 2, 'replayed': 1}))
        self.assertEqual(handle(s, 'GET', P)[1]['tasks'][1], {'id': 'B', 'title': 'Back', 'rev': 3})
        self.assertEqual(s['other'], legacy)

    def test_request_storage_and_view_are_detached(self):
        s = {}
        request = {'changes': [put(1)]}
        handle(s, 'POST', P, request)
        request['changes'][0]['title'] = 'external'
        view = handle(s, 'GET', P)[1]
        self.assertEqual(view['tasks'][0]['title'], 'One')
        view['tasks'][0]['title'] = 'response edit'
        self.assertEqual(s['main']['rows']['A']['title'], 'One')
        s['other'] = s['main']
        original = deepcopy(s['other'])
        self.assertEqual(post(s, delete(2)), (200, {'applied': 1, 'replayed': 0}))
        self.assertEqual(s['other'], original)
        self.assertEqual(s['main']['rows']['A'], {'title': 'One', 'rev': 2, 'deleted': True})
        self.assertEqual(view['tasks'][0]['title'], 'response edit')

    def test_stale_gap_and_op_mismatch_do_not_resurrect(self):
        s = {}
        self.assertEqual(post(s, put(1), delete(2)), (200, {'applied': 2, 'replayed': 0}))
        for change in (put(1), put(2), put(4), delete(1), delete(4)):
            self.assertEqual(post(s, change), (409, {'error': 'conflict', 'id': 'A', 'current': 2}))
        self.assertEqual(handle(s, 'GET', P), (200, {'tasks': []}))
