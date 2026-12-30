from .store import IDENTIFIER


def parse_changes(body):
    """Return canonical changes, or None for a malformed batch."""
    if not isinstance(body, dict) or body.keys() != {"changes"}:
        return None
    changes = body["changes"]
    if not isinstance(changes, list) or not 1 <= len(changes) <= 20:
        return None

    result = []
    for item in changes:
        if not isinstance(item, dict):
            return None
        op = item.get("op")
        if op not in ("delete", "put"):
            return None
        fields = {"id", "rev", "op"}
        if op == "put":
            fields.add("title")
        if item.keys() != fields:
            return None
        tid, rev = item["id"], item["rev"]
        if not isinstance(tid, str) or not IDENTIFIER.fullmatch(tid):
            return None
        if type(rev) is not int or rev < 1:
            return None
        title = None
        if op == "put":
            if not isinstance(item["title"], str):
                return None
            title = item["title"].strip()
            if not 1 <= len(title) <= 80:
                return None
        result.append((tid, rev, title))
    return result


def apply(store, board, rows, body):
    changes = parse_changes(body)
    if changes is None:
        return 422, {"error": "invalid"}

    applied = replayed = 0
    for tid, rev, title in changes:
        previous = rows.get(tid)
        current = previous["rev"] if previous is not None else 0
        deleting = title is None
        if previous is not None and rev == current and previous["deleted"] == deleting:
            if deleting or previous["title"] == title:
                replayed += 1
                continue
        if rev != current + 1 or (previous is None and deleting):
            return 409, {"error": "conflict", "id": tid, "current": current}
        rows[tid] = {"title": previous["title"] if deleting else title,
                     "rev": rev, "deleted": deleting}
        applied += 1

    store[board] = {"schema": 2, "rows": rows}
    return 200, {"applied": applied, "replayed": replayed}
