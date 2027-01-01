# HoldLedger grader v1

**Freeze rule.** Before either timed attempt begins, publish the SHA-256 of
`SHA256SUMS` and record the starter checksum independently. Grade the two
sealed submissions with precisely those files. Do not feed grader outputs,
control implementation or mutant identities to contestants. No retries or
repairs after grading. Do not integrate these directories into the product.

**Replay.** From this directory, on Python 3.11+:
```sh
python -B selfcheck.py --starter ../starter
python -B grade.py /path/to/sealed_submission --output /tmp/result.json
```
No dependencies/network. Script paths work from other directories. Use an
offline disposable environment for code from untrusted sources; subprocess
bounds are a reproducibility aid, not an adversarial sandbox. Linux is the
reference platform. Each check runs freshly imported candidate code in a
separate process with a six-second timeout. The runner allows four CPU seconds,
512 MiB address space and 128 KiB file writes on Linux, fixing the hash seed
and timezone. JSON on stdout is parsed, status must be zero and any unparseable
output fails that case. Reported result exit status indicates grader operation,
not a pass by the candidate. `passed` in the JSON is authoritative.

**Disjoint score axes; one point per passing check within each group.**
- **Direct correctness 0–15**, N01–N05 normalize, A01–A07 allocate, S01–S03
  summarize. Each case invokes one stable API on independent inputs (so a
  parser failure does not sink the allocator score). Checks use literal
  expected outputs, exact field sets, JSON types and array order, ignoring
  JSON object key order. The same checks compare inputs before and after the
  call (all 15 require structural nonmutation).
- **Integration 0–5**, I01–I03 pipeline, I04–I05 actual entrypoint over
  stdin/stdout. I01 and I03 exercise ID collisions or repeat preservation;
  I02 crosses the expiry/normalization boundary; I04 and I05 exercise the CLI.
  End-to-end failure can be caused by a component or by glue: report
  mismatches, not a speculative diagnosis or five distinct root bugs.
- **Authored regression protection 0–5.** R00 requires discoverable original
  `tests/test_regression*.py` tests, at least one active test, no failures,
  errors or unexpected successes on the unchanged submission. R01–R04 each
  introduce one boundary fault independently into a fresh temporary copy:
  reverse same-time ordering; expire a hold one second late; count sale events
  instead of units; drop normalized repeated-ID inputs before allocation (original
  relay bug), retaining original input indices for surviving valid/invalid rows. Count a kill only if R00 passed, the same number
  of tests run, at least one assertion now fails, and there are no test
  errors. Import errors, timeouts and empty collections do not earn credit.
  Regression is deliberately not line coverage and a surviving mutant is not
  proof the feature was implemented incorrectly.

**Controls.** The unmodified starter should score 0/15, 0/5 and 0/5. Separately,
`selfcheck.py` materializes a compact independent positive-control
implementation and four regression controls in a temporary directory. It must
score 15/15, 5/5, 5/5, including all four mutant kills. This validates the
harness and literal expectations; it is NOT a third competitive attempt.
`cases.json` contains ID, intent, arguments and gold answer for every
acceptance case; its data were set before positive-control execution.
`mutants.py` and `checks.py` define the exact regression instrumentation.

Report wall time, token availability and coordination separately; these are
not eligibility conditions or mixed into the software correctness score.
One paired observation cannot establish a general ranking of agent counts.
