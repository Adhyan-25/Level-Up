def rows_for(store, board):
    source = store.get(board, [])
    if isinstance(source, list):
        return {r["id"]: {"title": r["text"], "rev": 1, "deleted": False} for r in source}
    return source["rows"]
