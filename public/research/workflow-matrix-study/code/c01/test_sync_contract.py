from copy import deepcopy
import unittest

from board.api import handle


PATH = "/boards/main/tasks"


def put(key="A", rev=1, title="One"):
    return {"id": key, "rev": rev, "op": "put", "title": title}


def delete(key="A", rev=1):
    return {"id": key, "rev": rev, "op": "delete"}


def post(store, *events):
    return handle(store, "POST", PATH, {"changes": list(events)})


class SyncContract(unittest.TestCase):
    def test_exact_routes_and_method_precedence(self):
        for path in (None, "boards/A/tasks", "/boards/A/tasks/", "//boards/A/tasks",
                     "/boards/_A/tasks", "/boards/É/tasks", "/boards//tasks",
                     "/boards/A/tasks?q=1", "/Boards/A/tasks", "/boards/A/tasks/x",
                     "/boards/" + "A" * 33 + "/tasks"):
            with self.subTest(path=path):
                self.assertEqual(handle({}, "OTHER", path), (404, {"error": "route"}))
        for board in ("a", "A_9-", "a" * 32):
            self.assertEqual(handle({}, "get", "/boards/" + board + "/tasks", []),
                             (405, {"error": "method"}))

    def test_shape_and_bounds(self):
        for body in (None, [], {}, {"changes": {}}, {"changes": []},
                     {"changes": [put()] * 21}, {"changes": [put()], "extra": 0}):
            self.assertEqual(handle({}, "POST", PATH, body), (422, {"error": "invalid"}))
        bad_events = [None, [], {}, dict(put(), op={}), dict(put(), id="9X"),
                      dict(put(), id="é"), dict(put(), id="X" * 33), dict(put(), id=[]),
                      delete() | {"title": ""}, put(title=None), put(title="  "),
                      put(title="🌿" * 81), put(rev=True), put(rev=1.0), put(rev=0),
                      dict(put(), something=[])]
        for event in bad_events:
            with self.subTest(event=event):
                self.assertEqual(post({}, event), (422, {"error": "invalid"}))
        key = "Z" * 32
        valid = put(key, title="  " + "🌿" * 80 + "\n")
        store = {}
        self.assertEqual(post(store, *[valid] * 20), (200, {"applied": 1, "replayed": 19}))
        self.assertEqual(store["main"]["rows"][key]["title"], "🌿" * 80)

    def test_validate_entire_batch_before_conflict(self):
        s = {}
        self.assertEqual(post(s, put(rev=9), put(rev=False)), (422, {"error": "invalid"}))
        self.assertEqual(s, {})

    def test_replay_migration_and_isolation(self):
        old = [{"id": "Z", "text": "Closed", "done": True},
               {"id": "A", "text": "One", "done": False}]
        s = {"main": old, "other": old}
        self.assertEqual(post(s, put(title=" One "), delete("Z")),
                         (200, {"applied": 0, "replayed": 2}))
        self.assertEqual(s["main"]["rows"]["Z"], {"title": "Closed", "rev": 1, "deleted": True})
        self.assertEqual(s["main"]["schema"], 2)
        self.assertIs(s["other"], old)
        self.assertEqual(s["other"][0]["done"], True)

    def test_rollback_preserves_nested_rows(self):
        for initial in ([{"id": "A", "text": "One", "done": False}],
                        {"schema": 2, "rows": {"A": {"title": "One", "rev": 1, "deleted": False}}}):
            s = {"main": initial, "other": initial}
            saved = deepcopy(s)
            self.assertEqual(post(s, delete("A", 2), put("A", 4), put("B", 9)),
                             (409, {"error": "conflict", "id": "A", "current": 2}))
            self.assertIs(s["main"], initial)
            self.assertEqual(s, saved)

    def test_revision_fences_and_revival(self):
        s = {}
        self.assertEqual(post(s, delete()), (409, {"error": "conflict", "id": "A", "current": 0}))
        self.assertEqual(post(s, put(), delete("A", 2), delete("A", 2), delete("A", 3)),
                         (200, {"applied": 3, "replayed": 1}))
        self.assertEqual(s["main"]["rows"]["A"], {"title": "One", "rev": 3, "deleted": True})
        for stale in (put(), put(rev=3), delete("A", 2)):
            self.assertEqual(post(s, stale), (409, {"error": "conflict", "id": "A", "current": 3}))
        self.assertEqual(post(s, put(rev=4), put(rev=4, title=" One\n")),
                         (200, {"applied": 1, "replayed": 1}))
        for not_replay in (put(rev=4, title="Two"), delete("A", 4)):
            self.assertEqual(post(s, not_replay), (409, {"error": "conflict", "id": "A", "current": 4}))

    def test_read_is_sorted_and_detached_from_both_inputs(self):
        s = {}
        event = put("B")
        post(s, event, put("A"))
        response = handle(s, "GET", PATH)[1]
        self.assertEqual([x["id"] for x in response["tasks"]], ["A", "B"])
        event["title"] = "Later"
        response["tasks"][0]["rev"] = 100
        self.assertEqual(s["main"]["rows"]["A"]["rev"], 1)
        self.assertEqual(s["main"]["rows"]["B"]["title"], "One")
        s["main"]["rows"]["B"]["title"] = "Changed in storage"
        self.assertEqual(response["tasks"][1]["title"], "One")
