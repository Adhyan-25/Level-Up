"""Frozen implementation-neutral boundary faults; append wrappers to throwaway copies."""

MUTANTS = {
'R01': ('normalize','Tests catch reversal of tie order at equal UTC instants', """
_original_normalize = normalize
def normalize(rows):
    events, errors = _original_normalize(rows)
    return sorted(events,key=lambda e:(e['at'],-e['row'])), errors
"""),
'R02': ('allocate','Tests catch accepting an expired hold at the exact deadline', """
_original_allocate = allocate
def allocate(opening,events):
    shifted = [dict(e,ttl=e['ttl']+1) if e['op']=='hold' else dict(e) for e in events]
    return _original_allocate(opening,shifted)
"""),
'R03': ('report','Tests catch counting sold events instead of units sold', """
_original_summarize = summarize
def summarize(outcomes,balances):
    result = _original_summarize(outcomes,balances)
    for t in result['tenants']:
        t['sold_units'] = sum(o['status']=='sold' and o['tenant']==t['tenant'] for o in outcomes)
    return result
"""),
'R04': ('pipeline','Tests catch the original relay dropping repeated-ID events before allocation', """
_original_reconcile = reconcile
def reconcile(payload):
    from holdledger.normalize import normalize as _norm
    events, _ = _norm(payload['rows'])
    seen, remove = set(), set()
    for e in events:
        if e['id'] in seen:
            remove.add(e['row'])
        seen.add(e['id'])
    keep = [i for i in range(len(payload['rows'])) if i not in remove]
    out = _original_reconcile(dict(payload, rows=[payload['rows'][i] for i in keep]))
    # Removing inputs should alter inventory and reports but not renumber
    # retained outcomes or parse errors. Relative chronological order is stable.
    for group in ('outcomes','errors'):
        out[group] = [dict(item, row=keep[item['row']]) for item in out[group]]
    return out
"""),
}
