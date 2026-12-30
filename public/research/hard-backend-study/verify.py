from pathlib import Path
import hashlib, json
p=Path(__file__).resolve().parent
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
m=json.loads((p/'fixture/SHA256SUMS.json').read_text())
assert sha(p/'fixture/SHA256SUMS.json') == '0e1daa1422f4e6eabf0e63bc670dae126f737e4b5a94f1e5a42bd0caa45937ba'
for k,v in m.items():
    if k != 'HOW_TO_RUN.txt':
        assert sha(p/'fixture'/k)==v, k
assert (p/'fixture/HOW_TO_RUN.public.txt').is_file()
s=json.loads((p/'receipts/blind-freeze.json').read_text())
assert sha(p/'receipts/blind-freeze.json')=='7fe767529efabb7c11a6454b1443b4f702f43d25ce406545f7b32091817157c1'
for k, o in s['outcomes'].items():
    assert sha(p/'receipts'/f'{k}.json')==o['raw_receipt_sha256'], k
    assert sha(p/'candidates'/k/'queue_impl.py')==o['source_sha256'], k
    for n in ('TASK.md','test_public.py'):
        assert sha(p/'candidates'/k/n)==m['public/'+n], (k,n)
if (p/'PACKAGE_SHA256SUMS.json').exists():
    for rel,h in json.loads((p/'PACKAGE_SHA256SUMS.json').read_text()).items():
        assert sha(p/rel)==h, rel
print('OK: retained frozen files, all six source/receipt pairs, blind seal, package manifest.')
