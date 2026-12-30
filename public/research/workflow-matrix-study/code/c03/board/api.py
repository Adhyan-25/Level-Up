import re

from .identifiers import ID_PATTERN
from .store import rows_for
from .sync import apply


ROUTE = re.compile(rf"/boards/({ID_PATTERN})/tasks")


def handle(store, method, path, body=None):
    match = ROUTE.fullmatch(path) if isinstance(path, str) else None
    if not match:
        return 404, {"error": "route"}
    board = match.group(1)
    if method == "GET":
        rows = rows_for(store, board)
        return 200, {"tasks": [
            {"id": tid, "title": rows[tid]["title"], "rev": rows[tid]["rev"]}
            for tid in sorted(rows) if not rows[tid]["deleted"]
        ]}
    if method == "POST":
        return apply(store, board, body)
    return 405, {"error": "method"}
