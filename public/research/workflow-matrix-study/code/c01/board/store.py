def rows_for(store, board):
    """Return a detached view of either supported storage representation."""
    source = store.get(board, [])
    if isinstance(source, list):
        return {
            row["id"]: {"title": row["text"], "rev": 1, "deleted": row["done"]}
            for row in source
        }
    return {key: row.copy() for key, row in source["rows"].items()}
