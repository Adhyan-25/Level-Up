"""Compose normalization, event application, and reporting."""
from .allocate import allocate
from .normalize import normalize
from .report import summarize

def reconcile(payload: dict) -> dict:
    events, errors = normalize(payload["rows"])
    by_id = {}
    for event in events:
        by_id.setdefault(event["id"], event)
    outcomes, balances = allocate(payload["opening"], list(by_id.values()))
    return {
        "errors": errors,
        "outcomes": outcomes,
        "balances": balances,
        "summary": summarize(outcomes, balances),
    }
