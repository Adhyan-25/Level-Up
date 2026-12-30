from .store import rows_for, valid_id
from .sync import apply


def handle(store, method, path, body=None):
    parts = path.split('/') if isinstance(path, str) else []
    if (len(parts) != 4 or parts[:2] != ['', 'boards'] or
            parts[3] != 'tasks' or not valid_id(parts[2])):
        return 404, {'error': 'route'}

    board = parts[2]
    if method == 'POST':
        return apply(store, board, body)
    if method == 'GET':
        rows = rows_for(store, board)
        tasks = [
            {'id': key, 'title': row['title'], 'rev': row['rev']}
            for key, row in sorted(rows.items()) if not row['deleted']
        ]
        return 200, {'tasks': tasks}
    return 405, {'error': 'method'}
