# Offline board handoff
GET now reads either storage schema without writes and returns sorted live tasks. POST validates the entire batch before checking revisions, stages changes in order, and commits just the addressed board to V2, including replay-only migrations. Deletes retain the title and advance the revision fence.

Reproduced two starter failures (revision gap and legacy tombstone). After changes, `python3 -B -m unittest -v` passed all 11 discovered tests, including seven regression methods covering rollback, input/output isolation, routing, Unicode limits, replay and revival.

Limits: storage must already be well formed; concurrent requests and URL decoding are out of scope. No hidden suite was available to this candidate.
