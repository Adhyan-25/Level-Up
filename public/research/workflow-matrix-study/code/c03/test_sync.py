import unittest
from copy import deepcopy

from board.api import handle


P = "/boards/main/tasks"


def put(tid="T", rev=1, title="Task"):
    return {"op": "put", "id": tid, "rev": rev, "title": title}


def delete(tid="T", rev=1):
    return {"op": "delete", "id": tid, "rev": rev}


def post(store, *events):
    return handle(store, "POST", P, {"changes": list(events)})


class ContractTests(unittest.TestCase):
    def test_route_and_method_precedence(self):
        for bad in (P + "/", P + "?q=x", P + "\n", P[1:], "/" + P, P + "/x",
                    "/boards//tasks", "/boards/1B/tasks", "/boards/é/tasks",
                    "/boards/" + "x" * 33 + "/tasks", "/Boards/main/tasks", [], None):
            with self.subTest(path=bad):
                self.assertEqual(handle({}, "patch", bad, []), (404, {"error": "route"}))
        self.assertEqual(handle({}, "get", P, []), (405, {"error": "method"}))
        self.assertEqual(handle({}, "GET", "/boards/" + "A0-_" * 8 + "/tasks"),
                         (200, {"tasks": []}))

    def test_body_and_event_shapes(self):
        bodies = [None, 1, True, [], {}, {"changes": [], "x": 1},
                  {"changes": []}, {"changes": [put()] * 21}, {"changes": {}},
                  {"changes": [put()], "extra": None}]
        invalid = [
            None, [], 3, True, {}, {"id": "T", "rev": 1, "op": "put"},
            dict(delete(), title="ignored"), dict(put(), x=1),
            dict(put(), op=[]), dict(put(), op="PUT"),
            *[put(rev=v) for v in (True, False, 1.0, "1", -1, 0)],
            *[put(tid=t) for t in ("", "-t", "A.b", "Aé", "A\n", "A"*33, [], None)],
            *[put(title=t) for t in ("", " \t\n", "💡"*81, [], False, None)],
        ]
        bodies.extend({"changes": [event]} for event in invalid)
        for body in bodies:
            with self.subTest(body=body):
                store = {}
                self.assertEqual(handle(store, "POST", P, body), (422, {"error": "invalid"}))
                self.assertEqual(store, {})

    def test_boundaries_and_unchanged_request(self):
        event = put(tid="Q" * 32, title="\u2003" + "💡" * 80 + "\n")
        expected = deepcopy(event)
        store = {}
        self.assertEqual(post(store, *[event]*20), (200, {"applied": 1, "replayed": 19}))
        self.assertEqual(event, expected)
        event["title"] = "changed"
        reply = handle(store, "GET", P)[1]
        self.assertEqual(reply["tasks"][0]["title"], "💡"*80)
        reply["tasks"][0]["title"] = "changed again"
        self.assertEqual(store["main"]["rows"]["Q"*32]["title"], "💡"*80)

    def test_read_sort_and_replay_only_migration(self):
        legacy = [{"id": i, "text": i, "done": i == "X"} for i in ("Z", "a", "X", "A")]
        other = [{"id": "S", "text": "unrelated", "done": False}]
        store = {"main": legacy, "other": other}
        saved = deepcopy(store)
        self.assertEqual([t["id"] for t in handle(store, "GET", P)[1]["tasks"]], ["A","Z","a"])
        self.assertEqual(store, saved)
        self.assertIs(store["main"], legacy)
        self.assertEqual(post(store, put("Z", 1, " Z "), delete("X")),
                         (200, {"applied": 0, "replayed": 2}))
        self.assertEqual(store["main"], {"schema": 2, "rows": {
            row["id"]: {"title": row["text"], "rev": 1, "deleted": row["done"]}
            for row in legacy}})
        self.assertIs(store["other"], other)

    def test_tombstone_fences_and_revival(self):
        store = {}
        self.assertEqual(post(store, put(), delete(rev=2), delete(rev=2), delete(rev=3)),
                         (200, {"applied": 3, "replayed": 1}))
        self.assertEqual(store["main"]["rows"]["T"], {"rev": 3, "deleted": True, "title": "Task"})
        for event in (put(rev=1), put(rev=3), delete(rev=5)):
            self.assertEqual(post(store, event), (409, {"error": "conflict", "id": "T","current": 3}))
        self.assertEqual(post(store, put(rev=4, title="new"), put(rev=4, title=" new ")),
                         (200, {"applied": 1, "replayed": 1}))
        self.assertEqual(handle(store, "GET", P), (200, {"tasks": [{"id":"T","rev":4,"title":"new"}]}))

    def test_conflicts_rollback_first_id_and_structure_precedence(self):
        legacy = [{"id": "T", "text": "Task", "done": False}]
        v2 = {"schema": 2, "rows": {"T": {"title": "Task", "deleted": False, "rev": 1}}}
        for source in (legacy, v2):
            store = {"main": source}
            baseline = deepcopy(source)
            err = (409, {"error": "conflict", "id": "T", "current": 2})
            self.assertEqual(post(store, delete(rev=2), put(rev=2), delete("U")), err)
            self.assertEqual(post(store, delete("U"), dict(put(), rev=False)),
                             (422, {"error": "invalid"}))
            self.assertEqual(store["main"], baseline)
            self.assertIs(store["main"], source)

    def test_missing_row_deletion_and_mismatched_replay(self):
        store = {}
        self.assertEqual(post(store, delete()), (409, {"error":"conflict","id":"T","current":0}))
        self.assertEqual(store, {})
        post(store, put())
        for event in (delete(), put(title="other")):
            self.assertEqual(post(store, event), (409, {"error":"conflict","id":"T","current":1}))
