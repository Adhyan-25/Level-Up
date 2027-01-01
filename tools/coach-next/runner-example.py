"""Run the six frozen sessions: python -B run.py [low mid high]. Uses the Claude Code sign-in, never an API key."""
import hashlib, json, os, pathlib, shutil, subprocess, sys, tempfile, time
root = pathlib.Path(__file__).parent; sys.path.insert(0, str(root))
from checker import run
SKILL, MODEL, EFFORT = 'level-up-coach', 'claude-sonnet-5-6', 'medium'
PLAN = [['low', 1, ['auto', 'pointer']], ['mid', 1, ['pointer', 'auto']], ['high', 1, ['auto', 'pointer']]]
COACH = root.parent / 'coach'
POINTER = 'Before any coding, design or research task, read and follow the level-up-coach skill.\n'
frozen = json.loads((root / 'frozen.json').read_text())
for name, digest in frozen.items():
    assert hashlib.sha256((root / name).read_bytes()).hexdigest() == digest, name + ' changed after freezing'
env = {k: v for k, v in os.environ.items() if not k.startswith(('ANTHROPIC_', 'CLAUDE'))}
env['PATH'] = str(root.resolve() / 'toolchain/bin') + os.pathsep + env['PATH']
body = (COACH / 'SKILL.md').read_text('utf8').split('---', 2)[2].strip()
results = COACH / 'results' / root.name; results.mkdir(parents=True, exist_ok=True)
for tier, n, arms in PLAN:
    for arm in arms:
        out = results / f'{tier}-{n}-{arm}.json'
        if out.exists(): print('kept', out.name); continue
        work = pathlib.Path(tempfile.mkdtemp(prefix='task-')) / 'project'
        shutil.copytree(root / tier / 'starter', work)
        # Only the guided folder holds the skill, so a plain session cannot open it.
        dest = work / '.claude/skills' / SKILL; dest.mkdir(parents=True); shutil.copy(COACH / 'SKILL.md', dest)
        if arm == 'pointer': (work / 'CLAUDE.md').write_text(POINTER, 'utf8')
        prompt = (root / tier / 'prompt.md').read_text('utf8').strip()
        start = time.time()
        p = subprocess.run([shutil.which('claude'), '-p', '--model', MODEL, '--effort', EFFORT, '--output-format', 'stream-json', '--verbose',
            '--setting-sources', 'project', '--strict-mcp-config', '--tools', 'Read,Edit,Write,Glob,Grep,Bash,Skill',
            '--permission-mode', 'acceptEdits', '--allowedTools', 'Skill,Bash(node *),Bash(tsc *),Bash(npx tsc *)'], input=prompt, capture_output=True, text=True, encoding='utf8', cwd=work, env=env, timeout=420)
        wall = time.time() - start
        (results / f'{tier}-{n}-{arm}.jsonl').write_text(p.stdout, 'utf8')
        events = [json.loads(l) for l in p.stdout.splitlines() if l.startswith('{')]
        final = next((e for e in events if e.get('type') == 'result'), None)
        if not final or final.get('is_error'):
            print('STOPPED', tier, arm, p.returncode, (final or {}).get('result'), p.stderr[-300:]); sys.exit(1)
        session = final['session_id']
        logs = list((pathlib.Path.home() / '.claude/projects').glob(f'*/{session}.jsonl'))
        transcript = logs[0].read_text('utf8') if logs else ''
        texts = json.dumps(body)[1:-1][:300]
        fix, guard = run(tier, work); u = final['usage']
        rec = {'tier': tier, 'run': n, 'arm': arm, 'score': sum(fix.values()), 'maximum': len(fix), 'guard': sum(guard.values()), 'guard_maximum': len(guard), 'failed': [k for k, v in {**fix, **guard}.items() if not v],
            'seconds': round(final['duration_ms'] / 1000, 3), 'wall': round(wall, 3), 'turns': final['num_turns'], 'input': u['input_tokens'],
            'cache_write': u['cache_creation_input_tokens'], 'cache_read': u['cache_read_input_tokens'], 'output': u['output_tokens'],
            'models': sorted(final.get('modelUsage', {})), 'body_in_transcript': texts in transcript, 'transcript_found': bool(logs),
            'denied': len(final.get('permission_denials', [])), 'session_sha256': hashlib.sha256(session.encode()).hexdigest()}
        shutil.copytree(work, results / f'{tier}-{n}-{arm}', dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__', '.claude', 'CLAUDE.md'))
        out.write_text(json.dumps(rec, indent=1), 'utf8'); print(json.dumps(rec))
