# DispatchDesk sync handoff

- Check the exact route, then method. GET returns a sorted, detached live projection; the legacy done flag is a revision-1 tombstone.
- Validate the whole batch and canonicalize titles before reading revision fences. Stage changes in order on copied scalar rows. A stale/gapped/conflicting event discards the snapshot. Only a complete batch replaces its board, even if every event replayed.
- Tombstones keep titles and fences. Next-revision deletes advance even an existing tombstone; a later put revives it.

Verification: the starter failed 2/4 public tests. Adding six regression methods before implementation exposed 31 failures and 5 errors including subtests. After implementation, `python3 -B -m unittest -v` passed 10/10. Coverage includes route/method precedence, malformed JSON shapes, Unicode/batch boundaries, exact replay, rollback and cross-board aliases. The end-to-end test reads ordered legacy tasks, mutates the response, commits a replay-only migration, serializes/reloads JSON, advances and revives the tombstone, then checks input/output isolation.

Limits: assumes well-formed existing storage, single-threaded calls and no URL decoding as specified. Whole-board snapshots use memory proportional to that board. No hidden tests run.
