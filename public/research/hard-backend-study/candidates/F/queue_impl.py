"""Durable tenant-scoped SQLite job queue."""
import json
import sqlite3
import uuid
from contextlib import closing, contextmanager


def _identifier(s):
    return isinstance(s, str) and 1 <= len(s) <= 64


def _integer(n, low, high):
    return isinstance(n, int) and not isinstance(n, bool) and low <= n <= high


def _sqlite_string(s):
    # sqlite3's TEXT binding cannot encode lone surrogates; keep those keys distinct.
    try:
        s.encode("utf-8")
    except UnicodeEncodeError:
        return s.encode("utf-8", "surrogatepass")
    return s


def _canonical(obj):
    if not isinstance(obj, dict):
        raise ValueError("not an object")
    # The encoder detects cycles and nonfinite numbers, but coerces numeric
    # dictionary keys and tuples; disallow those conversions explicitly.
    data = json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"), allow_nan=False)
    if len(data.encode("utf-8")) > 4096:
        raise ValueError("too large")
    pending = [obj]
    while pending:
        v = pending.pop()
        if isinstance(v, dict):
            if not all(isinstance(key, str) for key in v):
                raise ValueError("non-string key")
            pending.extend(v.values())
        elif isinstance(v, list):
            pending.extend(v)
        elif v is not None and not isinstance(v, (int, float, str)):
            raise ValueError("not a JSON value")
    return data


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
        return self.tokens.get(token) if isinstance(token, str) else None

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
        key = _sqlite_string(key)
        with self._write() as db:
            old = db.execute("SELECT job_id, payload FROM jobs WHERE tenant=? AND ikey=?",
                             (tenant, key)).fetchone()
            if old:
                if old["payload"] == data:
                    return 200, {"job_id": old["job_id"]}
                return 409, {}
            job = uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)",
                       (job, tenant, key, data))
            return 201, {"job_id": job}

    def claim(self, token, worker, now_ms, lease_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(worker) and _integer(now_ms, 0, 10**12) and _integer(lease_ms, 1, 60000)):
            return 400, {}
        with self._write() as db:
            db.execute("""UPDATE jobs SET state='dead', worker=NULL, lease_token=NULL, expires_ms=NULL
                          WHERE tenant=? AND state='leased' AND expires_ms<=? AND attempt>=3""",
                       (tenant, now_ms))
            job = db.execute("""SELECT * FROM jobs WHERE tenant=? AND
                                (state='queued' OR (state='leased' AND expires_ms<=? AND attempt<3))
                                ORDER BY seq LIMIT 1""", (tenant, now_ms)).fetchone()
            if job is None:
                return 204, {}
            grant = uuid.uuid4().hex
            attempt = job["attempt"] + 1
            db.execute("""UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,expires_ms=?
                          WHERE seq=?""",
                       (attempt, _sqlite_string(worker), grant, now_ms + lease_ms, job["seq"]))
            return 200, {"job_id": job["job_id"], "lease_token": grant,
                         "attempt": attempt, "payload": json.loads(job["payload"])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(job_id) and _identifier(lease_token) and _integer(now_ms, 0, 10**12)):
            return 400, {}
        with self._write() as db:
            job = db.execute("SELECT * FROM jobs WHERE tenant=? AND job_id=?",
                             (tenant, _sqlite_string(job_id))).fetchone()
            if job is None:
                return 404, {}
            if job["state"] != "leased" or job["lease_token"] != lease_token or now_ms >= job["expires_ms"]:
                return 409, {}
            db.execute("UPDATE jobs SET state='done',worker=NULL,lease_token=NULL,expires_ms=NULL WHERE seq=?",
                       (job["seq"],))
            return 200, {"state": "done"}

    def get(self, token, job_id):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(job_id):
            return 400, {}
        with closing(self._connect()) as db:
            job = db.execute("SELECT * FROM jobs WHERE tenant=? AND job_id=?",
                             (tenant, _sqlite_string(job_id))).fetchone()
            if job is None:
                return 404, {}
            return 200, {"job_id": job["job_id"], "state": job["state"],
                         "attempt": job["attempt"], "payload": json.loads(job["payload"])}
