---
name: scoped-tdd
description: Reusable test-first guidance for local code changes, bug fixes, migrations and refactors.
---

# Scoped test-driven development
This authored benchmark treatment is standalone guidance, not a third-party skill or native activation.

1. Read the task and public behavioral contracts. Identify observable requirements and prioritize correctness risks over cosmetic changes.
2. Establish a baseline using the project's existing test command. Preserve existing tests. For each behavior change, add a minimal regression test (or identify an existing failing test). Execute it before implementing; confirm the failure demonstrates the requirement, rather than a broken setup or assertion typo.
3. Implement the smallest cohesive change that satisfies the behavior. Run the focused test and observe it pass. Add further focused tests for uncovered boundaries before making their corresponding edits.
4. Refactor only where it clarifies the necessary change. Preserve the public interface and avoid speculative features, new dependencies and test-only production logic.
5. Run the complete local test suite and inspect the result. Document what passed, any failures, and limitations honestly. If time is limited, prefer working code and a truthful incomplete verification report over claiming unobserved success.

Use public interfaces and real behavior in tests, explicit expected outputs and state effects, representative invalid and boundary inputs, and concise test names. Stay within the assigned working directory. Do not remove existing files, run unrelated scripts, fetch tools, or contact anyone.
