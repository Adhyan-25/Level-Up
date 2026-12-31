"""Independent grader control: a tiny temporary oracle + four known regression tests.

Never used to produce case goldens. This does not count as a solver run. Literal
expected outputs in cases.json and this independently implemented state machine
must agree. Controls should yield 25/25 and all four boundary mutants killed.
"""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re
import tempfile
from grade import grade, verify


def normalize(rows):
    out, bad = [], []
    for i, raw in enumerate(rows):
        reason = 'schema'
        if isinstance(raw, dict) and type(raw.get('v')) is int and raw['v'] in [1,2]:
            keys = ('tenant id sku ref op at qty ttl' if raw['v']==1 else 'org event item ticket action when units seconds').split()
            t, eid, sku, ref, op, stamp, q, ttl = [raw.get(k) for k in keys]
            if not all(isinstance(s,str) and s.strip() for s in (t,eid,sku,ref)):
                reason = 'identity'
            elif not isinstance(op,str) or op not in (('hold','commit','release') if raw['v']==1 else ('reserve','capture','cancel')):
                reason = 'op'
            else:
                try:
                    if not isinstance(stamp,str) or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])',stamp):
                        raise ValueError()
                    at = int(datetime.fromisoformat(stamp.replace('Z','+00:00')).timestamp())
                except ValueError:
                    reason='time'
                else:
                    op = dict(reserve='hold',capture='commit',cancel='release').get(op,op)
                    if op=='hold' and any(type(n) is not int or n<=0 for n in [q,ttl]):
                        reason='quantity'
                    else:
                        out.append(dict(tenant=t.strip(),id=eid.strip(),ref=ref.strip(),sku=sku.strip(),op=op,at=at,row=i,qty=q if op=='hold' else 0,ttl=ttl if op=='hold' else 0))
                        continue
        bad.append(dict(row=i,reason=reason))
    return sorted(out,key=lambda e:(e['at'],e['row'])),bad


def allocate(opening,events):
    capacity={(x['tenant'],x['sku']): x['units'] for x in opening}
    live,sales,ids,out={},{k:0 for k in capacity},set(),[]
    def held(k):
        return sum(q for k2,(_,q) in live.items() if k2[:2]==k)
    for e in events:
        live={k:v for k,v in live.items() if v[0]>e['at']}
        bin=(e['tenant'],e['sku']); hold=(*bin,e['ref']); event=(e['tenant'],e['id'])
        if event in ids: st='duplicate'
        elif bin not in capacity: st='unknown_sku'
        elif e['op']=='hold':
            if hold in live: st='ref_busy'
            elif e['qty']>capacity[bin]-sales[bin]-held(bin): st='no_stock'
            else:
                live[hold]=(e['at']+e['ttl'],e['qty']); st='held'
        elif hold not in live: st='missing_hold'
        else:
            _,q=live.pop(hold)
            if e['op']=='commit': sales[bin]+=q; st='sold'
            else: st='released'
        out.append(dict(row=e['row'],tenant=e['tenant'],id=e['id'],status=st))
        ids.add(event)
    return out,[dict(tenant=t,sku=s,free=capacity[t,s]-sales[t,s]-held((t,s)),held=held((t,s)),sold=sales[t,s]) for t,s in sorted(capacity)]


def summarize(outcomes,balances):
    ts=[]
    for t in sorted({v['tenant'] for v in [*outcomes,*balances]}):
        st=[o['status'] for o in outcomes if o['tenant']==t]
        ac=sum(s in ['sold','released','held'] for s in st); dup=st.count('duplicate')
        ts.append(dict(tenant=t,accepted=ac,rejected=len(st)-ac-dup,duplicates=dup,sold_units=sum(b['sold'] for b in balances if b['tenant']==t)))
    return dict(tenants=ts,low_stock=[{k:b[k] for k in ('tenant','sku','free')} for b in sorted(balances,key=lambda b:(b['free'],b['tenant'],b['sku'])) if b['free']<=2])


def reconcile(payload):
    from holdledger.normalize import normalize
    from holdledger.allocate import allocate
    from holdledger.report import summarize
    e,err=normalize(payload['rows']); o,b=allocate(payload['opening'],e)
    return dict(errors=err,outcomes=o,balances=b,summary=summarize(o,b))


TEST = """
import unittest
from holdledger.normalize import normalize
from holdledger.allocate import allocate
from holdledger.report import summarize
from holdledger.pipeline import reconcile

class Controls(unittest.TestCase):
    def row(self,n,op='hold'):
        return dict(v=1,id=n,tenant='t',sku='s',ref='r',op=op,at='2024-01-01T00:00:00Z',qty=3,ttl=3)
    def test_tie(self):
        self.assertEqual([x['row'] for x in normalize([self.row('x'),self.row('x')])[0]],[0,1])
    def test_boundary(self):
        ev=normalize([self.row('x'),self.row('z','commit')])[0]; ev[1]['at']+=3
        self.assertEqual(allocate([dict(tenant='t',sku='s',units=3)],ev)[0][1]['status'],'missing_hold')
    def test_units(self):
        self.assertEqual(summarize([], [dict(tenant='t',sku='s',free=0,held=0,sold=4)])['tenants'][0]['sold_units'],4)
    def test_relay(self):
        self.assertEqual(len(reconcile({'rows':[self.row('x'),self.row('x')],'opening':[]})['outcomes']),2)
"""

def main():
    import inspect
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--starter',type=Path,required=True)
    p.add_argument('--output',type=Path)
    args=p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);pkg=root/'holdledger';pkg.mkdir();tests=root/'tests';tests.mkdir()
        (pkg/'__init__.py').write_text('')
        for name,f,head in [('normalize',normalize,'import re\nfrom datetime import datetime\n'),('allocate',allocate,''),('report',summarize,''),('pipeline',reconcile,'')]:
            (pkg/(name+'.py')).write_text(head+inspect.getsource(f))
        (pkg/'__main__.py').write_text('import json,sys\nfrom .pipeline import reconcile\nprint(json.dumps(reconcile(json.load(sys.stdin))))')
        (tests/'test_regression_controls.py').write_text(TEST)
        frozen=verify();positive=grade(root,frozen);negative=grade(args.starter,frozen)
        data={'positive':positive['groups'],'baseline':negative['groups'],'positive_failures':[r for r in positive['checks'] if not r['passed']],'baseline_pass_ids':[r['id'] for r in negative['checks'] if r['passed']],'grader_manifest_sha256':frozen}
        result=json.dumps(data,indent=2,sort_keys=True)+'\n'
        if args.output:args.output.write_text(result)
        print(result,end='')
        if data['positive_failures'] or data['baseline_pass_ids']:raise SystemExit(1)


if __name__=='__main__':main()
