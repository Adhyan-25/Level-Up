# DispatchDesk: six ways to ask for the same migration

**All six implementations passed the same 52 hidden behavior checks.** The standard prompt tied the expert prompt, project instructions, supplied test-first guidance and combinations. Use the standard prompt if passing this particular suite is your only criterion. These results do not establish that the prompts are equally effective in general.

## The task
Repair an offline task board after a data-format change. Old boards must remain readable. Sync requests must reject invalid batches without half-applying them, count exact replays and preserve deletes when a client reconnects. The baseline prompt already directs the model to the release notes and API contract and asks for regression tests and a handoff. [Read the original assignment](starter/TASK.md).

| ID | Supplied treatment | Hidden checks | New test methods* | Inspect |
|---|---|---:|---:|---|
| c01 | Standard prompt | 52/52 | 7 | [Source](code/c01/board/api.py) · [Receipt](proof/c01.json) |
| c02 | Expert prompt | 52/52 | 6 | [Source](code/c02/board/api.py) · [Receipt](proof/c02.json) |
| c03 | AGENTS.md | 52/52 | 7 | [Source](code/c03/board/api.py) · [Receipt](proof/c03.json) |
| c04 | Supplied TDD | 52/52 | 9 | [Source](code/c04/board/api.py) · [Receipt](proof/c04.json) |
| c05 | Expert + TDD | 52/52 | 7 | [Source](code/c05/board/api.py) · [Receipt](proof/c05.json) |
| c06 | Expert + AGENTS.md + TDD | 52/52 | 6 | [Source](code/c06/board/api.py) · [Receipt](proof/c06.json) |

*Static count of added Python test methods, not assertions, coverage or a separate quality score. Production source hashes differ for all six submissions. A test name can contain multiple cases.*

## What was measured
There was one generated implementation per arm and one task. The 52 checks were reused for every arm, not 312 independent trials. Coverage: read (4), routing (3), validation (26), revision (6), boundary (2), migration (2), atomicity (5), lifecycle (3), integration (1). The suite included a read→sync→JSON reload→read journey. Concurrency, corrupt stored input and URL decoding were out of scope.

The expert prompt adds a checklist and migration reasoning; AGENTS.md supplies repository conventions; SKILL.md supplies explicitly requested, benchmark-authored test-first guidance. This is not native skill activation or a test of a third-party skill. The design omits two of eight possible factor combinations. [Prompt inputs](treatments/common.txt) · [Expert suffix](treatments/expert-suffix.txt) · [Project guidance](treatments/project-guidance.txt) · [TDD guidance](treatments/tdd-guidance.txt) · [Assignment matrix](proof/arm-map.json).

## Why the scores are credible, and where they stop
Before scoring, the evaluator verified every frozen starter/reference hash and the grader/calibrator hashes, then replayed the controls: broken starter 4/52 hidden (2/4 visible), reference 52/52 (4/4 visible), 10/10 deliberately defective variants caught by their intended check. The grader scored opaque candidate IDs before opening the arm assignment. Each ID ran twice in separate offline, read-only processes with unchanged source and byte-identical receipts. One run per arm means no variance estimate; rerunning the judge is not another generation.

All scores hit the ceiling. Passing real defects in controls shows sensitivity to those defects, not that the suite distinguishes strong implementations. No authoring time, token counts or prices are verified in this grading record. Test-process duration is **not** generation time. Additional tests or longer source are not evidence of quality by themselves. A more informative rerun would use unseen tasks, several independent generations per arm and recorded authoring telemetry.

[All 52 decisions × 6 arms (CSV)](proof/checks.csv) · [Frozen hashes](proof/freeze.json) · [Calibration](proof/calibration.json) · [Pre-unblinding score seal](proof/blinded-seal.json) · [Source and receipt fingerprints](proof/arm-metrics.json) · [Commands and scope](proof/method.md).

For a candidate's own tests, enter its folder under code/ and execute `python3 -B -m unittest -v`. That is not the hidden grader. The held-out grader and reference were not released in this public package, so the exact hidden result is inspectable, not independently reproducible from this download alone.
