"""Verify the frozen task, both submissions, response samples and public replay."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1] / 'dist/research/nightshift'
study = json.loads((root / 'results.json').read_bytes())
replay = json.loads((root / 'timing.json').read_bytes())
assert len(study['checks']) == len({c['name'] for c in study['checks']}) == 14
assert all(len(c['passed']) == 2 and all(type(v) is bool for v in c['passed']) for c in study['checks'])
assert replay['cases'] == 256 and replay['warmupPasses'] == 2 and replay['timedPasses'] == 7
assert [r['arm'] for r in replay['results']] == ['plain', 'coach']
for row in replay['results']:
    arm = row['arm']
    samples = sorted(row['samplesUs'])
    assert len(samples) == 1792 and samples[0] > 0
    assert (samples[895] + samples[896]) / 2 == row['medianUs']
    assert samples[1702] == row['p95Us']
    failed = row['failedIndices']
    assert len(failed) == len(set(failed)) == 256 - row['passed']
    assert all(0 <= i < 256 for i in failed)
    assert row['sha256'] == study['hashes'][arm + '/engine.js']
    assert (root / arm / 'lineup.js').read_bytes() == (root / 'lineup.js').read_bytes()
    for view in ['', '-phone', '-clash']:
        assert (root / f'{arm}{view}.webp').read_bytes()[8:12] == b'WEBP'

with ZipFile(root / 'replay.zip') as archive:
    assert sorted(archive.namelist()) == sorted([*study['hashes'], 'results.json'])
    assert archive.read('results.json') == (root / 'results.json').read_bytes()
    for name, digest in study['hashes'].items():
        content = archive.read(name)
        assert hashlib.sha256(content).hexdigest() == digest, name
        if not name.startswith('setup/'):
            assert content == (root / name).read_bytes(), name
print('NIGHTSHIFT submissions, samples and replay verified')
