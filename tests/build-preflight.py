"""Verify that invalid inputs leave the last successful build intact."""
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


with TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copyfile(Path(__file__).parents[1] / 'build.py', root / 'build.py')
    for folder in ('src', 'public'):
        (root / folder).mkdir()
    (root / 'src/page').write_text('old')
    (root / 'public/data').write_text('old')

    def build(plan):
        (root / 'entries.json').write_text(json.dumps(plan))
        return subprocess.run([sys.executable, 'build.py'], cwd=root,
                              capture_output=True).returncode

    valid = {'index.html': ['page']}
    assert build(valid) == 0
    (root / 'src/page').write_text('new')
    (root / 'public/data').write_text('new')
    for bad in ({'../outside': ['page']}, {'other': ['missing']}, {'data': ['page']}, {}):
        assert build({**valid, **bad} if bad else {}) != 0
        assert (root / 'dist/index.html').read_text() == 'old'
        assert (root / 'dist/data').read_text() == 'old'
        assert not (root / 'outside').exists()
    assert build(valid) == 0
    assert (root / 'dist/index.html').read_text() == 'new'
    print('Build preflight passed')
