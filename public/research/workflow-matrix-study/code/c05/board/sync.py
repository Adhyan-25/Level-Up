from .store import rows_for, valid_id


def _validate(body):
    """Return normalized events, or None for an invalid batch."""
    if not isinstance(body, dict) or body.keys() != {'changes'}:
        return None
    events = body['changes']
    if not isinstance(events, list) or not 1 <= len(events) <= 20:
        return None

    normalized = []
    for event in events:
        if not isinstance(event, dict):
            return None
        op = event.get('op')
        if op == 'put':
            if event.keys() != {'id', 'rev', 'op', 'title'}:
                return None
            if not isinstance(event['title'], str):
                return None
            title = event['title'].strip()
            if not 1 <= len(title) <= 80:
                return None
        elif op == 'delete':
            if event.keys() != {'id', 'rev', 'op'}:
                return None
            title = None
        else:
            return None
        key, rev = event['id'], event['rev']
        if not valid_id(key) or type(rev) is not int or rev < 1:
            return None
        normalized.append((key, rev, title))
    return normalized


def apply(store, board, body):
    events = _validate(body)
    if events is None:
        return 422, {'error': 'invalid'}

    rows = rows_for(store, board)
    applied = replayed = 0
    for key, rev, title in events:
        row = rows.get(key)
        current = row['rev'] if row is not None else 0
        deleting = title is None
        if rev == current and row['deleted'] == deleting and (deleting or row['title'] == title):
            replayed += 1
            continue
        if rev != current + 1 or (row is None and deleting):
            return 409, {'error': 'conflict', 'id': key, 'current': current}
        rows[key] = {'title': row['title'] if deleting else title, 'rev': rev, 'deleted': deleting}
        applied += 1

    store[board] = {'schema': 2, 'rows': rows}
    return 200, {'applied': applied, 'replayed': replayed}
