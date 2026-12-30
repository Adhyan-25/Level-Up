"""Durable tenant-scoped queue. Callers provide the clock."""
import json
import sqlite3
import uuid
from contextlib import closing, contextmanager


def _identifier(value):
    return isinstance(value, str) and 0 < len(value) <= 64


def _integer(value, low, high):
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _canonical(payload):
    if not isinstance(payload, dict):
        raise ValueError("object required")
    # The standard encoder rejects cycles and nonfinite numbers but otherwise
    # coerces tuples and non-string keys, which the contract does not permit.
    data = json.dumps(payload, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
    if len(data.encode('utf-8')) > 4096:
        raise ValueError("oversized payload")
    pending = [payload]
    while pending:
        value = pending.pop()
        if isinstance(value, dict):
            if not all(isinstance(k, str) for k in value):
                raise ValueError("non-string key")
            pending.extend(value.values())
        elif isinstance(value, list):
            pending.extend(value)
        elif value is not None and not isinstance(value, (bool, int, float, str)):
            raise ValueError("non-JSON value")
    return data


def _db_text(value):
    # sqlite3 cannot bind lone surrogates as TEXT. Keep such opaque
    # identifiers comparable without ever confusing them with ordinary text.
    if isinstance(value, str):
        try:
            value.encode("utf-8")
        except UnicodeEncodeError:
            return value.encode("utf-8", "surrogatepass")
    return value


class Queue:
    def __init__(self, db_path, tokens):
        self.db_path = db_path
        self.tokens = dict(tokens)
        with closing(self._connect()) as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS jobs (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT,
                    job_id TEXT UNIQUE NOT NULL,
                    tenant TEXT NOT NULL, ikey TEXT NOT NULL, payload TEXT NOT NULL,
                    state TEXT NOT NULL DEFAULT 'queued', attempt INTEGER NOT NULL DEFAULT 0,
                    worker TEXT, lease_token TEXT, expires_ms INTEGER,
                    UNIQUE (tenant, ikey)
                )
            """)

    def _connect(self):
        db = sqlite3.connect(self.db_path, timeout=30, isolation_level=None)
        db.row_factory = sqlite3.Row
        return db

    @contextmanager
    def _write(self):
        with closing(self._connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            yield db

    def _tenant(self, token):
        return _db_text(self.tokens.get(token)) if isinstance(token, str) else None

    def submit(self, token, key, payload):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(key):
            return 400, {}
        try:
            data = _canonical(payload)
        except (ValueError, TypeError, RecursionError, OverflowError):
            return 400, {}
        key = _db_text(key)
        with self._write() as db:
            old = db.execute("SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?", (tenant, key)).fetchone()
            if old is not None:
                if old['payload'] == data:
                    return 200, {'job_id': old['job_id']}
                return 409, {}
            job = uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)", (job, tenant, key, data))
            return 201, {'job_id': job}

    def claim(self, token, worker, now_ms, lease_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(worker) and _integer(now_ms, 0, 10**12) and _integer(lease_ms, 1, 60000)):
            return 400, {}
        with self._write() as db:
            db.execute("""UPDATE jobs SET state='dead', worker=NULL, lease_token=NULL, expires_ms=NULL
                        WHERE tenant=? AND state='leased' AND expires_ms<=? AND attempt>=3""", (tenant, now_ms))
            job = db.execute("""SELECT seq,job_id,payload,attempt FROM jobs WHERE tenant=?
                              AND (state='queued' OR (state='leased' AND expires_ms<=? AND attempt<3))
                              ORDER BY seq LIMIT 1""", (tenant, now_ms)).fetchone()
            if job is None:
                return 204, {}
            grant = uuid.uuid4().hex
            attempt = job['attempt'] + 1
            db.execute("""UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,expires_ms=?
                        WHERE seq=?""", (attempt, _db_text(worker), grant, now_ms+lease_ms, job['seq']))
            return 200, {'job_id': job['job_id'], 'lease_token': grant, 'attempt': attempt,
                         'payload': json.loads(job['payload'])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(job_id) and _identifier(lease_token) and _integer(now_ms, 0, 10**12)):
            return 400, {}
        with self._write() as db:
            target = (_db_text(job_id), tenant)
            job = db.execute("SELECT state,lease_token,expires_ms FROM jobs WHERE job_id=? AND tenant=?", target).fetchone()
            if job is None:
                return 404, {}
            if job['state'] != 'leased' or job['lease_token'] != lease_token or now_ms >= job['expires_ms']:
                return 409, {}
            db.execute("""UPDATE jobs SET state='done', worker=NULL, lease_token=NULL, expires_ms=NULL
                        WHERE job_id=? AND tenant=?""", target)
            return 200, {'state': 'done'}

    def get(self, token, job_id):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(job_id):
            return 400, {}
        with closing(self._connect()) as db:
            job = db.execute("""SELECT job_id,state,attempt,payload FROM jobs WHERE job_id=? AND tenant=?""",
                             (_db_text(job_id), tenant)).fetchone()
            if job is None:
                return 404, {}
            return 200, {'job_id': job['job_id'], 'state': job['state'], 'attempt': job['attempt'],
                         'payload': json.loads(job['payload'])}
