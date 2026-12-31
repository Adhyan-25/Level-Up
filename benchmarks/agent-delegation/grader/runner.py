"""Run candidate code offline in a throwaway directory, never the checkout.

This is a replay aid for trusted benchmark submissions, not a security sandbox.
Only the candidate package and tests should be copied by the caller.
"""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile

TIMEOUT = 6
MAX_OUTPUT = 131072


def _limits():
    # Linux grading host; preserve portability to macOS / Windows replay.
    import resource
    for key, limit in [('RLIMIT_CPU', 4), ('RLIMIT_FSIZE', MAX_OUTPUT),
                       ('RLIMIT_AS', 512 * 1024 * 1024)]:
        if hasattr(resource, key):
            resource.setrlimit(getattr(resource, key), (limit, limit))


def child(folder, argv, payload=None):
    folder = Path(folder).resolve()
    with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
        env = dict(PATH=os.defpath, HOME=str(folder), PYTHONIOENCODING='utf-8',
                   PYTHONDONTWRITEBYTECODE='1', PYTHONHASHSEED='0', TZ='UTC')
        if os.name == 'nt' and 'SYSTEMROOT' in os.environ:
            env['SYSTEMROOT'] = os.environ['SYSTEMROOT']
        p = subprocess.Popen([sys.executable, '-B', *argv], cwd=folder,
                stdin=subprocess.PIPE, stdout=output, stderr=errors, env=env,
                start_new_session=(os.name == 'posix'),
                preexec_fn=_limits if sys.platform.startswith('linux') else None)
        timed_out = False
        try:
            p.communicate(None if payload is None else payload.encode('utf-8'),
                          timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            timed_out = True
            if os.name == 'posix':
                try:
                    os.killpg(p.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            else:
                p.kill()
            p.communicate()
        output.seek(0)
        errors.seek(0)
        return (p.returncode, output.read(MAX_OUTPUT).decode('utf-8', errors='replace'),
                errors.read(MAX_OUTPUT).decode('utf-8', errors='replace'), timed_out)


def stage(source, dest, paths):
    """Whitelist the requested submission sources, reject symlinks, skip caches."""
    source, dest = Path(source).resolve(), Path(dest)
    for relative in paths:
        start = source / relative
        if start.is_symlink():
            raise ValueError(f'symlink not allowed: {relative}')
        if not start.is_dir():
            continue
        for p in sorted(start.rglob('*')):
            if p.is_dir() or '__pycache__' in p.parts or p.suffix in {'.pyc', '.pyo'}:
                continue
            if p.is_symlink() or not p.resolve().is_relative_to(source):
                raise ValueError(f'out-of-tree file: {p.name}')
            if p.stat().st_size > 1024 * 1024:
                raise ValueError(f'oversized file: {p.name}')
            q = dest / p.relative_to(source)
            q.parent.mkdir(parents=True, exist_ok=True)
            q.write_bytes(p.read_bytes())


def read_json_result(child_result):
    rc, out, err, timeout = child_result
    if timeout:
        raise ValueError('timeout')
    if rc:
        raise ValueError(f'child exit {rc}: {(err or out)[-400:]}')
    try:
        return json.loads(out)
    except ValueError:
        raise ValueError(f'non-JSON stdout: {out[:300]}') from None
