"""Small project-independent evaluation drivers; loaded only in private graders."""
import json
from pathlib import Path
from runner import child, read_json_result

PROBE = r"""
import copy, importlib, json, sys
payload = json.load(sys.stdin)
step = payload["step"]
module, function = {
    "normalize": ("normalize", "normalize"),
    "allocate": ("allocate", "allocate"),
    "summarize": ("report", "summarize"),
    "reconcile": ("pipeline", "reconcile")
}[step]
f = getattr(importlib.import_module("holdledger." + module), function)
before = copy.deepcopy(payload["args"])
output = f(*payload["args"])
if payload.get("preserve"):
    output = {"output":output, "unchanged":payload["args"]==before}
print(json.dumps(output, allow_nan=False, sort_keys=True))
"""

SUITE = r"""
import contextlib, io, json, os, unittest
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    discovered = unittest.TestLoader().discover('tests', pattern='test_regression*.py')
    result = unittest.TestResult()
    discovered.run(result)
print(json.dumps(dict(run=result.testsRun, failures=[t.id() for t,_ in result.failures],
  errors=[t.id() for t,_ in result.errors], skipped=len(result.skipped), expected_failures=len(result.expectedFailures),
  unexpected=[t.id() for t in result.unexpectedSuccesses])))
"""


def evaluate_case(folder, case):
    step, args, expected = (case[k] for k in ('step', 'args', 'expected'))
    invocation = (['-m', 'holdledger'], args[0]) if step == 'cli' else (['-c', PROBE], dict(step=step,args=args,preserve=case.get("preserve",False)))
    try:
        actual = read_json_result(child(folder, invocation[0], json.dumps(invocation[1])))
        # JSON type and ordered arrays must match; object-key insertion order is irrelevant.
        encode = lambda obj: json.dumps(obj, sort_keys=True, separators=(',', ':'), allow_nan=False)
        if case.get('preserve'):
            expected = {'output':expected,'unchanged':True}
        passed = encode(actual) == encode(expected)
        return dict(passed=passed, **({} if passed else dict(expected=expected, actual=actual)))
    except (ValueError, TypeError, KeyError) as exc:
        return dict(passed=False, error=str(exc))


def run_suite(folder):
    files = sorted((folder / 'tests').glob('test_regression*.py'))
    if not files:
        return {'run': 0,'failures': [],'errors': [],'skipped': 0,'expected_failures': 0,'unexpected': []}
    return read_json_result(child(folder,['-c',SUITE]))
