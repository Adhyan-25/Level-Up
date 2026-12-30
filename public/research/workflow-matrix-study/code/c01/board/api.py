from .store import rows_for
from .sync import apply, valid_id


def handle(store, method, path, body=None):
    parts = path.split("/") if isinstance(path, str) else []
    if (len(parts) != 4 or parts[:2] != ["", "boards"]
            or not valid_id(parts[2]) or parts[3] != "tasks"):
        return 404, {"error": "route"}
    board = parts[2]
    if method == "POST":
        return apply(store, board, body)
    if method != "GET":
        return 405, {"error": "method"}
    rows = rows_for(store, board)
    return 200, {"tasks": [
        {"id": key, "title": rows[key]["title"], "rev": rows[key]["rev"]}
        for key in sorted(rows) if not rows[key]["deleted"]
    ]}
