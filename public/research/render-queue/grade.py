"""Behavioral criteria fixed before dispatch. Adapt API names per implementation."""
checks = (
    'Submit and retrieve a job with its payload',
    'Claim, finish and retrieve the published result',
    'Prevent duplicate jobs on a repeated submission',
    'Reject reuse of an identity with changed input',
    'Deduplicate a simultaneous retry burst',
    'Respect scheduled time and then release the job',
    'Allow ready jobs past a delayed head',
    'Grant a contended job to just one worker',
    'Retry a failed attempt and finish successfully',
    'Stop retries after repeated failures',
    'Recover an abandoned claim after its deadline',
    'Reject a late result after the same worker reclaims',
    'Let a long render renew ownership past the original deadline',
    'Reject a second conflicting result for a finished job',
    'Preserve queued work across an abrupt server stop',
    'Recover active work after an abrupt server stop',
    'Keep a completed result through restart and client retry',
    'Coordinate two servers racing for one job',
    'Accept all 720 distinct jobs under concurrent load',
    'Return all 720 payloads once to concurrent workers',
)
def score(observations):
    if len(observations)!=len(checks) or set(dict(observations))!=set(checks):
        raise ValueError('Duplicate, missing or unknown check')
    if any(type(v) is not bool for _,v in observations):
        raise ValueError('Expected a boolean')
    return sum(v for _,v in observations)

if __name__ == '__main__':
    rows=[(k,True) for k in checks]
    assert score(rows[::-1])==20
    assert score([(k,False) for k in checks])==0
    assert score([(k,i%2==0) for i,k in enumerate(checks)])==10
    for invalid in [rows[:-1],rows[1:]+[rows[1]],[(checks[0],1)]+rows[1:]]:
        try: score(invalid)
        except ValueError: continue
        raise AssertionError(invalid)
    print('All score controls passed')
