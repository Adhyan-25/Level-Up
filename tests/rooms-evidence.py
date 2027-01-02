"""Keep the published room identities, check results and source archive in sync."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1] / 'dist/research/rooms'
study = json.loads((root / 'results.json').read_bytes())
assert study['prompt'] == (root / 'prompt.txt').read_text('utf8').strip()
assert study['requested_model'] == 'gpt-6.3-astra' and study['effort'] == 'ultra'
assert study['attempts_per_arm'] == 1
assert set(study['runs']) == {'plain', 'coach'}
for arm, run in study['runs'].items():
    assert len(run['checks']) == len({k for k, _ in run['checks']}) == 12
    assert all(type(passed) is bool for _, passed in run['checks'])
    assert sum(passed for _, passed in run['checks']) == run['passed']
    for suffix in ['', '-phone', '-walk', '-desk']:
        key = arm + suffix + '.webp'
        raw = (root / key).read_bytes()
        assert raw[8:12] == b'WEBP' and sha256(raw).hexdigest() == study['captures'][key], key
    files = {f.relative_to(root).as_posix() for f in (root / arm).rglob('*') if f.is_file()}
    assert arm + '/index.html' in files
    assert files == {key for key in study['hashes'] if key.startswith(arm + '/')}
with ZipFile(root / 'rooms.zip') as z:
    assert sorted(z.namelist()) == sorted([*study['hashes'], 'results.json'])
    assert z.read('results.json') == (root / 'results.json').read_bytes()
    for name, digest in study['hashes'].items():
        data = z.read(name)
        assert sha256(data).hexdigest() == digest, name
        if not name.startswith('setup/'):
            assert data == (root / name).read_bytes(), name
print('Verified both room submissions, captures and downloadable archive')
