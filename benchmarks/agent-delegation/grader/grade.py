#!/usr/bin/env python3
"""Replay the frozen HoldLedger benchmark grader. No network or third-party packages."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile

from checks import evaluate_case, run_suite
from runner import stage

HERE = Path(__file__).resolve().parent


def inventory():
    return [(line.split('  ', 1)[1], line.split('  ', 1)[0])
            for line in (HERE / 'SHA256SUMS').read_text().splitlines() if line]


def verify():
    for name, wanted in inventory():
        got = hashlib.sha256((HERE / name).read_bytes()).hexdigest()
        if got != wanted:
            raise SystemExit(f'frozen file mismatch: {name}')
    return hashlib.sha256((HERE / 'SHA256SUMS').read_bytes()).hexdigest()


def clean(r):
    return (r['run'] > r['skipped'] + r['expected_failures'] and
            not (r['failures'] or r['errors'] or r['unexpected']))


def grade(source, suite_hash):
    from mutants import MUTANTS
    cases = json.loads((HERE / 'cases.json').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        attempt = Path(tmp)
        stage(source, attempt, ['holdledger','tests','examples'])
        rows = [dict(id=c['id'], group=c['group'], description=c['label'],
                     **evaluate_case(attempt,c)) for c in cases]
    # Regression credit is independent of correctness cases; only account for
    # genuinely new tests under the reserved naming convention in the task.
    with tempfile.TemporaryDirectory() as tmp:
        attempt = Path(tmp)
        stage(source, attempt, ['holdledger','tests','examples'])
        try:
            baseline = run_suite(attempt)
            good = clean(baseline)
        except (ValueError, KeyError, TypeError) as e:
            good, baseline = False, {'error':str(e)}
    rows.append(dict(id='R00', group='regression', description='Added regression suite passes unmutated candidate', passed=good, observed=baseline))
    for key, (name, label, patch) in MUTANTS.items():
        event = dict(id=key, group='regression', description=label, passed=False)
        if not good:
            event['reason'] = 'unmutated authored suite absent, empty, or not passing'
        else:
            with tempfile.TemporaryDirectory() as tmp:
                folder = Path(tmp)
                stage(source, folder, ['holdledger','tests','examples'])
                f = folder / 'holdledger' / (name + '.py')
                if f.is_file():
                    with f.open('a') as fh:
                        fh.write('\n' + patch + '\n')
                    try:
                        observed = run_suite(folder)
                        event.update(observed=observed,
                            passed=bool(observed['failures']) and not observed['errors'] and observed['run'] == baseline['run'])
                    except (ValueError, TypeError, KeyError) as e:
                        event['error'] = str(e)
                else:
                    event['reason'] = 'target module absent'
        rows.append(event)
    return {'schema_version':1, 'grader_manifest_sha256':suite_hash, 'groups':{
        group: {'passed':sum(r['passed'] for r in rows if r['group']==group),
                'total':sum(r['group']==group for r in rows)}
        for group in ('correctness','integration','regression')},
        'checks':rows}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('submission',type=Path)
    p.add_argument('--output',type=Path)
    args = p.parse_args()
    output = json.dumps(grade(args.submission, verify()),sort_keys=True,indent=2,allow_nan=False)+'\n'
    if args.output:
        args.output.write_text(output)
    else:
        print(output,end='')


if __name__=='__main__':
    main()
