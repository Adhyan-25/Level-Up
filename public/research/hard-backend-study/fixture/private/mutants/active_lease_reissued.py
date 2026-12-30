"""Independent reference implementation. Never send to a candidate."""
import json, math, sqlite3, uuid
from contextlib import closing, contextmanager

def text_ok(v):return isinstance(v,str) and 1<=len(v)<=64
def time_ok(v):return type(v) is int and 0<=v<=10**12
def lease_ok(v):return type(v) is int and 1<=v<=60000
def json_ok(v):
    if v is None or type(v) in (bool,int,str):return True
    if type(v) is float:return math.isfinite(v)
    if type(v) is list:return all(json_ok(x) for x in v)
    if type(v) is dict:return all(type(k) is str and json_ok(x) for k,x in v.items())
    return False
def canonical(v):
    if type(v) is not dict or not json_ok(v):raise ValueError("payload")
    data=json.dumps(v,sort_keys=True,separators=(",",":"),ensure_ascii=False,allow_nan=False)
    if len(data.encode("utf-8"))>4096:raise ValueError("payload size")
    return data

class Queue:
    def __init__(self,db_path,tokens):
        self.db_path=db_path;self.tokens=dict(tokens)
        with closing(self._connect()) as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS jobs (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT,
                    job_id TEXT UNIQUE NOT NULL,
                    tenant TEXT NOT NULL, ikey TEXT NOT NULL, payload TEXT NOT NULL,
                    state TEXT NOT NULL DEFAULT 'queued', attempt INTEGER NOT NULL DEFAULT 0,
                    worker TEXT, lease_token TEXT, expires_ms INTEGER,
                    UNIQUE(tenant,ikey)
                )
            """)
    def _connect(self):
        db=sqlite3.connect(self.db_path,timeout=4,isolation_level=None)
        db.row_factory=sqlite3.Row;return db
    @contextmanager
    def _tx(self):
        with closing(self._connect()) as db:
            db.execute("BEGIN IMMEDIATE")
            try:yield db
            except BaseException:db.rollback();raise
            else:db.commit()
    def _tenant(self,token):return self.tokens.get(token) if type(token) is str else None
    def submit(self,token,key,payload):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not text_ok(key):return 400,{}
        try:data=canonical(payload)
        except (ValueError,TypeError,OverflowError,RecursionError,UnicodeError):return 400,{}
        with self._tx() as db:
            old=db.execute("SELECT job_id,payload FROM jobs WHERE tenant=? AND ikey=?",(tenant,key)).fetchone()
            if old is not None:
                if old["payload"]==data:return 200,{"job_id":old["job_id"]}
                return 409,{}
            job_id=uuid.uuid4().hex
            db.execute("INSERT INTO jobs(job_id,tenant,ikey,payload) VALUES(?,?,?,?)",(job_id,tenant,key,data))
            return 201,{"job_id":job_id}
    def claim(self,token,worker,now_ms,lease_ms):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not text_ok(worker) or not time_ok(now_ms) or not lease_ok(lease_ms):return 400,{}
        with self._tx() as db:
            db.execute("UPDATE jobs SET state='dead',worker=NULL,lease_token=NULL,expires_ms=NULL WHERE tenant=? AND state='leased' AND expires_ms<=? AND attempt>=3",(tenant,now_ms))
            job=db.execute("SELECT * FROM jobs WHERE tenant=? AND attempt<3 AND (state='queued' OR (state='leased' AND expires_ms>=?)) ORDER BY seq LIMIT 1",(tenant,now_ms)).fetchone()
            if job is None:return 204,{}
            grant=uuid.uuid4().hex;attempt=job["attempt"]+1
            db.execute("UPDATE jobs SET state='leased',attempt=?,worker=?,lease_token=?,expires_ms=? WHERE job_id=?",(attempt,worker,grant,now_ms+lease_ms,job["job_id"]))
            return 200,{"job_id":job["job_id"],"lease_token":grant,"attempt":attempt,"payload":json.loads(job["payload"])}
    def complete(self,token,job_id,lease_token,now_ms):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not text_ok(job_id) or not text_ok(lease_token) or not time_ok(now_ms):return 400,{}
        with self._tx() as db:
            job=db.execute("SELECT * FROM jobs WHERE job_id=? AND tenant=?",(job_id,tenant)).fetchone()
            if job is None:return 404,{}
            if job["state"]!="leased" or job["lease_token"]!=lease_token or now_ms>=job["expires_ms"]:return 409,{}
            db.execute("UPDATE jobs SET state='done',worker=NULL,lease_token=NULL,expires_ms=NULL WHERE job_id=?",(job_id,))
            return 200,{"state":"done"}
    def get(self,token,job_id):
        tenant=self._tenant(token)
        if tenant is None:return 401,{}
        if not text_ok(job_id):return 400,{}
        with closing(self._connect()) as db:
            job=db.execute("SELECT * FROM jobs WHERE job_id=? AND tenant=?",(job_id,tenant)).fetchone()
            if job is None:return 404,{}
            return 200,{"job_id":job["job_id"],"state":job["state"],"attempt":job["attempt"],"payload":json.loads(job["payload"])}
