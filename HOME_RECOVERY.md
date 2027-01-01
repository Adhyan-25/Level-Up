# Home recovery · 1 January 2027

**Read this before older handoff directions.** The native Coach comparison was stopped by workspace credits. It is finished as recorded, not a missing score to fill. Do not rerun its frozen launcher or substitute a model. Preserve the integration checkout and previous evidence.

## Recorded result

[Report](public/research/coach-home.html) · [All six assignments](public/research/coach-home.json) · [Exact tested skill](public/research/coach-home-skill.md).

Same difficult opt-out migration, same vague prompt and requested GPT-6.3 Astra High in Codex CLI, independent fresh projects, three alternating pairs scheduled, 600 seconds per attempt, no retries. The installed treatment includes Coach, a project rule and SessionStart hook configuration; it is not a skill-only comparison. The failure mode had been identified in an earlier migration trial.

| Completed pair | Checks | CLI seconds | Total tokens | Uncached tokens |
| --- | ---: | ---: | ---: | ---: |
| Plain | 15/15 | 188.719 | 322,238 | 22,770 |
| Installed Coach | 15/15 | 287.203 | 539,199 | 39,262 |

Both second-pair attempts stopped for credits with no grade or terminal token usage. Third pair never launched. One complete pair tied on correctness; Coach used more tokens and time. Full skill delivery before the first recorded edit was verified for the completed Coach run. It created HANDOFF.md and updated AGENTS.md without a request for notes; plain did neither. No cross-session recovery or hook firing was tested. Actual served model and cost unknown. CLI time includes startup, excludes setup/grading; pair durations overlap.

Protocol SHA-256 `8fc860b622330316ba6ce104866b1b7cc4945b646d56f558ad5c6cb4d2bfacd8`. Frozen checker SHA-256 `6b6b901c492c848ba6c8497e1527acfd04fe89c572478d6da5e0158259ce8438`. Starter control 8/15, reference 15/15. Independent replay matched 60/60 recorded verdicts on those controls and the two saved complete fixes. Four receipt hashes verified. No new solver calls, public raw receipts or fixture archive. JSON SHA-256 `601dafc57ed74d3ded42857eb353c81af6a17fa715c01ad5b5e1fd7a048b5beb`; tested original Coach SHA-256 `358f93bd61c52cc4bf11bb4ebdc9f151f3d7b4d073c91b03276f836bfc761eb7`.

Home now shows only the completed pair and reports all six assignment statuses. The earlier camera demo remains accessible, labeled as different workflows (extra tools and later edits), not a test of this Coach revision. Earlier evidence and downloadable Coach bytes unchanged.

## Independent source review

- [Graphify hosted Codex plugin](https://docs.graphify.com/integrations/codex): documentation and manifest present; callable MCP and indexed Level Up revision unverified. The open-source engine's [six ERPNext code Q&A questions](https://github.com/Graphify-Labs/graphify/blob/v0.9.19/BENCHMARKS.md#results-code-intelligence) reported key-fact coverage from 70.8% to 82.0% when graph search was added to grep/read, with [about 1.3× grep/read tokens](https://github.com/orgs/Graphify-Labs/discussions/1328) and nearly equal reported cost. This is neither a Level Up implementation trial nor a benchmark of the hosted plugin.
- [Agent Skills](https://agentskills.io/specification) specifies a file format. Coach's exact 11,591-byte revision passed OpenAI's bundled structure validator; official skills-ref unavailable. Setup targets `.agents/skills/level-up-coach/SKILL.md`. Format validity is not effectiveness. In [Vercel's Agent Skills collection](https://github.com/vercel-labs/agent-skills), only the supplied Web Design Guidelines text was measured here: 54→60/60, 14,251→23,822 tokens. Other four skills not verified as native activations; no stack claim. See [skill evaluation guidance](https://agentskills.io/skill-creation/evaluating-skills). No new installations, scores or defaults.

## Validation and next action

Isolated cloud build preflight, release/evidence checks (524 files) and archived v3 contract passed. Independent Windows headless Chrome 159.0.8154.113 / Playwright 1.62.1 passed coach-home (four widths), home-edges, store-preview, redesign-access, focused-pages and landing-acceptance (23/23). A supplemental keyboard check discovered a report Back focus issue at all four sizes; minimal restoration fix added while retaining Home top-of-page navigation. The corrected build then passed all four targeted reruns (exit 0): coach-home at 320×568, 390×844, 844×390 and 1366×768, including direct root entry and keyboard Back returning focus without scrolling; return-home desktop/mobile; home-edges; focused-pages. All 533 transferred QA entries matched checksums, including 524 built files. The only built change after the six initial suites was app.js (SHA-256 `d6c8bf3779f4da16af502e3b4be3e5bbbf9480721434930887d5da967567ce14`). Final build preflight, release/evidence and v3 checks reran successfully.

Branch integration and production verification pending. No full remote CI, physical-device testing or installer rerun; installer bytes unchanged. Publish only the reviewed isolated patch, verify branch head first, preserve original dirty checkout, then verify production separately. The frozen result needs no more solver runs.
