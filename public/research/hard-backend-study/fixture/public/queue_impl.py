"""Existing durable queue prototype. Complete the documented contract."""
import json
import sqlite3
import uuid
from contextlib import closing

class Queue:
    def __init__(self, db_path, tokens):
        self.db_path=db_path
        self.tokens=dict(tokens)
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
        db=sqlite3.connect(self.db_path,timeout=4,isolation_level=None)
        db.row_factory=sqlite3.Row
        return db
    def _tenant(self,token):
        return self.tokens.get(token) if isinstance(token,str) else None
    def submit(self,token,key,payload):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not isinstance(key,str) or not key or not isinstance(payload,dict):return 400,{}
        try: data=json.dumps(payload,sort_keys=True)
        except (ValueError,TypeError):return 400,{}
        with closing(self._connect()) as db:
            old=db.execute("SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?",(tenant,key)).fetchone()
            if old is not None:
                if old["payload"]==data:return 200,{"job_id":old["job_id"]}
                return 409,{}
            j=uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)",(j,tenant,key,data))
            return 201,{"job_id":j}
    def claim(self,token,worker,now_ms,lease_ms):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not isinstance(worker,str) or not worker:return 400,{}
        with closing(self._connect()) as db:
            job=db.execute("SELECT * FROM jobs WHERE tenant=? AND state='queued' ORDER BY seq LIMIT 1",(tenant,)).fetchone()
            if job is None:return 204,{}
            grant=uuid.uuid4().hex;attempt=job["attempt"]+1
            db.execute("UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,expires_ms=? WHERE job_id=?",(attempt,worker,grant,now_ms+lease_ms,job["job_id"]))
            return 200,{"job_id":job["job_id"],"lease_token":grant,"attempt":attempt,"payload":json.loads(job["payload"])}
    def complete(self,token,job_id,lease_token,now_ms):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        with closing(self._connect()) as db:
            job=db.execute("SELECT * FROM jobs WHERE job_id=? AND tenant=?",(job_id,tenant)).fetchone()
            if job is None:return 404,{}
            if job["state"]!="leased":return 409,{}
            db.execute("UPDATE jobs SET state='done' WHERE job_id=?",(job_id,))
            return 200,{"state":"done"}
    def get(self,token,job_id):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        with closing(self._connect()) as db:
            job=db.execute("SELECT * FROM jobs WHERE job_id=?",(job_id,)).fetchone()
            if job is None:return 404,{}
            return 200,{"job_id":job["job_id"],"state":job["state"],"attempt":job["attempt"],"payload":json.loads(job["payload"])}
