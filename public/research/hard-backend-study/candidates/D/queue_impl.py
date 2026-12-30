"""A tenant-scoped SQLite work queue with caller-clock leases."""
from contextlib import closing, contextmanager
import json
import sqlite3
import uuid


def _identifier(value):
    return isinstance(value, str) and 1 <= len(value) <= 64


def _sql_text(value):
    # SQLite's Python adapter cannot bind isolated surrogate code points as TEXT.
    if isinstance(value, str):
        try:
            value.encode("utf-8")
        except UnicodeEncodeError:
            return value.encode("utf-8", "surrogatepass")
    return value


def _integer(value, low, high):
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _json_value(value):
    if isinstance(value, dict):
        return all(isinstance(k, str) and _json_value(v) for k, v in value.items())
    if isinstance(value, list):
        return all(_json_value(v) for v in value)
    return value is None or isinstance(value, (str, int, float))


def _canonical(payload):
    try:
        if isinstance(payload, dict) and _json_value(payload):
            data = json.dumps(payload, sort_keys=True, separators=(",", ":"),
                              ensure_ascii=False, allow_nan=False)
            if len(data.encode("utf-8")) <= 4096:
                return data
    except (ValueError, TypeError, RecursionError):
        pass
    return None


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
        return _sql_text(self.tokens.get(token)) if isinstance(token, str) else None

    def submit(self, token, key, payload):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(key):
            return 400, {}
        data = _canonical(payload)
        if data is None:
            return 400, {}
        key = _sql_text(key)
        with self._write() as db:
            old = db.execute("SELECT job_id, payload FROM jobs WHERE tenant=? AND ikey=?",
                             (tenant, key)).fetchone()
            if old is not None:
                if old["payload"] == data:
                    return 200, {"job_id": old["job_id"]}
                return 409, {}
            job_id = uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id, tenant, ikey, payload) VALUES(?, ?, ?, ?)",
                       (job_id, tenant, key, data))
            return 201, {"job_id": job_id}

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
            db.execute("""UPDATE jobs SET state='leased', attempt=?, worker=?, lease_token=?, expires_ms=?
                          WHERE seq=?""",
                       (attempt, _sql_text(worker), grant, now_ms + lease_ms, job["seq"]))
            return 200, {"job_id": job["job_id"], "lease_token": grant, "attempt": attempt,
                         "payload": json.loads(job["payload"])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(job_id) and _identifier(lease_token) and _integer(now_ms, 0, 10**12)):
            return 400, {}
        with self._write() as db:
            job = db.execute("SELECT * FROM jobs WHERE tenant=? AND job_id=?",
                             (tenant, _sql_text(job_id))).fetchone()
            if job is None:
                return 404, {}
            if (job["state"] != "leased" or job["lease_token"] != lease_token
                    or now_ms >= job["expires_ms"]):
                return 409, {}
            db.execute("UPDATE jobs SET state='done', worker=NULL, lease_token=NULL, expires_ms=NULL WHERE seq=?",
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
                             (tenant, _sql_text(job_id))).fetchone()
            if job is None:
                return 404, {}
            return 200, {"job_id": job["job_id"], "state": job["state"],
                         "attempt": job["attempt"], "payload": json.loads(job["payload"])}
