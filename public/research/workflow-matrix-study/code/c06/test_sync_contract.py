import copy
import json
import unittest

from board.api import handle

PATH = "/boards/Main/tasks"


def put(id="A", rev=1, title="One"):
    return {"id": id, "rev": rev, "op": "put", "title": title}


def drop(id="A", rev=1):
    return {"id": id, "rev": rev, "op": "delete"}


def post(store, *changes):
    return handle(store, "POST", PATH, {"changes": list(changes)})


class SyncContract(unittest.TestCase):
    def test_router_is_exact_and_precedes_body(self):
        for bad in (PATH + "/", PATH[1:], "/" + PATH, PATH + "?x=1", PATH + "\n",
                    PATH + "/x", "/Boards/Main/tasks", "/boards//tasks",
                    "/boards/1bad/tasks", "/boards/Å/tasks", "/boards/" + "a"*33 + "/tasks",
                    None, []):
            with self.subTest(bad=bad):
                self.assertEqual(handle({}, "post", bad, 1), (404, {"error": "route"}))
        for name in ("A", "X_" + "9-"*15):
            self.assertEqual(handle({}, "post", "/boards/"+name+"/tasks", {}),
                             (405, {"error": "method"}))

    def test_shape_precedence_and_types(self):
        invalid = [None, 42, [], {}, {"changes": []}, {"changes": {}},
                   {"changes": [put()] * 21}, {"changes": [put()], "extra": 1}]
        bad_events = [None, [], {}, {**drop(), "title": "x"},
                      {**put(), "extra": True}, {**drop(), "op": []},
                      {**drop(), "op": "PUT"}, {**drop(), "op": "put"},
                      put(title=2), put(title=" \n"), put(title="🐈"*81)]
        bad_events += [put(rev=x) for x in (True, 1.0, 0, -1, "1", None)]
        bad_events += [put(id=x) for x in ("", "1A", "á", "A.", "a"*33, "B\n", [])]
        invalid += [{"changes": [put(rev=17), event]} for event in bad_events]
        for body in invalid:
            with self.subTest(body=body):
                store = {}
                self.assertEqual(handle(store, "POST", PATH, body), (422, {"error": "invalid"}))
                self.assertEqual(store, {})

    def test_twenty_events_unicode_and_identifier_boundaries(self):
        event = put("A" + "_1-"*10 + "Z", 1, "\u2003" + "🍎"*80 + "\n")
        store = {}
        self.assertEqual(post(store, *([event]*20)), (200, {"applied": 1, "replayed": 19}))
        event["title"] = "mutated"
        self.assertEqual(store["Main"]["rows"][event["id"]]["title"], "🍎"*80)

    def test_legacy_read_write_reload(self):
        old = [{"id": name, "text": name, "done": name == "T"} for name in ("Z", "T", "A")]
        store = {"Main": old, "Else": old}
        initial = copy.deepcopy(store)
        status, view = handle(store, "GET", PATH)
        self.assertEqual((status, view), (200, {"tasks": [
            {"id":"A", "title":"A", "rev":1}, {"id":"Z", "title":"Z", "rev":1}]}))
        view["tasks"][0]["title"] = "outside"
        self.assertEqual(store, initial)
        self.assertEqual(post(store, put("Z", 1, " Z "), drop("T")),
                         (200, {"applied": 0, "replayed": 2}))
        self.assertEqual(store["Main"], {"schema":2, "rows":{
            r["id"]: {"title":r["text"], "rev":1, "deleted":r["done"]} for r in old}})
        self.assertIs(store["Else"], old)
        reloaded = json.loads(json.dumps(store))
        self.assertEqual(post(reloaded, drop("T",2), drop("T",2), put("T",3," T! "),
                              drop("T",4)), (200, {"applied":3, "replayed":1}))
        self.assertEqual(reloaded["Main"]["rows"]["T"], {"title":"T!", "rev":4, "deleted":True})
        self.assertEqual(handle(reloaded, "GET", PATH)[1]["tasks"],
                         [{"id":k,"title":k,"rev":1} for k in ("A","Z")])

    def test_transaction_rollback_first_conflict_and_detachment(self):
        original = {"schema":2, "rows":{"A":{"rev":2,"title":"kept","deleted":True}}}
        store = {"Main":original, "Other":original}
        saved = copy.deepcopy(original)
        self.assertEqual(post(store, put("A",3), put("A",3,"wrong"), drop("B",1)),
                         (409, {"error":"conflict","id":"A","current":3}))
        self.assertIs(store["Main"], original)
        self.assertEqual(original, saved)
        self.assertEqual(post(store, put("B")), (200, {"applied":1,"replayed":0}))
        self.assertEqual(original, saved)
        original["rows"]["A"]["title"] = "outside"
        self.assertEqual(store["Main"]["rows"]["A"]["title"], "kept")

    def test_no_stale_wrong_status_or_gap(self):
        s = {"Main":[{"id":"A","text":"One","done":False}]}
        for change, curr in [(drop(),1), (put(title="Other"),1), (put(rev=3),1),
                             (drop("B"),0), (put("B",2),0)]:
            before = copy.deepcopy(s)
            self.assertEqual(post(s, change), (409, {"error":"conflict","id":change["id"],"current":curr}))
            self.assertEqual(s, before)
        self.assertEqual(post(s, drop(rev=2)), (200, {"applied":1,"replayed":0}))
        for ch in (put(rev=1), put(rev=2), drop(rev=1)):
            self.assertEqual(post(s, ch), (409, {"error":"conflict","id":"A","current":2}))
