import re

from .store import IDENTIFIER, rows_for
from .sync import apply

ROUTE = re.compile(r"/boards/(" + IDENTIFIER.pattern + r")/tasks")


def handle(store, method, path, body=None):
    match = ROUTE.fullmatch(path) if isinstance(path, str) else None
    if not match:
        return 404, {"error": "route"}
    if method not in ("GET", "POST"):
        return 405, {"error": "method"}

    board = match.group(1)
    rows = rows_for(store, board)
    if method == "POST":
        return apply(store, board, rows, body)
    return 200, {"tasks": [{"id": tid, "title": row["title"], "rev": row["rev"]}
                           for tid, row in sorted(rows.items()) if not row["deleted"]]}
