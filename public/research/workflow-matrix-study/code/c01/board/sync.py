import re

from .store import rows_for


_ID = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,31}")


def valid_id(value):
    return isinstance(value, str) and _ID.fullmatch(value) is not None


def normalize(body):
    if not isinstance(body, dict) or body.keys() != {"changes"}:
        return None
    changes = body["changes"]
    if not isinstance(changes, list) or not 1 <= len(changes) <= 20:
        return None

    events = []
    for change in changes:
        if not isinstance(change, dict):
            return None
        op = change.get("op")
        fields = {"id", "rev", "op"}
        title = None
        if op == "put":
            fields.add("title")
            title = change.get("title")
            if not isinstance(title, str):
                return None
            title = title.strip()
            if not 1 <= len(title) <= 80:
                return None
        elif op != "delete":
            return None
        if change.keys() != fields or not valid_id(change["id"]):
            return None
        rev = change["rev"]
        if type(rev) is not int or rev < 1:
            return None
        events.append((change["id"], rev, op, title))
    return events


def apply(store, board, body):
    events = normalize(body)
    if events is None:
        return 422, {"error": "invalid"}

    rows = rows_for(store, board)
    replayed = 0
    for key, rev, op, title in events:
        old = rows.get(key)
        current = old["rev"] if old is not None else 0
        deleting = op == "delete"
        if (old is not None and rev == current and old["deleted"] == deleting
                and (deleting or old["title"] == title)):
            replayed += 1
            continue
        if rev != current + 1 or (deleting and old is None):
            return 409, {"error": "conflict", "id": key, "current": current}
        rows[key] = {
            "title": old["title"] if deleting else title,
            "rev": rev,
            "deleted": deleting,
        }
    store[board] = {"schema": 2, "rows": rows}
    return 200, {"applied": len(events) - replayed, "replayed": replayed}
