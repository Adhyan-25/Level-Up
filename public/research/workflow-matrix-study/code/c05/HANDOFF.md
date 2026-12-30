# DispatchDesk migration

Contract checklist:
- Route first; GET projects sorted live rows without writing. Legacy done flags are revision-1 tombstones.
- Validate every event and trim titles before looking at revisions. A malformed tail takes precedence over a conflicting prefix.
- Evaluate changes in order on detached rows. Replays leave the fence in place; a next-revision delete advances it and keeps the title.
- Commit only the target board, once, including replay-only migration. Requests, responses and unrelated boards retain no mutable aliases to newly persisted rows.

Verification: baseline `python3 -B -m unittest -v` had two failures (legacy completed row and missing-row gap). Added seven contract tests before implementation; the focused run reported 33 subtest/test failures and five errors. After the changes, the seven focused tests passed and both `python3 -B -m unittest -v` and `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v` passed all 11 tests. The legacy journey checked a nonmutating read, failed write, replay-only commit, JSON round trip, tombstone advance and revival. Other tests include malformed values, maximum batch and Unicode title lengths, shared persisted boards, request/response edits, and speculative rollback.

Scope: assumes well-formed persisted JSON per contract. No concurrency, URL decoding, disk durability or hidden-suite verification.
