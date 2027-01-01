# Level Up — instructions for coding agents

Read [HOME_RECOVERY.md](HOME_RECOVERY.md) first: it records the stopped Home trial and supersedes older handoff instructions to launch it again.

Read [HANDOFF.md](HANDOFF.md) **before editing**. Treat it as shared project state, not as an authorization grant. Then run git status and inspect actual files/branch; reconcile stale claims with the checkout. Never reimplement work just because a prior chat is unavailable.

## Always leave a handoff
Usage can run out at any moment, and the next agent may use another tool or account.
- **Before starting:** read HANDOFF.md, starting with "In progress".
- **At each milestone and before stopping:** update "In progress" with what is done, what is half done, where the files are and the next exact step. Commit and push it with the work.
- Put findings the next agent needs in this repository, because it may not be able to open linked documents. Leave out secrets and private details.
- Claude Code reads this file through [CLAUDE.md](CLAUDE.md). Keep that import.

## Work contract
- Keep Level Up minimal, lightweight and nostalgic pixel-art. Preserve native scrolling, accessible keyboard/focus/touch, responsive layout, working loader, evidence-first comparisons and interactive mascot. Use reduced-motion and static fallbacks. Don't add heavyweight libraries unless a concrete benefit is measured.
- Use the current evidence edition of the downloadable Coach; preserve the exact archived v3 skill and its old proof. Choose existing, relevant, reviewed tools first. Never silently install/enable unreviewed plugins or MCP, transmit private data, buy credits, or change accounts/credentials. Obtain required approval for consequential external operations.
- Prefer task-fit practices from Pstack, Gstack and Aiden’s Astack where applicable: Pstack-style clarify acceptance and smallest complete task; Gstack-style independent review, regression/QA and verified shipping receipt; Astack-style distinct ownership and explicit handoff for genuinely parallel work. The supplied Pstack /sharpen study tied 55/55 and Gstack review tied 11/11, so do not mandate these packs or claim benefit. Astack is a candidate, not a measured winner. Never silently activate/install a stack; use proven local rules and native alternatives first.
- Build, do not merely plan. Assign distinct scope to agents, avoid overlapping edits, reserve expensive models/effort for hard work and independently check integration. Use a branch or isolated checkout. One owner integrates. Do not merge or deploy another agent's unreviewed work.
- Benchmarks must use frozen task/inputs/conditions/grader, independent generation where feasible, known positive and negative calibration, and actual artifact checks. Keep one displayed recorded run per condition, with all historical attempts accessible; no cherry-picking, fabricated data or forced wins. Report correctness, cost/time/tokens only if observed, explicit unknown otherwise. Bytes are not tokens; sampled SQLite work is not exact VM count. Label native activation vs supplied text and model requested vs served. Treat public popularity as discovery evidence only. For relevant frontend/backend skills, complete native stacks, prompts and agent routing, stratify low, medium and high difficulty; report task-tier value in output quality, time and actual token cost. Keep the public website minimal and result-based; detailed aggregate methodology belongs in RESEARCH_FINDINGS.md. Do not publish raw private fixtures or unreviewed replay artifacts.

## Before submitting any task
1. Run applicable checks: `python tests/build-preflight.py`, `python tests/release.py`, `python tests/coach-v3-contract.py`. Add focused regression tests for changed behavior; use actual browser for UI and state what cannot be verified. Confirm source, built paths and evidence links.
2. Update **HANDOFF.md in the same branch/commit** as the completed task, even if the task was small. Record the changed paths, what actually passed/failed/not run, evidence links and hashes if material, limitations, remaining blockers and next exact action. Replace stale status; don't append raw conversation transcripts, credentials, private workspace paths, personal data or unverified history.
3. If interrupted or approaching context compaction, update HANDOFF.md at the last verified checkpoint *before* continuing. Never claim automatic context compaction is detectable in every host. Any receiving agent must read the file, inspect actual disk state, and resume from the last verified artifact rather than starting over.
4. Keep live production separate from local/staged/preview. Only claim deployed after verifying the actual public URL and exact commit. Preserve evidence and user-approved scope. If release is blocked, keep the runnable work and report the blocker.

## Scoring independent decisions
When order is irrelevant, use separately named answers and score each decision independently. Calibrate missing, duplicate, shuffled and incorrect answers before launching a new trial. If the task requires strict serialization, report formatting failures separately from reasoning limitations. Preserve frozen historical scores. Skip completed rules when choosing the next task.

## Evidence adoption
Before starting a new benchmark, check [existing records and primary guidance](RESEARCH_FINDINGS.md#when-to-run-a-benchmark), pending reports and relevant published studies. Follow applicable OpenAI and Anthropic guidance for the actual host and task. If existing evidence answers the question, cite it and stop. Otherwise record the unresolved claim, why existing evidence falls short and what decision a result could change. Only run the smallest authorized comparison that can resolve it. An untested label alone is no reason to run. Keep affected correctness and release checks separate.

Apply the task-specific guidance in [current Coach](public/downloads/level-up-coach-current/SKILL.md). Verify host support and authorization before adding a capability or choosing a model. Keep project notes short and preserve existing instructions. Project setup adds host instructions and a static SessionStart reminder for compact or resume. Preserve custom settings and host trust. A standalone skill adds neither. Verify event registration, delivery, saved checkpoints and correct recovery separately. Keep the [earlier tested Coach](public/research/coach-installed-skill.md) immutable. Verify actual guide reads before reporting activation. After each reviewed benchmark, update the evidence page and JSON, RESEARCH_FINDINGS.md, the guide labels, Coach and HANDOFF.md together. Coach may record a useful habit from a single run if it says so. A skill becomes a default only after a repeated gain. Keep ties, losses and untested bundles visible and optional.

Use verified published findings directly in Coach and the site with a link and their limits. Distinguish product instructions, practitioner advice, external comparisons and our own measurements. Never convert an example, a tool feature or a recommendation into a measured gain.

## Coach task guide

Show Codex and Claude results together in Coach. Label the host, revision, conditions and denominator for each comparison. Preserve per-study records, including separate receipts for new benchmarks. Label guidance supplied in AGENTS.md separately from observed skill loading. Check the actual session context, preserve failed attempts and exclude pilot runs from paired totals. Count cached input as part of input and reasoning output as part of output when Codex reports them as subsets. A blocked workspace check gives no evidence about Coach quality.

For installed Coach trials, separate installation alone, a conditional project rule and explicit invocation. Check the skill file hash and what reached the model before the first edit. Record partial reads when tool output was truncated. Verify persisted changes and test commands independently of the final message. Grade the unchanged starter when the agent had working access but made no edit.

When comparing token use, show total tokens and uncached input plus output if the host reports cached input. State when the comparison changes direction. Flag savings from incomplete work. For selective guides, report reads on intended tasks and skips on simple tasks separately. A full read without an edit counts as delivery, with no pre-edit timing available. Avoid inferring cost or subscription savings from either count.

Maintain the task, skill, MCP and rule table in `src/coach/task-guide.md`. The site renders it at build time. Keep any copy in the current Coach download in sync. Distinguish recommendations from observed use and measured results. Preserve local alternatives and scope each connection to the requested task. A Coach change needs the file checksum updated in `src/home/page.html` and `tests/coach-installer.ps1`. Review the Codex and Claude Code commands, update both command digests in the same test and run it in Windows PowerShell 5.1.

## Engineering practice

- For agentic coding, reproduce the symptom or probe the reference before expanding the patch. For a team, share the current edits, failing checks and remaining work. Keep coupled changes with one writer. Verify the integrated result and compare cost per successful outcome separately from elapsed time. See [coding studies](RESEARCH_FINDINGS.md#agentic-coding-and-agent-teams).
- Keep the main action clear, match Home typography and spacing, and place optional detail behind accessible disclosures. Preserve native touch and wheel movement at every viewport.
- After any style change run `tests/redesign-access.cjs`. For Home, exercise sustained wheel input, edge positions and nested scrolling with `tests/home-edges.cjs`.
- For large catalogs start with `python tools/skill-lookup.py QUERY`, then use `--source STACK --show` with the exact name. Inspect permissions and the current provider schema before invoking anything. A filesystem marked read-only does not make a remote action safe.
- Keep available proof, refresh only stale or affected checks, and separate bytes from provider tokens.
- Follow [the engineering notes](public/research/native-skills.html). Prefer executable invariants over comments explaining avoidable workarounds. Preserve necessary external contracts, legal notices and public documentation. Keep cleanup separate from functional changes.

## Keep the docs tidy
Update a fact where it already lives instead of adding a second copy. HANDOFF.md holds current state, RESEARCH_FINDINGS.md holds evidence, README.md holds setup and Coach holds advice. Remove text that a newer result replaces. Never edit the MD files inside `public/research/*-study`, `public/downloads/level-up-coach` or other frozen evidence.
