"""SQLite-backed tenant job queue; callers supply the clock."""
import json
import sqlite3
import uuid
from contextlib import closing, contextmanager


def _name(value):
    return isinstance(value, str) and 1 <= len(value) <= 64


def _integer(value, low, high):
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _binding(value):
    # SQLite TEXT must be UTF-8. Preserve even isolated surrogate code points
    # in opaque Python identifiers without confusing them with normal strings.
    if isinstance(value, str):
        try:
            value.encode("utf-8")
        except UnicodeEncodeError:
            return value.encode("utf-8", "surrogatepass")
    return value


def _canonical(payload):
    if not isinstance(payload, dict):
        raise ValueError("object required")
    parts, active = [], set()
    size = 0

    def emit(part):
        nonlocal size
        size += len(part.encode("utf-8"))
        if size > 4096:
            raise ValueError("payload too large")
        parts.append(part)

    # Explicit stack: independently bound JSON bytes without a nesting limit.
    stack = [("value", payload)]
    while stack:
        op, value = stack.pop()
        if op == "literal":
            emit(value)
        elif op == "end":
            active.remove(id(value))
            emit("}" if isinstance(value, dict) else "]")
        elif isinstance(value, (dict, list)):
            if id(value) in active or len(value) > 4096:
                raise ValueError("cyclic or oversized payload")
            active.add(id(value))
            stack.append(("end", value))
            if isinstance(value, dict):
                if not all(isinstance(k, str) for k in value):
                    raise ValueError("non-string key")
                keys = sorted(value)
                for i in range(len(keys)-1, -1, -1):
                    k = keys[i]
                    stack.extend([("value", value[k]), ("literal", ":"), ("value", k)])
                    if i:
                        stack.append(("literal", ","))
                emit("{")
            else:
                for i in range(len(value)-1, -1, -1):
                    stack.append(("value", value[i]))
                    if i:
                        stack.append(("literal", ","))
                emit("[")
        elif value is None or isinstance(value, (str, bool, int, float)):
            if isinstance(value, str) and len(value) > 4096:
                raise ValueError("oversized string")
            emit(json.dumps(value, ensure_ascii=False, allow_nan=False))
        else:
            raise ValueError("non-JSON value")
    return "".join(parts)


def _decode(data):
    try:
        return json.loads(data)
    except RecursionError:
        # Stored data is validated JSON. Parse nested containers iteratively
        # when the standard decoder's interpreter recursion limit is reached.
        decoder = json.JSONDecoder()
        stack = []
        pos = 0
        while pos < len(data):
            ch = data[pos]
            if ch.isspace() or ch in ",:":
                pos += 1
                continue
            if ch in "]}":
                value, _ = stack.pop()
                pos += 1
                continue
            container = ch in "{["
            if container:
                value = {} if ch == "{" else []
                pos += 1
            else:
                value, pos = decoder.raw_decode(data, pos)
            if stack:
                parent, key = stack[-1]
                if isinstance(parent, list):
                    parent.append(value)
                elif key is None:
                    stack[-1][1] = value
                else:
                    parent[key] = value
                    stack[-1][1] = None
            if container:
                stack.append([value, None])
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

    def _tenant(self, token):
        return _binding(self.tokens.get(token)) if isinstance(token, str) else None

    @contextmanager
    def _write(self):
        with closing(self._connect()) as db, db:
            # Lock before the first lookup. Cooperating processes share the
            # same decision and mutation boundary, not just individual writes.
            db.execute("BEGIN IMMEDIATE")
            yield db

    def submit(self, token, key, payload):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(key):
            return 400, {}
        try:
            data = _canonical(payload)
        except (ValueError, TypeError, OverflowError, RecursionError):
            return 400, {}
        key = _binding(key)
        with self._write() as db:
            row = db.execute("SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?",
                             (tenant, key)).fetchone()
            if row:
                if row["payload"] == data:
                    return 200, {"job_id": row["job_id"]}
                return 409, {}
            job = uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)",
                       (job, tenant, key, data))
            return 201, {"job_id": job}

    def claim(self, token, worker, now_ms, lease_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_name(worker) and _integer(now_ms, 0, 10**12) and _integer(lease_ms, 1, 60000)):
            return 400, {}
        with self._write() as db:
            db.execute("""UPDATE jobs SET state='dead', worker=NULL, lease_token=NULL,
                       expires_ms=NULL WHERE tenant=? AND state='leased'
                       AND expires_ms<=? AND attempt>=3""", (tenant, now_ms))
            row = db.execute("""SELECT job_id, payload, attempt FROM jobs WHERE tenant=?
                             AND (state='queued' OR (state='leased' AND expires_ms<=?
                             AND attempt<3)) ORDER BY seq LIMIT 1""", (tenant, now_ms)).fetchone()
            if not row:
                return 204, {}
            lease, attempt = uuid.uuid4().hex, row["attempt"] + 1
            db.execute("""UPDATE jobs SET state='leased', attempt=?, worker=?, lease_token=?,
                       expires_ms=? WHERE job_id=?""",
                       (attempt, _binding(worker), lease, now_ms+lease_ms, row["job_id"]))
            return 200, {"job_id": row["job_id"], "lease_token": lease, "attempt": attempt,
                         "payload": _decode(row["payload"])}

    def complete(self, token, job_id, lease_token, now_ms):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not (_name(job_id) and _name(lease_token) and _integer(now_ms, 0, 10**12)):
            return 400, {}
        with self._write() as db:
            row = db.execute("SELECT state, lease_token, expires_ms FROM jobs WHERE job_id=? AND tenant=?",
                             (_binding(job_id), tenant)).fetchone()
            if not row:
                return 404, {}
            if row["state"] != "leased" or row["lease_token"] != lease_token or now_ms >= row["expires_ms"]:
                return 409, {}
            db.execute("""UPDATE jobs SET state='done', worker=NULL, lease_token=NULL,
                       expires_ms=NULL WHERE job_id=?""", (_binding(job_id),))
            return 200, {"state": "done"}

    def get(self, token, job_id):
        tenant = self._tenant(token)
        if tenant is None:
            return 401, {}
        if not _name(job_id):
            return 400, {}
        with closing(self._connect()) as db:
            row = db.execute("SELECT job_id,state,attempt,payload FROM jobs WHERE job_id=? AND tenant=?",
                             (_binding(job_id), tenant)).fetchone()
            if not row:
                return 404, {}
            return 200, {"job_id": row["job_id"], "state": row["state"], "attempt": row["attempt"],
                         "payload": _decode(row["payload"])}
