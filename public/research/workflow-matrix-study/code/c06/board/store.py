def rows_for(store, board):
    """Translate persisted rows into detached, mutable working state."""
    source = store.get(board, [])
    if isinstance(source, list):
        return {
            row["id"]: {"title": row["text"], "rev": 1, "deleted": row["done"]}
            for row in source
        }
    # V2 row fields are scalar; copy both the row map and each record.
    return {tid: row.copy() for tid, row in source["rows"].items()}


def commit(store, board, rows):
    store[board] = {"schema": 2, "rows": rows}
