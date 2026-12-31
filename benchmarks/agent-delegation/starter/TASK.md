# HoldLedger: reconcile a pop-up warehouse
Two sales channels replay their audit logs after a network outage. Doors can hold, sell, or release a SKU. Similar-looking IDs from different tenants are normal. Implement a deterministic, offline reconciliation tool in Python 3.11+ (stdlib only). One JSON document in, one out. Do not change the specified data contracts, replace public tests, or hard-code the example.

## 1. Normalize: holdledger.normalize.normalize(rows) -> (events, errors)
Each input row's zero-based list index is its `row`. Recognize these two schemas by the JSON integer `v` (1 or 2, not bool). Ignore additional fields:
| canonical field | v1 key | v2 key |
|---|---|---|
|tenant|tenant|org|
|id|id|event|
|sku|sku|item|
|ref|ref|ticket|
|op|op|action|
|at|at|when|
|qty|qty|units|
|ttl|ttl|seconds|

Trim outer whitespace on tenant, id, sku, ref: each must be a nonempty string after stripping, case-sensitive. Operations must already be exact lowercase strings: v1 `hold,commit,release`; v2 `reserve,capture,cancel` map in that order to the v1 names. Time strings are exactly `YYYY-MM-DDTHH:MM:SSZ` or `YYYY-MM-DDTHH:MM:SS±HH:MM`, ASCII digits, Gregorian-valid date and time, offset hours 00–23 and minutes 00–59; no leap seconds, fractional seconds or timezone-free times. Fixtures use years 1971–2099. Convert to integer UTC Unix seconds. Hold qty and ttl are positive JSON integers, excluding bool; other ops ignore these fields and emit 0 for both.

For each valid row emit exactly `{row,tenant,id,sku,ref,op,at,qty,ttl}`; integer row, at, qty, ttl. Sort events by (at, row) ascending. Do NOT deduplicate here. One error per invalid row, `{"row":index,"reason":code}`, in original index order. First failure wins: non-object or invalid v -> `schema`; any missing/invalid identity field -> `identity`; invalid op -> `op`; invalid at -> `time`; invalid/missing hold qty or ttl -> `quantity`. A bad row does not abort valid rows. Do not mutate inputs.

## 2. Allocate: holdledger.allocate.allocate(opening, events) -> (outcomes, balances)
Opening is valid, possibly empty, unsorted list of `{tenant,sku,units}` with unique (tenant,sku), nonnegative integer units. Strings already canonical. Events are valid canonical events already sorted. Track free, held, sold units separately for each opening key. Initially all units free. No partial holds or sales.

Before EACH event, expire ALL live holds, across ALL tenants/SKUs, with `expires_at <= event.at`: restore quantity to free, remove the live hold. No synthetic expiry outcomes. No later clock: balances reflect the final event instant, or opening if no events. A hold's expiry is its event.at + ttl. Then handle the event using this precedence:

1. Event idempotence is scoped to (tenant,id), regardless of sku or op. If already seen, status `duplicate`; otherwise mark seen immediately, even if a later business validation rejects it.
2. Unknown (tenant,sku) -> `unknown_sku` (never add a balance row).
3. A live hold is keyed by (tenant,sku,ref). For hold: existing live key -> `ref_busy`, else insufficient free stock -> `no_stock`, else move qty from free to held, status `held`. Reuse of a previously released/sold/expired ref is allowed with a new id.
4. For commit/release: absent live hold -> `missing_hold`; else remove the entire hold. Commit moves quantity held->sold, status `sold`; release moves held->free, status `released`.

Emit exactly one outcome per valid event, in input order, `{row,tenant,id,status}`. Emit exactly one balance per opening key, sorted by (tenant,sku) ascending, `{tenant,sku,free,held,sold}`. No other fields. Do not mutate inputs.

## 3. Report: holdledger.report.summarize(outcomes, balances) -> summary
Inputs satisfy the schemas above but may be independently unordered. Return exactly:
- `tenants`: sorted by tenant ascending, include union of tenants in outcomes and balances. Each entry `{tenant,accepted,rejected,duplicates,sold_units}`. accepted counts events with held/sold/released statuses, duplicates counts only duplicate, rejected counts all other statuses. sold_units is SUM of balance.sold, not number of sold events.
- `low_stock`: for all balances with free <= 2, emit `{tenant,sku,free}`, sorted by (free,tenant,sku) ascending.

Return empty lists if nothing qualifies; preserve input objects and order. All text sorts use Python's default string ordering.

## 4. Integrate and test
`holdledger.pipeline.reconcile(payload)` receives `{"opening":[...],"rows":[...]}`, returns exactly `{errors,outcomes,balances,summary}`. Errors are from normalization, not business rejections. Preserve all event rows at component boundaries; the existing adapter has a data-loss bug. `python -m holdledger` reads one valid payload from stdin, writes one JSON object to stdout (key order/spacing immaterial), exits 0. Malformed top-level documents are out of scope. No network, external dependencies, wall clock, randomness, or file persistence.

Add original stdlib unittest regression tests in `tests/test_regression*.py`; assertions should detect incorrect behavior, including interactions across component boundaries. Tests must run offline via `python -m unittest discover -s tests` from the fixture root. Public examples are illustrative, not exhaustive. Outputs must be deterministic, and arbitrary valid inputs within this contract are fair game. Pass both direct API and end-to-end checks.

Quick start:
```sh
python -m unittest discover -s tests -v
python -m holdledger < examples/outage.json
```
The starter is intentionally incomplete. Public smoke tests fail on unimplemented functions until filled in. The example's expected output is in `examples/outage.expected.json`.
