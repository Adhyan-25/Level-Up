"""Build the static site with Python 3.10+. No packages or network required."""
import argparse
import hashlib
import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'src'
OUTPUT = ROOT / 'dist'
PART = re.compile(r'/\* INCLUDE ([\w./-]+) \*/')


COACH = ROOT / 'public/downloads/level-up-coach-current/SKILL.md'


def home_scores():
    root = ROOT / 'public/research/render-queue'
    data = json.loads((root / 'measurements.json').read_bytes())
    outage = json.loads((root / 'outage.json').read_bytes())
    columns = []
    for arm, label in [('plain', 'JustPrompt'), ('coach', 'Coach')]:
        row = data[arm]
        samples = sorted(t for run in row['passes'] for t in run['samplesUs'])
        counts = sorted(r['within3s'] for r in outage[arm])
        if len(samples) != 720 or len(counts) != 3 or len(row['checks']) != 20:
            raise ValueError('Incomplete render queue test')
        median = (samples[359] + samples[360]) / 2
        p95 = samples[683]
        if median != row['medianUs'] or p95 != row['p95Us']:
            raise ValueError('Response times disagree with samples')
        columns.append(f'<section><strong>{label}</strong><b>{counts[1]:,}</b>'
                       f'<small>jobs in 3 seconds</small><span>Median {median / 1000:.1f} ms</span>'
                       f'<span>p95 {p95 / 1000:.1f} ms</span><span>{row["passed"]}/20 checks</span></section>')
    return ''.join(columns)


def coach_tasks():
    section = (SOURCE / 'coach/task-guide.md').read_text(encoding='utf8')
    rows = [line for line in section.splitlines() if line.startswith('|')]
    if rows[:2] != ['| Task | Skill | MCP | Rule |', '| --- | --- | --- | --- |']:
        raise ValueError('Missing Coach task table')
    tasks = []
    for row in rows[2:]:
        task, skill, mcp, rule = (html.escape(cell.strip()) for cell in row.strip('|').split('|'))
        if not all((task, skill, mcp, rule)):
            raise ValueError('Incomplete Coach task')
        opened = '' if tasks else ' open'
        tasks.append(f'<details{opened}><summary>{task}</summary><dl>'
                     f'<dt>Skill</dt><dd>{skill}</dd><dt>MCP</dt><dd>{mcp}</dd>'
                     f'<dt>Rule</dt><dd>{rule}</dd></dl></details>')
    if len(tasks) != 9:
        raise ValueError('Expected nine Coach tasks')
    return '\n'.join(tasks)


def render(name, stack=()):
    if name == 'data/catalog.json':
        # The offline catalog and its downloadable evidence must have identical rows.
        data = json.loads((ROOT / 'public/research/catalog.json').read_bytes())
        entries = data['items']
        if not entries or len({entry['id'] for entry in entries}) != len(entries):
            raise ValueError('Missing catalog entries or duplicate IDs')
        if any(entry['evidence'] not in data['definitions'] for entry in entries):
            raise ValueError('Unknown catalog evidence status')
        return json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    if name == 'data/usage.json':
        runs = json.loads((ROOT / 'public/research/skill-checks.json').read_bytes())['runs']
        return json.dumps({
            key: {'ms': run['receipt']['durationMs'], 'tokens': run['receipt']['usage']['totalTokens']}
            for key, run in runs.items()
        })
    path = (SOURCE / name).resolve()
    if not path.is_relative_to(SOURCE) or path in stack:
        raise ValueError(f'Invalid or circular include: {name}')
    text = path.read_bytes().decode()
    if path.suffix == '.js' and (stack or PART.search(text)):
        text = text.replace('\r\n', '\n')
    if path.suffix == '.json':
        json.loads(text)
        return text
    text = PART.sub(lambda match: render(match[1], (*stack, path)), text)
    if name == 'home/page.html':
        text = text.replace('{{HOME_SCORES}}', home_scores())
    if name == 'lab/page.html':
        text = text.replace('{{COACH_TASKS}}', coach_tasks())
    if name == 'coach/playbook.html':
        skill = COACH.read_bytes()
        text = text.replace('{{COACH_SIZE}}', f'{len(skill):,}')
        text = text.replace('{{COACH_SHA256}}', hashlib.sha256(skill).hexdigest())
        # Character references preserve literal CR bytes through HTML parsing.
        preview = html.escape(skill.decode(), quote=False).replace('\r', '&#13;')
        text = text.replace('{{COACH_CONTENT}}', preview)
    return text


def build():
    plan = json.loads((ROOT / 'entries.json').read_text())
    public = ROOT / 'public'
    expected = set(plan) | {p.relative_to(public).as_posix()
                            for p in public.rglob('*') if p.is_file()}
    stale = {p.relative_to(OUTPUT).as_posix()
             for p in OUTPUT.rglob('*') if p.is_file()} - expected
    if stale:
        raise ValueError(f'Unexpected files in dist: {stale}')
    bundles = {}
    for name, parts in plan.items():
        if not name or name in ('.', '..') or Path(name).name != name or (public / name).exists():
            raise ValueError(f'Invalid bundle name: {name}')
        bundles[name] = ''.join(render(part) for part in parts).encode()

    OUTPUT.mkdir(exist_ok=True)
    shutil.copytree(public, OUTPUT, dirs_exist_ok=True)
    # Offline file frames cannot access their parent document. Make links
    # back to the app leave the report frame even without same-origin JS.
    for folder in ('forma', 'research', 'coach-study', 'coach-holdout'):
        for page in (OUTPUT / folder).rglob('*.html'):
            prefix = b'../' * (len(page.relative_to(OUTPUT).parts) - 1)
            original = page.read_bytes()
            link = b'href="' + prefix + b'index.html'
            updated = original.replace(link, b'target="_top" ' + link)
            if updated != original:
                page.write_bytes(updated)
    for name, content in bundles.items():
        (OUTPUT / name).write_bytes(content)
    actual = {p.relative_to(OUTPUT).as_posix() for p in OUTPUT.rglob('*') if p.is_file()}
    if actual != expected:
        raise ValueError(f'Unexpected files in dist: {actual ^ expected}')
    print(f'Built {len(actual)} files in {OUTPUT}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--serve', action='store_true', help='Preview at http://127.0.0.1:4173')
    args = parser.parse_args()
    build()
    if args.serve:
        from functools import partial
        from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
        handler = partial(SimpleHTTPRequestHandler, directory=str(OUTPUT))
        with ThreadingHTTPServer(('127.0.0.1', 4173), handler) as server:
            print('http://127.0.0.1:4173', flush=True)
            server.serve_forever()
