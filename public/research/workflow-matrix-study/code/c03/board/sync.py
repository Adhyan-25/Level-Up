from .identifiers import IDENTIFIER
from .store import commit, rows_for


def validated_changes(body):
    if not isinstance(body, dict) or body.keys() != {"changes"}:
        return None
    changes = body["changes"]
    if not isinstance(changes, list) or not 1 <= len(changes) <= 20:
        return None

    validated = []
    for change in changes:
        if not isinstance(change, dict):
            return None
        op = change.get("op")
        if op == "put":
            if change.keys() != {"id", "rev", "op", "title"}:
                return None
            title = change["title"]
            if not isinstance(title, str) or not 1 <= len(title := title.strip()) <= 80:
                return None
        elif op == "delete":
            if change.keys() != {"id", "rev", "op"}:
                return None
            title = None
        else:
            return None
        tid, rev = change["id"], change["rev"]
        if not isinstance(tid, str) or not IDENTIFIER.fullmatch(tid):
            return None
        if type(rev) is not int or rev < 1:
            return None
        validated.append((tid, rev, title))
    return validated


def apply(store, board, body):
    changes = validated_changes(body)
    if changes is None:
        return 422, {"error": "invalid"}
    rows = rows_for(store, board)
    applied = replayed = 0
    for tid, rev, title in changes:
        row = rows.get(tid)
        current = row["rev"] if row is not None else 0
        deleting = title is None
        if rev == current and row is not None:
            if row["deleted"] == deleting and (deleting or title == row["title"]):
                replayed += 1
                continue
        if rev != current + 1 or (deleting and row is None):
            return 409, {"error": "conflict", "id": tid, "current": current}
        rows[tid] = {"title": row["title"] if deleting else title,
                     "rev": rev, "deleted": deleting}
        applied += 1
    commit(store, board, rows)
    return 200, {"applied": applied, "replayed": replayed}
