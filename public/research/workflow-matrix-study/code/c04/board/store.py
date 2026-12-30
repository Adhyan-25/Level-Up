import re

IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,31}")


def rows_for(store, board):
    """Return a detached working copy without upgrading persisted data."""
    source = store.get(board, [])
    if isinstance(source, list):
        return {r["id"]: {"title": r["text"], "rev": 1, "deleted": r["done"]}
                for r in source}
    return {tid: row.copy() for tid, row in source["rows"].items()}
