#!/usr/bin/env python3
"""Official single-use solver runner. No grading, network installs, pricing estimates or retry."""
import argparse, concurrent.futures, datetime as dt, hashlib, json, os, re, signal, shutil
import subprocess as sp, tempfile, threading, time
from pathlib import Path

ROOT=Path(__file__).resolve().parent
MODEL='gpt-6.2-astra'
EFFORT='ultra'
WALL=720
CAP={'single':720,'normalize':150,'allocate':150,'report':150,'integrator':270}
EXCLUDED={'.git','__pycache__','.pytest_cache','.agent-final'}
COMMON='''Implement the complete contract in TASK.md and add original regression tests. This is a blind, single-attempt benchmark. Work only on the public files provided. No external resources, prior sessions, hidden test searches, model calls or subagents. All task materials appear verbatim below. This is a text-submission task: do not invoke tools or try to run shell commands. State that test execution is deferred to the external evaluator. Work may be submitted as files written in the working directory OR via your final answer. Prefer the final answer: one JSON object {"files":{"relative/path.py":"complete UTF-8 file text"},"handoff":"short factual summary of changed paths, checks actually run, and unresolved issues"}. No Markdown, private reasoning, credentials, or extra prose. A final-answer file overrides a direct edit at the same path. Do not alter TASK.md, examples or original tests. Do not claim tests ran unless they actually ran.'''
ROLE={'single':'You are the sole participant. Implement, integrate and test all components independently.',
      'integrator':'You are the final participant. You have the merged specialists’ files and their factual handoffs below. Integrate and test the full solution. You may repair any implementation, complete unfinished specialist work and add regression tests.'}
for name in ('normalize','allocate','report'):
    ROLE[name]=f"You are the {name} specialist in one team attempt. Own only holdledger/{name}.py and optional tests/test_regression_{name}.py. Other specialists own the other components. Hand off your actual implementation and any remaining integration issue; do not change another participant's files."

def utc(): return dt.datetime.now(dt.timezone.utc).isoformat(timespec='milliseconds')
def dump(p,v): p.write_text(json.dumps(v,indent=2,sort_keys=True,ensure_ascii=False)+'\n')
def digest(b): return hashlib.sha256(b).hexdigest()
def texttree(d):
    ans={}
    for p in sorted(d.rglob('*')):
        if any(s in EXCLUDED for s in p.relative_to(d).parts):continue
        if p.is_symlink():continue
        if p.is_file() and p.stat().st_size<=1048576:
            try: ans[p.relative_to(d).as_posix()]=p.read_text()
            except (UnicodeError,OSError):continue
    return ans
def put(w,files):
    for k,v in files.items():
        p=w/k
        p.parent.mkdir(parents=True,exist_ok=True);p.write_text(v)
def for_role(role,k):
    if not isinstance(k,str):return False
    if role in ('normalize','allocate','report'):
        return k in (f'holdledger/{role}.py',f'tests/test_regression_{role}.py')
    return bool(re.fullmatch(r'(?:holdledger/(?:[a-zA-Z_][a-zA-Z0-9_]*)|tests/test_regression[a-zA-Z0-9_]*)\.py',k))
def safe_name(k):
    # Unexpected path evidence is useful, but paths themselves may be untrusted.
    return k if isinstance(k,str) and re.fullmatch(r'[a-zA-Z0-9_./-]{1,150}',k) else '[unprintable path]'
def safe_note(x):
    if not isinstance(x,str):return None
    # Only a requested, public, participant-authored factual handoff. Never tool/reasoning streams.
    x=re.sub(r'\b(?:sk-[a-zA-Z0-9_-]{10,}|Bearer\s+\S+|gh[pousr]_\S+)', '[redacted]',x)
    return x[:1000].strip()
def wrapper(w):
    # Bind source in host namespace; all children see only their own /tmp/work.
    return ['bwrap','--ro-bind','/','/','--tmpfs','/workspace','--tmpfs','/tmp','--bind',str(w),'/tmp/work',
            '--dev','/dev','--unshare-pid','--proc','/proc','--chdir','/tmp/work','--']
def parse_answer(txt):
    txt=txt.strip()
    if txt.startswith('```') and txt.endswith('```'):txt='\n'.join(txt.splitlines()[1:-1])
    try:
        v=json.loads(txt)
        if not isinstance(v,dict) or not isinstance(v.get('files'),dict):return {},None,False
        return v['files'],safe_note(v.get('handoff')),True
    except (ValueError,TypeError):return {},None,False
def err_class(txt):
    t=txt.lower()
    pats=[('auth_required',('401','unauthorized','authentication required','not logged in')),('access_denied',('403','forbidden','permission denied','operation not permitted')),('quota_or_rate',('429','rate limit','quota','usage limit')),('unsupported_model_effort',('not supported','unsupported','not available','unknown model','model not found')),('name_resolution',('resolve','dns','name resolution')),('network',('connection','connect error','network','stream disconnected','request failed')),('readonly',('read-only','readonly')),('timeout',('timed out','timeout')),('sandbox',('sandbox','bubblewrap','bwrap')),('missing',('no such file','not found')),('configuration',('config','invalid value','failed to parse')),('warning',('warning',))]
    return next((a for a,b in pats if any(i in t for i in b)), 'other')
def patch(base,files,out):
    # git is used purely to format exact replayable git patches; generated repos are disposable.
    with tempfile.TemporaryDirectory(prefix='lu-format-') as t:
        p=Path(t);put(p,base)
        env={**os.environ,'GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':'/dev/null','GIT_AUTHOR_NAME':'Benchmark','GIT_AUTHOR_EMAIL':'benchmark@localhost','GIT_COMMITTER_NAME':'Benchmark','GIT_COMMITTER_EMAIL':'benchmark@localhost'}
        def g(*args):return sp.check_output(['git','-c','core.autocrlf=false','-c','commit.gpgsign=false',*args],cwd=p,env=env,stderr=sp.PIPE)
        g('init','-q');g('add','-Af');g('commit','-qm','public baseline','--allow-empty')
        put(p,files);g('add','-Af');out.write_bytes(g('diff','--cached','--binary','--no-renames','--no-ext-diff'))
def run_part(role,base,dir_,deadline,handoffs=None):
    dir_.mkdir(parents=True);events=[];errors={};usage=[];usage_missing=False;child=False;turns=0;thread_started=False;reply='';items={};status=None
    tasktext='\n\n'.join('=== '+k+' ===\n'+v for k,v in sorted(base.items()))
    prompt='\n\n'.join([COMMON,ROLE[role],('Incoming handoffs: '+json.dumps(handoffs,sort_keys=True)) if handoffs else '','PUBLIC TASK MATERIALS\n'+tasktext])
    (dir_/'prompt.txt').write_text(prompt);(dir_/'common-prompt.txt').write_text(COMMON)
    process_cmd=['codex','-a','never','exec','--ignore-user-config','--ephemeral','--json','--skip-git-repo-check',
                '--disable','shell_tool','--disable','unified_exec','--disable','multi_agent','--disable','multi_agent_v2','--disable','enable_mcp_apps','-c','web_search="disabled"',
                '-s','workspace-write','-m',MODEL,'-c','model_reasoning_effort="'+EFFORT+'"','-C','/tmp/work','-o','/tmp/work/.agent-final','-']
    with tempfile.TemporaryDirectory(prefix='lu-cell-') as td:
        w=Path(td);put(w,base);t0=time.monotonic();start=utc();timeout=False;rc=None
        def log(typ,**kw):
            events.append(dict(at_s=round(time.monotonic()-t0,6),event=typ,**kw))
        def err(txt):
            c=err_class(txt);errors[c]=errors.get(c,0)+1;return c
        log('participant.start',role=role)
        try:
            # Do not inherit the benchmark path as PWD/OLDPWD in solver prompts.
            env={k:v for k,v in os.environ.items() if k not in ('PWD','OLDPWD','GIT_DIR','GIT_WORK_TREE')}
            env['PWD']='/tmp/work';env['PYTHONDONTWRITEBYTECODE']='1'
            proc=sp.Popen(wrapper(w)+process_cmd,stdin=sp.PIPE,stdout=sp.PIPE,stderr=sp.PIPE,start_new_session=True,env=env)
            def stdout():
                nonlocal reply,child,usage_missing,turns,thread_started
                for raw in proc.stdout:
                    try:
                        v=json.loads(raw); typ=v.get('type','')
                        if typ=='thread.started':thread_started=True;log(typ)
                        elif typ=='turn.started':log(typ)
                        elif typ=='turn.completed':
                            turns+=1;u=v.get('usage')
                            if isinstance(u,dict):
                                use={k:i for k,i in u.items() if k in ('input_tokens','cached_input_tokens','cache_write_input_tokens','output_tokens','reasoning_output_tokens','total_tokens') and isinstance(i,int) and not isinstance(i,bool) and i>=0}
                                if not {'input_tokens','output_tokens'}<=use.keys():usage_missing=True
                                usage.append(use);log(typ,usage=use)
                            else:usage_missing=True;log(typ,usage=None)
                        elif typ in ('error','turn.failed'):
                            log(typ,category=err(str(v.get('message',''))+' '+str(v.get('error',''))))
                        elif typ in ('item.started','item.completed','item.updated'):
                            i=v.get('item',{});kind=i.get('type','unspecified')
                            if kind=='agent_message' and typ=='item.completed':reply=i.get('text','')
                            if kind=='reasoning':continue
                            if 'collab' in kind or kind in ('agent_tool_call','spawn_agent'):child=True
                            kind=kind if kind in ('agent_message','command_execution','file_change','mcp_tool_call','web_search','collab_tool_call','error','todo_list','agent_tool_call','spawn_agent') else 'unclassified'
                            items[typ+'/'+kind]=items.get(typ+'/'+kind,0)+1
                            log(typ,kind=kind)
                    except (ValueError,TypeError,AttributeError):log('unparsed_event')
            def stderr():
                for raw in proc.stderr:err(raw.decode(errors='replace'))
            readers=[threading.Thread(target=stdout,daemon=True),threading.Thread(target=stderr,daemon=True)]
            for th in readers:th.start()
            def send():
                try:proc.stdin.write(prompt.encode());proc.stdin.close()
                except (BrokenPipeError,OSError):pass
            writer=threading.Thread(target=send,daemon=True);writer.start()
            try:rc=proc.wait(timeout=max(.001,min(t0+CAP[role],deadline)-time.monotonic()))
            except sp.TimeoutExpired:
                timeout=True;log('participant.deadline')
                try:os.killpg(proc.pid,signal.SIGKILL)
                except ProcessLookupError:pass
                rc=proc.wait()
            ended=time.monotonic();end=utc()
            for th in readers:th.join(timeout=2)
        except OSError as ex:
            ended=time.monotonic();end=utc();log('runner.error',category=err_class(str(ex)))
        elapsed=ended-t0
        log('participant.end',exit_code=rc,timed_out=timeout)
        f=w/'.agent-final'
        if f.is_file() and not f.is_symlink() and f.stat().st_size<=8*1024*1024:reply=f.read_text(errors='replace')
        answer,notes,parsed=parse_answer(reply) if isinstance(reply,str) else ({},None,False)
        tree=texttree(w);submitted={};rejected=[];unsafe=[]
        for k in set(base)-set(tree):rejected.append({'path':safe_name(k),'reason':'deletion_not_accepted'})
        for k,v in sorted(tree.items()):
            if base.get(k)==v:continue
            if for_role(role,k):submitted[k]=v
            else:rejected.append({'path':safe_name(k),'reason':'outside_role_or_protected'})
        for k,v in answer.items():
            if for_role(role,k) and isinstance(v,str) and len(v.encode('utf8',errors='replace'))<=1048576:
                try:v.encode('utf8');submitted[k]=v
                except UnicodeError:rejected.append({'path':safe_name(k),'reason':'invalid_unicode'})
            else:rejected.append({'path':safe_name(k),'reason':'outside_role_or_invalid_final_file'})
        for p in w.rglob('*'):
            if p.is_symlink():unsafe.append(safe_name(str(p.relative_to(w))))
        submitted={k:v for k,v in sorted(submitted.items()) if base.get(k)!=v}
        met={'role':role,'start_utc':start,'end_utc':end,'active_s':round(elapsed,6),'budget_s':CAP[role],
             'model_requested':MODEL,'effort_requested':EFFORT,'model_served':None,'effort_served':None,'command':process_cmd,
             'exit_code':rc,'timed_out':timeout,'thread_started':thread_started,'turns_completed':turns,
             'observed_child_agent_tool':child,'turn_usage':usage,'usage_complete':bool(rc==0 and turns and not usage_missing and not timeout),
             'cost_usd':None,'stderr_or_error_categories':errors,'cli_item_counts':items,
             'json_file_answer_valid':parsed,'changed_files':list(submitted),'rejected_edits':rejected,'rejected_symlinks':unsafe,
             'handoff':notes or None,'prompt_utf8_bytes':len(prompt.encode()),'prompt_sha256':digest(prompt.encode()),
             'status':('timeout' if timeout else 'infra_or_provider_failure' if rc!=0 and not turns else 'incomplete' if rc!=0 or not turns else 'submitted')}
        dump(dir_/'participant.json',met)
        with (dir_/'events.jsonl').open('w') as out:
            for e in events:out.write(json.dumps(e,sort_keys=True)+'\n')
        patch(base,submitted,dir_/'participant.patch')
        return met,submitted

def run_arm(a,starter,out):
    dest=out/a
    dest.mkdir(parents=True,exist_ok=False)  # one official slot per condition; no overwriting
    created=utc();t0=time.monotonic();deadline=t0+WALL
    base=texttree(starter);part=dest/'participants'
    participants=[];changes={};hlog=[];conflicts=[];bytes_sent=0;merge_s=0;coordinator_start=None
    if a=='single':
        m,ch=run_part('single',base,part/'single',deadline);participants.append(m);changes.update(ch)
    else:
        roles=('normalize','allocate','report')
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(roles)) as ex:
            fut={r:ex.submit(run_part,r,base,part/r,deadline) for r in roles}
            deliveries={r:fut[r].result() for r in roles}
        tm=time.monotonic()
        owners={}
        for r in roles:
            m,ch=deliveries[r];participants.append(m);accepted=[]
            for path,txt in ch.items():
                if path in owners:conflicts.append({'path':path,'winner':owners[path],'rejected':r})
                else:owners[path]=r;changes[path]=txt;accepted.append(path)
            hlog.append({'from':r,'to':'integrator','status':m['status'],'files':accepted,'factual_note':m['handoff']})
        bytes_sent=len(json.dumps(hlog,sort_keys=True).encode());merge_s=time.monotonic()-tm
        coordinator_start=time.monotonic()-t0
        m,ch=run_part('integrator',{**base,**changes},part/'integrator',deadline,hlog)
        m_over=[k for k in ch if k in changes]
        participants.append(m);changes.update(ch)
    tend=time.monotonic();finished=utc()
    put(dest/'submission',{**base,**changes});patch(base,changes,dest/'submission.patch')
    token_keys=('input_tokens','output_tokens','cached_input_tokens','reasoning_output_tokens','total_tokens')
    obs=[u for m in participants for u in m['turn_usage']]
    all_complete=all(m['usage_complete'] for m in participants)
    known={k:sum(u[k] for u in obs if k in u) if any(k in u for u in obs) else None for k in token_keys}
    total={k:known[k] if all_complete and all(k in u for u in obs) else None for k in token_keys}
    if total['total_tokens'] is None and total['input_tokens'] is not None and total['output_tokens'] is not None:total['total_tokens']=total['input_tokens']+total['output_tokens']
    if all(m['status']=='infra_or_provider_failure' for m in participants):status='infra_or_provider_failure'
    elif any(m['timed_out'] for m in participants):status='timed_out_with_sealed_submission'
    elif any(m['status']!='submitted' for m in participants):status='partial_or_failed_with_sealed_submission'
    else:status='submitted'
    met={'arm':a,'status':status,'start_utc':created,'end_utc':finished,'wall_s':round(tend-t0,6),
         'aggregate_active_s':round(sum(m['active_s'] for m in participants),6),'wall_cap_s':WALL,'aggregate_participant_cap_s':720,
         'wall_definition':'from start of arm setup through sealing participant outputs; excludes formatting final arm patch and grading',
         'per_role_status':{m['role']:m['status'] for m in participants},'participant_count':len(participants),
         'peak_allowed_cli_participants':1 if a=='single' else 3,'requested_model':MODEL,'requested_effort':EFFORT,
         'observed_usage_partial_sums':known,'usage_complete':all_complete,'tokens':total,'cost_usd':None,
         'coordination':{'factual_worker_notes':sum(bool(h['factual_note']) for h in hlog),'handoff_records':hlog,
           'serialized_handoff_bytes':bytes_sent,'accepted_specialist_source_bytes':sum(len(v.encode()) for r in ('normalize','allocate','report') for v in deliveries[r][1].values()) if a=='team' else 0,
           'merge_seconds':round(merge_s,6),'integrator_start_offset_s':round(coordinator_start,6) if coordinator_start is not None else None,
           'integrator_active_s':participants[-1]['active_s'] if a=='team' else None,'integrator_changed_worker_files':m_over if a=='team' else [],
           'merge_conflicts':conflicts,'scope_rejections':sum(len(m['rejected_edits'])+len(m['rejected_symlinks']) for m in participants)},
         'child_delegation_observed':any(m['observed_child_agent_tool'] for m in participants),
         'integration_failures':'See separately frozen external integration checks. Scope rejections and merge conflicts are distinct.',
         'patch_sha256':digest((dest/'submission.patch').read_bytes())}
    dump(dest/'arm.json',met)
    print(a,status,'participants',met['participant_count'],'wall_s',met['wall_s'],flush=True)
    return met

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--starter',type=Path,default=ROOT/'starter')
    p.add_argument('--out',type=Path,required=True);p.add_argument('--arm',choices=['single','team','both'],default='both')
    p.add_argument('--check',action='store_true',help='no model calls; validate isolation and frozen starter readability')
    a=p.parse_args();starter=a.starter.resolve();out=a.out.resolve()
    if not (starter/'TASK.md').is_file():p.error('missing public TASK.md')
    if 'grader' in starter.parts or starter==out or starter in out.parents:p.error('proof and starter must be separate')
    if a.check:
        with tempfile.TemporaryDirectory(prefix='lu-check-') as t:
            d=Path(t);(d/'allowed').touch()
            z=sp.run(wrapper(d)+['sh','-ec','test -f /tmp/work/allowed; test -z "$(ls -A /workspace)"; test "$(ls -A /tmp)" = work; touch /tmp/work/writable; codex --version'],check=False,capture_output=True,text=True)
            print(json.dumps({'namespace_preflight':z.returncode==0,'starter_file_count':len(texttree(starter)),'cli_version':z.stdout.strip(),'model_calls':0}))
            return z.returncode
    out.mkdir(parents=True,exist_ok=True)
    for arm in (('single','team') if a.arm=='both' else [a.arm]):
        run_arm(arm,starter,out)
    return 0

if __name__=='__main__':raise SystemExit(main())
