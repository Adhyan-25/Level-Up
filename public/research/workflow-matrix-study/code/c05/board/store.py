import re

_ID = re.compile(r'[A-Za-z][A-Za-z0-9_-]{0,31}')


def valid_id(value):
    return isinstance(value, str) and _ID.fullmatch(value) is not None


def rows_for(store, board):
    """Return detached, canonical rows; neither reads nor migration commit here."""
    value = store.get(board, [])
    if isinstance(value, list):
        return {
            row['id']: {'title': row['text'], 'rev': 1, 'deleted': row['done']}
            for row in value
        }
    # All fields inside a persisted row are immutable JSON scalars.
    return {key: row.copy() for key, row in value['rows'].items()}
