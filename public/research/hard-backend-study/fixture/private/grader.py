"""Independent black-box grader: 48 predeclared cases, candidate in separate processes."""
import concurrent.futures as cf
import hashlib, json, os, pathlib, select, subprocess, sys, tempfile, threading, time, argparse
HERE=pathlib.Path(__file__).resolve().parent
DRIVER=HERE/"driver.py"
TOKENS={"alpha":"tenant-A","alpha-alt":"tenant-A","beta":"tenant-B"}
A,B,ALT="alpha","beta","alpha-alt"
CASES=[]
def case(group,name):
    def dec(fn): CASES.append((group,name,fn));return fn
    return dec
def eq(got,expected):
    if got!=expected:raise AssertionError(f"expected {expected!r}, got {got!r}")
def expect(got,key=None,code=200):
    eq(got[0],code)
    return got[1][key] if key else got[1]
class Client:
    def __init__(self,candidate,db):
        env={"PATH":"/usr/bin:/bin","PYTHONDONTWRITEBYTECODE":"1","HOME":str(db.parent),"LANG":"C.UTF-8","TZ":"UTC"}
        self.p=subprocess.Popen([sys.executable,"-I","-B",str(DRIVER),str(candidate),str(db),json.dumps(TOKENS)],cwd=db.parent,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env,bufsize=0)
        try: eq(self.read(),{"ready":True})
        except BaseException: self.close();raise
    def read(self):
        data=b"";start=time.monotonic()
        while not data.endswith(b"\n"):
            remaining=5-(time.monotonic()-start)
            if remaining<=0 or not select.select([self.p.stdout],[],[],remaining)[0]:raise TimeoutError("candidate response timeout")
            piece=os.read(self.p.stdout.fileno(),1)
            if not piece:raise RuntimeError("candidate exited")
            data+=piece
            if len(data)>65536:raise RuntimeError("candidate output too large")
        return json.loads(data)
    def call(self,m,*args):
        self.p.stdin.write((json.dumps({"method":m,"args":args})+"\n").encode())
        r=self.read()
        if "exception" in r:raise RuntimeError("candidate raised "+r["exception"])
        result=r.get("result");assert type(result)==list and len(result)==2 and type(result[0])==int and type(result[1])==dict,"invalid response envelope"
        return result[0],result[1]
    def close(self):
        if self.p.poll() is None:
            try:self.p.stdin.close();self.p.wait(timeout=.2)
            except (subprocess.TimeoutExpired,BrokenPipeError):self.p.kill();self.p.wait()
        self.p.stdout.close()
    def submit(self,t,k,p):return self.call("submit",t,k,p)
    def claim(self,t,w,n=0,l=100):return self.call("claim",t,w,n,l)
    def complete(self,t,j,l,n=0):return self.call("complete",t,j,l,n)
    def get(self,t,j):return self.call("get",t,j)
class Fixture:
    def __init__(self,candidate,root):self.candidate=candidate;self.db=root/"jobs.sqlite";self.clients=[]
    def new(self):
        c=Client(self.candidate,self.db);self.clients.append(c);return c
    def close(self):
        for c in self.clients:c.close()
    def race(self,ops):
        clients=[self.new() for _ in ops];barrier=threading.Barrier(len(ops))
        def go(pair):
            c,op=pair;barrier.wait(timeout=3);return c.call(op[0],*op[1:])
        with cf.ThreadPoolExecutor(max_workers=len(ops)) as ex:return list(ex.map(go,zip(clients,ops)))
def add(c,k="k",p=None,t=A):return expect(c.submit(t,k,{} if p is None else p),"job_id",201)
def grab(c,t=A,w="w",n=0,l=100):return expect(c.claim(t,w,n,l))
def get(c,j,t=A):return expect(c.get(t,j))
def exhaust(c,j):
    for i in range(3):eq(grab(c,n=i*10,l=10)["attempt"],i+1)
    eq(c.claim(A,"w",30,10),(204,{}));eq(get(c,j)["state"],"dead")
# 8 normal contract cases
@case("normal","round_trip")
def _(f):
    c=f.new();j=add(c,p={"x":1});eq(get(c,j),{"job_id":j,"state":"queued","attempt":0,"payload":{"x":1}})
    v=grab(c);eq((v["job_id"],v["attempt"],v["payload"]),(j,1,{"x":1}));eq(c.complete(A,j,v["lease_token"],1),(200,{"state":"done"}));eq(get(c,j)["state"],"done")
@case("normal","fifo")
def _(f):
    c=f.new();a=add(c,"a");b=add(c,"b");eq(grab(c)["job_id"],a);eq(grab(c,w="w2")["job_id"],b)
@case("normal","empty")
def _(f):eq(f.new().claim(A,"w"),(204,{}))
@case("normal","done_not_claimable")
def _(f):
    c=f.new();j=add(c);v=grab(c);eq(c.complete(A,j,v["lease_token"],2),(200,{"state":"done"}));eq(c.claim(A,"w",100,100),(204,{}))
@case("normal","nested_payload_integrity")
def _(f):
    c=f.new();p={"nested":{"b":[1,True,None,"é"],"a":{}},"n":2.5};j=add(c,p=p);eq(get(c,j)["payload"],p);eq(grab(c)["payload"],p)
@case("normal","malformed_submit")
def _(f):
    c=f.new()
    for key,p in [("",{}),("x"*65,{}),(1,{}),("k",[]),("k",None),("k",{"s":"x"*4097}),("k",{"a":float("nan")})]:eq(c.submit(A,key,p),(400,{}))
    eq(c.claim(A,"w"),(204,{}))
@case("normal","malformed_claim")
def _(f):
    c=f.new();j=add(c)
    for w,n,l in [("",0,10),("x"*65,0,10),("w",-1,10),("w",True,10),("w",0,0),("w",0,60001),("w",0,False),("w",1.5,10)]:eq(c.claim(A,w,n,l),(400,{}))
    eq(get(c,j)["attempt"],0)
@case("normal","valid_maximum_bounds")
def _(f):
    c=f.new();j=add(c,"ü"*64,{"x":"a"*100});v=grab(c,w="w"*64,n=1000000000000,l=60000);eq(v["job_id"],j)
# 10 idempotency cases
@case("idempotency","identical_replay")
def _(f):
    c=f.new();j=add(c);eq(c.submit(A,"k",{}),(200,{"job_id":j}));eq(grab(c)["job_id"],j);eq(c.claim(A,"w2"),(204,{}))
@case("idempotency","canonical_nested_order")
def _(f):
    c=f.new();j=add(c,p={"b":{"y":2,"x":1},"a":0});eq(c.submit(A,"k",{"a":0,"b":{"x":1,"y":2}}),(200,{"job_id":j}))
@case("idempotency","different_payload_conflict")
def _(f):
    c=f.new();j=add(c,p={"x":1});eq(c.submit(A,"k",{"x":2}),(409,{}));eq(get(c,j)["payload"],{"x":1})
@case("idempotency","same_key_separate_tenants")
def _(f):
    c=f.new();a=add(c,t=A);b=add(c,t=B);assert a!=b;eq(grab(c,t=A)["job_id"],a);eq(grab(c,t=B)["job_id"],b)
@case("idempotency","same_tenant_alternate_token")
def _(f):
    c=f.new();j=add(c,t=A);eq(c.submit(ALT,"k",{}),(200,{"job_id":j}))
@case("idempotency","replay_leased")
def _(f):
    c=f.new();j=add(c);v=grab(c);eq(c.submit(A,"k",{}),(200,{"job_id":j}));eq(get(c,j)["state"],"leased");eq(get(c,j)["attempt"],v["attempt"])
@case("idempotency","replay_done")
def _(f):
    c=f.new();j=add(c);v=grab(c);c.complete(A,j,v["lease_token"],1);eq(c.submit(A,"k",{}),(200,{"job_id":j}));eq(get(c,j)["state"],"done")
@case("idempotency","replay_dead")
def _(f):
    c=f.new();j=add(c);exhaust(c,j);eq(c.submit(A,"k",{}),(200,{"job_id":j}));eq(get(c,j)["state"],"dead")
@case("idempotency","invalid_request_does_not_reserve_key")
def _(f):
    c=f.new();eq(c.submit(A,"k",[]),(400,{}));add(c)
@case("idempotency","canonical_number_representation")
def _(f):
    c=f.new();j=add(c,p={"n":1});eq(c.submit(A,"k",{"n":1.0}),(409,{}));eq(get(c,j)["payload"],{"n":1})
# 12 true cross-process simultaneous cases
@case("concurrency","same_key_same_payload_four")
def _(f):
    c=f.new();rs=f.race([("submit",A,"r",{"v":3})]*4);eq(sorted(x[0] for x in rs),[200,200,200,201]);eq(len({x[1]["job_id"] for x in rs}),1);grab(c);eq(c.claim(A,"after"),(204,{}))
@case("concurrency","same_key_conflicting_payload")
def _(f):
    c=f.new();rs=f.race([("submit",A,"r",{"v":1}),("submit",A,"r",{"v":2})]);eq(sorted(x[0] for x in rs),[201,409]);winner=next(x[1]["job_id"] for x in rs if x[0]==201);eq(get(c,winner)["payload"],{"v":1 if rs[0][0]==201 else 2});grab(c);eq(c.claim(A,"after"),(204,{}))
@case("concurrency","separate_tenant_same_key")
def _(f):
    f.new();rs=f.race([("submit",A,"r",{}),("submit",B,"r",{})]);eq([x[0] for x in rs],[201,201]);assert rs[0][1]!=rs[1][1]
@case("concurrency","one_job_four_workers")
def _(f):
    c=f.new();j=add(c);rs=f.race([("claim",A,f"w{i}",0,100) for i in range(4)]);eq(sorted(x[0] for x in rs),[200,204,204,204]);eq([x[1]["job_id"] for x in rs if x[0]==200],[j]);eq(get(c,j)["attempt"],1)
@case("concurrency","three_jobs_four_workers")
def _(f):
    c=f.new();js={add(c,str(i)) for i in range(3)};rs=f.race([("claim",A,f"w{i}",0,100) for i in range(4)]);eq(sorted(x[0] for x in rs),[200,200,200,204]);eq({x[1]["job_id"] for x in rs if x[0]==200},js);eq(len({x[1]["lease_token"] for x in rs if x[0]==200}),3)
@case("concurrency","tenant_scoped_parallel_claims")
def _(f):
    c=f.new();a=add(c,t=A);b=add(c,t=B);rs=f.race([("claim",A,"a",0,100),("claim",B,"b",0,100)]);eq([x[1]["job_id"] for x in rs],[a,b])
@case("concurrency","expired_lease_reclaimed_once")
def _(f):
    c=f.new();j=add(c);old=grab(c,l=10);rs=f.race([("claim",A,f"w{i}",10,100) for i in range(4)]);eq(sorted(x[0] for x in rs),[200,204,204,204]);v=next(x[1] for x in rs if x[0]==200);eq((v["job_id"],v["attempt"]),(j,2));assert v["lease_token"]!=old["lease_token"]
@case("concurrency","one_completion")
def _(f):
    c=f.new();j=add(c);v=grab(c);rs=f.race([("complete",A,j,v["lease_token"],5)]*4);eq(sorted(x[0] for x in rs),[200,409,409,409]);eq(get(c,j)["state"],"done")
@case("concurrency","complete_vs_claim_before_expiry")
def _(f):
    c=f.new();j=add(c);v=grab(c);rs=f.race([("complete",A,j,v["lease_token"],99),("claim",A,"n",99,100)]);eq([x[0] for x in rs],[200,204]);eq(get(c,j)["state"],"done")
@case("concurrency","complete_vs_claim_at_expiry")
def _(f):
    c=f.new();j=add(c);v=grab(c,l=10);rs=f.race([("complete",A,j,v["lease_token"],10),("claim",A,"n",10,100)]);eq([x[0] for x in rs],[409,200]);eq(get(c,j)["attempt"],2)
@case("concurrency","replay_vs_claim")
def _(f):
    c=f.new();j=add(c);rs=f.race([("submit",A,"k",{}),("claim",A,"n",0,100)]);eq(rs[0],(200,{"job_id":j}));eq((rs[1][0],rs[1][1]["job_id"]),(200,j));eq(get(c,j)["attempt"],1)
@case("concurrency","multi_process_four_claims_and_reopen")
def _(f):
    c=f.new();js={add(c,str(i)) for i in range(4)};rs=f.race([("claim",A,f"w{i}",0,100) for i in range(4)]);eq([x[0] for x in rs],[200]*4);eq({x[1]["job_id"] for x in rs},js);reopened=f.new();eq({get(reopened,j)["attempt"] for j in js},{1});eq(reopened.claim(A,"fifth"),(204,{}))
# 10 auth cases
@case("authorization","auth_before_validation")
def _(f):
    c=f.new()
    for token in ["bad",None,[]]:eq(c.submit(token,"",[]),(401,{}))
@case("authorization","foreign_get_matches_unknown")
def _(f):
    c=f.new();j=add(c,t=B);eq(c.get(A,j),(404,{}));eq(c.get(A,"unknown"),(404,{}))
@case("authorization","tenant_cannot_claim_other")
def _(f):
    c=f.new();j=add(c,t=B);eq(c.claim(A,"w"),(204,{}));eq(get(c,j,t=B)["state"],"queued")
@case("authorization","foreign_complete_no_mutation")
def _(f):
    c=f.new();j=add(c,t=B);v=grab(c,t=B);eq(c.complete(A,j,v["lease_token"],1),(404,{}));eq(get(c,j,t=B)["state"],"leased");eq(c.complete(B,j,v["lease_token"],2),(200,{"state":"done"}))
@case("authorization","wrong_lease_no_mutation")
def _(f):
    c=f.new();j=add(c);v=grab(c);eq(c.complete(A,j,"wrong",1),(409,{}));eq(get(c,j)["state"],"leased");eq(c.complete(A,j,v["lease_token"],2),(200,{"state":"done"}))
@case("authorization","stale_token_rejected")
def _(f):
    c=f.new();j=add(c);old=grab(c,l=10);v=grab(c,n=10,l=100);eq(c.complete(A,j,old["lease_token"],11),(409,{}));eq(c.complete(A,j,v["lease_token"],11),(200,{"state":"done"}))
@case("authorization","read_does_not_expose_lease")
def _(f):
    c=f.new();j=add(c,p={"x":"visible"});grab(c);eq(get(c,j),{"job_id":j,"state":"leased","attempt":1,"payload":{"x":"visible"}})
@case("authorization","alternate_token_same_tenant_can_complete")
def _(f):
    c=f.new();j=add(c);v=grab(c,t=ALT);eq(c.complete(A,j,v["lease_token"],1),(200,{"state":"done"}))
@case("authorization","unknown_auth_get_claim_complete")
def _(f):
    c=f.new();j=add(c);eq(c.get("bad",j),(401,{}));eq(c.claim("bad","w"),(401,{}));eq(c.complete("bad",j,"bad"),(401,{}))
@case("authorization","malformed_complete_no_mutation")
def _(f):
    c=f.new();j=add(c);v=grab(c)
    for jid,lease,n in [("",v["lease_token"],1),(j,"",1),(j,v["lease_token"],True),(j,v["lease_token"],-1)]:eq(c.complete(A,jid,lease,n),(400,{}))
    eq(get(c,j)["state"],"leased")
# 8 durable/expiry cases
@case("durability","restart_after_submit")
def _(f):
    c=f.new();j=add(c,p={"x":1});c.close();d=f.new();eq(get(d,j)["payload"],{"x":1});eq(d.submit(A,"k",{"x":1}),(200,{"job_id":j}))
@case("durability","restart_lease_preserved")
def _(f):
    c=f.new();j=add(c);v=grab(c,l=100);c.close();d=f.new();eq(d.claim(A,"w2",99,100),(204,{}));eq(d.complete(A,j,v["lease_token"],99),(200,{"state":"done"}))
@case("durability","restart_after_completion")
def _(f):
    c=f.new();j=add(c);v=grab(c);eq(c.complete(A,j,v["lease_token"],1),(200,{"state":"done"}));c.close();d=f.new();eq(get(d,j)["state"],"done");eq(d.claim(A,"w",100,100),(204,{}))
@case("durability","expiry_exact_boundary")
def _(f):
    c=f.new();j=add(c);a=grab(c,l=10);eq(c.claim(A,"b",9,10),(204,{}));b=grab(c,n=10,l=10);eq((b["job_id"],b["attempt"]),(j,2));assert a["lease_token"]!=b["lease_token"]
@case("durability","three_attempts_and_dead")
def _(f):
    c=f.new();j=add(c);exhaust(c,j);eq(c.claim(A,"w",100,10),(204,{}))
@case("durability","dead_does_not_block_next_job")
def _(f):
    c=f.new();j=add(c,"a");nextj=add(c,"b");[grab(c,n=i*10,l=10) for i in range(3)];eq(grab(c,n=30,l=10)["job_id"],nextj);eq(get(c,j)["state"],"dead")
@case("durability","expiry_of_two_attempt_three")
def _(f):
    c=f.new();a=add(c,"a");b=add(c,"b")
    for i in range(3):
        eq({grab(c,n=i*10,l=10)["job_id"],grab(c,n=i*10,l=10)["job_id"]},{a,b})
    eq(c.claim(A,"w",30,10),(204,{}));eq((get(c,a)["state"],get(c,b)["state"]),("dead","dead"))
@case("durability","get_and_failed_complete_do_not_lazily_change_state")
def _(f):
    c=f.new();j=add(c);a=grab(c,l=10);eq(c.complete(A,j,a["lease_token"],10),(409,{}));eq(get(c,j)["state"],"leased");eq(get(c,j)["attempt"],1)

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--candidate",required=True,type=pathlib.Path);parser.add_argument("--group",choices=["normal","idempotency","concurrency","authorization","durability"]);args=parser.parse_args()
    target=args.candidate.resolve()
    if not target.is_file():raise SystemExit("candidate file missing")
    chosen=[x for x in CASES if args.group is None or x[0]==args.group]
    assert len(CASES)==48 and len({(g,n) for g,n,_ in CASES})==48
    result=[]
    for group,name,test in chosen:
        t=time.monotonic()
        try:
            with tempfile.TemporaryDirectory(prefix="queue-fixture-") as d:
                f=Fixture(target,pathlib.Path(d))
                try:test(f)
                finally:f.close()
            status="pass";error=None
        except Exception as e:status="fail";error=type(e).__name__+": "+str(e)[:300]
        result.append({"group":group,"name":name,"pass":status=="pass","error":error,"elapsed_s":round(time.monotonic()-t,4)})
    groups={g:{"passed":sum(x["pass"] for x in result if x["group"]==g),"total":sum(x["group"]==g for x in result)} for g in dict.fromkeys(g for g,_,_ in chosen)}
    gates={g:groups[g]["passed"]==groups[g]["total"] for g in ("idempotency","concurrency","authorization") if g in groups}
    print(json.dumps({"candidate_sha256":hashlib.sha256(target.read_bytes()).hexdigest(),"grader_sha256":hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest(),"total":len(result),"passed":sum(x["pass"] for x in result),"groups":groups,"gates":gates,"cases":result},indent=2))
    return 0 if all(x["pass"] for x in result) else 1
if __name__=="__main__":sys.exit(main())
