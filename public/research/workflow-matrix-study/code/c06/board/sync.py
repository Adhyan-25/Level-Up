import re

IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,31}")


def valid_id(value):
    return isinstance(value, str) and IDENTIFIER.fullmatch(value) is not None


def parse_batch(body):
    """Validate every event and canonicalize without modifying the request."""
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
        if op not in ("put", "delete"):
            return None
        keys = {"id", "rev", "op", "title"} if op == "put" else {"id", "rev", "op"}
        if change.keys() != keys:
            return None
        tid, rev = change["id"], change["rev"]
        if not valid_id(tid) or type(rev) is not int or rev < 1:
            return None
        title = None
        if op == "put":
            if not isinstance(change["title"], str):
                return None
            title = change["title"].strip()
            if not 1 <= len(title) <= 80:
                return None
        events.append((tid, rev, op, title))
    return events


def apply(rows, events):
    """Advance the speculative snapshot only; caller controls publication."""
    applied = replayed = 0
    for tid, rev, op, title in events:
        row = rows.get(tid)
        current = row["rev"] if row is not None else 0
        deleting = op == "delete"
        if row is not None and rev == current and row["deleted"] == deleting:
            if deleting or row["title"] == title:
                replayed += 1
                continue
        if rev != current + 1 or (row is None and deleting):
            return 409, {"error": "conflict", "id": tid, "current": current}
        rows[tid] = {"title": row["title"] if deleting else title, "rev": rev, "deleted": deleting}
        applied += 1
    return 200, {"applied": applied, "replayed": replayed}
