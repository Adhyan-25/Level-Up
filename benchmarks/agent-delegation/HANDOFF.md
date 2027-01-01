# HoldLedger delegation benchmark — handoff to Ullu

**Ready for independent review, not production.** Everything lives under `benchmarks/agent-delegation/`; do not add this to the shared navigation, Coach, public directory, build entries, or deployment until separately approved. `index.html` is a standalone offline result page with the exact `results.json` embedded. The original Level Up base is `4a3c035188c05814d6dff33cd88448ad17222bb5`. No shared UI, Coach, or production source was edited.

## What happened

The registered native Codex CLI study launched one single-role process and four team-role processes. All exited 1, with read-only error categories, before any started thread or completed turn; no code changed and no usage was returned. Its preserved `native-cli/` receipts are **infrastructure evidence only**, not competitive outcomes. The exact filesystem path that failed is unverified. There was no retry of a started model session.

Before any actual solver started, a distinct Dot fallback protocol was frozen. Fresh single solver vs three concurrent specialists (normalization, allocation, report), followed by a fresh integrator, using the same public HoldLedger specification, starter bytes, requested GPT-6.2 Astra model and Ultra effort, and a 720-second wall/aggregate participant budget per condition. Specialist caps: 150 seconds each, integrator 270; single cap 720. Public shell/tests allowed; task directories were procedurally isolated, not adversarially sandboxed. No hidden grader feedback or model retries; grading after both submissions sealed. Six Astra Ultra setup/review agents were not contestants. Model-served attestation and hidden provider compute are unavailable. The two conditions use the same requested model/effort, not necessarily equal compute.

## One actual paired observation

| Metric | Single | Team |
| --- | ---: | ---: |
| Component correctness | 15/15 | 15/15 |
| Integration checks | 5/5 | 5/5 |
| Regression score | 5/5 | 5/5 |
| Frozen mutations killed | 4/4 | 4/4 |
| Public + authored tests | 14 | 16 |
| Observed arm wall to seal | ~103 s | ~140 s |
| Observed participant-second proxy | ~74 s | ~128 s |
| Factual specialist handoffs | 0 | 3 |
| Scope conflicts / rejected changes | 0 | 0 |
| Integration checks failed | 0 | 0 |
| Tokens / billed cost | Not available | Not available |

Both fixed the signposted adapter bug: dropping events with repeated IDs across tenants and bypassing expiry progression. The integrator also changed CLI behavior and added end-to-end tests; zero specialist paths had to be rewritten. Those extra CLI changes are code-review context, not an extra frozen-score win. Both regression suites kill all four faults; 5/5 includes a clean authored-test baseline, not line coverage. More tests alone do not demonstrate broader verified coverage. The team deliberately used a parallel specialist/integrator topology; the single solver worked alone. Single was faster for this observation with equal measured scores. One task, nonrandom order, no repetitions: no general agent-count recommendation or native Codex performance claim follows.

Wall time is dispatch-to-seal, includes orchestration, scheduling and root observation/attachment delays, and is not inference latency. Participant elapsed uses the latest observed spawn acceptance and observed completion, not CPU time. Earlier dispatch bounds give observation windows of 74–87 s single and 128–158 s aggregate team; true worker completion can precede root observation. Team handoff delay from last observed specialist completion to integrator dispatch was approximately 12–21 s; actual file merge ~5 ms, not total coordination overhead. All recorded time windows fell within the caps. The JSON retains original observations at their recorded precision; use approximate rounded figures publicly.

## Replay (no new model calls)

From this directory, on Python 3.11+:

```sh
python -B replay_proof.py proof.zip --grader-manifest-sha256 405d4abf9ca3969ab0c331788b6da9c7c245f5e952fd4a5340f06a14304d4cb5
```

The replay validates archive paths, SHA-256 inventory, frozen grader identity and both saved candidates against the same checks, comparing score partitions and check IDs to the machine record. It evaluates saved source only, does not launch agents. Run in a disposable offline environment for untrusted candidate code; this verifier is not a malware sandbox. `--verify-only` checks the archive without executing archived code. `proof.zip` contains the exact public starter, grader, selfcheck, original native protocol/runner/failure receipts, fallback protocol, method erratum, sealed candidates, grader output, candidate fingerprints, worker contributions, dispatch/merge/handoff receipts, copied public solver assignments and aggregation/replay helpers. There is no private reasoning/session export. The role notes are factual final reports, not full signed session transcripts. Original freeze commit objects and tree evidence are included as local pre-run receipts. GitHub publication occurs after the run; the remote publication commit is not a pre-run timestamp attestation.

Expected replay: both 15/15 component, 5/5 integration, 5/5 regression; unmodified starter control 0/25 and positive reference control 25/25. The frozen grader is public after this handoff; use fresh hidden cases for an independent new trial rather than treating a future rerun as blinded.

Local freeze commit `f61adcf353e6f5e460fe16c79b7acb7dddb6b13c`, fallback commit `332e873667efc6f47965d1e429b163d30eaec849`; grader manifest SHA `405d4abf9ca3969ab0c331788b6da9c7c245f5e952fd4a5340f06a14304d4cb5`; freeze manifest SHA `e31d52e60b53c2145376b714d2636286fdf295441641205cd4e3ba584b3c3cdb`; fallback protocol SHA `196af3a5fa0db91a02de678766e671f911d934d5923ce5319e6420abd5a7a498`. The post-freeze wording erratum corrects a protocol description, not grader logic or scoring.

## Review and integration

1. Open `index.html` directly or serve only this directory: `python -m http.server 8765 --bind 127.0.0.1`, then `http://127.0.0.1:8765/`. No build or network is necessary. The page has deterministic embedded JSON and a file picker fallback.
2. Verify archive hash below, replay, check the frozen sources and candidate hashes. Compare the branch to the pinned base and ensure only the benchmark subtree changes. Review timing caveats, not just the score tie.
3. Integrate as an independent editorial benchmark only after your review. Do not rerun agents to reconstruct these results; if running a new experiment, use fresh hidden cases and label it a distinct study. Do not merge/deploy by assumption.

## Final artifact integrity

`proof.zip`: 170,024 bytes; SHA-256 `f799a65285ad5ad854393f8f49e0c940680656bcfa12cf14582066737ddc61ea`.

`results.json`: SHA-256 `42cb9aa71eee0c1a0f270c225e650ad8cd9444b7c62ecdc66cbbd6bf4a734215`.

`index.html`: SHA-256 `0cdae0d8dd86578f99e22d96a65bbe870dc5b46894c83ebc4bcae3fd1bce8ee0`.

The six review workstreams independently checked the frozen task, grader, protocol, results page, package/replay and methodology. Both saved grades replayed identically; all 22 frozen input digests and both saved submission fingerprints matched. The static HTML embed and DOM logic passed checks using actual results; a real viewport browser screenshot was unavailable in this environment. This branch is an isolated handoff; merge and deployment remain separate decisions.
