"""Durable tenant-scoped queue, using one SQLite transaction per mutation."""
import json
import sqlite3
import uuid
from contextlib import closing, contextmanager


def _identifier(s):
    return isinstance(s, str) and 1 <= len(s) <= 64


def _binding(s):
    # sqlite3 TEXT rejects lone surrogates. Keep these opaque identifiers
    # distinct without ever trying to interpret their contents.
    if isinstance(s, str):
        try:
            s.encode("utf-8")
        except UnicodeEncodeError:
            return s.encode("utf-8", "surrogatepass")
    return s


def _integer(n, low, high):
    return isinstance(n, int) and not isinstance(n, bool) and low <= n <= high


def _canonical(payload):
    """Iterative encoder: the byte budget, not Python's call stack, bounds depth."""
    if not isinstance(payload, dict):
        raise ValueError("object required")
    tokens = []
    length = 0
    pending = [(False, payload)]
    while pending:
        literal, value = pending.pop()
        if literal:
            part = value
        elif isinstance(value, (dict, list)):
            if len(value) > 2048:
                raise ValueError("too many members")
            if isinstance(value, dict):
                if not all(isinstance(k, str) for k in value):
                    raise ValueError("non-string key")
                pending.append((True, "}"))
                for idx, k in reversed(list(enumerate(sorted(value)))):
                    pending.extend(((False, value[k]), (True, ":"), (False, k)))
                    if idx:
                        pending.append((True, ","))
                part = "{"
            else:
                pending.append((True, "]"))
                for idx in range(len(value)-1, -1, -1):
                    pending.append((False, value[idx]))
                    if idx:
                        pending.append((True, ","))
                part = "["
        elif value is None or isinstance(value, (str, int, float)):
            if isinstance(value, str) and len(value) > 4096:
                raise ValueError("oversize string")
            part = json.dumps(value, ensure_ascii=False, allow_nan=False)
        else:
            raise ValueError("non-JSON value")
        length += len(part.encode("utf-8"))
        if length + len(pending) > 4096:
            raise ValueError("oversize object")
        tokens.append(part)
    return "".join(tokens)


def _payload(data):
    try:
        return json.loads(data)
    except RecursionError:
        # Only needed for deeply nested, but still <=4096-byte, canonical JSON.
        # Read scalar tokens with the standard decoder; maintain containers here.
        stack = []
        root = None
        decoder = json.JSONDecoder()
        pos = 0
        while pos < len(data):
            c = data[pos]
            if c in "}]":
                stack.pop()
                pos += 1
                continue
            if c == ",":
                pos += 1
                continue
            if c in "{[":
                item = {} if c == "{" else []
                pos += 1
            else:
                item, pos = decoder.raw_decode(data, pos)
                if pos < len(data) and data[pos] == ":":
                    stack[-1][1] = item
                    pos += 1
                    continue
            if not stack:
                root = item
            else:
                parent, key = stack[-1]
                if isinstance(parent, list):
                    parent.append(item)
                else:
                    parent[key] = item
            if c in "{[":
                stack.append([item, None])
        return root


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
        return _binding(self.tokens.get(token)) if isinstance(token, str) else None

    def submit(self, token, key, payload):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(key):
            return 400, {}
        try:
            data = _canonical(payload)
        except (TypeError, ValueError, OverflowError):
            return 400, {}
        key = _binding(key)
        with self._write() as db:
            old = db.execute("SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?",
                             (tenant, key)).fetchone()
            if old is not None:
                if old["payload"] == data:
                    return 200, {"job_id": old["job_id"]}
                return 409, {}
            job_id = uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)",
                       (job_id, tenant, key, data))
            return 201, {"job_id": job_id}

    def claim(self, token, worker, now_ms, lease_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(worker) and _integer(now_ms, 0, 10**12)
                and _integer(lease_ms, 1, 60000)):
            return 400, {}
        with self._write() as db:
            db.execute("""UPDATE jobs SET state='dead',worker=NULL,lease_token=NULL,
                       expires_ms=NULL WHERE tenant=? AND state='leased'
                       AND expires_ms<=? AND attempt>=3""", (tenant, now_ms))
            job = db.execute("""SELECT seq,job_id,payload,attempt FROM jobs WHERE tenant=?
                             AND (state='queued' OR
                             (state='leased' AND expires_ms<=? AND attempt<3))
                             ORDER BY seq LIMIT 1""", (tenant, now_ms)).fetchone()
            if job is None:
                return 204, {}
            grant = uuid.uuid4().hex
            attempt = job["attempt"] + 1
            db.execute("""UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,
                       expires_ms=? WHERE seq=?""",
                       (attempt, _binding(worker), grant, now_ms + lease_ms, job["seq"]))
            return 200, {"job_id": job["job_id"], "lease_token": grant,
                         "attempt": attempt, "payload": _payload(job["payload"])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_identifier(job_id) and _identifier(lease_token) and _integer(now_ms, 0, 10**12)):
            return 400, {}
        args = (tenant, _binding(job_id))
        with self._write() as db:
            updated = db.execute("""UPDATE jobs SET state='done',worker=NULL,lease_token=NULL,
                                 expires_ms=NULL WHERE tenant=? AND job_id=? AND state='leased'
                                 AND lease_token=? AND expires_ms>?""",
                                 (*args, _binding(lease_token), now_ms))
            if updated.rowcount:
                return 200, {"state": "done"}
            own = db.execute("SELECT 1 FROM jobs WHERE tenant=? AND job_id=?", args).fetchone()
            return (409 if own else 404), {}

    def get(self, token, job_id):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _identifier(job_id):
            return 400, {}
        with closing(self._connect()) as db:
            job = db.execute("""SELECT job_id,payload,state,attempt FROM jobs
                             WHERE tenant=? AND job_id=?""", (tenant, _binding(job_id))).fetchone()
        if job is None:
            return 404, {}
        return 200, {"job_id": job["job_id"], "state": job["state"],
                     "attempt": job["attempt"], "payload": _payload(job["payload"])}
