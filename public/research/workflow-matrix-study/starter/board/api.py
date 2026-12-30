from .store import rows_for
from .sync import apply

def handle(store, method, path, body=None):
    parts = path.strip("/").split("/")
    if len(parts) != 3 or parts[0] != "boards" or parts[2] != "tasks":
        return 404, {"error":"route"}
    board = parts[1]
    rows = rows_for(store, board)
    if method == "GET":
        return 200, {"tasks":[{"id":i,"title":v["title"],"rev":v["rev"]} for i,v in rows.items() if not v["deleted"]]}
    if method == "POST":
        return apply(store, board, rows, body or {})
    return 405, {"error":"method"}
