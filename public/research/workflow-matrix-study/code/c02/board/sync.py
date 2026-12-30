from .ids import valid_id
from .store import rows_for


def validated_events(body):
    """Return canonical events only if the entire wire payload is well-formed."""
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
        if op == "put":
            fields.add("title")
        elif op != "delete":
            return None
        if fields != change.keys():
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


def apply(store, board, body):
    events = validated_events(body)
    if events is None:
        return 422, {"error": "invalid"}

    # Stage against a detached view; an error discards normalization and edits.
    rows = rows_for(store, board)
    applied = replayed = 0
    for tid, rev, op, title in events:
        row = rows.get(tid)
        current = row["rev"] if row is not None else 0
        deleted = op == "delete"
        if (row is not None and rev == current and row["deleted"] == deleted
                and (deleted or row["title"] == title)):
            replayed += 1
            continue
        if rev != current + 1 or (deleted and row is None):
            return 409, {"error": "conflict", "id": tid, "current": current}
        rows[tid] = {"title": row["title"] if deleted else title,
                     "rev": rev, "deleted": deleted}
        applied += 1

    # Also publish legacy normalization when all submitted events are replays.
    store[board] = {"schema": 2, "rows": rows}
    return 200, {"applied": applied, "replayed": replayed}
