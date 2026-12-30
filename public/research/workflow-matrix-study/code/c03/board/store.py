def rows_for(store, board):
    """Return an independent working snapshot, translating legacy rows on read."""
    source = store.get(board, [])
    if isinstance(source, list):
        return {
            item["id"]: {"title": item["text"], "rev": 1, "deleted": item["done"]}
            for item in source
        }
    return {tid: row.copy() for tid, row in source["rows"].items()}


def commit(store, board, rows):
    store[board] = {"schema": 2, "rows": rows}
