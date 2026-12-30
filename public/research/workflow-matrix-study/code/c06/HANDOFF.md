# DispatchDesk handoff

- Exact, case-sensitive routing precedes method/body checks. GET projects detached, sorted live tasks without persisting.
- POST validates and normalizes the complete batch before sequencing it against detached rows. Exact replays are counted; contiguous revisions advance (including repeated deletion and revival). Only success publishes the selected V2 board.
- Verification: baseline `python3 -B -m unittest -v`: 2 of 4 passed. The six new tests failed against the starter, then `python3 -B -m unittest -v test_sync_contract` passed all six. Final `python3 -B -m unittest -v` and `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v`: 10/10 each.
- The legacy journey tested a read without migration, a replay-only migration, JSON serialization/reload, tombstone fence advancement, revival, and deletion. Other cases exercised malformed types, Unicode boundaries, conflict rollback, and shared nested rows.
- Scope: well-formed stored JSON, single writer. No recovery for corrupted storage or concurrency. Hidden tests not run.
