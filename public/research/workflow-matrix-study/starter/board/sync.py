def apply(store, board, rows, body):
    count = 0
    for change in body.get("changes", []):
        tid = change["id"]
        if change["op"] == "delete":
            rows.pop(tid, None)
        else:
            rows[tid] = {"title":change["title"], "rev":change["rev"], "deleted":False}
        count += 1
    store[board] = {"schema":2, "rows":rows}
    return 200, {"applied":count, "replayed":0}
