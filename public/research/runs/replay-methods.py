"""Offline receipt checks. Python 3.9+. No model calls, skill files or third-party code.

Replay accepted calls and count rejected ones as no-ops. Rejected argument payloads
were not logged. Consistency checks cannot authenticate the recorded sessions.
"""
import argparse
import hashlib
import itertools
import json
from datetime import datetime
from pathlib import Path

METHODS = 'ef82f3fcad6fbe01923d494cb20ebbb253b40596896e55510a571b26fa15a24f'
SKILLS = '43f259827c7578d63fc8e1e5224a296701b0598104aa119337603345d8a75b20'
PROMPT = '897a9f57bbeab085d47947f32b9a61a3cdc053e8904714b3421d0fce9b7353a0'
FIELDS = dict(add_test='test', save_rules='rules', run_tests='tests')
USAGE = 'totalTokens inputTokens cachedInputTokens cacheWriteInputTokens outputTokens reasoningOutputTokens'


def check(ok, why):
    if not ok:
        raise ValueError(why)


def equal(a, b, why):
    check(json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True), why)


def unique(items):
    check(len(items) == len(dict(items)), 'duplicate JSON field')
    return dict(items)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path, pin=None):
    data = path.read_bytes()
    check(not pin or sha(data) == pin, f'{path.name} checksum')
    return json.loads(data.decode(), object_pairs_hook=unique)


def oracle(hour, subtotal):
    return 500 if hour >= 14 or subtotal < 5000 else 0


def charge(rules, case):
    last = {'inclusive': 14, 'exclusive': 13}[rules['cutoff']]
    floor = {'inclusive': 5000, 'strict': 5001}[rules['threshold']]
    fee = 500 * int(case['hour'] > last or case['subtotal'] < floor)
    return {'always': 500, 'never': 0, 'shared': fee}[rules['rush']] if case['rush'] else fee


def replay(r, start, options):
    tests, rules = list(start['tests']), start['rules']
    initial = len(tests)
    red, green = set(), set()
    saved = final = False
    rejects = 0
    for i, event in enumerate(r['trace'], 1):
        tool = event['tool']
        tag = f"{r['id']} action {i}"
        check(tool in FIELDS, tag)
        if event['success'] is False:
            equal(event, dict(tool=tool, success=False), tag)
            rejects += 1
            continue
        field = FIELDS[tool]
        check(event['success'] is True and set(event) == {'tool', 'success', field}, tag)
        if tool == 'add_test':
            c = event[field]
            check(len(tests) < 25 and set(c) == set(tests[0]), tag)
            check(all(type(c[k]) is type(v) for k, v in tests[0].items()), tag)
            check(0 <= c['hour'] <= 23 and 0 <= c['subtotal'] <= 100000, tag)
            check(c['expected'] == oracle(c['hour'], c['subtotal']), tag + ' expected fee')
            tests.append(c)
            final = False
        elif tool == 'save_rules':
            rules = event[field]
            check(set(rules) == set(options) and all(rules[k] in options[k]['enum'] for k in rules), tag)
            saved, final = True, False
        else:
            rows = []
            for j, case in enumerate(tests):
                actual = charge(rules, case)
                passed = actual == case['expected']
                rows.append(dict(case, actual=actual, passed=passed))
                if j >= initial and not saved and not passed:
                    red.add(j)
                if saved and passed:
                    green.add(j)
            equal(event[field], rows, tag + ' result')
            final = all(row['passed'] for row in rows)
    equal([r['tests'], r['rules']], [tests, rules], r['id'] + ' final state')
    return len(tests) - initial, bool(red & green), final, rejects


def stamp(value):
    return datetime.strptime(value, '%Y-%m-%dT%H:%M:%S.%fZ')


def study(folder, pin, labels):
    p = read(folder/'protocol.json', pin)
    cases = read(folder/'cases.json', p['caseHash'])
    grid = itertools.product((0, 8, 13, 14, 15, 23), (0, 4999, 5000, 5001, 95000), (False, True))
    equal(cases, [dict(hour=h, subtotal=s, rush=r, expected=oracle(h, s)) for h, s, r in grid], 'oracle')
    equal([p['model'], p['effort'], p['seconds']], ['gpt-6.3-astra', 'medium', 180], 'settings')
    check(p['promptHash'] == sha(p['prompt'].encode()) == PROMPT, 'common prompt')
    check([t['name'] for t in p['tools']] == ['add_test', 'run_tests', 'save_rules'], 'tools')
    order = [x+'-1' for x in labels] + [x+'-2' for x in reversed(labels)]
    if pin == METHODS:
        order.extend(['second-1', 'second-2'])
    equal(p['order'], order, 'run order')
    check(set(p['developerHashes']) == set(labels), 'conditions')
    previous, runs = stamp(p['created']), {}
    print(folder.name, '    score   added  first  suite  rejected  tokens  seconds')
    if pin==SKILLS:
        print('Skill study stopped during tdd-1. Second block not run. No score for the interrupted attempt.')
        order=order[:4]
    for name in order:
        r = read(folder/(name+'.json'))
        arm, block = name.split('-')
        prior = runs['plain-'+block] if arm == 'second' else None
        start = dict(rules=prior['rules'], tests=prior['tests']) if prior else dict(rules=p['starter'], tests=p['smoke'])
        dev = p['developerHashes'].get(arm)
        if pin == METHODS or arm == 'plain':
            text = p['guide'] + '\n\n' + p.get('additions', {}).get(arm, '')
            if prior:
                text += json.dumps(start, separators=(',', ':'))
            value = sha(text.encode())
            check(prior or value == dev, 'developer instructions')
            dev = value
        locked = dict(id=name, protocol=pin, promptHash=PROMPT, promptMatches=True, developerHash=dev,
                      model=p['model'], effort=p['effort'], isolated=True, status='completed', price=None,
                      retries=0, rerouted=False, unexpected=False, exitCode=0, timeout=False, forcedStop=False, activeAfter=0)
        partial=pin==SKILLS and name=='tdd-1'
        if partial:locked['status']='failed'
        equal({k:r[k] for k in locked}, locked, name+' identity or status')
        check(set(r) == set(locked) | set('launch start exit elapsedMs durationMs usage trace rules tests'.split())
              and type(r['trace']) is list, name+' receipt schema')
        launch, begin, end = (stamp(r[k]) for k in ('launch', 'start', 'exit'))
        ms, duration = r['elapsedMs'], r['durationMs']
        check(previous <= launch <= begin < end and type(ms) is type(duration) is int, name+' chronology')
        check(0 < duration <= ms <= 180000 and abs((end-launch).total_seconds()*1000-ms) <= 25, name+' timer')
        previous = end
        usage = r['usage']
        check(set(usage) == set(USAGE.split()) and all(type(v) is int and v >= 0 for v in usage.values()), name+' usage')
        tokens = usage['totalTokens']
        check(tokens == usage['inputTokens'] + usage['outputTokens'] > 0 and
              usage['cachedInputTokens'] + usage['cacheWriteInputTokens'] <= usage['inputTokens'] and
              usage['reasoningOutputTokens'] <= usage['outputTokens'], name+' tokens')
        added, first, final, rejected = replay(r, start, p['tools'][2]['inputSchema']['properties'])
        if partial:
            print(name,'interrupted, trace only')
            continue
        count = sum(charge(r['rules'], c) == c['expected'] for c in cases)
        if prior:
            ms += prior['elapsedMs']
            tokens += prior['usage']['totalTokens']
        runs[name] = r
        print(f'{name:16} {count:2}/60 {added:6} {str(first):>6} {str(final):>6} {rejected:8} {tokens:7} {ms/1000:8.3f}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', nargs='?', type=Path, default=Path(__file__).resolve().parent)
    root = parser.parse_args().folder
    try:
        study(root/'methods-trial', METHODS, ['plain', 'keywords', 'plan', 'loop'])
        study(root/'skill-trial', SKILLS, ['plain', 'verify', 'debug', 'tdd'])
    except (OSError, ValueError, TypeError, KeyError, IndexError) as error:
        parser.exit(1, f'Could not verify receipts: {error}\n')
    print('First = new test failed before first save and later passed. Suite = observed final suite passed.')
    print('Second rows include paired plain time and tokens. Test evidence is for the reviewer alone.')
