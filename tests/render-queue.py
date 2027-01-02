"""Cross-check both scoreboards and the public reproducibility archive."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
from statistics import median
import json
import re
import runpy

root = Path(__file__).resolve().parents[1] / 'dist/research/render-queue'
load = lambda f: json.loads((root / f).read_bytes())
study, data, crash = (load(f) for f in ('results.json', 'measurements.json', 'outage.json'))
page = (root / 'index.html').read_text('utf8')
grader = runpy.run_path(str(root / 'grade.py'))
assert study['prompt'] == (root / 'prompt.txt').read_text('utf8').strip()
assert study['prompt'] in page and study['attempts_per_arm'] == 1
assert study['requested_model'] == 'gpt-6.3-astra' and study['effort'] == 'ultra'
counts = json.loads(re.search(r'id="counts">(.*?)</script>', page)[1])
ticks = int(re.search(r'id="time" min="0" max="(\d+)"', page)[1])
assert set(data) == set(crash) == set(counts) == {'plain', 'coach'}
for arm, row in data.items():
    assert [name for name, value in row['checks']] == list(grader['checks'])
    assert grader['score'](row['checks']) == row['passed']
    assert [r['passNumber'] for r in row['passes']] == [1,2,3]
    for r in row['passes']:
        assert r['accepted'] + r['errors'] == len(r['samplesUs']) == 240
        assert 0 <= r['recovered'] <= r['accepted'] <= 240
    for key in ('accepted','errors','recovered'):
        assert row[key] == sum(r[key] for r in row['passes'])
    assert row['checks'][-2][1] == (row['accepted'] == 720)
    assert row['checks'][-1][1] == (row['recovered'] == 720)
    samples = sorted(t for r in row['passes'] for t in r['samplesUs'])
    assert 0 < median(samples) == row['medianUs'] and samples[683] == row['p95Us']
    assert row['jobsPerSecond'] == round(row['accepted']/sum(r['seconds'] for r in row['passes']),2)
    assert [r['passNumber'] for r in crash[arm]] == [1,2,3]
    assert len(counts[arm]) == 3
    for run, trace in zip(crash[arm], counts[arm]):
        assert len(run['timesUs']) == 1200
        times = [t for t in run['timesUs'] if t is not None]
        assert len(times) <= min(run['verified'], run['acknowledged']) <= 1200
        assert run['within3s'] == trace[30]
        assert trace == [sum(t<=tick*100000 for t in times) for tick in range(ticks+1)]
        assert trace[-1] == len(times)
        if len(times)==1200:
            assert run['drainSeconds'] == max(times)/1e6
    display = format(median(r['within3s'] for r in crash[arm]), ',')
    assert f'id="{arm}">{display}</strong>' in page
with ZipFile(root/'replay.zip') as archive:
    assert sorted(archive.namelist()) == sorted([*study['hashes'], 'recorded/results.json'])
    assert archive.read('recorded/results.json') == (root/'results.json').read_bytes()
    for name, digest in study['hashes'].items():
        content = archive.read(name)
        assert sha256(content).hexdigest() == digest, name
        if name.startswith('recorded/') or (root/name).is_file():
            assert content == (root/name.removeprefix('recorded/')).read_bytes(), name
    for name in ['plain/server.py','plain/farm.py','coach/server.py','coach/farm.py','adapters.py','run.py','outage.py','setup/SKILL.md']:
        assert name in study['hashes']
print('Render queue data, replay and service sources verified')
