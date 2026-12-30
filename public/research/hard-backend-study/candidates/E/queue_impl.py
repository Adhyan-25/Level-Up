"""SQLite-backed job queue. Every mutating operation is one writer transaction."""
from contextlib import closing, contextmanager
import json
import sqlite3
import uuid


def _name(value):
    return isinstance(value, str) and 0 < len(value) <= 64


def _integer(value, low, high):
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _sql_text(value):
    # sqlite3's TEXT adapter rejects lone surrogates; opaque names need not be UTF-8.
    try:
        value.encode('utf-8')
    except UnicodeEncodeError:
        return value.encode('utf-8', 'surrogatepass')
    return value


def _payload(value):
    """Emit canonical JSON iteratively, bounding even cyclic/deep inputs by byte budget."""
    if not isinstance(value, dict):
        raise ValueError('object required')
    pending = [(False, value)]
    output = bytearray()
    while pending:
        literal, item = pending.pop()
        if literal:
            output.extend(item)
        elif isinstance(item, (dict, list)):
            if len(item) > 2048:
                raise ValueError('too large')
            ops = []
            if isinstance(item, dict):
                output.extend(b'{')
                if not all(isinstance(k, str) for k in item):
                    raise ValueError('non-string key')
                for i, key in enumerate(sorted(item)):
                    if i:
                        ops.append((True, b','))
                    ops.extend(((False, key), (True, b':'), (False, item[key])))
                ops.append((True, b'}'))
            else:
                output.extend(b'[')
                for i, val in enumerate(item):
                    if i:
                        ops.append((True, b','))
                    ops.append((False, val))
                ops.append((True, b']'))
            pending.extend(reversed(ops))
        elif item is None or isinstance(item, (str, bool, int, float)):
            if isinstance(item, str) and len(item) > 4096:
                raise ValueError('too large')
            output.extend(json.dumps(item, ensure_ascii=False, allow_nan=False).encode('utf-8'))
        else:
            raise ValueError('not JSON')
        if len(output) + len(pending) > 4096:
            raise ValueError('too large')
    return output.decode('utf-8')


def _read_payload(data):
    try:
        return json.loads(data)
    except RecursionError:
        # The 4096-byte budget can fit more levels than the interpreter recursion limit.
        # Only previously validated canonical JSON reaches this branch.
        decoder, frames, pos = json.JSONDecoder(), [], 0
        while pos < len(data):
            ch = data[pos]
            if ch in ']}':
                value, _ = frames.pop()
                if not frames:
                    return value
                pos += 1
                continue
            if ch in ',:':
                pos += 1
                continue
            container = ch in '{['
            if container:
                value = {} if ch == '{' else []
                pos += 1
            else:
                value, pos = decoder.raw_decode(data, pos)
            if frames:
                parent, key = frames[-1]
                if isinstance(parent, list):
                    parent.append(value)
                elif key is None:
                    frames[-1][1] = value
                else:
                    parent[key] = value
                    frames[-1][1] = None
            if container:
                frames.append([value, None])


class Queue:
    def __init__(self, db_path, tokens):
        self.db_path = db_path
        self.tokens = {token: (_sql_text(t) if isinstance(t, str) else
                      ('tenant:' + repr(t)).encode('ascii', 'backslashreplace'))
                      for token, t in tokens.items()}
        with closing(self._connect()) as db:
            db.execute('''CREATE TABLE IF NOT EXISTS jobs (
                seq INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT UNIQUE NOT NULL,
                tenant TEXT NOT NULL, ikey TEXT NOT NULL, payload TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'queued', attempt INTEGER NOT NULL DEFAULT 0,
                worker TEXT, lease_token TEXT, expires_ms INTEGER, UNIQUE(tenant, ikey))''')

    def _connect(self):
        db = sqlite3.connect(self.db_path, timeout=30, isolation_level=None)
        db.row_factory = sqlite3.Row
        return db

    @contextmanager
    def _write(self):
        with closing(self._connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            yield db

    def _tenant(self, token):
        return self.tokens.get(token) if isinstance(token, str) else None

    def submit(self, token, key, payload):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(key):
            return 400, {}
        try:
            data = _payload(payload)
        except (ValueError, TypeError, OverflowError, RecursionError):
            return 400, {}
        key = _sql_text(key)
        with self._write() as db:
            old = db.execute('SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?',
                             (tenant, key)).fetchone()
            if old is not None:
                return (200, {'job_id': old['job_id']}) if old['payload'] == data else (409, {})
            while True:
                job = uuid.uuid4().hex
                if db.execute('''INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)
                                 ON CONFLICT(job_id) DO NOTHING''', (job, tenant, key, data)).rowcount:
                    return 201, {'job_id': job}

    def claim(self, token, worker, now_ms, lease_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(worker) or not _integer(now_ms, 0, 10**12) or not _integer(lease_ms, 1, 60000):
            return 400, {}
        with self._write() as db:
            db.execute('''UPDATE jobs SET state='dead',worker=NULL,lease_token=NULL,expires_ms=NULL
                          WHERE tenant=? AND state='leased' AND expires_ms<=? AND attempt>=3''',
                       (tenant, now_ms))
            row = db.execute('''SELECT seq,job_id,attempt,payload FROM jobs WHERE tenant=? AND
                                (state='queued' OR (state='leased' AND expires_ms<=? AND attempt<3))
                                ORDER BY seq LIMIT 1''', (tenant, now_ms)).fetchone()
            if row is None:
                return 204, {}
            grant, attempt = uuid.uuid4().hex, row['attempt'] + 1
            db.execute('''UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,expires_ms=?
                          WHERE seq=?''', (attempt, _sql_text(worker), grant, now_ms+lease_ms, row['seq']))
            return 200, {'job_id': row['job_id'], 'lease_token': grant, 'attempt': attempt,
                         'payload': _read_payload(row['payload'])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(job_id) or not _name(lease_token) or not _integer(now_ms, 0, 10**12):
            return 400, {}
        identity = (tenant, _sql_text(job_id))
        with self._write() as db:
            changed = db.execute('''UPDATE jobs SET state='done',worker=NULL,lease_token=NULL,expires_ms=NULL
                                    WHERE tenant=? AND job_id=? AND state='leased' AND lease_token=? AND expires_ms>?''',
                                 (*identity, _sql_text(lease_token), now_ms)).rowcount
            if changed:
                return 200, {'state': 'done'}
            own = db.execute('SELECT 1 FROM jobs WHERE tenant=? AND job_id=?', identity).fetchone()
            return (409 if own else 404), {}

    def get(self, token, job_id):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(job_id):
            return 400, {}
        with closing(self._connect()) as db:
            row = db.execute('SELECT job_id,state,attempt,payload FROM jobs WHERE tenant=? AND job_id=?',
                             (tenant, _sql_text(job_id))).fetchone()
            if row is None:
                return 404, {}
            return 200, {**dict(row), 'payload': _read_payload(row['payload'])}
