# Level Up handoff

Read [AGENTS.md](AGENTS.md) and check the branch and working tree before editing. This replaces the old action lists. The [previous handoff](https://github.com/Adhyan-25/Level-Up/blob/1c7d0255c6b3fcadd02270c78ea722028ba71d8e/HANDOFF.md) preserves the release history and recovery notes. Keep [RESEARCH_FINDINGS.md](RESEARCH_FINDINGS.md) as the detailed evidence log.

## In progress

**Goal from the person, 1 January:** install Coach, type a normal prompt, get the best output for the fewest tokens. Easy tasks should stay close to a plain prompt. Coach adds a method only on hard tasks where it earns its tokens. Test on tasks hard enough that plain often falls short. Cite published Anthropic and OpenAI findings instead of retesting them, and label engineers' advice as advice. Apply what is proven to the person's own Claude setup. Use Duet and its subagents where possible.

**Done**
- The published Coach does not load in Claude Code. The Home installer writes to `.agents/skills`, and Claude Code reads `.claude/skills`. Not fixed yet.
- Draft 1 (`tools/coach-next/draft-1.md`, 1,108 words against 3,053) was tried on four known tasks with plain prompts. Installed as a skill it started 0 of 4 times. With one CLAUDE.md line it started 4 of 4 times. Both arms scored 26/30, with 3 of 5 prevention checks. Reading it took 662,690 tokens against 378,121, and 118.4 s against 85.9 s. **Do not ship draft 1.** Records are in `tools/coach-next/results-1.json`.
- Root-causes High scored 6/10 in both arms. Draft 1 told the agent to report a related fault instead of fixing it.

- The person's own Claude Code setup gained a short user-level `CLAUDE.md` with five rules: plain first, run a real check, type habit, subagent limits and a handoff. There was no such file before, so deleting it undoes the change. Settings, skills and the gateway were left alone. Its effect is not benchmarked.

**Half done**
- Draft 2 and its pointer line (`draft-2.md`, `pointer-2.md`) are written but untested. The line keeps easy tasks plain and loads Coach only for hard ones. The installer would need to add the line to CLAUDE.md or AGENTS.md, with the change shown to the user first.

**Next**
1. Get hard tasks from Duet and confirm in a pilot that plain often falls short. Then compare plain with draft 2 plus its line on new easy, medium and hard tasks, at least two runs each. `../native/types/coach.py` is the runner. Ship only if easy tasks cost about the same as plain and hard tasks score higher.
2. Review "Level Up / Market map" and "Level Up / Duet handoff" in Claude Docs, then copy what matters into RESEARCH_FINDINGS.md.
3. Release the new Coach with the installer, both checksums, the site page and its tests. `build.py` and `coach-transition.cjs` read the nine-row Task guide table from Coach, so move the table to its own source file before shortening Coach.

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

## Next: skill trials

The person asked on 1 January to keep adding reviewed tests and benchmarks to both Coach and the site, use the findings, and keep these MD files clean and current. Follow "Keep the docs tidy" in AGENTS.md.

The `principle-fix-root-causes` trial is complete and published. Its tasks, checker, `frozen.json` and `run.py` are outside the repository in `../native/root-causes`, and the runner is the template for the next trial. It uses the signed-in Claude Code command line with `claude-sonnet-5-6` at medium effort for both arms and refuses to start if a frozen file changed. Duet runs benchmarks on other items. Keep its results separate and check its numbers against its docs before publishing.

Resume unchecked native benchmarks in small batches on the existing subscription. Keep Claude Code measurements separate from earlier Codex trials and match the model and effort within each pair. Skip completed rules and unchanged proof. Do not buy credits, start trials, change accounts, bypass approvals or silently install a stack.

1. Root-causes High is repeated and tied, so do not adopt it. Type-discipline prevention held over two rounds on the same tasks. Confirm it on new tasks, and repeat laziness-protocol, before making either a default. Duet was asked for "Level Up / Type discipline fixtures 2", "Root causes fixtures 2", "laziness-protocol repeat" and "Token saving repeat". Use new frozen tasks with limits that do not come from the author's own answer.
2. Token saving and ICM are reviewed and published from Duet, all ties on quality with small unrepeated savings. Repeat the folder map, filtering and short replies with separate instructions and at least two runs each before claiming a saving. rtk-ai ICM and RTK need the person's approval to install. The type-discipline tasks, checker and runner are in `../native/types`. Use `repeat.py` there as the runner template. It gives the skill only to the guided arm, because one plain session read the installed file.
3. Use the delegation guidance above for independent reviews. Avoid duplicate generations.
4. If a task is blocked, log the attempted usage and reason separately and move to another eligible task. No timer or unattended schedule requested. A genuine subscription limit still applies.

## Release checkpoint

| Surface | Last verified state |
| --- | --- |
| [Vercel production](https://level-up-lab-red.vercel.app/) | READY at `61c623bc49a31255b45cbee4d5594995a4bb6e7e`, deployment `dpl_7JjrfTaAFKNJZHiekGCuQhLzsPXk`, project `level-up-lab` under the `adhyan-25` Vercel account |
| [Integration branch](https://github.com/Adhyan-25/Level-Up/tree/review/level-up-integration) | `review/level-up-integration` is the working branch. Later commits may hold documentation or trials that are not in production. |
| This checkpoint | Released the token-saving results and the repeat trials. Next are Duet's repeats on new tasks. |

Eight live files matched the build byte for byte, including the page, trials, guide and both Coach files. Preflight, the archived contract, the installer mocks and all 33 browser checks passed locally, `home-mascot` only on rerun. It failed once in the parallel batch, reading a size of 31.36 against 32, then passed three times alone. `claude-trials`, `return-path`, `skill-guide`, `home-coach`, `redesign-access` and `home-mascot` passed against the public site. An earlier release saw one unexplained `redesign-access` failure in four live runs, for focus on the Home "Prompt alone" button at 390px. Physical phones and remote CI on this commit remain unconfirmed.

To release, push the branch and wait for its preview. Then create a Vercel deployment from that preview's ID with target `production`. The promote endpoint rejects preview builds. Do not release stale main, old PRs, recovery bundle `726ccc2` or earlier ZIPs over this tree.

## What is already live

- **Home and navigation.** Browser-native touch and wheel scrolling across edges, header, cards and nested controls. Preserve explicit navigation, focus, reduced motion and loader Skip.
- **Mascot and scenery.** Original layered SVG terrain, five reactive platforms and grounded jumps in `src/arrival`. Aligned header and visible mascot beside the wordmark across routes. Compact phone layout, green open and held hands, constrained drag and resize fixes in `src/mascot`, `src/shell` and `public/hand-*.svg`. Higgsfield rejected free generations from the workspace with zero credits. No provider asset was generated. Revisit only if access changes.
- **[Coach](https://level-up-lab-red.vercel.app/?lab=coach#research).** The planner and typo form were removed. Nine task disclosures show relevant skills, MCP options and rules. The Task guide table in [current Coach](public/downloads/level-up-coach-current/SKILL.md) drives the page via `build.py`. Suggestions do not imply a connected tool or automatic skill activation.
- **Downloads.** Current SHA-256 `63dc7d09a0c94221eb8e93bb0d1a6c5664ce77b1321a8444a6bffb14ac95927f`. If changed, update `src/home/page.html` and `tests/coach-installer.ps1` together. Preserve [archived v3](public/downloads/level-up-coach/SKILL.md) at `7da3bbf2bb9e45cf97108ca656b0977b79fe7e40d6355d10695a191fd62a73e2` and its frozen evidence.

## Evidence and limits

[Native results](public/research/native-skills.html) and [sanitized records](public/research/native-skills.json) contain **39 paired tasks across 13 individual Pstack skills**. Guided scored higher on 5, tied on 29 and lower on 5. One pair per tier. The latest domain-modeling pairs all tied. The safeguards skill lost one field on High by writing `review` for `checkout`. Neither earned adoption. Preserve the original answer and score.

- [Claude trials](public/research/claude-trials.html) are a separate completed set with [records](public/research/claude-trials.json). Claude Code ran `principle-fix-root-causes` and `principle-type-system-discipline` natively. Claude Duet ran tdd, prove-it-works, laziness-protocol, explain-the-number, blast-radius, diagnosing-bugs, careful and two Coach rules as supplied text. Coach gained scoped habits from them, and no skill became a default. Check with `tests/claude-trials.cjs`.
- Use the JSON names, tiers and protocol hashes as the completed set. The [guide](public/research/skill-guide.html) lists 389 definitions across Pstack, Gstack, Astack and Mstack plus 76 library records. These include adapters. No full native stack comparison is complete. Establish compatible invocation, dependencies, permissions and lifecycle receipts before scoring a stack.
- The Mstack finder loaded but its local catalog read failed at the CLI approval boundary. No pair was scored. Establish authorized read access before retrying. TDD shell and quota failures also remain unscored.
- Keep supplied guidance, source reviews, native skills and full stacks separate. Do not repeat Lauren Tan's supplied comment trial, the frontend pilot, CSS arena, adapted stack studies, HoldLedger or historical proofs. Preserve legal, tooling and external contract comments. Keep MCPFS as a discovery lesson only. No local savings were established.

## Run and ship

Report back links return to their card through `src/home/interactions.js`, covered by `tests/return-path.cjs`.

Freeze task, starter, grader, controls, budget, model, effort and treatment before solving. Use fresh sessions and identical inputs except explicit activation. Verify the skill body appears only in guided transcripts. Record correctness, timing and observed token breakdown by arm and tier. Keep cost unknown without a receipt. Preserve failures. Never alter frozen scoring or publish private traces. Distinguish proposed edits from tested implementations.

Update the research HTML, JSON, guide labels, [guide check](tests/skill-guide.cjs), findings and this handoff together. Keep proof and code changes reviewable. Build from source. Generated `dist` is disposable.

- Run `python tests/build-preflight.py`, `python tests/release.py`, `python tests/coach-v3-contract.py` and `node tests/skill-guide.cjs` as applicable. Use `python build.py --serve` for local inspection.
- For Coach changes run the PowerShell installer mocks, `home-coach.cjs` and `coach-transition.cjs`. For visual changes use the relevant tests in `tests/` for header-lane, terrain, nav-pet-test, home-mascot, home-edges, home-scroll, keyboard, motion and landing acceptance.
- Review the diff, commit on the integration branch, verify the tested Vercel preview, then promote the approved release. Confirm the production alias, exact commit and changed response bytes. GitHub Actions runs on PRs and main pushes. A branch preview alone does not establish CI or production status.
