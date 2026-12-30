The board API now enforces exact routes and methods. GET projects sorted live rows without rewriting legacy storage. POST validates the entire batch before checking sequential revisions in a detached working copy; it commits only on success, preserves tombstones and distinguishes exact replays from advances.

Before implementation, the four public tests had two failures (legacy tombstones and missing-row revision gaps). Nine added regression methods also failed on the starter before any implementation edit. After the changes, the focused regression run passed all nine and `python3 -B -m unittest -v` passed all 13.

Only local behavior was verified. The implementation assumes well-formed persisted JSON and a single writer, as specified; atomicity here does not protect concurrent writers.
