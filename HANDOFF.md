# Level Up handoff

Read [AGENTS.md](AGENTS.md) and check the branch and working tree before editing. This replaces the old action lists. The [previous handoff](https://github.com/Adhyan-25/Level-Up/blob/1c7d0255c6b3fcadd02270c78ea722028ba71d8e/HANDOFF.md) preserves the release history and recovery notes. Keep [RESEARCH_FINDINGS.md](RESEARCH_FINDINGS.md) as the detailed evidence log.

## Right now: Home comparison with the new Coach

Written on 1 January by Claude Code (Sonnet 5.6) so that GPT-6.3 Astra in Codex can take over. **No comparison run has started.** This section comes before the older lists below.

**The ask, in the person's words.**

1. "Okay, now the earlier optimized version in the home screen of just prompt versus optimized was with the old coach. I want you to use the new coach in a sandbox kind of environment and then run and see the difference between the prompt alone one and the optimized one using coach."
2. "not need to strictly use that very prompt. In fact, I would suggest to you to use a task that is actually demanding and show the real difference between prompt alone and coach. So choose something wisely that actually shows difference, because if we told both to do just 1+1, then both will be able to be do that, so the difference would not really show. So choose a benchmark where we could outshine clearly and show the real difference."
3. "make sure pass on all context and everything so i can continue with astra"

**What that means.** Run one demanding task twice over: a plain prompt, and the same prompt in a project where the current Coach is installed. Fix the task and its checks before any run. Do not tune the task or the checks to Coach. Publish the result on Home whether Coach wins, ties or loses. Nobody can promise a win.

**The chosen task: "release migration" (hard 1).** Duet wrote and froze it before this request. A copy is on the laptop at `../native/coach-home-1/hard1/` (unpacked from `hard1-bundle.md` there, SHA-256 `d53af466867c804df3a33815f7b767e32baf95243e7d24a31574097d8bccb30f`). Keep it and its solution out of the repository and out of the agents' project folders.

- Prompt for both sides: `prompt_vague.md`, which reads "someone who turned off marketing emails still got one this week. fix pls". `prompt.md` is the clear version. Do not use it for the comparison.
- The run folder is a fresh copy of `starter/`. Its README states the defaults, both record formats and the rollout. Old workers in `release_v1/` keep running until 8 January and must not be edited.
- Grade with `python -I -B hidden/checker.py <run-folder>`, which has 15 checks. The bundle has only `starter` and `solution`, so `run_all.sh` names three variants that are not there. Before any run, confirm that the solution scores 15/15 and that the starter fails. Claude has not run the checker on this computer.
- Earlier results, all on Opus 5.5 in Duet: a clear plain prompt scored 15/15, the rough one 11/15 in 3 of 3 runs, the README rule 11/15 twice, and Duet's own rule 14/15 twice. The misses are about old workers still reading the old opt-out field. Duet's rule names "old versions still running". The current Coach SKILL.md has no wording about that (searched for old workers, rollout, still running, backfill and opt-out). Say on the page that the miss was known before this comparison.
- Astra's plain score on this task is unknown. If plain gets full marks, say so. Do not swap tasks after seeing results without publishing the first one too.

**Steps.**

1. Install the current Coach into one fresh copy of `starter/` with the Home command (Codex choice). It writes `.agents/skills/level-up-coach/SKILL.md` and a rule in `AGENTS.md`. `../native/coach-home-1/install-claude.ps1` is the Claude Code version. Do not install anything in the plain copy.
2. Check that neither side loads personal instructions (`~/.codex/AGENTS.md`, personal skills or memory) before the run. A marker prompt is enough. See the warning below.
3. Use the same model and effort on both sides, at least three runs each, alternating order. Record checks passed, which checks failed, uncached input plus output, total tokens, time and whether Coach was actually read. Keep Codex results separate from Claude and Duet results.
4. Update Home. Today it compares two camera stores (`src/home/page.html` near `lab-display`, pages under `public/forma/`). Their "Optimized" side used extra tools, 3D renders and later edits, so it was never a like-for-like test and did not use this Coach. The new task is a backend fix with no screenshot, so show scores, the missed checks and usage. Keep the old store pages reachable. `tests/landing-acceptance.cjs` asserts the store links, their labels and the "same prompt, two builds" heading, so update it with the design. Put the full records beside `public/research/coach-trials.html`.
5. Build, run the checks, release, confirm the live files and update this handoff.

**Warning about earlier results.** `claude --setting-sources project` still loads `~/.claude/CLAUDE.md`. A personal file written on 1 January at 11:25 loaded in all 20 Claude Code rough-prompt sessions, plain ones included. The [live page](public/research/coach-trials.html#claude-rough) and [research notes](RESEARCH_FINDINGS.md#personal-instructions-leaked-into-the-claude-code-rough-prompt-runs) now say so. The type and root-cause trials ran before the file existed. For a clean Claude run, also pass `--settings '{"claudeMdExcludes":["<home>/.claude/CLAUDE.md"]}'` with the real home path.

**Model rules, the person's latest words for Claude:** "do not use opus here unless needed use sonnet and haiku as worker". Use Sonnet 5.6 in any Claude Code run, Haiku or Sonnet for workers, and Opus only for work that needs it. Claude Code was at 73% of its 5-hour limit and 75% of its weekly limit at about 20:25 IST.

**Duet.** Astra cannot read Duet's documents or chat, or the project's shared files. Everything needed for this task is in the local folder above. Duet may also run this task itself on Opus; that is a separate set, and its results arrive in the person's Duet chat. Finished Duet results are already on the site. If the local folder is lost, ask the person to have Duet export "hard 1" again.

## Start here

You may be any agent: Claude, ChatGPT, Codex or another. "Continue the work" means this:

1. Work in the local folder `Documents/Codex/2026-12-31/continue-work-on-level/work/site` under the person's home folder if you can reach it. Otherwise clone `https://github.com/Adhyan-25/Level-Up` and check out `review/level-up-integration`. Never start from `main`, which is out of date.
2. Run `git fetch` and `git status`. Pull if the branch is behind. Keep any uncommitted work you find, and say that you found it.
3. Read [AGENTS.md](AGENTS.md) and "In progress" below. Start with "Right now" above. After that, take the first numbered step under "Next" that you have the access for.
4. Work without asking about routine choices. Commit small, tested pieces to this branch and push them.
5. At each milestone, and before you stop, follow "Leave it ready for the next agent".

**The person's standing limits.** No purchases, trials, account changes or new schedules. Do not install unreviewed tools, and do not enter or read credentials. Keep unrelated work. Keep Level Up's tone; the rest of the design is open. Tested releases to the existing Vercel project are approved without asking each time. Use as little of the Claude Code allowance as possible. Anything that deletes data or goes to other people needs the person's yes.

**How to talk to the person.** Lead with the result, in plain words and short sentences. Say what you could not check.

### What you may not have

| Missing | Needed for | Do this instead |
| --- | --- | --- |
| Python 3.10+ | Build and the four build checks | Edit only, and list the checks as not run |
| Node, Playwright and Chrome | Browser tests in `tests/*.cjs` | On the person's laptop, set `NODE_PATH` to `.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules` under the home folder. Elsewhere, leave the release for an agent with a browser |
| Windows PowerShell 5.1 | `tests/coach-installer.ps1` | Do not release a Coach or installer change |
| Vercel access to `adhyan-25` | Production release | Push the branch, which builds a preview, and record "ready to release" with the commit |
| The `../native` folder beside this checkout | Frozen trial tasks, checkers and raw results | It is only on the laptop. Use the summaries in this repository. Do not rebuild old trials |
| A signed-in Claude Code command line | Scored Claude Code trials | Do the other steps. Trials on another tool or model are welcome, but record them as a separate set and never mix them with Claude results |
| Claude Docs or Claude Duet | Duet's drafts and tests | Use "Requests waiting with Duet" and do that work yourself if you can |

### Leave it ready for the next agent

Update "In progress": move finished steps to **Done** with the numbers and file paths, describe anything unfinished under **Half done**, and put the exact next action first under **Next**. Name the tool and model that did the work. After a release, update "Release checkpoint" too. Remove what is no longer true. Commit and push with the work, then check that `git status` is clean.

## In progress

**Current priority, 1 January.** The project edition supplies an ordinary-prompt rule for Codex and Claude Code. Verify installation separately from agent performance. Reuse adequate evidence before considering new benchmarks. Follow the relevant OpenAI and Anthropic guidance in [When to run a benchmark](RESEARCH_FINDINGS.md#when-to-run-a-benchmark). No new trial is needed merely to fill catalog gaps.

**Previous installed series.** The user requested real installed Coach activation and quality checks, separate from earlier experiments, followed by a live report with the existing design. Codex verified production `0881ab2` and 12 exact files including the then-current Coach SHA-256 `e5960eb2cb0e9b4f3da87c0e7ed711bc448da4f4200d312f3a0977f7497bffd2` before testing. The first launcher configuration was incompatible and two Windows provisioning attempts failed. A disposable CLI project with the supported prefer_mxc option, workspace-write and automatic approval review passed a real read, write and Node check. The explicit invocation delivered the entire skill and an independent rerun confirmed the new value and unique test output. No smoke check scores.

**Previous supplied-text series.** Codex and three subagents prepared five private tasks under `../native/codex-coach-2`. Its original Windows smoke failed. That series supplied draft 2 and a conditional pointer in AGENTS.md and tested returned code locally.

Frozen inputs SHA-256 `31fbe434b240c0e524ecece701a326c049276f130468142fe7e4a9f23e2fc333`. The private `run.py` and `audit.py` beside the fixtures hold the protocol and receipt checks. All 25 sessions are complete and regraded. Do not regenerate these rows. Keep private code, prompts and transcripts outside the repository.

**Goal from the person, 1 January:** install Coach, type a normal prompt, get the best output for the fewest tokens. Easy tasks should stay close to a plain prompt. Coach adds a method only on hard tasks where it earns its tokens. Test on tasks hard enough that plain often falls short. Cite published Anthropic and OpenAI findings instead of retesting them, and label engineers' advice as advice. Apply what is proven to the person's own Claude setup. Use Duet and its subagents where possible.

**Done**
- Added the missing jump to Duet's one-line trial in `public/research/coach-trials.html`, clarified reported model and summed time in both trial pages and checked the displayed scores, usage and download links against `duet-rough.json`. Build preflight, release and v3 passed. The updated `coach-auto.cjs` and `claude-trials.cjs` checks passed locally at 320, 390 and 1366. No new model runs or score changes.
- Project continuity update in the current SKILL.md, Home command and Playbook. Keep verified progress in HANDOFF.md or the repository equivalent and durable conventions in the active host instructions. Setup can register a fixed SessionStart reminder after compaction or resume. Preserve existing hook files and merge manually. Codex needs hook trust. Standalone downloads do not configure hooks. User approval controls apply.
- Both Windows installer commands passed 24 cases total including prior rules, unchanged handoff, conflicting settings, repeat installation and matcher/output checks. Tested upgrade from both previous project installs using local new bytes with the old file preserved as SKILL.md.previous. Build preflight, release and v3 checks passed. No agent trial, forced compaction or trust changes. Check [research notes](RESEARCH_FINDINGS.md#coach-project-edition) for limits.
- Project Coach uses a short project rule, keeps small edits direct and guides authorized, host-supported setup, model effort and durable notes. Windows PowerShell 5.1 passed 20 mocked cases across Codex and Claude Code, including repeat setup, recovery and conflicting files. This is installation evidence only. No new native model trial ran. The subagent workspace reached its credit limit.
- The catalog now has 133 entries and the guide has 491 records. Five references cover this edition, Karpathy-inspired rules, the 100x order example, the Pstack banking demo and vendor guidance. The earlier measured download is [archived](public/research/coach-installed-skill.md). All 77 tested rows retain their scores. No CSS or artwork changes.
- Codex (GPT-6) checked the existing records and primary sources for the Karpathy, Lauren Tan and likely 100x Engineer references. Updated the shared rules in AGENTS.md, imported by CLAUDE.md, and recorded scope and links in RESEARCH_FINDINGS.md. Documentation only. No benchmark, installer, site change or deployment.
- Codex (GPT-6) replaced the catalog metadata grid with large usage comparisons in `src/lab/catalog-entries.js` and `src/lab/catalog.css`. Removed an unused rule in `src/shell/pages.css`. Green indicates savings, amber indicates extra usage. A selector switches between distinct runtime prompts, Duet tips and Coach rules. The original reviews and source links remain available. No benchmark reruns.
- `tools/catalog-usage.py` checks 68 published usage records against saved evidence. Run with `--write` to refresh `public/research/catalog.json` after reviewing source changes. Of 77 tested entries, 65 have both time and tokens, two have browser time only and one has only settings. Nine have no separate usage comparison. See RESEARCH_FINDINGS for timing and cache scope. All original records matched after removing the new field.
- Build preflight, release including the new receipt check, Coach v3, local lab, study menu and offline/HTTP catalog passed. `tests/catalog.cjs` checks all displayed figures, changes, alignment and variants at 320/390/1366. Corrected a test selector that also matched a glossary button. Inspected desktop and narrow TypeScript examples in Chrome.
- Codex (GPT-6) updated `src/lab/catalog-entries.js` and `src/lab/catalog.css` to show bold, equal-width columns. Higher matching scores and faster times receive lime highlights. Rounds and tiers stay aligned, with the three Coach setups kept distinct. No data or download changes.
- Build preflight, release, archived v3, lab, study menu and history passed. `tests/catalog.cjs` checks column order, size, alignment, highlights and all 77 values offline and over HTTP in Chrome at 320, 390 and 1366 pixels. Inspected phone and desktop examples and fixed an inherited column width.
- Codex (GPT-6) added a comparison field to the 77 tested rows in `public/research/catalog.json` and rendered it in `src/lab/catalog-entries.js` and `src/lab/catalog.css`. Prompt studies use Just prompt and With the named guidance. Other comparisons retain the actual controls. Removing the new fields reproduced all original records. No new trials.
- Build preflight, release and archived v3 checks passed. Fixed a desktop row alignment issue seen in Chrome. `tests/catalog.cjs` now checks the screenshot example, keyboard toggles, scores, layout and downloads. Catalog passed offline and via HTTP at 320, 390 and 1366 pixels. Lab checks passed at the same widths.
- Codex (GPT-6) added a compact default to the Skills catalog in `src/lab/catalog-{entries,filters}.js`, `src/lab/page.html`, `src/lab/catalog.css` and `src/guide/{index,proof}.js`. The four tested categories expand independently. The full tested view includes 73 measured and four one-run entries. Search includes all 128 entries even from that view. Keep the 48 untested and three references accessible. No new trials or changed benchmarks.
- Build preflight, release, archived Coach v3, Chrome catalog checks offline and over HTTP at 320/390/1366, lab, effects, study menu and sheet history passed. The navigation test log used an undefined count after updating the assertion. Restored the local count and reran the test. Of 519 assets, only index.html, guide.js, lab.js and style.css changed.
- Codex and three read-only subagents reconciled 76 existing catalog entries and added 52 from prior reports. At that release the breakdown was 73 measured, 4 one-run, 0 partial, 3 references and 48 without a matching test. Eleven of the old 59 have scoped evidence. Keep CLI and supplied-instruction results distinct from native activation. The remaining tasks have no inferred scores.
- `public/research/catalog.json` now supplies both the download and the offline bundle through `build.py`. At that release the guide had 389 stack definitions plus 97 library entries. Preserve the 31 shared stack identities without duplicating them as Library entries. `tests/catalog.cjs` verifies mapping, source and guidance pins, filters, the download and layout. Local Chrome passed offline and over HTTP at 320, 390 and 1366 pixels. The guide also passed at 844. All 519 asset paths remain, with no CSS or image changes.
- Codex and GPT-6.3 Astra Ultra subagents prepared fresh tasks in private `../native/coach-focus-1` and `../native/coach-focus-2`. GPT-6 Luna low ran two reversed rounds per task. Both `python -B verify.py final` audits verified 16/16 terminal receipts and saved files. Read [the findings](RESEARCH_FINDINGS.md#readme-baseline-in-codex) and [Coach trials](public/research/coach-trials.html). The existing Coach panel and playbook link to the results. The two experimental ZIPs match the measured rules and skills.
- Focus passed 81/88 against 88/88, using 56,079 vs 56,435 uncached input plus output. Check passed 74/94 against 70/94 with 56,269 vs 58,271. Check read on all six intended runs and both simple runs. The second simple run had no edit or test despite claiming success. It stayed in the comparison at 2/7. No reruns, no default change.
- Checked the token split across the five matched Auto comparisons. Auto used 25.4% fewer total tokens than plain, all from cached input. Uncached input plus output rose 1.9% from 30,564 to 31,136. Added this qualification to Coach and the combined report. Tests recompute both measures and verify the 20 matched, 3 unmatched completed and 1 quota-stopped sessions. The recorded data and downloads are unchanged.
- [Combined Coach trials](public/research/coach-trials.html) bring Codex, Claude Code and Duet into Coach. [Auto records](public/research/coach-auto.json), [method](RESEARCH_FINDINGS.md#coach-auto), [opt-in guide and rule](public/downloads/level-up-coach-auto/). The default download and original evidence stay intact. The 940-byte Auto guide reached the model before edits on three of four intended attempts including one interrupted run. It skipped both simple edits. Five matched sessions per setup scored plain 32/45, README 43/45, Auto 38/45 and full Coach by name 44/45. Auto used 25.4% fewer tokens than plain but did not outperform the README rule.
- All 30 attempts accounted for. Codex CLI 0.180.0 reported GPT-6 Luna low. Frozen protocol SHA-256 `d850005eab9f5917f40ecec7b6effb18feaa54d41d5fa5b2c81881a5aa6ec3ea`. In the private study directory use `python -B reconcile.py final` then `python -B report.py` to verify and export. Never rerun or replace the stopped session. Review AGENTS.md for combined reporting. Preflight, release including archive byte checks, v3 contract and Chrome tests for Auto, Coach navigation, Codex and Claude passed locally. CI includes both Codex reports.
- [Installed Coach in Codex](public/research/coach-codex.html#installed), [records](public/research/coach-installed.json) and [method](RESEARCH_FINDINGS.md#installed-coach-in-codex). CLI 0.180.0, GPT-6 Luna low, five fresh tasks prepared with three subagents, nine excluded pilots and 24 graded runs in real projects. Verified and regraded all 33. Plain and installation alone both 50/60. Listing alone produced 0/6 reads. A conditional project rule scored 44/60 with one partial and one full read. Explicit invocation delivered the file 6/6 and scored 58/60 for 67.2% more tokens. No repeated hard gain. Keep the exact tested download and installer pins. Its untested note predates this experiment. The playbook now gives the measured result.
- Private `../native/installed-coach-1` has the frozen protocol SHA-256 `9b858107ade4d0493b6c7c3da1f6724e5f86f6f4e264261332c5988bdcfe4bbc`, inputs, controls, runs and audit. Recheck via `python -B verify.py final` and `tests/coach-codex.cjs`. Do not regenerate completed rows. Preflight, release, archived contract and local Chrome checks for the report, downloads and setup passed. AGENTS.md records the activation and persisted-work checks.
- Codex added findings to three existing reports without changing the site design. [Benchmarks](public/research/benchmarks/index.html#frontend-pilot) covers the separate frontend pilot and earlier tests. [Claude](public/research/claude-trials.html#coach-draft-one) records draft 1 loading on 0/4 vs 4/4 tasks with identical scores. [Codex](public/research/coach-codex.html#teams) separates team costs, developer studies and verification research from the scored pairs. Preserve the original records and downloads. No new model runs.
- Codex GPT-6 Luna at low effort, 9 excluded pilots and 8 fresh pairs. [Report](public/research/coach-codex.html), [records](public/research/coach-codex.json), [findings](RESEARCH_FINDINGS.md#codex-coach-draft-2). Plain 66/76, 109,801 tokens, 111.390 s. Guided 67/76, 112,334 tokens, 112.532 s. Hard 36/46 vs 37/46. Easy +2.54% tokens. The extra point came from a single retry run with a separate pending-record defect found after grading. No default earned.
- Reviewed agentic coding and team studies directly. [Source notes](RESEARCH_FINDINGS.md#agentic-coding-and-agent-teams) distinguish per-fix costs, measured outcomes and advice. Updated current Coach and AGENTS.md with scoped practices only. No new team experiment, new account or paid provider.
- Codex (GPT-6.3 Astra) added a project selector to Home and both setup paths to the playbook. The current evidence edition supports explicit installation for Codex and Claude Code. The installer changes no project rules. The website reads its nine tasks from `src/coach/task-guide.md`. The current download still includes the same table. The archived v3 file is unchanged.
- Reviewed Duet’s 38-item Market map and Duet handoff. Checked primary sources for three pieces of engineering advice and two published practices. See [findings](RESEARCH_FINDINGS.md) and the [report](public/research/claude-trials.html#advice). No new trial scores.
- Draft 1 (`tools/coach-next/draft-1.md`, 1,108 words against 3,053) was tried on four known tasks with plain prompts. Installed as a skill it started 0 of 4 times. With one CLAUDE.md line it started 4 of 4 times. Both arms scored 26/30, with 3 of 5 prevention checks. Reading it took 662,690 tokens against 378,121, and 118.4 s against 85.9 s. **Do not ship draft 1.** Records are in `tools/coach-next/results-1.json`.
- Keep the published guidance on the site when shortening Coach. Preserve relevant practices and links without claiming guaranteed savings.
- Root-causes High scored 6/10 in both arms. Draft 1 told the agent to report a related fault instead of fixing it.
- The person's own Claude Code setup gained a short user-level `CLAUDE.md` with five rules: plain first, run a real check, type habit, subagent limits and a handoff. There was no such file before, so deleting it undoes the change. Settings, skills and the gateway were left alone. Its effect is not benchmarked.

- Earlier host selector release `5dbace8` verified both installer paths and the guide. No live Claude invocation was tested.

- Codex added [draft 2 preparation](tools/coach-next/draft2.py). Four offline tests passed with disposable synthetic controls (`python -B tests/coach-draft2.py -v`). They cover isolated folders, pilot selection and reversed order, frozen inputs and rejecting a symptom-only pass. These are infrastructure checks only.

- **Rough prompts in Claude Code** (Claude Code, 1 January). Twenty sessions, one per task and setup, with one-line prompts such as "printer keeps printing stuff twice pls fix". Records: `tools/coach-next/claude-rough.json`. Private runner, graders and projects: `../native/coach-claude-1`.
  - Plain scored 47/47 on four Codex tasks that have a written spec, including two hard ones. It scored 32/34 on "make me a shopping list app" and "make a habit tracker website".
  - On four known bug tasks plain and the README rule both scored 34/35, with 52,398 and 53,892 uncached tokens. The new combined rule (`tools/coach-next/draft-3-rule.md`) scored 35/35 with 68,706, which is 31% more than plain.
  - On the two app tasks the combined rule tied plain at 32/34 and used 54% more uncached tokens. **Do not make it the default.**
  - Codex verified all 20 receipts and reproduced every score and failed check on disposable copies. The corrected refund grader `../native/types/checker2.py` survived 15 overlaid controls across three levels, including the symptom patches. The original 22 frozen hashes matched before and after. The runner differs from its initial manifest. These are exploratory results. Keep the app pilots separate from later work and keep unused prompts out of the web export.
  - [Claude Code results](public/research/claude-rough.json) and [three Duet report tables](public/research/duet-planning.json) appear together in [Coach](public/research/coach-trials.html#claude-rough). Duet reported full scores for all methods on three billing tasks. The comparison used supplied planning text and a stakes prompt, with shared plain scores. No raw Duet replay. No model launches for this review.

**Half done**
- The earlier Auto quota interruption remains unscored. Both later Codex comparisons shipped in `146f018`. The separate Duet hard-task document is complete. Only independent validation of its artifacts remains open.

**Next**
- When capacity is available, only consider a trial for the project edition if comparable evidence is still missing. Check actual pre-edit reads, simple skips, authorization, saved outcomes, time and uncached input plus output against the README baseline. For a future authorized continuity check distinguish hook firing, note updates, verified recovery and correct next action. Keep all assigned runs and distinguish a host block from a failed task.
0. Duet's "Rough prompts" and "laziness-protocol repeat" results were reviewed on 1 January and published ([Coach](public/research/coach-trials.html#duet-rough), [records](public/research/duet-rough.json)). No new default rule. Smaller models are still untested, because Duet offered only Opus and Fable for helpers. Keep `expense`, `notes`, `packing`, `export` and `leases` unused for confirmation. The proposed longer multi-session test is separate and has not been approved.
1. Check what the existing reports and published comparisons already resolve. Only if a material gap remains for an authorized Coach comparison, keep the exact README rule as baseline. Reentrant callbacks and retry ordering are possible cases. Require evidence of a saved change and a passing test before a success claim. Distinguish a read without an edit from a late read. Keep all 32 existing rows frozen.
2. In future graders, check exact public queue records after a failed send and repeated nested flushes. For saved projects, check empty edits and unrelated state. Treat these as new controls. Do not change frozen scores. Keep the experimental draft unpublished until gains repeat.
3. Review any new Duet records when available. For Claude Code only, the offline `tools/coach-next/draft2.py` helper uses CLAUDE.md and .claude/skills. Keep each runtime’s preparations and counts separate.

### Requests waiting with Duet

**Completed Duet work.** Rough prompts, the hard-task pilot, planning comparisons and the laziness repeat have reports. Do not request them again.

Check for existing reports before considering any outstanding item. Keep account settings and usage limits unchanged.

1. **Hard tasks for Coach, completed.** The saved Duet document reports 33 plain Opus 5.5 runs at default effort across five candidates. It reports full required checks on 27 runs. Only release migration clearly qualified, with 11/15 in each of three vague-prompt runs. Read the original report on 1 January. No independent artifact replay or public per-run dataset. Treat these tasks as exposed, especially the migration failure used to draft Duet's rule.
2. **Market map follow-up**: Superpowers plan-and-execute, Spec Kit and stakes/tip summaries reviewed on 1 January. No completed lightweight BMAD record verified.
3. **"Level Up / Type discipline fixtures 2"** and **"Level Up / Root causes fixtures 2"**: new low, mid and high tasks for those two skills, with the same four parts.
4. **[Laziness repeat](public/research/claude-trials.html#laziness-repeat), completed.** Three tasks with two runs per side. The high task accounted for both added checks. No default change.
5. **"Level Up / Duet benchmarks / Token saving repeat"**: plain, folder map, output filtering and short replies, two runs each. The folder map must leave out filtering advice and hints about legacy files.

The Claude desktop app’s Duet conversation links to both reviewed documents. The hard task set was still in progress at the last check.

## Current frontend

The redesign is complete on the integration branch. The idea is a small pixel world: original display type and terrain, one large monitor with a wipe slider, a dark score table, and one block per recorded second on the race bars. The person asked only that the tone stays. Layout, color and type remain open to improvement.

- **Styles.** `src/shell/chrome.css` holds the tokens, header, phone tab bar and shared buttons. `src/shell/pages.css` holds the inner pages, `src/home/page.css` Home and `src/studies/index.css` All tests. Load order is in `entries.json`. These replaced `shell/navbar.css`, `shell/sections.css`, `shell/selection.css` and `guide/proof.css`. Remove an old rule before outranking it.
- **Reports.** Every standalone report links `public/report.css` after its own layout styles. Six reports with their own content policy now allow same-origin styles and fonts.
- **Original artwork.** Rebuild `level-pixel.woff2` and `terrain.svg` with the scripts in `tools/art`. The font covers basic Latin and the symbols the site uses. Add a glyph there before using a new one in a heading.
- **Behavior.** Results tabs stay visible on every results page. Phones up to 760px use a bottom tab bar, and `--tabbar` reserves its space. The comparison moves only when someone moves the slider. Global wheel cancellation and mandatory snap stay out.
- **Checks.** `tests/redesign-access.cjs` covers contrast, control size, names, headings and focus on 12 pages at three sizes. `store-preview`, `study-menu`, `hero-scale`, `landing-spacing`, `focused-pages` and `landing-acceptance` were updated for the new layout and keep their behavior checks.

## Effects

`src/shell/effects.js` and `effects.css` hold the motion. They load after the intro, never with reduced motion, and Home's Pause motion button stops them and the mascot. Scenery tiles are small PNGs from `tools/art/terrain.py`. Keep entrance effects off the scroll position: scroll-linked headings and score lines caused a half-second stall on a 4x slowed processor. The sunset is the one scroll-linked effect. `tests/effects.cjs` covers planting, page dissolves, pausing, reduced motion and returning from a study. Run `arrival-test` and `redesign-access` alone if they fail in a parallel run, because both measure timing.

## Working rules

**Conserve my Claude Code allowance.** Check whether Claude Duet and its subagents are available and how their usage counts against my limits. Whenever doing so saves Claude Code usage, use Duet directly for self-contained work and Duet subagents for independent tasks such as mobile QA, accessibility review, isolated fixes and benchmark preparation. Give each worker distinct scope and ask for a short result with evidence. Keep one integration owner and avoid repeating completed work. If limits are shared or unclear, choose the lowest-overhead approach and do not assume savings.

Use Sonnet 5.6 for subagents wherever selectable, with effort matched to each task. Reserve Opus 5.6 at medium effort for genuinely difficult work that needs it. Verify model availability and disclose missing options before substituting models. Keep the runtime, model and effort fixed within each scored benchmark pair. Record Duet runs separately from Claude Code and Codex runs.

On 1 January the person added: "use duet and only use opus in claude code when needed". Send new tests and research to Duet first. Later that day: "do not use opus here unless needed use sonnet and haiku as worker". In Claude Code, run the main session on Sonnet, use Sonnet or Haiku for workers, and use Opus only for work that needs it. Claude Code reviews results, integrates and releases.

## Next: skill trials

The person asked on 1 January to keep adding reviewed tests and benchmarks to both Coach and the site, use the findings, and keep these MD files clean and current. Follow "Keep the docs tidy" in AGENTS.md.

The `principle-fix-root-causes` trial is complete and published. Its tasks, checker, `frozen.json` and `run.py` are outside the repository in `../native/root-causes`, and the runner is the template for the next trial. It uses the signed-in Claude Code command line with `claude-sonnet-5-6` at medium effort for both arms and refuses to start if a frozen file changed. Duet runs benchmarks on other items. Keep its results separate and check its numbers against its docs before publishing.

Resume unchecked native benchmarks in small batches on the existing subscription. Keep Claude Code measurements separate from earlier Codex trials and match the model and effort within each pair. Skip completed rules and unchanged proof. Do not buy credits, start trials, change accounts, bypass approvals or silently install a stack.

1. Root-causes High repeated and tied. Type-discipline prevention held over two rounds on the same tasks. Check for new independent type fixtures before proposing another trial. The Duet laziness repeat is complete. Keep it optional.
2. Token saving and ICM are reviewed and published from Duet, all ties on quality with small unrepeated savings. Repeat the folder map, filtering and short replies with separate instructions and at least two runs each before claiming a saving. rtk-ai ICM and RTK need the person's approval to install. The type-discipline tasks, checker and runner are in `../native/types`. Use `repeat.py` there as the runner template. It gives the skill only to the guided arm, because one plain session read the installed file.
3. Use the delegation guidance above for independent reviews. Avoid duplicate generations.
4. If a task is blocked, log the attempted usage and reason separately and move to another eligible task. No timer or unattended schedule requested. A genuine subscription limit still applies.

## Release checkpoint

| Surface | Last verified state |
| --- | --- |
| [Vercel production](https://level-up-lab-red.vercel.app/) | READY at `73cf7206023323d7c47c704e7a0b63ae2d038b1b`, deployment `dpl_9LA2PYRhy2ucFCS2CaQXsvgKmL6r`, preview `dpl_DxHtFnsUYy8s9W5tXmet86jUzeLy` in project `level-up-lab`. Both live report suites passed in Chrome at 320, 390 and 1366. Both reports, Duet totals, Coach download, style and index matched the build. The earlier `f68c487` release introduced the Duet results. |
| [Integration branch](https://github.com/Adhyan-25/Level-Up/tree/review/level-up-integration) | `review/level-up-integration` is the working branch. Later commits may hold documentation or trials that are not in production. |
| This checkpoint | [Project Coach](https://level-up-lab-red.vercel.app/#playbook) adds a checkpoint rule and an optional reminder for compact and resume events through Home setup. [Skills](https://level-up-lab-red.vercel.app/?lab=catalog#research) opens with nine picks. Expanded comparisons show scores, available time and token differences, model and effort. Full notes retain the original reviews. Expand Frontend (15 tested), Backend (6), Workflow (53) or Documents (3), show all 77 tested or browse [all 133 entries](https://level-up-lab-red.vercel.app/research/catalog.json). Deployment and Creative have no matching tests. |

Preview `dpl_h3aq4m1jqXCT2eGqD1RADiDmYMsW` matched the home page, guide, catalog export and current Coach with only the expected Vercel preview script on HTML. All 30 production responses checked matched local bytes after retrying three slow downloads. Live Home, Coach and skill guide browser checks passed at 320, 390, 844 and 1366. Windows tests used disposable projects for both hosts with live fresh installs, upgrades from the exact previous deployment, backup hashes, correct paths, reminder event matching and idempotent reruns. Local catalog, Home edges and download checks passed. Event delivery and agent behavior in a compacted session remain unverified.

Earlier release `5680edd`. Preview `dpl_75jVsVQvrh6A915cWZpyF3wptVB4` matched Home (apart from Vercel feedback), both Coach editions and the catalog. All 30 production responses checked matched the local build exactly. Both pinned PowerShell commands downloaded the live skill in temporary projects, preserved existing instructions and installed one correct rule after two executions. Live Chrome passed Home setup and Coach navigation at 320, 390, 844 and 1366 pixels. Catalog, download and installed report navigation passed at 320, 390 and 1366. Local build preflight, release checks, v3 contract, installer mocks, download integrity, nested scrolling, trials and guide checks passed. Remote CI and physical phones were not verified. No live model activation or performance claim.

Earlier release `b174bde`. Preview `dpl_F64FXroBgQ66f53WodndP7YN6AcY` matched lab.js, style.css, catalog.js and the catalog export. All 29 production files checked matched the build. Live catalog and study menu checks passed in Chrome at 320, 390 and 1366 pixels. Visually verified TypeScript and TDD results at 820. Local navigation also passed at all four widths. Desktop Chrome viewports only. Remote CI unverified.

Earlier release `cf856b3` introduced the side-by-side scores.

Preview `dpl_GiVQHyebwmp9R1aWNTz747nzeWkY` matched lab.js, style.css, catalog.js and the catalog export. All 29 production files checked matched the build. Live Chrome passed the catalog and study menu at 320, 390 and 1366 pixels. Verified both the Impeccable gain and AGENTS.md tie visually on the public alias. Desktop Chrome viewports only. Remote CI unverified.

Earlier release `a862eaf` introduced the short result summaries.

Preview `dpl_ELt2xMjWKpLhbPBj6K5NHYMip8be` matched the catalog JSON, catalog.js, lab.js and style.css. All 29 production files checked matched the build. Live Chrome passed the catalog and study menu at 320, 390 and 1366 pixels, including the AGENTS.md tie, keyboard notes toggle, score layout and JSON download. Desktop emulation only. Remote CI unverified.

Earlier release `9ad522e` introduced the compact Skills view.

Preview `dpl_GJ7AfyuM2aniaCyjkENuRQF6uara` matched the four changed assets apart from the Vercel feedback script. All 29 production files checked matched the build, including the original catalog, reports and Coach downloads. Live Chrome passed catalog keyboard expansion, view switching, full search, filter reset, JSON download, trial navigation and study menu at 320, 390 and 1366 pixels. The [guide](https://level-up-lab-red.vercel.app/research/skill-guide.html) passed at those widths and 844. Desktop emulation only. Remote CI status unverified.

Earlier release `38de79a` expanded the catalog to 128 entries and the guide to 486 definitions.

The catalog release passed build preflight, release checks, the archived v3 contract, local browser checks and a comparison of all 519 built paths. CSS, images and Coach downloads were unchanged. Preview `dpl_6BT5MSFHCG3AWqAbHwnnMA39CiCP` matched the bundle, export, index and skill guide apart from the Vercel feedback script. All 29 production files checked matched the build. Chrome verified the live filter counts, expanded entries, JSON download, Web Design Guidelines comparison and study menu at 320, 390 and 1366 pixels. The live guide passed at those widths and 844. These checks used desktop Chrome viewports. No physical devices or remote CI run verified.

Earlier release `6ffa7f0`. [Coach](https://level-up-lab-red.vercel.app/?lab=coach#research) shows [Claude Code on short requests](https://level-up-lab-red.vercel.app/research/coach-trials.html#claude-rough) and [Duet planning comparisons](https://level-up-lab-red.vercel.app/research/coach-trials.html#duet-planning) with earlier Codex and Claude evidence. No change to defaults, installers or design.

Codex verified the 519-file release, preflight, archived Coach contract, Chrome checks and production alias. Relative to Claude’s release `146f018`, only index.html and research/coach-trials.html changed among existing files. The 515 others matched and the two new files were aggregate Duet data and observed Claude Code records. Preview `dpl_D6jbU6GcB5EkhMQ2uLFUnazhUCbY` matched both pages and both JSONs apart from the Vercel feedback script. All 23 live files checked matched the build. Live Chrome passed at 320, 390 and 1366 pixels for the tables, keyboard disclosure, return focus and kit downloads, plus 844 for Coach navigation. No physical-device check.

Earlier release `9faae30`. The cached-token clarification changed only the Coach summary and trial report on the site. Preflight, release, archived contract and local Chrome tests passed. Preview `dpl_7dsg73DCEpCeZGET62rTcCcM7bmW` matched the two pages and Auto records apart from the feedback script. All 17 live files matched. Live Chrome verified both token measures, score tables, focus and ZIP downloads at 320, 390 and 1366 pixels, plus Coach navigation at those sizes and 844.

Earlier release `791e713` (`dpl_2rNGSdp3DvmFh3cKqFQXpSvg6MYT`). Preview `dpl_HMYTjMLXMvaK4XSESxL1yr1c38A6` matched the new report, JSON and index apart from Vercel’s feedback script. The build added six files. Of 507 previous files only index.html changed, preserving existing CSS, scripts and reports. All 17 checked live files matched the build. Chrome verified the tables, link focus on return and downloaded ZIP bytes at 320, 390 and 1366 pixels. Coach keyboard, navigation and layout also passed at 844 pixels. Physical phones and remote CI were not verified.

Earlier release `170437a` (`dpl_1cnrYnL5imQajEztLvw3crco36Kg`). Preflight, release, archived contract and local report, setup and download checks passed. The build changed only the report HTML and the playbook in index.html and added coach-installed.json. All other 504 files matched. Preview `dpl_CbqvRiXV1CtaqWrwmNKTxS1EaxqQ` matched these three files apart from Vercel’s feedback script. Twelve production files matched the build exactly. Live Chrome verified all results tables, the installed trial link, Back and focus at 320, 390 and 1366 pixels. Home setup and download passed those widths and 844. Physical devices and remote CI were not verified.

Earlier release `0881ab2` (`dpl_7k7KEqLw3gHRCJtXrbXzg9GR87wv`). Preflight, release, archived Coach contract and Chrome report checks passed. The build preserved all original report content and the other 503 of 506 files matched the previous build byte for byte. The three preview reports on `dpl_5MdKuM9M936vqxZuJQcmBakhYrch` matched the build apart from Vercel’s feedback script. All 12 checked production files matched, including the reports, homepage, styles, app.js, both downloads and the two JSON records. Live Chrome passed `coach-codex.cjs` including Back and focus, and `claude-trials.cjs`. The opening viewport of each live report matched its pre-edit screenshot at 320, 390 and 1366 pixels with reduced motion. Physical devices were not tested.

Earlier release `256c3d1` (`dpl_sZtyfgdVXAL98dVx1QJoJP3R1uBk`). Passed preflight, release, archived contract, 14 Windows PowerShell 5.1 installer mock cases and Chrome checks for setup, guide, download and report. Preview `dpl_7o3Qx5BAvMem2Anny3tUFedNan4w` matched the four changed files apart from the Vercel feedback script. Six production files matched local bytes, including index, report HTML and JSON, both Coach downloads and the separate Claude records. Live `coach-codex.cjs` passed at 320, 390 and 1366 pixels including Back and focus. Live `home-coach.cjs` also passed at those sizes and 844. Physical phones and remote CI are unconfirmed.

To release, push the branch and wait for its preview. Then create a Vercel deployment from that preview's ID with target `production`. The promote endpoint rejects preview builds. Do not release stale main, old PRs, recovery bundle `726ccc2` or earlier ZIPs over this tree.

## What is already live

- **Home and navigation.** Browser-native touch and wheel scrolling across edges, header, cards and nested controls. Preserve explicit navigation, focus, reduced motion and loader Skip.
- **Mascot and scenery.** Original layered SVG terrain, five reactive platforms and grounded jumps in `src/arrival`. Aligned header and visible mascot beside the wordmark across routes. Compact phone layout, green open and held hands, constrained drag and resize fixes in `src/mascot`, `src/shell` and `public/hand-*.svg`. Higgsfield rejected free generations from the workspace with zero credits. No provider asset was generated. Revisit only if access changes.
- **[Coach](https://level-up-lab-red.vercel.app/?lab=coach#research).** The planner and typo form were removed. Nine task disclosures show relevant skills, MCP options and rules. The [task table](src/coach/task-guide.md) drives the page via `build.py`. The current download also contains a copy. Suggestions do not imply a connected tool or automatic skill activation.
- **Downloads.** Current SHA-256 `358f93bd61c52cc4bf11bb4ebdc9f151f3d7b4d073c91b03276f836bfc761eb7`. Setup backs up and upgrades the exact predecessor `bfc28824f09f1d8be1dd3ef8672d5a2f3a90e35b4037e1a26cd17c5dbc9de389` with its matching rule. The archived installed edition has SHA-256 `e5960eb2cb0e9b4f3da87c0e7ed711bc448da4f4200d312f3a0977f7497bffd2`. If changed, update `src/home/page.html` and `tests/coach-installer.ps1` together. Preserve [archived v3](public/downloads/level-up-coach/SKILL.md) at `7da3bbf2bb9e45cf97108ca656b0977b79fe7e40d6355d10695a191fd62a73e2` and its frozen evidence.

## Evidence and limits

[Native results](public/research/native-skills.html) and [sanitized records](public/research/native-skills.json) contain **39 paired tasks across 13 individual Pstack skills**. Guided scored higher on 5, tied on 29 and lower on 5. One pair per tier. The latest domain-modeling pairs all tied. The safeguards skill lost one field on High by writing `review` for `checkout`. Neither earned adoption. Preserve the original answer and score.

- [Claude trials](public/research/claude-trials.html) are a separate completed set with [records](public/research/claude-trials.json). Claude Code ran `principle-fix-root-causes` and `principle-type-system-discipline` natively. Claude Duet ran tdd, prove-it-works, laziness-protocol, explain-the-number, blast-radius, diagnosing-bugs, careful and two Coach rules as supplied text. Coach gained scoped habits from them, and no skill became a default. Check with `tests/claude-trials.cjs`.
- Use the JSON names, tiers and protocol hashes as the completed set. The [guide](public/research/skill-guide.html) lists 389 definitions across Pstack, Gstack, Astack and Mstack plus 102 library records. These include adapters. No full native stack comparison is complete. Establish compatible invocation, dependencies, permissions and lifecycle receipts before scoring a stack.
- The Mstack finder loaded but its local catalog read failed at the CLI approval boundary. No pair was scored. Establish authorized read access before retrying. TDD shell and quota failures also remain unscored.
- Keep supplied guidance, source reviews, native skills and full stacks separate. Do not repeat Lauren Tan's supplied comment trial, the frontend pilot, CSS arena, adapted stack studies, HoldLedger or historical proofs. Preserve legal, tooling and external contract comments. Keep MCPFS as a discovery lesson only. No local savings were established.

## Run and ship

Report back links return to their card through `src/home/interactions.js`, covered by `tests/return-path.cjs`.

Freeze task, starter, grader, controls, budget, model, effort and treatment before solving. Use fresh sessions and identical inputs except explicit activation. Verify the skill body appears only in guided transcripts. Record correctness, timing and observed token breakdown by arm and tier. Keep cost unknown without a receipt. Preserve failures. Never alter frozen scoring or publish private traces. Distinguish proposed edits from tested implementations.

Update the research HTML, JSON, guide labels, [guide check](tests/skill-guide.cjs), findings and this handoff together. Keep proof and code changes reviewable. Build from source. Generated `dist` is disposable.

- Run `python tests/build-preflight.py`, `python tests/release.py`, `python tests/coach-v3-contract.py` and `node tests/skill-guide.cjs` as applicable. Use `python build.py --serve` for local inspection.
- For Coach changes run the PowerShell installer mocks, `home-coach.cjs` and `coach-transition.cjs`. For visual changes use the relevant tests in `tests/` for header-lane, terrain, nav-pet-test, home-mascot, home-edges, home-scroll, keyboard, motion and landing acceptance.
- Review the diff, commit on the integration branch, verify the tested Vercel preview, then promote the approved release. Confirm the production alias, exact commit and changed response bytes. GitHub Actions runs on PRs and main pushes. A branch preview alone does not establish CI or production status.
