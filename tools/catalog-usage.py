"""Reconcile displayed usage against existing public receipts. Pass --write to refresh."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'public/research'


def read(name):
    return json.loads((root / (name + '.json')).read_bytes())


catalog = read('catalog')
items = {i['id']: i for i in catalog['items'] if 'comparison' in i}
for item in items.values():
    item['comparison'].pop('usage', None)
usage = {}


def total(rows):
    """Sum elapsed run times and main input + output. Cache reads are already included."""
    rows = list(rows)
    assert rows
    return dict(ms=round(1000 * sum(r['seconds'] for r in rows)),
                tokens=sum(r['tokens'] for r in rows))


def by_arm(rows, *arms):
    return [total(r for r in rows if r['arm'] == arm) for arm in arms]


def timed(r, seconds='seconds'):
    u = r['usage']
    return dict(seconds=r[seconds], tokens=u['input_tokens'] + u['output_tokens'])


def put(key, model, effort, values, *, variant=None, scope=None):
    assert key in items and len(values) == len(items[key]['comparison']['results'])
    if variant:
        data = usage.setdefault(key, dict(model=model, effort=effort, variants={}))
        data['variants'][variant] = values
    else:
        assert key not in usage
        data = usage[key] = dict(model=model, effort=effort, values=values)
    if scope:
        data['scope'] = scope


def astra(key, values, **kwargs):
    put(key, 'GPT-6.3 Astra', 'Medium', values, **kwargs)


def receipts(key, rows, clock='durationMs'):
    assert all((r['model'], r['effort']) == ('gpt-6.3-astra', 'medium') for r in rows)
    astra(key, [dict(ms=r[clock], tokens=r['usage']['totalTokens']) for r in rows])


# The workshop scores cover two completed runs per arm. Skip interrupted turns.
workshop = read('skill-checks')['runs']


def css(rank):
    runs = [v['receipt'] for k, v in workshop.items()
            if k.startswith(f'run{rank}-') and v['receipt']['turnStatus'] == 'completed']
    assert len(runs) == 2
    assert all((r['model'], r['effort']) == ('gpt-6.3-astra', 'medium') for r in runs)
    return total(dict(seconds=r['durationMs']/1000, tokens=r['usage']['totalTokens']) for r in runs)


baseline = css('default')
astra('native', [baseline])
for key, item in items.items():
    if 'trial' in item:
        astra(key, [baseline, css(item['trial'])])

study = read('../evidence/study-01/summary')
receipts('agents', [study['filter-default'], study['filter-agents']], 'elapsedMs')
booking = read('../evidence/booking-02/summary')
receipts('tdd', [booking['reserve-default'], booking['reserve-tdd']], 'elapsedWithoutWaitMs')
for key, arm in [('popular23', 'debug'), ('popular25', 'verify')]:
    receipts(key, [read('runs/skill-trial/' + name + '-1') for name in ('plain', arm)])

styles = read('unslop/results')
sheets = styles['main']['runs'] + styles['additional']['runs']
for arm in ['Unslop', 'Hallmark']:
    astra(arm.lower(), [total(timed(r['receipt']) for r in sheets if r['method'] == name)
                        for name in ('Plain', arm)])

stack = read('stack-tests/results')['totals']
for key, name in [('superpowers-tdd', 'Superpowers'), ('popular5', 'Pocock'),
                  ('astack-goal-plan', 'astack'), ('pstack-create-verification-skill', 'pstack'),
                  ('mstack-prove-test', 'mstack'), ('gstack-test-audit', 'gstack')]:
    astra(key, [dict(ms=round(1000*r['seconds']), tokens=r['input_tokens']+r['output_tokens'])
                for r in (stack['plain'], stack[name])])

for key, name, study in [('popular3', 'Grill me', 'framing'), ('pstack-reframe', 'Reframe', 'framing'),
                         ('pony', 'Ponytail', 'ponytrial')]:
    runs = read(study + '/results')['runs']
    astra(key, [total(timed(r['receipt']) for r in runs[a]) for a in ('Plain', name)])

reviews = read('stacks/results')['records']
for key, name in [('pstack-interrogate', 'pstack'), ('gstack-review', 'gstack'), ('mstack-review', 'mstack')]:
    astra(key, [total(timed(r) for r in reviews if r['method'] == a) for a in ('plain', name)])
comments = read('comment-rule')['cells']
astra('pstack-no-comments', [total(dict(seconds=r['ms']/1000, tokens=r['total'])
                                  for r in comments if r['cell'].endswith(a)) for a in 'AB'])

native = read('native-skills')
assert (native['model'], native['effort']) == ('gpt-6-luna', 'medium')
for name in sorted({r['name'] for r in native['pairs']}):
    rows = [r for r in native['pairs'] if r['name'] == name]
    assert len(rows) == 3
    put('pstack-' + name, 'GPT-6 Luna', 'Medium',
        [total(r[a] for r in rows) for a in ('plain', 'skill')])

for key, study, arms in [
    ('coach-current', 'installed', ['plain', 'installed', 'explicit']),
    ('coach-readme', 'auto', ['plain', 'readme']),
    ('coach-auto', 'auto', ['plain', 'auto']),
    ('coach-focus', 'focus', ['readme', 'focus']),
    ('coach-check', 'check', ['readme', 'check']),
]:
    data = read('coach-' + study)
    assert (data['model'], data['effort']) == ('gpt-6-luna', 'low')
    rows = [r for r in data['runs'] if not (study == 'auto' and r['task'] == 'desk' and r['block'] == 2)]
    for arm, score in zip(arms, items[key]['comparison']['results'].values()):
        matches = [r for r in rows if r['arm'] == arm]
        assert [sum(r[k] for r in matches) for k in ['score', 'maximum']] == list(map(int, score.split('/')))
    put(key, 'GPT-6 Luna', 'Low', by_arm(rows, *arms))

trials = read('claude-trials')
assert (trials['claude_code']['model'], trials['claude_code']['effort']) == ('claude-sonnet-5-6', 'medium')
for t in trials['claude_code']['trials']:
    # Root causes displays the first hard pair. Type discipline displays both complete rounds.
    rows = ([r for r in t['tasks'] if r['tier'] == 'high'] if t['id'] == 'fix-root-causes'
            else t['tasks'] + t['repeats']['runs'])
    put('pstack-' + t['name'], 'Sonnet 5.6', 'Medium',
        [total(r[a] for r in rows) for a in ('plain', 'skill')], scope='Main model only')

rough = read('claude-rough')['runs']
fixes = [dict(arm=r['arm'], seconds=r['seconds'], tokens=r['total'])
         for r in rough if r['task'] in ['cart', 'payout', 'refund', 'stock']]
put('coach-drafts', 'Sonnet 5.6', 'Medium', by_arm(fixes, 'plain', 'coach'))

duet = trials['claude_duet']
assert duet['model'] == 'claude-opus-5-5' and duet['effort'].startswith('default')
for t in duet['trials']:
    key = {'diagnosing-bugs': 'popular10', 'careful': 'gstack-careful'}.get(t['id'], 'pstack-' + t['name'])
    variant = {'maintenance-rule': 'Maintenance', 'performance-claim-rule': 'Performance'}.get(t['id'])
    put('coach-duet' if variant else key, 'Opus 5.5', 'Default',
        [total(r[a] for r in t['tasks']) for a in ('plain', 'guided')], variant=variant)
tips = duet['token_saving']['arms']
for tip, label in zip(tips[1:], ['Folder map', 'Filter output', 'Short replies']):
    put('duet-tips', 'Opus 5.5', 'Default',
        [dict(ms=round(1000*r['seconds']), tokens=r['total_tokens']) for r in [tips[0], tip]], variant=label)

planning = read('duet-planning')['approaches']
for key, variant in zip(['popular24', 'spec-kit', 'duet-stakes'], planning[1:]):
    put(key, 'Opus 5.5 (reported)', 'Default',
        [dict(ms=1000*sum(r['seconds']), tokens=sum(r['tokens'])) for r in [planning[0], variant]],
        scope='Three tasks. The last plain score uses mean usage across two runs.')

motion = read('motion-local/measurements')['generation']
put('apple', 'Codex default', 'Medium',
    [total([timed(motion[a], 'duration_seconds')]) for a in ('plain', 'skill')])
speed = read('runtime-local/measurements')['receipts']
for arm, label in [('expert', 'Expert prompt'), ('guidance', 'Speed guidance'), ('combined', 'Both')]:
    put('runtime', 'Codex default', 'Medium',
        [total([timed(speed[a], 'duration_seconds')]) for a in ('plain', arm)], variant=label)
review = read('review-local/results')['trials']
put('reviews', 'Codex default', 'Medium',
    [total(timed(r, 'wall_seconds') for r in review if r['arm'] == a) for a in ('plain', 'checklist')])
logs = read('compression-local/results')
put('context-work', 'Codex default', 'Medium',
    [total(timed(r['receipt']) for r in logs if r['arm'] == a) for a in ('Head + tail', 'Lossless')])

# Tool timings are not model usage. The queue study reported only the setup.
flows = read('field-notes/flows')
for key in ('playwright', 'popular1'):
    put(key, None, None, [dict(ms=round(1000*sum(r['seconds'] for r in flows if r['tool'] == a)))
                          for a in ('Playwright', 'Agent Browser')])
put('verification', 'GPT-6.2 Astra', 'Ultra', [{}, {}])
# These studies either have their timing in the score itself, or no comparable usage receipts.
assert set(items) - usage.keys() == {'coach', 'coach-plans', 'popular0', 'pstack-sharpen',
                                     'context7', 'examples', 'pdf-index', 'spotlight', 'handoff-team'}
for key, info in usage.items():
    for columns in info.get('variants', {'default': info.get('values')}).values():
        for col in columns:
            assert all(isinstance(n, int) and n > 0 for n in col.values())
    items[key]['comparison']['usage'] = info

if sys.argv[1:] == ['--write']:
    (root/'catalog.json').write_bytes((json.dumps(catalog, ensure_ascii=False, indent=2) + '\n').encode())
elif read('catalog') != catalog:
    raise SystemExit('Usage differs from receipts. Review the records and run python tools/catalog-usage.py --write.')
print(f'Checked {len(usage)} catalog usage records')
