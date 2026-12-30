# Offline-board pilot handoff

GET matches the exact route and returns sorted, live records without migrating the board. POST validates the whole batch before simulating revisions in order on a detached snapshot. Only a successful batch replaces the named board. This includes replay-only legacy migration and preserves deleted titles and revision fences.

Verification: baseline `python3 -B -m unittest -v` passed 2/4 (gap rejection and hiding completed legacy records failed). After implementation, `python3 -B -m unittest -v` and `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v` each passed 11/11: four original tests and seven regression tests. Reviewed the candidate-local diff; original fixtures and contracts were not edited.

Hidden tests were not available. Persisted rows are assumed well formed as specified. Staging a POST copies the named board; concurrency and large-board performance were not tested.
