"""Offline preparation for draft 2. No model calls. Keep the trial folder outside Git.

Use python -B draft2.py TRIAL --freeze once with a reviewed checker, then omit
--freeze to recheck. Each task has prompt.md and complete starter, symptom
and solution directories. checker.run(task, project) returns (fix, guard)
as dictionaries of named booleans. Only fixes decide pilot eligibility.
"""
import argparse
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile

HERE = Path(__file__).resolve().parent
HARD = ('hard1', 'hard2', 'hard3')
TASKS = ('easy', 'medium', *HARD)
SKILL = '.claude/skills/level-up-coach/SKILL.md'


def prepare(task, project, arm):
    """Create a fresh workspace for one run. Never change the source project."""
    if arm not in ('plain', 'guided'):
        raise ValueError(arm)
    starter = task / 'starter'
    for path in starter.rglob('*'):
        if path.name.lower() in {'.claude', '.agents', '.codex', 'claude.md', 'agents.md', 'skill.md'}:
            raise ValueError(f'Unexpected instructions in {path}')
    shutil.copytree(starter, project)
    if arm == 'guided':
        dest = project / SKILL
        dest.parent.mkdir(parents=True)
        shutil.copyfile(HERE / 'draft-2.md', dest)
        shutil.copyfile(HERE / 'pointer-2.md', project / 'CLAUDE.md')
    return (task / 'prompt.md').read_text(encoding='utf8').strip()


def schedule(pilots):
    """Use three independent plain pilot results per hard task, never as scored runs."""
    if set(pilots) != set(HARD):
        raise ValueError('Missing hard task pilots')
    tasks = ['easy', 'medium']
    for task in HARD:
        misses = pilots[task]
        if len(misses) != 3 or any(type(x) is not bool for x in misses):
            raise ValueError(f'{task} needs three reviewed material-miss flags')
        if sum(misses) >= 2:
            tasks.append(task)
    if len(tasks) == 2:
        raise ValueError('No hard task qualified. Prepare harder pilots.')
    for n in (1, 2):
        for i, task in enumerate(tasks):
            arms = ('plain', 'guided')
            if (i + n) % 2 == 0:
                arms = arms[::-1]
            for arm in arms:
                yield task, n, arm


def inputs(root):
    files = [root / 'checker.py']
    for name in TASKS:
        task = root / name
        if not (task / 'prompt.md').read_text(encoding='utf8').strip():
            raise ValueError(f'{name} has an empty prompt')
        files.append(task / 'prompt.md')
        for case in ('starter', 'symptom', 'solution'):
            paths = [p for p in (task / case).rglob('*') if p.is_file()]
            if not paths:
                raise ValueError(f'{name} needs a complete {case} directory')
            files.extend(paths)
    hashes = {p.relative_to(root).as_posix(): sha256(p.read_bytes()).hexdigest() for p in files}
    for name in ('draft2.py', 'draft-2.md', 'pointer-2.md'):
        hashes['coach/' + name] = sha256((HERE / name).read_bytes()).hexdigest()
    return hashes


def calibrate(root, check):
    for name in TASKS:
        keys = None
        for case in ('solution', 'starter', 'symptom'):
            with tempfile.TemporaryDirectory() as tmp:
                project = Path(tmp) / 'project'
                if case == 'starter':
                    prepare(root / name, project, 'plain')
                else:
                    shutil.copytree(root / name / case, project)
                fix, _ = check(name, project)
                if not fix or any(type(x) is not bool for x in fix.values()):
                    raise ValueError(f'{name} {case} needs named boolean checks')
                if keys is None:
                    keys = set(fix)
                if set(fix) != keys or all(fix.values()) != (case == 'solution'):
                    raise ValueError(f'{name} {case} failed calibration: {fix}')


def preflight(root, freeze=False):
    manifest = root / 'frozen.json'
    before = inputs(root)
    if freeze and manifest.exists():
        raise FileExistsError(manifest)
    if not freeze and json.loads(manifest.read_text('utf8')) != before:
        raise ValueError('Frozen inputs changed')
    spec = importlib.util.spec_from_file_location('checker', root / 'checker.py')
    checker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(checker)
    calibrate(root, checker.run)
    if before != inputs(root):
        raise ValueError('Calibration changed trial inputs')
    if freeze:
        with manifest.open('x', encoding='utf8') as file:
            json.dump(before, file, indent=2, sort_keys=True)
    print('Five tasks calibrated. Frozen inputs match. No sessions started.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trial', type=Path)
    parser.add_argument('--freeze', action='store_true')
    args = parser.parse_args()
    preflight(args.trial.resolve(), args.freeze)
