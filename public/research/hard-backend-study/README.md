# Hard backend study: durable job queue

Open **index.html** after extracting the ZIP, in any modern browser. No server or network needed. The report links to all evidence files.

Result: six independent completed candidate outputs (three prompt-only, three with supplied TDD guidance); all six scored 48/48 on the frozen hidden grader and 3/3 on the critical gates. All six separately passed the four public tests when independently re-run. This is a tie on measured correctness, not evidence that either approach is universally better. No generation elapsed time, tokens or price was measured. The four-minute cap is not a runtime measurement.

## Evidence structure
- `fixture/public/`: original task, starter implementation and shared public tests.
- `fixture/private/`: revealed frozen grader, driver, reference, protocol, reference/starter preflight and five mutation probes with their receipts.
- `fixture/SHA256SUMS.json`: original frozen manifest. All 22 entries were verified before and after grading; 21 corresponding files are retained byte-for-byte. The original run-instructions file contained an internal location, so only a redacted copy (`HOW_TO_RUN.public.txt`) is distributed. Its original digest remains in the manifest.
- `candidates/A–F/`: sealed implementation, original copied task and public suite, added tests.
- `receipts/A–F.json`: raw hidden grade JSON, matching each digest in the unchanged blind freeze. .exit and .stderr are original run status/stream.
- `receipts/public-suite/`: independently run public test receipts, captured after blind grading.
- `protocol/`: supplied common prompt (private lane directory redacted), exact treatment suffix, original template/suffix hashes, revealed assignment and limitations.
- `summary.json`: aggregate results. Pre-edit test failure evidence is coordinator-reported, not independently reconstructed from candidate transcripts.

## Reproduce locally
Extract into a disposable, offline, restricted environment without secrets. Do not execute unreviewed implementations on a sensitive host. From `fixture/`, run `python3 -B private/grader.py --candidate ../candidates/A/queue_impl.py` and repeat for B–F. The grader uses new SQLite databases per test and separate adapter processes per client. Run the shared public suite from a candidate directory with `python3 -B -m unittest -v test_public.py`. Case execution times vary by host; the published times are grading/test execution times only.

Run `python3 -B verify.py` from the extracted study to check the package, original frozen digests (except the documented redacted run-instructions file), raw grade/source hashes, and blind-seal hash.

The hidden grader is being disclosed after completion. Future blind experiments need a fresh unseen fixture.
