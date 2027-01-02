# Level Up — Research Findings

## Scope

Level Up compares coding-agent techniques under matched tasks, then uses the evidence to improve Coach. This document records aggregate results and methodological limitations. Raw fixture contents, hidden graders, private run artifacts, replay archives, personal data, and exact execution transcripts are intentionally not included. The website presents findings and selected sample screenshots; an omitted artifact is not evidence of a failed benchmark.

## Current findings

| Experiment | Technique comparison | Observed result | Interpretation |
| --- | --- | --- | --- |
| Durable multi-tenant job queue | Just prompt vs supplied TDD guidance, three independent outputs per condition | All six passed 48/48 and every critical gate. | Correctness ceiling; no correctness winner. Generation time, tokens and cost were not independently measured. |
| Offline-board workflow migration | Just prompt, expert prompt, AGENTS.md, supplied TDD, expert + TDD, expert + AGENTS.md + TDD | All six passed 52/52 hidden checks on repeat grading. | Ceiling tie; a single generation per condition does not establish that extra guidance is beneficial. Not a full factorial experiment. |
| Context/version migration | Just prompt, expert prompt, supplied context, combined treatment | All four passed 70/70. | No correctness difference measured; supplied context is not proof of native Context7 activation. |
| NightDispatch parser, V2 | Just prompt, expert prompt, TDD and combined | Each passed 36/36 behavioral checks and 15/15 mutation checks. | No measured correctness lift. Observed orchestration timing is not provider inference latency. |
| Flipbook property-based test writing | Just prompt, expert prompt, supplied TDD and combined | All four caught 12/12 planted faults across three seeds and passed both valid implementations. | Test-writing correctness ceiling; no general winner. |
| Markdown context optimization | Original document vs Markdown representation | All 32 target facts retained, with 67% fewer context bytes. | Useful for this document; context bytes are not provider token usage. Rendering and tables may need separate preservation. |
| HoldLedger agent delegation | Single agent vs four-agent team on the same warehouse reconciliation task | Both passed 25/25. Wall time approximately 103 s vs 140 s. | Single agent completed sooner on this one trial; neither correctness nor this time result supports a universal routing rule. Tokens and cost not recorded. |
| Framed decoder | Just prompt, typed API contract, boundary examples, both | Each passed 60/60. | The extra techniques did not improve measured correctness on this task. |
| Booking bug guidance | Just prompt vs supplied TDD guidance | 35/35 each; recorded 93.03 s vs 29.83 s; 12,677 vs 13,608 tokens. Excluding review wait: 55.25 vs 29.83 s. | A time-quality-cost tradeoff on this paired observation, not a universal effect. |
| Coach planner holdout | Earlier vs revised deterministic planner | 19/28 vs 22/28 expected task categories; both respected four permission profiles. | Better category routing on this example set; not evidence of completed coding-task quality. |

These measurements were obtained in different studies with different protocols. They should not be pooled or used as a cross-study leaderboard. A full-score tie is reported rather than turned into an invented ranking. Unless shown, token, time and cost figures are unknown; elapsed orchestration time, file bytes and test counts are not substitutes.

## Short requests in Claude Code

[Combined Coach report](public/research/coach-trials.html#claude-rough) · [20 observed sessions](public/research/claude-rough.json) · [draft 3 instructions](tools/coach-next/draft-3-rule.md). Claude Code 2.1.231, Sonnet 5.6 medium, one run per observed setup and task on 1 January 2027. The main CLI usage includes input, cache writes and output in the uncached measure, plus cache reads in total. Model usage also lists auxiliary Haiku 4.5 calls. Receipt hashes refer to session IDs. Permission denials occurred. All 20 distinct terminal results matched the recorded usage, rule files and prompts. Codex independently reproduced every score and failed check on a temporary copy of each saved submission.

| Set | Setup | Checks | Uncached | Total | Summed seconds |
| --- | --- | ---: | ---: | ---: | ---: |
| Four written-spec pilots | Plain | 47/47 | 89,956 | 408,138 | 152.3 |
| Four maintenance fixes | Plain | 34/35 | 52,398 | 572,205 | 143.1 |
| Four maintenance fixes | README | 34/35 | 53,892 | 451,216 | 128.0 |
| Four maintenance fixes | Draft 3 | 35/35 | 68,706 | 609,135 | 175.4 |
| Two app pilots | Plain | 32/34 | 35,352 | 326,517 | 94.2 |
| Two later apps | Draft 3 | 32/34 | 54,560 | 309,604 | 142.2 |

Only the four maintenance tasks have all three conditions. Both rules were supplied in CLAUDE.md. The extra point was rejection of an unknown order status. All three fixed the reported refund issue. Draft 3 took 31% more uncached tokens than plain. The app comparison spans two phases. Draft 3 used 54% more uncached tokens despite 5% fewer total tokens. Three app submissions missed the long-entry check and one missed the target-size check. No draft promotion or price inference.

The initial runner hash started with `2514e351`, while the reviewed runner starts with `a177e2f0`. The initial manifest did not lock every grader and starter. The corrected checker (`73538a9db5b3766a87f73650271759ba93e3f0e35cfe9b3d575512ab86a5cc46`) tolerates a missing cancellation field for the unknown status while still requiring explicit false on a partial refund. It produced 8/9, 8/9 and 9/9 on the same saved refund submissions. Codex copied the toolchain and overlaid starter, symptom, careless, plain and full controls for each of three levels in a disposable folder. All 15 met the expected discrimination and all 22 frozen source hashes stayed unchanged. The original type study is untouched.

## README baseline in Codex

On 1 January 2027 we compared two experimental project rules and installed skills with the same [published README rule](public/downloads/level-up-coach-auto/readme-rule.md). [Coach trials](public/research/coach-trials.html) presents each comparison separately. Each had four new tasks, two setups and two rounds in reversed order. Codex CLI 0.180.0 recorded GPT-6 Luna low in fresh workspaces. GPT-6.3 Astra Ultra subagents helped prepare tasks. We fixed inputs, checks and schedules before each series. Identical ordinary requests within a task, no pilots or replacements. Each change combines a new project instruction with a guide, so the effect of the trigger alone is unknown.

| Comparison | Checks | Full runs | Uncached input + output | Cached input | Total tokens | CLI seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| README on Focus tasks | 88/88 | 8/8 | 56,435 | 426,708 | 483,143 | 323.955 |
| [Focus](public/research/coach-focus.json) | 81/88 | 4/8 | 56,079 | 374,351 | 430,430 | 284.625 |
| README on Check tasks | 70/94 | 1/8 | 58,271 | 450,714 | 508,985 | 345.499 |
| [Check](public/research/coach-check.json) | 74/94 | 1/8 | 56,269 | 417,500 | 473,769 | 300.045 |

Uncached input plus output is the primary measure. Total includes cached input once. Reasoning is part of output. CLI seconds are sums across sessions, up to three running concurrently. Price and quota impact unknown. We checked persisted files and reran the public checks on every result. We counted complete guide text in tool output separately from listing the skill or loading AGENTS.md.

**Focus.** The guide appeared on first inspection on 3/6 intended runs and before editing on 5/6. Both simple runs skipped it. The README itself appeared before edits on 7/8 baseline and 8/8 Focus runs. Focus tied four runs and lost four. All 16 saved files passed the public checks. Focus saved 356 uncached tokens overall. On intended tasks it cost 372 extra and scored 68/74 against 74/74. Starter, partial and reference scores were 3/4/7 for size, 3/7/11 for packing, 2/5/13 for exports and 2/8/13 for leases.

**Check.** All 16 first inspections returned the README. The guide arrived on all six intended first inspections and on both progress labels. Seven reads preceded edits. The second progress run read the full guide but issued no edit or test, then reported success. The recorded `late` means the verifier lacked a first edit to compare against. The starter scored 2/7 and failed the public test. That pair contributed 1,139 of 2,002 uncached tokens saved. Across intended tasks alone, 58/80 rose to 66/80 and 47,284 tokens fell to 46,444. One win, four ties and three losses overall. Printer retries rose from 3 to 13 in round one and fell from 10 to 9 in round two. Cards tied, history lost one and progress lost four. Starter, partial and reference scores were 2/3/7 for progress, 2/4/12 for cards, 1/8/14 for history and 1/6/14 for printer retries.

Neither version met the default criteria. Check opened too broadly, regressed on two tasks and failed to gain in both rounds. Keep both kits optional. The records include protocol and input hashes. Separate post-run verifier and exporter SHA-256 values for Focus are `5820c73e7caa722c1493e569e6557678dfb595644adcf2d6d4fccdada6dd1dee` and `bb646ea141c98e142fc05f51b6bd8ec3b28651923061ed1542de7c60b644ca88`. For Check they are `9cf55c888973268c62d503530ba68c11064f55d542dc43eeaa73fac904193b6d` and `e67db00a833b88ee39a52a47b363056519c4395d11c38bf3444067fe3d61cf57`.

## Coach Auto

[Combined trials](public/research/coach-trials.html) and [Auto records](public/research/coach-auto.json), 1 January 2027. Codex prepared a button label task. Three subagents created subtitle export, seat reservations and event delivery tasks. The four starters, partial fixes and references scored 1/5/6, 2/6/10, 4/8/13 and 4/8/13 respectively. Six excluded plain pilots scored 6, 12, 10 of 13 for seats and 13, 11, 13 of 13 for events. Only seats qualified with at least two imperfect pilots.

Codex CLI 0.180.0 reported GPT-6 Luna low. Fresh Windows Git projects, Node 22.23.2, workspace-write, automatic review, prefer_mxc enabled, web search, nested agents and memory reads disabled. Two rounds reversed submission order with up to three concurrent sessions. Same prompt except the explicit full Coach prefix. The README rule in AGENTS.md requested a combined first inspection and verification after editing. Auto used that same instruction plus the conditional guide path. It tests the combined setup. Full README exposure occurred in 3/5 matched plain sessions, 5/5 README, 5/5 Auto and 4/5 explicit. We checked pre-edit skill delivery, artifacts, runtime usage and public and hidden tests independently.

| Setup | Checks | Complete solves | CLI seconds | Tokens | Cached input included |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plain | 32/45 | 3/5 | 191.843 | 321,636 | 291,072 |
| README rule | 43/45 | 3/5 | 173.969 | 260,287 | 229,967 |
| Auto | 38/45 | 2/5 | 168.923 | 239,889 | 208,753 |
| Full Coach by name | 44/45 | 4/5 | 227.219 | 433,801 | 378,078 |

The 300-second runs had a 400,000-token review threshold. One quota failure among 24 attempts stopped the second Auto seat session after reading and editing. That attempt is unscored with no final token count. After the interruption we restricted the comparison to the five matched task-round combinations per setup. The other seat results remain in the records and report. No replacement runs. CLI time includes startup and excludes grading. Prices and subscription effects are unknown.

Codex read Auto twice in five completed runs, once more before interruption, and skipped both simple changes. Searching for the path without reading it in the second subtitle run counts as a miss. Two failed PowerShell writes on the label task, plain and Auto, left the starter unchanged at 1/6. Both had successful prior reads. One plain response incorrectly claimed success. Auto reported the failure. A compound command including a test does not prove the test executed. Score the actual saved files. The subtitle and seat misses shared by README and Auto concerned an empty mute and conflicting retries.

Auto used 25.4% fewer total tokens than plain and 44.7% fewer than full Coach. Against plain, cached input fell by 82,319 tokens and the total fell by 81,747. Uncached input plus output rose by 572 tokens (1.9%). The five matched runs used 30,564 uncached input plus output tokens for plain, 30,320 for README, 31,136 for Auto and 55,723 for full Coach. Both measures include output once. Neither determines cost or quota. Auto did not beat README on correctness or completely cover the intended triggers. No repeated hard improvement was established. The [tested option](public/downloads/level-up-coach-auto/coach-auto.zip) and [README rule](public/downloads/level-up-coach-auto/readme-rule.md) remain voluntary. No Claude Auto trial was run. Preserve earlier study denominators when showing them together.

## Installed Coach in Codex

[Report](public/research/coach-codex.html#installed) and [33 run records](public/research/coach-installed.json), 1 January 2027. This tests the [archived installed edition](public/research/coach-installed-skill.md), SHA-256 `e5960eb2cb0e9b4f3da87c0e7ed711bc448da4f4200d312f3a0977f7497bffd2`. The installation, project rule and explicit invocation are three separate interventions. Keep this series apart from draft 2, the earlier individual skill trials, Claude Code and Duet.

| Setup | Full body before edit | Checks | All checks passed | CLI seconds | Total tokens | Cached input included |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Plain | 0/6 | 50/60 | 2/6 | 195.235 | 342,929 | 309,110 |
| Installed alone | 0/6 | 50/60 | 2/6 | 228.768 | 395,213 | 358,179 |
| Installed with conditional AGENTS.md rule | 1/6 | 44/60 | 1/6 | 190.843 | 364,943 | 323,003 |
| Installed and explicitly named | 6/6 | 58/60 | 4/6 | 245.904 | 573,364 | 503,191 |

Installation alone produced six listings and no observed reads. The conditional rule prompted reads on the two hard refund runs. One shell command printed the whole file but the model received a shortened response missing 1,590 tokens. It counts as partial exposure separately from the one complete read. The rule itself advises a direct approach to easy tasks. Explicit prompts added only `$level-up-coach` before the request. The full installed file appeared before work in all six sessions. Receiving text does not establish that each instruction was followed.

Plain, installed, rule and explicit scores respectively were 12/12, 12/12, 10/12 and 12/12 on the basket badge, 13/20, 12/20, 13/20 and 20/20 on calendar gaps, and 25/28, 26/28, 21/28 and 26/28 on partial refunds. The explicit group used 67.2% more total tokens and 12.6% more on easy. It gained one refund check in the first round and tied in the second. No setup earned default use. The frozen threshold required repeated hard gains, no task regression, perfect easy and medium scores and at most 10% extra easy tokens. Installation alone tied despite 15.2% more tokens. Timing and token differences include variation in tool use and runs that stopped early.

Exploratory observations. Only the explicit calendar runs received the whole README before editing. In round one both plain and project-rule calendar runs claimed a change and a passing test after successful reads, but neither edited or ran the test. We graded their actual unchanged files at 4/10 each. The other 22 scored runs changed the implementation and ran the public test. All eight refund fixes passed that example. Seven replayed caller-mutated receipts. No refund solution passed every hidden check. Repeated failures of the same invariant are correlated.

Codex and three subagents prepared five new tasks. Starter, partial and reference controls scored 2/4/6 on the badge, 4/7/10 on the calendar, 3/8/14 on refunds, 1/5/13 on redirects and 4/8/13 on cache invalidation. Nine independent plain pilots were excluded. Refunds qualified at 13, 13 and 12 of 14. Redirects scored 13, 12 and 13 of 13. Cache scored 13, 13 and 0 of 13. A deferred loader violated the synchronous start condition shared by many checks. Only refunds missed checks in at least two pilots.

CLI 0.180.0 reported GPT-6 Luna at low effort. Each session used a fresh Windows Git project, a 300-second limit, local tools, automatic approval review and a workspace-write sandbox with prefer_mxc enabled. Three preliminary launch or provisioning failures were unscored. A separate smoke passed a verified file edit and Node check. We disabled web search, memory reads and nested agents and ignored user config for the trials. We verified project hashes, prompt and skill context, distinct sessions, tool records, usage and Node 22.23.2 regrading. Other available skills were not globally removed. No run crossed the 400,000-token review threshold. Time sums CLI duration including startup, with up to three concurrent runs, excluding external grading. Each task had two rounds with reversed submission order. Totals include cached tokens once. Prices and subscription impact are unknown. Raw projects and traces remain private.

## Codex Coach draft 2

[Results](public/research/coach-codex.html) and [per-run records](public/research/coach-codex.json) for 1 January 2027. This is a separate supplied-guidance experiment. Keep it outside the native Codex, Claude Code and Duet counts.

Codex CLI 0.180.0 reported GPT-6 Luna at low effort. A preliminary Windows file-access check failed, so the experiment used identical inline project files and structured JSON replacements. No tools ran in the scored sessions. Only the guided arm received the draft 2 body and conditional pointer via project AGENTS.md. The full guidance was present even on easy tasks. This design measures supplied text, leaving selective skill loading and interactive debugging untested.

Three Codex subagents each prepared one hard case and its grader. Before generation we verified that five starters and five symptom-only patches failed and all five reference solutions passed. For each hard task, two of three plain pilots had to miss a behavioral check. Retry pilots scored 11, 11 and 0 of 12. A Set lookup error caused the zero. Saved projects scored 7, 10 and 7 of 11. Offline sync scored 12 of 12 three times, so it dropped out. These nine pilots never enter paired totals.

Two new pairs per task reversed order. All 25 CLI records were checked for independent thread IDs, identical per-task prompts, actual instruction context, model, effort, token counters, outputs and hashes. Regrading in Node 22 reproduced every score. Each session had a 210-second cap. Times below sum elapsed CLI seconds including startup, excluding grading. Up to three ran concurrently. Input includes cached tokens once. Price and subscription consumption are unknown.

| Task | Plain checks | Guided checks | Plain / guided tokens | Plain / guided seconds |
| --- | ---: | ---: | ---: | ---: |
| Easy inbox | 12/12 | 12/12 | 25,764 / 26,418 | 13.796 / 14.828 |
| Medium catalog | 18/18 | 18/18 | 26,256 / 26,909 | 18.218 / 20.813 |
| Hard retries | 22/24 | 23/24 | 28,418 / 28,977 | 31.860 / 28.750 |
| Hard saved projects | 14/22 | 14/22 | 29,363 / 30,030 | 47.516 / 48.141 |
| All scored runs | 66/76 | 67/76 | 109,801 / 112,334 | 111.390 / 112.532 |

The threshold for further native testing was met. Hard checks rose from 36/46 to 37/46 without a lower task total. Easy and medium were perfect and easy tokens rose 2.54%, within 10%. Seven pairs tied. Two rounds on selected tasks cannot establish a general gain. Both plain retry attempts missed reentrant dispatch. Guided missed retry identity once. After grading, a separate probe of all four retry artifacts found an extra internal key in pending records after a failed send in the 12/12 guided output only. Scores stay frozen. Every saved-project output missed preservation, ordered edits, independent snapshots and reopening. Keep draft 2 experimental.

## Agentic coding and agent teams

External evidence reviewed on 1 January 2027. No new Level Up team comparison was run. Costs below are specific to each study.

- **Agentic coding and verification.** A [SWE-bench Verified preprint](https://arxiv.org/html/2602.07900v3) compared prompt changes encouraging or discouraging new test files for four models on 500 issues each. Resolution counts changed by 0–13 per model, with no statistically significant difference. This intervention did not measure long-term regression coverage. Give the agent a concrete way to reproduce the issue. Add lasting coverage where the gap matters. [OpenAI’s engineering account](https://openai.com/index/harness-engineering/) describes per-worktree app instances, browser checks and accessible logs. It is a case report.
- **Productivity.** A [Microsoft rollout preprint](https://arxiv.org/abs/2607.01418) estimated about 24% more merged PRs among CLI adopters over four months using an observational comparison. Merges are an output proxy. This does not show a 24% improvement in quality or a saving of developer hours.
- **Coordination.** [ESEM 2026, Table 1](https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.ESEM.2026.18) averaged three runs per configuration on 266 Python SWE-Bench Pro issues. Two agents with shared commit, status and test signals resolved 4.5–5.3 percentage points more than one. The pair without peer updates showed no statistically clear improvement. List-price cost per resolution rose from $0.060 to $0.137 on DeepSeek and from $0.087 to $0.160 on MiniMax compared with solo. Sharing progress made the pair cheaper than the silent pair. Budgets were per agent.
- **Overlapping work.** [CooperBench, Table 5](https://arxiv.org/html/2601.13295v2) deliberately paired features that touch interdependent code. GPT-5 completed 315 pairs solo and 183 cooperatively. These tasks stress coordination. A set of independent reviews poses a different problem.
- **Time and budget.** In a [repository construction preprint, Table 3](https://arxiv.org/html/2611.33893v1), GPT-5.6 Sol with same-model subagents averaged 19.3 vs 26.6 minutes solo on 30 NL2Repo tasks. Mean list-price cost was $11.56 vs $3.02. The mean difference in hidden-test share was +2.9 points with a 95% bootstrap interval of −3.3 to +8.4. On 30 ProgramBench tasks the corresponding durations were 40.2 vs 39.3 minutes. Another [ProgramBench study](https://arxiv.org/html/2610.17471v1) found that planning-only delegation matched full-stage delegation at about half its cost in one setup. Neither establishes a fixed optimal team size.

## Claude Code and Claude Duet trials

[The page](public/research/claude-trials.html) and [records](public/research/claude-trials.json) hold 33 paired tasks, one run per arm and tier. They stay separate from the 39 Codex pairs and from each other.

**Claude Code, native.** Pstack `principle-fix-root-causes` ran in CLI 2.1.231 with Sonnet 5.6 at medium effort. Six fresh sessions, skill installed in both arms, body present only in the guided transcripts. Scores were 8/8 each, 9/9 each, then 6/10 plain versus 10/10 guided. Plain took 45.5 s and 192,441 tokens. Guided took 61.6 s and 326,254, mostly cached input. On high, plain found the related price corruption and asked before fixing it. Guided fixed it unasked. The gap therefore measures scope of action, not detection. Two planned repeats of the high task, same frozen files, scored 10/10 for both arms each time. The lead did not repeat and the skill is not adopted. One earlier attempt never reached a model because the CLI was signed out. Each plain session also made an uncounted Haiku helper call of about 600 tokens. Guided mid and high each had one command denied for writing outside the project.

`principle-type-system-discipline` ran under the same conditions on three TypeScript 6.0.3 tasks drafted by Duet, with a checker written separately. Both arms fixed every bug: 6/6, 7/7 and 7/7. A second, separate score asked whether the same mistake is now caught. Plain scored 0/1, 0/2 and 1/2. Guided scored 1/1, 2/2 and 2/2. Plain took 70.4 s and 348,527 tokens, guided 96.5 s and 384,243. The prompts never asked for prevention and the skill teaches it, so the second score shows a change in behavior, not a failure by plain. The first plain low session read the installed skill file, so it was excluded and repeated with the same score. One planned repeat per tier, with the skill only in the guided folder, again tied every fix. Prevention was 3/5 plain and 5/5 guided, so 4/10 and 10/10 over both rounds. Plain varies from run to run, especially on mid. The TypeScript companion skill was not installed.

**Claude Duet, supplied text.** Nine skills and rules ran as Duet subagents on Opus 5.5, effort not shown, isolated by instruction only. Duet graded with checkers frozen and calibrated before its runs. Scores were not regraded here. Tokens include starting context with no split.

- Ties at full marks: tdd 16/16, diagnosing-bugs 14/14, prove-it-works 14/14, explain-the-number 13/13, careful 16/16, and the Coach maintenance and performance-claim rules at 23/23 each.
- Laziness protocol scored 15/16 guided and 10/16 plain. Both passed every behavior test. The gap is change size and structure, against limits set from Duet's own reference answers. One check also counted docstrings. Repeat before adopting.
- Blast radius scored 16/16 guided and 13/16 plain. Plain lost three points to a missing findings file after naming the same breaks. Treat as a tie.

**Token saving and ICM, Claude Duet.** Three techniques as supplied text on Opus 5.5, three noisy Python bug fixes, one run per arm and tier against one shared plain run. All four arms scored 15/15. Totals were 406,086 tokens plain, 371,030 with an ICM-style folder map (8.6% fewer), 374,063 with output filtering (7.9% fewer) and 386,368 with short replies (4.9% fewer). Times were 118.9, 251.3, 154.4 and 72.6 s. One folder-map run was slowed by a hung command. The map also contained filtering advice, so the two overlap. No repeats, so the order and size of the gaps are uncertain. The [ICM paper](https://arxiv.org/abs/2603.16021) states that no controlled comparison has been conducted. JetBrains reported about 8.5% fewer output tokens from short replies over 86 tasks, against a promoted 65%. rtk-ai's separate ICM memory tool and RTK were not installed. Session settings such as clearing, compaction and effort were not tested.

No skill became a default. Coach gained scoped habits only. Ceiling ties show the tasks were too easy, not that a skill is useless.

## Native Codex trials

### Native Codex skill pilot

[Six paired measurements](public/research/native-skills.html) compare explicit Codex loads with the same plain request at three tiers. The checklist tied on two label audits and gained two rubric points on the third for identifying the impossible bound. Both high-tier answers rejected the claim. The intent skill tied across three goal-set F1 checks. Each guided session used more total tokens. Treat timing as single observations only. One initial pair with no retained native activation receipt, four blocked shell sessions and a quota-blocked attempt are excluded. The [sanitized records](public/research/native-skills.json) retain protocol hashes, individual receipt digests and token counts. The two native files do not establish a full-stack gain.

[OpenAI MCPFS](https://github.com/openai/mcpfs) motivated the local source-specific skill lookup. The [macOS prototype study](https://huggingface.co/datasets/austindixson/mcpfs-flash-ab) used a different runtime and changed prompts across conditions. Its results do not imply local cost savings. The engineering notes adapt Lauren Tan's [scoped comment review](https://github.com/cursor/plugins/blob/af458a9b16b38f5777f6961c27cd628910380dfa/pstack/agents/comment-sicko.md), [Simon Willison's interaction testing](https://simonwillison.net/guides/agentic-engineering-patterns/agentic-manual-testing/) and [Martin Fowler's refactoring workflow](https://martinfowler.com/articles/workflowsOfRefactoring/fallback.html). No separate uplift is attributed to these practices.

### Comment policy · supplied instruction trial

[Three paired repairs](public/research/native-skills.html#comments) tied on behavior, stale-phrase checks and protected comments. The instruction added 47, 47 and 299 total session tokens respectively. Low and mid submissions matched byte for byte within each pair. The high task had ambiguous ordering of rejected duplicates. Both submissions scored 63/64 under the frozen interpretation. No native Pstack reviewer was invoked. No new default was earned. Preserve this result and do not repeat these tasks when testing unrelated rules.

### Native Pstack follow-up

[Measurements](public/research/native-skills.json) include the frozen protocol and source digests, answer codes, keys, CLI output digests and per-session usage. Each of two new individual skills ran once per tier against the same task without invocation. The local subscription CLI 0.180.0 recorded GPT-6 Luna at medium effort. Separate disposable repositories contained the pinned skill only for guided runs. Session messages confirmed the body only in those runs. Skill went first on low and high. Both protocols checked positive and negative controls before generation.

- Question the premise scored 3 vs 0, 0 vs 3 and 0 vs 0 in plain then guided order. The first response pair identified the same diagnosis in prose. The guided answer encoded it out of order.
- Make operations idempotent scored 3 vs 0, 7 vs 0 and 0 vs 0. Both guided lower tiers returned the wrong number of actions. High had an oversized plain array and invalid guided JSON.
- Across the six new pairs, plain used 79,577 tokens and 76.266 seconds. Guided used 81,129 and 66.171 seconds. Tokens include cached input. Elapsed includes launch and shutdown. The mid recovery plain run alone took 26.375 seconds. Timing varies and the aggregate does not establish acceleration. Dollar cost unknown.

The graders measure constrained answer selection, including format. Neither tests running software. A wrong-length sequence can lose every point despite a useful explanation. Keep both optional and separate reasoning from serialization on future unseen tasks. No prior rule was rerun.

### Boundary discipline

The [records](public/research/native-skills.json) include each synthetic scenario, assignments, key, source digest and protocol hash. Six fresh local Codex CLI 0.180.0 sessions used GPT-6 Luna at medium effort. Only the guided sessions contained the pinned skill body, explicitly invoked from disposable project directories. Guided ran first for low and high. Each protocol control passed before generation, including reversed order, all wrong, a duplicate and an omission. Each named assignment scores independently.

Both arms scored 4/4 on CLI pricing, 6/6 on seat reservations and 9/9 on the quote engine. Plain took 28.233 seconds and 39,108 tokens. Guided took 29.187 seconds and 38,461 tokens. Totals include CLI startup and cached input respectively. The token difference comes from the high tier and does not establish savings. Dollar cost unknown. These classification tasks reached the ceiling in both conditions and do not measure implementing adapters. No change to Coach.

### Selecting regression tests

[Scenarios and selections](public/research/native-skills.json) cover one pair per tier, CLI 0.180.0 configured for GPT-6 Luna medium. Six isolated local sessions showed the pinned skill body only on explicit invocation. Guided ran first on low and high. Frozen controls include full, reversed, missing, invalid, excess and zero-score selections. Each modeled bug caught or harmless refactor tolerated earns one point.

Plain and guided scored 3/3 each on fares, 5/6 and 6/6 on email, and 8/10 each on retries. Elapsed including startup was 35.218 vs 42.766 seconds. Tokens including cache were 39,008 vs 40,387. Dollar cost unknown. The guided email choice required exactly one delivery, catching the duplicate that passed a nonempty check. Adopt that specific check for exactly-once contracts. One selection comparison cannot establish broad skill superiority.

The scoring map represents hypothetical edits. [Synthetic observations](tests/behavior-map.cjs) expose an omission in the frozen high key. A missing first receipt fails B as well as J. Neither selection included either test. Scores stand and the original key remains visible. No application code was generated or executed in the trial.

### Shared writes and API changes

[Six new pairs](public/research/native-skills.json) used isolated local Codex sessions configured for GPT-6 Luna medium, one pair per tier. Only the explicit guided sessions received each pinned Pstack skill body. Both protocols calibrated reversed, incorrect, missing and duplicate assignments before generation. Guided ran first on low and high. Scoring covers classification of design choices only.

- Shared writes tied at 3/3, 5/5 and 8/8. Plain used 38,959 tokens and 21.439 seconds. Guided used 40,084 tokens and 27.984 seconds. No adoption.
- API migration tied at 3/3 and 5/5. High scored 7/8 vs 8/8. Plain used 38,979 tokens and 21.141 seconds. Guided used 39,930 tokens and 20.469 seconds. The key treats a current first-party router switching atomically as an active caller. The guided answer migrated it. Plain removed it. Coach now advises migrating active callers before removing obsolete aliases and respecting compatibility windows.

Totals include cached input and CLI startup. Cache use varied. Price and independently attested served model are unknown. Neither trial tested a working migration or concurrency implementation. Dot independently reviewed the new evidence. Prior comparisons were preserved.

### Sequencing verifiable changes

[Three new pairs](public/research/native-skills.json) used six isolated CLI sessions configured for GPT-6 Luna medium. Only the explicitly invoked sessions received the pinned skill. Low and high ran guided first. Plain used 38,371 tokens over 25.656 seconds and guided used 39,441 over 24.906 seconds including cached input and startup. Cost and independently attested served model remain unknown.

Low tied 3/3 and mid tied 7/7. High plain met 10/10 prerequisites. Guided met 9/10 by proposing the candidate measurement before applying the patch. No adoption. This was sequence planning only, one pair per tier.

The frozen scorer counts prerequisite pairs. Reversed, missing, duplicate and alternate legal sequence controls ran before launch. The scorer accepts all 70 valid high orderings among 362,880 permutations. It does not enforce the full output grammar and can ignore an extraneous ID or digit. Dot independently confirmed that all six recorded responses used the requested format, all receipt hashes matched and only the BA edge failed.

### Cleanup decisions and reader load

[Six new native pairs](public/research/native-skills.json) used isolated Codex sessions configured for GPT-6 Luna medium. One run per condition and tier, guided first for low and high. Only guided transcripts included the explicitly invoked body. Both frozen graders checked incorrect, reversed, duplicate and missing fields. Totals include startup and cached input. Cost unknown.

- Subtract before adding scored 3/3 each, 0/5 plain versus 4/5 guided, then 8/8 each. Plain took 20.625 s and 38,619 tokens. Guided took 31.936 s and 39,990 tokens. The plain mid answer requested the already supplied details. The exporter initially rejected that prose. It was preserved and scored with the unchanged grader, without a rerun. Guided missed a redundant guard but distinguished the unexamined plugin manifest from a confirmed dead placeholder. Use the manifest check for uncertain dynamic references. One nonanswer cannot establish general superiority.
- Minimize reader load tied 3/3, 5/5 and 8/8. Plain took 19.547 s and 36,953 tokens. Guided took 24.156 s and 39,796 tokens. These are proposed changes, with no reading-time measurement. No rule adopted from this trial.
- The separate Mstack directory finder pilot used the pinned 227-entry reference catalog. Its first guided session loaded the definition but local file reads failed at the CLI approval boundary. Stopped without a pair or score. This attempt consumed 74,093 tokens including 57,541 cached and took 20.485 s, excluded from matched totals. Protocol e0ebf016f3e674eec59ca3117d4ca31b25bbf17d3fe3128663aa5c68574781cf. No whole-stack activation.

### Native domain modeling and safeguards

Six matched classification tasks, one run per arm per tier, configured GPT-6 Luna medium. The model-the-domain skill tied 3/3, 5/5 and 8/8. Encode-lessons-in-structure tied 3/3 and 5/5, then scored 7/8 against 8/8. The brief began with 'Review checkout'. The guided answer gave review=runtime, leaving checkout missing. The exporter was adjusted to preserve that response, with the frozen grader and scores unchanged. This could reflect field naming alone. Neither skill earned adoption.

Prompt 40.471 s and 77,175 tokens. Guided 43.719 s and 79,101 tokens. Includes launch time and cached input. Cost unknown. Checked transcript markers, hashes, usage and individual answers. See public/research/native-skills.json for prompts and per-tier records. No implementation or full-stack inference.

## Catalog and frontend results

The [usage check](tools/catalog-usage.py) matches elapsed time and total tokens to the displayed comparisons. Time sums the recorded runs per side, including any overlapping sessions. Booking excludes the manual wait. Browser flows report tool time only. The Codex Auto comparison excludes the incomplete second desk block on every side. TypeScript includes both rounds, while the root-cause comparison shows the first hard pair. Claude Code skill totals follow the main model records and exclude separate helper usage. Duet totals include starting context, and the last plain planning task uses the reported two-run mean. Runtime prompts and Duet alternatives can be selected separately.

Total tokens include cached input where reported. A smaller total can coincide with more uncached tokens. The differences describe these runs only and cannot establish price or subscription savings. Model and effort describe recorded settings. Codex default indicates an unconfirmed model ID. The download retains the source, version and limits for each entry where known.

The nine opening picks are editorial choices for specific tasks. The three frontend guides tied at 60/60 on one workshop CSS task with supplied guidance (54/60 plain). The backend comparison is a single pilot. Workflow highlights a Codex README rule, a reproduction step in a tied comparison and explicit TypeScript prevention checks. Document work highlights repeated PDF lookup and retention of facts in repetitive logs. Scores from different studies have no common ranking. Expand a category to see all its tested alternatives, including ties and losses.

The [current catalog](public/research/catalog.json) has **133 entries** across 99 skills, 19 workflows, five libraries, three plugins, four MCP operations and three native tools. Of these, 73 have measured results, four have one run, none are partial, eight are references and 48 have no matching test. These are entry counts. Several entries share a study. The catalog and download use the same records.

On 1 January, 11 of 59 previously unverified entries gained scoped results. Hallmark, Unslop, Web Design Guidelines, Superpowers TDD, Spec Kit, Grill Me, Matt Pocock’s TDD, diagnosing-bugs and writing-plans used supplied text or adaptations. Find Skills and Agent Browser have CLI results only. The remaining 48 retain their status. Completed motion and workshop comparisons now appear alongside the earlier partial Apple Design and Taste Skill observations. Playwright browser automation and the Playwright MCP operation have separate records.

The 52 additions index existing work, including 31 entries from the four stacks. For native Codex skills, scores stay separate by tier. An installed file’s checksum may differ from the repository source. For the CSS workshop, `pin` identifies the source hash and `guidanceSha256` the supplied instructions. The guide records scope and links to the applicable trials. A test of one excerpt, workflow or CLI does not validate automatic activation or a complete installation.

| Frontend guidance | Two completed arena runs (out of 60) |
| --- | ---: |
| Impeccable | 60 |
| emil-design-eng | 60 |
| Web Design Guidelines | 60 |
| UI UX Pro Max | 58 |
| prototype | 58 |
| Just prompt | 54 |
| Taste Skill | 54 |
| Frontend Design | 53 |
| High-End Visual Design | 52 |

These were supplied-guidance CSS comparisons, not demonstrations of the complete native skills. Incomplete runs were excluded; Web Design Guidelines' selected first run was tied at 30/30, and its later historical aggregate was 60/60 against 54/60. Do not infer an aesthetics, animation, or universal performance winner from these checks alone.

Other measured results: Context7's two actual documentation-lookup studies tied 15/15 for HTTPX and 44/44 for Pydantic across three conditions. Full native Pstack and Gstack remain untested; their narrow guidance comparisons are not substitutes. LiftLedger's four correct implementations measured 24.13x (plain), 28.52x (technical wording), 23.94x (stretch), and 30.05x (combined) speed relative to the simple baseline; variation prevents a reliable winner. ParcelSync's four correct implementations all processed 6,604 events and 3,487 database calls; the simple prompt had the lowest observed work proxy, not a general cost guarantee.

## Local frontend difficulty pilot · 31 December

Two independent Astra 6.3 medium sessions each produced three offline pages from the same brief. The second also received adapted Impeccable touch and typography instructions. Both passed 30/30 browser assertions on the ticket and 51/51 on the dispatch board. On the recording library the baseline scored 30/33 and guidance 33/33. One stale reset state repeated at three widths. A masked visual reviewer tied the pairs at 10, 10 and 9 out of 10. Check reset behavior after an empty filtered state when testing search interfaces. This pilot does not isolate a causal benefit or justify mandatory skill activation.

Whole-turn durations were 117.184 and 133.737 seconds. Session token totals were 137,671 and 147,221 including 117,725 and 132,272 cached input tokens. Per-task usage and price are unknown. Chrome ran at 320, 390 and 1366 with reduced motion. Both calibration controls separated at each tier and width. No native skill activation, isolation enforcement or repeated model sampling. The record is separate from the CSS workshop.

## Task-based stack review

The [skill guide](public/research/skill-guide.html) groups 389 pinned definitions and 102 library records by purpose. It includes 63 Pstack definitions (three for Benny automation), 72 Gstack definitions, 26 Astack definitions and 228 Mstack definitions. Counts include host adapters and two different Mstack finders. Excludes 18 synthetic fixtures. This is a source assessment, including description-based Mstack judgments. Each proposed check needs a controlled trial before use as a performance claim.

In the [paired review](public/research/stacks/results.json), four adapted instructions and plain review all found 14/14 differences. Pstack clarification and Gstack review are optional practices. No evidence supports mandatory activation of a complete stack. For a feature, check acceptance and observed behavior. For a release, verify the deployment identity, served bytes and browser journey. For delegation, account for time and token cost as well as output quality.

## Coach project edition

The [project edition](public/downloads/level-up-coach-current/SKILL.md) uses a README-first inspection, scoped task guidance, authorization checks, host-dependent tool and model selection, verification and short project notes. Home setup adds a pointer via [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/) or [Claude Code rules](https://code.claude.com/docs/en/memory). A bare download does not add the rule. The continuity update calls for verified checkpoints in HANDOFF.md or an existing equivalent during multi-step work. Reusable conventions belong in the active project instructions. The optional setup registers a fixed SessionStart message for compact and resume events through [Codex hooks](https://learn.chatgpt.com/docs/hooks#sessionstart) or [Claude Code hooks](https://code.claude.com/docs/en/hooks#sessionstart). The host controls compaction, hook support and trust. The command only prints a reminder. Existing settings require manual merging. Installation fixtures exercise both commands with simulated downloads and check the event matcher, reminder output and preservation of existing files. Automatic loading, setup in a real agent, quality and token use remain unmeasured for this edition. Guidance is conditional on the job. A tied stack or untested pack stays optional. The [archived download](public/downloads/level-up-coach/SKILL.md) remains the subject of the v3 contract. The [installed Coach trial](#installed-coach-in-codex) covers a separate [earlier edition](public/research/coach-installed-skill.md) with seven habits drawn from the Claude trials. Two rules tied with a plain prompt at 23/23.

## Next required matched studies

- Whole-workflow comparisons: just prompt, complete Pstack, complete Gstack and Coach on the same independently graded frontend and backend tasks; verify actual native activation and explicitly mark unsupported arms, rather than substituting supplied excerpts.
- Agent routing: easy, medium and hard tasks, matched budgets, one run per condition initially, report score, time, tokens where available. Easy tasks measure coordination overhead; medium tasks measure normal feature integration; hard tasks require separable work and difficult integration checks.
- Rank techniques by task-specific output quality and resource use; keep the website numerical and visual, with detailed methodology here. Report null or ties honestly, and distinguish exploratory research from measured results.

## Methodology for additional comparisons

1. Select a representative, genuinely demanding task and write its visible requirements. Keep an independent grading rubric.
2. Pre-register conditions, budgets, starting state, outcome measures and decision rule. Match the requested model and effort when the aim is to isolate guidance; record the served model and effort only where reported. Compare just prompt against one treatment, then test combined workflows independently. Use fresh contexts and avoid choosing the best of repeated attempts.
3. Calibrate on known good and faulty implementations before authoring runs. Check that the rubric distinguishes realistic errors; if every candidate scores full marks, report a ceiling and expand task difficulty in a new, frozen study rather than retroactively changing the scoring.
4. Record quality and correctness, security/access boundaries, performance and resource use as relevant. For frontend work, include screenshots at fixed viewports, a blinded visual assessment, accessibility, interaction, and loading performance. Backend comparisons should include concurrency, idempotency, authorization, failure recovery and other nontrivial behavior. Workflow comparisons should account for handoff completeness, rework, coordination overhead, and independently verifiable completion.
5. Keep model authoring elapsed time, grader runtime, orchestration wall time, provider-reported input/output/cached tokens, and recorded price separate; do not fill unavailable fields with zeroes. Compare multiple samples and tasks, reporting uncertainty rather than claiming a guaranteed gain.
6. Treat documented engineering practice and published experiments as candidate evidence with its own model, task and limitations. GitHub stars, downloads and social popularity are discovery signals, not measured effectiveness. Track source/version, actual native activation or supplied guidance, and applicability.
7. Promote a practice into Coach only when evidence and safety justify it for the intended task. Use single-agent or multi-agent execution based on task separability and demonstrated tradeoffs, not simply agent count. User approval and least-privilege tool access remain independent constraints.

## Public report locations in the Level Up project

These source paths identify human-readable summaries, not raw proof locations or a promise that an updated file has been published.

- `research/hard-backend-study/index.html`
- `research/workflow-matrix-study/index.html`
- `research/context-migration.html`
- [Earlier comparisons](public/research/benchmarks/index.html#earlier-results) cover NightDispatch, Flipbook, document context, Context7, HoldLedger, the framed decoder, LiftLedger and ParcelSync.
- [Frontend pilot](public/research/benchmarks/index.html#frontend-pilot) is separate from the CSS workshop.
- [Claude Code draft 1 activation](public/research/claude-trials.html#coach-draft-one) covers the four paired tasks in [the original records](tools/coach-next/results-1.json). Activation moved from 0/4 to 4/4. Behavioral scores tied at 26/30 and prevention tied separately at 3/5.
- [Codex draft 2](public/research/coach-codex.html) and [published team studies](public/research/coach-codex.html#teams) separate the local comparison from research on costs, human supervision and checking fixes.
- `coach-holdout/report.html`
- `index.html` (booking comparison and project overview)

## Limitations

Most conditions have small samples, sometimes one attempt per treatment. Many comparisons reach a correctness ceiling. Supplied instructions do not establish native plugin or skill behavior. Model and effort labels distinguish requested from actually observed settings. Time measurements may include waiting and coordination. The study's strength lies in explicit matched comparisons and honest reporting of ties and missing measurements, not in claims of universal superiority.

## When to run a benchmark

First identify the decision, the alternative and the outcome that matters. Check the [catalog](public/research/catalog.json), linked reports, pending Duet work and primary sources. Compare the actual task, model, host, activation method, baseline, grading and usage definition. A relevant controlled result or existing receipt can settle the question. Use the evidence within its limits. Even a negative result can settle a decision. A missing catalog row alone does not justify spending more runs.

For a remaining material gap, record the missing evidence and how a result could change the decision before any authorized trial. Keep other variables fixed. Prefer a realistic case with a known failure, a correct alternative and a simple control. Check outcomes in saved artifacts, inspect unexpected passes as well as failures, and separate infrastructure issues from model mistakes. Compare subjective grades with human judgment where available and disclose missing validation. Keep frozen grades intact. Checking a changed product for regressions is separate from comparing techniques.

| Guidance reviewed | How to apply it here |
| --- | --- |
| [OpenAI Codex best practices](https://learn.chatgpt.com/guides/best-practices) and [harness engineering](https://openai.com/index/harness-engineering/) | Give the goal, relevant context, constraints and completion check. Keep project instructions short. Inspect the running product and its actual output when behavior matters. |
| [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices/) and [coding evaluation audit](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) | Use representative cases, check whether the grader rewards valid solutions and review disagreements before drawing conclusions. |
| [Anthropic Claude Code practices](https://code.claude.com/docs/en/best-practices), [agent design](https://www.anthropic.com/engineering/building-effective-agents) and [context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Use the simplest effective workflow, retrieve relevant context as needed and reserve delegation for work that benefits from isolation or parallelism. Account for extra tokens. |
| [Anthropic agent evaluations](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) and [long-running work](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) | Isolate runs, compare the resulting state with the request, inspect traces and leave a short, verifiable handoff. |

## Published findings we rely on

Read on 1 January 2027 and not retested here. Models and tasks differ from ours.

- **Plain first.** Anthropic's [Claude Code guide](https://code.claude.com/docs/en/best-practices.md) says a plain prompt in a fresh session already does the right thing in most cases. It advises adding only what the agent cannot see, and a check that passes or fails.
- **Keywords.** The same guide says phrases such as "think step by step" and "be thorough" are ordinary text. Effort level is the main control for thinking. `ultrathink` raises one message, and "be ambitious" helps when a fuller result is wanted.
- **Subagents.** The guide says they suit parallel independent work, noisy output and fresh review. They cost tokens, can be slower, and do not give a smarter answer. Anthropic's [research system](https://www.anthropic.com/engineering/multi-agent-research-system) beat a single agent by 90.2% on its internal research evaluation, used about 15 times the tokens of a chat, and its authors say most coding tasks parallelize less well. So "subagents don't help" is too broad.
- **AGENTS.md and CLAUDE.md.** A [study of context files](https://arxiv.org/abs/2602.11988) found they do not generally improve success and add over 20% to inference cost on average. Keep them to what the code does not show. Anthropic suggests under 200 lines.
- **Skills need a trigger.** [Vercel](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) found a documentation skill was not used in 56% of cases and gave no gain over 53%. An explicit instruction raised use above 95% and passes to 79%. A short index in AGENTS.md reached 100%. This was for framework facts newer than the model.
- **Short skills.** [SkillsBench](https://arxiv.org/abs/2602.12670) covers 87 tasks and 18 setups. Curated skills raised passes from 33.9% to 50.5%, and focused skills of up to three modules beat larger bundles.
- **Folders.** No controlled comparison was found. The ICM authors say they have not run one.
- **Resume work.** Anthropic’s [long-running coding experiment](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) used a progress file and descriptive commits together. Keep a short handoff and check it against the code. The experiment does not isolate the effect of the file.
- **Enforce a check.** Claude Code [hooks](https://code.claude.com/docs/en/hooks-guide) run commands at defined events. This documents a capability. It provides no estimate of quality or savings. Coach requires review and approval before configuring one.

## Engineering advice and open questions

- **Karpathy.** The [community guidelines](https://github.com/multica-ai/andrej-karpathy-skills) interpret his observations. Clarification, removing unnecessary complexity, limited changes and verifiable goals overlap with local studies. No direct Level Up comparison of that file was found. His [MenuGen account](https://karpathy.bearblog.dev/vibe-coding-menugen/) illustrates API drift.
  - [OrcaBot](https://orcabot.com/benchmarks/agent-skills) reported 55.56% plain and 56.52% with the guidelines on 729 shared SWE-bench Pro tasks in July 2026, using Codex GPT-5.5 high and one seed per arm. Treat the small gap as uncertain. [Phenx](https://www.phenx.ai/research/karpathy-discipline-rules) reported 47, 49 and 45 fixes without the rules versus 40, 43 and 40 with them on the same first 100 SWE-bench Lite tasks over three runs using quantized Qwen3.6-27B with SWE-agent. Keep the model, task and baseline differences visible. Neither report justifies a blanket default.
- **Lauren Tan.** Of 25 Pstack catalog entries with results, 13 used explicit [Codex skills](public/research/native-skills.json), two used explicit [Claude Code skills](public/research/claude-trials.json) and ten used supplied or adapted guidance. Several share trials. The [full Pstack workflow](https://github.com/cursor/plugins/blob/af458a9b16b38f5777f6961c27cd628910380dfa/pstack/README.md), including automatic playbook selection and multi-model review, has no matching end-to-end result here.
  - The external [Pstack bank demo](https://github.com/tristaZero/pstack-bank-demo) used one lead and three helpers per team. Both found 10/10 planted bugs. Release decisions scored 20/20 plain and 19/20 with Pstack. The authors found Pstack decisions easier to trace. This single artificial example does not establish team superiority. The catalog lists it as a Library reference.
- **100x Engineer.** The likely reference is [DeadInternetStudios/100x-engineer-skill](https://github.com/DeadInternetStudios/100x-engineer-skill). Its [skill instructions](https://github.com/DeadInternetStudios/100x-engineer-skill/blob/main/skills/100x/SKILL.md) describe a blind comparison mode. A procedure alone does not establish a gain. Local property tests, mutation checks and review comparisons cover related techniques only. No matching full workflow result was found. Check for published results before considering any local comparison.
  - [Plain Reckoner](https://plainreckoner.com/blog/100x-engineer-skill-formal-verification-test/) reported that the shipped order example caught 85 of 92 planted faults at commit `9147d79` and all 92 on the same cases after [v0.1.5](https://github.com/DeadInternetStudios/100x-engineer-skill/releases/tag/v0.1.5) strengthened its checks. That covers this example and fault set only. The study did not run the agent or compare it with a plain prompt.

Duet’s 38-item market map supplied leads. The [advice section](public/research/claude-trials.html#advice) draws on three original sources. Lauren Tan’s [Pstack introduction](https://github.com/cursor/plugins/blob/af458a9b16b38f5777f6961c27cd628910380dfa/pstack/README.md) favors understanding the problem before adding code. Andrej Karpathy’s [MenuGen account](https://karpathy.bearblog.dev/vibe-coding-menugen/) illustrates why version-sensitive API calls need checking. Simon Willison’s [red/green workflow](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/) checks that a test exposes the original failure. These are practitioner perspectives. No score or default follows from them.

On 1 January Codex reviewed three private Duet documents, “Superpowers plan-and-execute”, “Spec Kit” and “Stakes or tip prompt”. The [transcribed tables](public/research/duet-planning.json) share the same plain controls. All four approaches passed 7/7, 17/17 and 21/21 on three Python billing tasks. Superpowers planning instructions added 12–23% to helper totals, Spec Kit templates 29–33% and a combined career-stakes and tip prompt 1–11%. Totals include roughly 125,000 starting tokens per agent. The last plain figure averages two runs. The reports describe the same model at default effort and Claude’s handoff identifies Opus 5.5. No separate cache split or independent replay. These supplied instructions do not establish installed-stack performance. A lightweight BMAD result remains unverified.

## Duet rough prompts and laziness repeat

Reviewed on 1 January from two Duet documents. Opus 5.5, default effort, two runs per side, graded by Duet and not regraded here. [Totals](public/research/duet-rough.json).

- Rough one-line requests: plain 76/86, README rule 78/86, Duet's own rule 82/86. The own-rule gain came from a miss already known when it was written. App checks read files only. No new default.
- Laziness repeat on new tasks: plain 28/30, supplied skill 30/30. The gain was on the high task only. Low and mid hit the ceiling.

## Personal instructions leaked into the Claude Code rough-prompt runs

Found on 1 January. `--setting-sources project` does not stop Claude Code 2.1.231 from loading `~/.claude/CLAUDE.md`. A personal file written at 11:25 loaded in all 20 rough-prompt sessions (from 15:02), in every setup. The type and root-cause trials ran before it existed. For isolated runs, also pass `--settings` with `claudeMdExcludes` naming that file, and check with a marker prompt.

## Barber booking page, with and without Coach

Run on 2 January in Claude Code 2.1.231, Sonnet 5.6 medium, one run per side. [Report](public/research/barber/index.html), [records](public/research/barber/results.json).

- Plain: 13/13 page checks, 5/6 booking journeys, 37,322 new tokens, 53 s. Coach with Impeccable: 12/13 and 6/6, 68,511 new tokens, 136 s.
- Coach opened its skill and Impeccable, took screenshots, ran the detector and edited from them. No MCP or plugin.
- Plain tried to test its page and was blocked by the test permissions. This favours Coach. No clear winner, no default change.

## NIGHTSHIFT festival planner

The barber and shop examples do not test a poster-scale interactive timetable, cross-midnight routing or live cancellation recovery. The user's decision is what to show and try on Home. This high-difficulty pair compares visible behavior and local request times for one product. The [protocol](public/research/nightshift/protocol.txt), [brief](public/research/nightshift/prompt.txt), lineup and grader were fixed before generation. Reference and defective controls passed. One example cannot establish a default tool choice.

[Try both planners](public/research/nightshift/index.html) · [Records and source hashes](public/research/nightshift/results.json) · [HTTP samples](public/research/nightshift/timing.json) · [Replay](public/research/nightshift/replay.zip)

Two independent Codex agents were assigned GPT-6.3 Astra Ultra with the same brief, lineup and 20-minute limit. Both initialized Serena. JustPrompt used standard development tools and Edge. Coach had the current Coach skill (SHA-256 `358f93bd61c52cc4bf11bb4ebdc9f151f3d7b4d073c91b03276f836bfc761eb7`), project instructions and handoff, access to MCP and plugins, Impeccable, Chrome via Playwright and one read-only engine reviewer. The guide was supplied locally. No installer or hook was tested. No additional plugin or complete stack was reported active. Folders shared a Windows host with isolation by instruction. The serving model, provider timing, token counts and spend were unavailable.

| Result | JustPrompt | Coach |
| --- | ---: | ---: |
| Browser checks | 14/14 | 14/14 |
| Route cases | 256/256 | 256/256 |
| Median HTTP response | 0.663 ms | 0.659 ms |
| 95th percentile | 1.162 ms | 1.116 ms |

Chrome tested the saved apps including fresh-context restoration, keyboard use and emulated touch. Each has an illustrated poster and a shared Node/browser solver. On phones, JustPrompt scrolls horizontally across each stage while Coach uses vertical time and keeps route controls at the bottom. These are observable differences. The rubric did not grade taste. A single pair cannot isolate a skill or determine which interface people prefer.

The same adapter timed the exact submitted solvers locally on Node 22.23.2. One connection, two warm-up passes, seven timed passes and alternating first requests produced 1,792 measurements per arm. The 4 microsecond median difference gives no reliable speed winner. The website itself serves static apps. For playback, extract the ZIP and run `node grade.cjs` and `node replay.cjs`. Timing varies by machine. No change to Coach defaults.

## Gaming rooms from a beginner prompt

[Brief](public/research/rooms/prompt.txt) · [Protocol](public/research/rooms/protocol.txt) · [Check names](public/research/rooms/grade.cjs)

The festival prompt prescribed a poster, timetable and interaction contract. It left too few design decisions open to answer the user's question about a one-line idea. This high-difficulty pair asks how two independent builders interpret a vague 3D design and walkthrough request. Use the result for the Home demonstration and keep personal preference separate from working features. The rubric was withheld. Positive, negative, mixed, order, missing and duplicate scoring controls passed before dispatch.

[Open the rooms](public/research/rooms/index.html) · [Results](public/research/rooms/results.json) · [Both builds and original project instructions](public/research/rooms/rooms.zip)

One independent Codex run per arm requested GPT-6.3 Astra Ultra. Both had a 22-minute maximum, same static hosting constraints and the same optional Three.js library. The JustPrompt session hit a usage limit and the Coach session lost network permission. Neither agent returned a final completion report. We tested the last saved apps without fixes or retries. Treat these as two interrupted runs, with unknown served model, tokens, cost and active generation time.

Coach had the local Level Up Coach guide (SHA-256 `358f93bd61c52cc4bf11bb4ebdc9f151f3d7b4d073c91b03276f836bfc761eb7`), AGENTS.md and HANDOFF.md and authorization for skills, plugins, MCP and a helper. Its handoff records a dedicated workstation and chair modeler and Playwright through Node MCP. No pre-edit transcript or native installer verification. Keep these distinct from the installed studies.

Each saved app met 12/12 evaluator checks. In Chrome we dragged the chair and orbited, changed the wall finish, added a racing chair, entered walk mode, looked and moved, returned to editing and reloaded. We used the Coach save button. The saved designs had 18 and 10 placed objects respectively. Touch emulation exercised looking and joystick movement at 390px and adding a chair at 320px without document overflow. No physical devices. JustPrompt has 24 catalog entries and automatic persistence. Coach has 14, with more visible geometric detail in its workstation and chair. Both chose the name Rigroom. The separately authored viewer reuses their original models under the same camera and lights. No claim of an overall preference, skill attribution or change in defaults.


## Render farm queue

NIGHTSHIFT tested a stateless route engine. The user requested a separate, more demanding backend example. This pair tests how two implementations handle time, contention and recovery through real HTTP APIs. [Prompt](public/research/render-queue/prompt.txt), [protocol](public/research/render-queue/protocol.txt) and [rubric](public/research/render-queue/grade.py) frozen before dispatch. The scoring controls passed. This comparison now supplies the backend example on Home.

Codex requested GPT-6.3 Astra Ultra for both independent builds with a 12-minute limit and one assignment each. There are no independent served-model, token or cost receipts. Both had the same Python packaging instructions. JustPrompt wrote a README within time. Coach supplied working code and tests but its README landed after cutoff and is excluded. Its builder reported reading supplied Level Up Coach (SHA-256 `358f93bd61c52cc4bf11bb4ebdc9f151f3d7b4d073c91b03276f836bfc761eb7`), project notes and Ponytail. It used Serena instructions and a design helper, with other MCP tools, plugins and Playwright optional. No installer proof or independent pre-edit read trace. The Coach builder reported one oversized-body Windows reset in its own tests, then an individual pass after a fix. The grader used the saved code as-is. Independently extracted the archive and verified all 13 JustPrompt and 8 Coach tests. Those builder-written suites are separate from the shared score. See [setup and hashes](public/research/render-queue/results.json).

After seeing both SQLite designs and before evaluating them, fixed a separate [outage test](public/research/render-queue/outage.txt) in `b92f8eb`. Kept it out of the original score. Both passed 20/20 checks. JustPrompt and Coach respectively accepted 92.06 and 259.85 jobs/s. Median response times were 44.285 and 55.653 ms, with p95 of 753.405 and 75.959 ms. After losing one server the median three-second counts were 146 and 374 of 1,200. Median drain times were 24.80 and 9.59 s. Each recovered all 48 abandoned jobs and retained all 3,600 results across the three passes. See [HTTP samples](public/research/render-queue/measurements.json), [completion timings](public/research/render-queue/outage.json) and [replay](public/research/render-queue/replay.zip).

JustPrompt opens a connection per transaction. Coach serializes a shared connection per process. This is one pair of different implementations. The comparison cannot isolate that design choice or a particular skill. The tests ran through loopback HTTP on a single Windows host with Python 3.10.11 and synthetic job metadata. No actual video rendering, remote networking or machine outage. Generation resets and API failures are separate. Do not extrapolate speed or adopt a new Coach default from this pair.
