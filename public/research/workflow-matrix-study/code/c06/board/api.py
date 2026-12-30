from .store import commit, rows_for
from .sync import apply, parse_batch, valid_id


def handle(store, method, path, body=None):
    parts = path.split("/") if isinstance(path, str) else []
    if (len(parts) != 4 or parts[:2] != ["", "boards"]
            or parts[3] != "tasks" or not valid_id(parts[2])):
        return 404, {"error": "route"}
    board = parts[2]
    if method == "GET":
        rows = rows_for(store, board)
        tasks = [{"id": tid, "title": row["title"], "rev": row["rev"]}
                 for tid, row in sorted(rows.items()) if not row["deleted"]]
        return 200, {"tasks": tasks}
    if method != "POST":
        return 405, {"error": "method"}

    events = parse_batch(body)
    if events is None:
        return 422, {"error": "invalid"}
    rows = rows_for(store, board)
    result = apply(rows, events)
    if result[0] == 200:
        commit(store, board, rows)
    return result
