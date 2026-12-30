def rows_for(store, board):
    """A private V2 snapshot. Rows contain only scalar values."""
    source = store.get(board, [])
    if isinstance(source, list):
        return {r["id"]: {"title": r["text"], "rev": 1, "deleted": r["done"]}
                for r in source}
    return {tid: row.copy() for tid, row in source["rows"].items()}
