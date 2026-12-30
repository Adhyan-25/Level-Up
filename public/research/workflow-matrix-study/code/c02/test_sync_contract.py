import copy
import json
import unittest

from board.api import handle

P = "/boards/Main_1/tasks"


def put(rev, title="One", id="A"):
    return dict(id=id, op="put", rev=rev, title=title)


def delete(rev, id="A"):
    return dict(id=id, op="delete", rev=rev)


def post(store, *changes):
    return handle(store, "POST", P, {"changes": list(changes)})


class SyncContract(unittest.TestCase):
    def test_route_precedes_method_precedes_body(self):
        for path in [P + "/", P[1:], P + "?a", P + "\n", P + "/extra",
                     "/boards//tasks", "/boards/é/tasks", "/boards/-A/tasks",
                     "/boards/" + "a"*33 + "/tasks", "/Boards/A/tasks"]:
            with self.subTest(path=path):
                self.assertEqual(handle({}, "post", path, {}), (404, {"error": "route"}))
        self.assertEqual(handle({}, "post", P, {}), (405, {"error": "method"}))

    def test_validation_precedes_revision_and_never_creates_board(self):
        for invalid in [None, [], {}, {"changes": []}, {"changes": [put(1)]*21},
                        {"changes": [put(1)], "more": 0}, {"changes": "no"},
                        *({"changes": [put(9), item]} for item in [
                            delete(True), put(1.0), put(-1), put(0), None, [],
                            put(1, ""), put(1, " "*81), put(1, "é"*81),
                            put(1, None), put(1, id="a\n"), put(1, id="é"),
                            put(1, id=[]), {**delete(1), "title": None},
                            {**put(1), "op":[]}, {**put(1), "extra": False},
                            {"op":"put","id":"A","rev":1}])]:
            with self.subTest(invalid=invalid):
                store = {}
                self.assertEqual(handle(store, "POST", P, invalid), (422, {"error":"invalid"}))
                self.assertEqual(store, {})

    def test_exact_limits_and_canonical_replay(self):
        store = {}
        change = put(1, "\u2003" + "猫"*80 + "\t", "a"+"_"*31)
        self.assertEqual(post(store, *([change]*20)), (200, {"applied":1, "replayed":19}))
        self.assertEqual(handle(store,"GET",P)[1]["tasks"][0]["title"], "猫"*80)

    def test_legacy_read_write_reload(self):
        legacy = [{"id":"z","text":"closed","done":True},{"id":"B","text":"two","done":False},
                  {"id":"A","text":"One","done":False}]
        store = {"Main_1":legacy, "other":legacy}
        original = copy.deepcopy(legacy)
        read = handle(store, "GET", P)[1]["tasks"]
        self.assertEqual([r["id"] for r in read], ["A", "B"])
        read[0]["title"] = "outside"
        self.assertEqual(legacy, original)
        self.assertIs(store["Main_1"], legacy)
        # A replay-only batch must migrate, without touching the other board.
        self.assertEqual(post(store, put(1, " One "), delete(1,"z")), (200, {"applied":0,"replayed":2}))
        self.assertEqual(store["Main_1"]["schema"], 2)
        self.assertEqual(store["Main_1"]["rows"]["z"], {"title":"closed","rev":1,"deleted":True})
        reload = json.loads(json.dumps(store))
        change = put(3, " revived ", "z")
        self.assertEqual(post(reload, delete(2,"z"), change, put(3, "revived","z")),
                         (200, {"applied":2,"replayed":1}))
        change["title"] = "outside"
        rows = handle(reload, "GET", P)[1]["tasks"]
        self.assertEqual(rows[-1], {"id":"z","title":"revived","rev":3})
        rows[-1]["title"] = "outside"
        self.assertEqual(reload["Main_1"]["rows"]["z"]["title"],"revived")
        self.assertIs(store["other"], legacy)
        self.assertEqual(legacy, original)

    def test_rollback_on_first_conflict_including_shared_rows(self):
        for board in [[{"id":"A","text":"One","done":False}],
                      {"schema":2,"rows":{"A":{"title":"One","rev":1,"deleted":False}}}]:
            store = {"Main_1":board,"other":board}
            before = copy.deepcopy(store)
            self.assertEqual(post(store, delete(2), put(2), delete(5,"B")),
                             (409, {"error":"conflict","id":"A","current":2}))
            self.assertEqual(store, before)
            self.assertIs(store["Main_1"],board)
            self.assertEqual(post(store, delete(2)), (200, {"applied":1,"replayed":0}))
            self.assertEqual(store["other"],before["other"])
            self.assertEqual(store["Main_1"]["rows"]["A"], {"title":"One","rev":2,"deleted":True})

    def test_missing_duplicate_and_stale_fences(self):
        store = {}
        self.assertEqual(post(store, delete(1)), (409, {"error":"conflict","id":"A","current":0}))
        self.assertEqual(post(store, put(1), delete(2), delete(2), delete(3), put(4)),
                         (200, {"applied":4,"replayed":1}))
        for event in (put(3), put(4,"different"), delete(4), delete(6)):
            self.assertEqual(post(store, event), (409, {"error":"conflict","id":"A","current":4}))
