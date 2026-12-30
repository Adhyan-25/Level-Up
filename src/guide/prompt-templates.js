  const displayNames={
    plain:'Plain request',keywords:'Emphasis words',plan:'Plan first',loop:'Review loop',second:'Fresh reviewer',
    verify:'Verify before finishing',debug:'Systematic debugging',tdd:'Test-driven development'
  };
  const modelGuide='https://developers.openai.com/codex/learn/best-practices/';
  const agentGuide='https://code.claude.com/docs/en/best-practices';
  const multi='https://code.claude.com/docs/en/sub-agents';
  const templates=[
    ['plain','Plain request','Start with the task itself. Try this first so you have something to compare against.',''],
    ['checks-feedback','Give the agent test feedback','Adapted from Lydia Hallie’s guidance on executable checks. Our first drafts passed every example, so the feedback had nothing to fix.',
      'Run the relevant checks before editing. Keep the requirements fixed. After the change, inspect the actual failures, repair their causes and rerun the same checks. Report what passed and what you could not verify.','research/practices/index.html'],
    ['stretch-goal','Set a stretch goal','Inspired by Lauren Tan. A bold target can guide exploration. It does not establish that the target was met.',
      'Aim to find every failure within the stated scope. Try to break each assumption with a concrete counterexample. Preserve existing behavior and report measured results, including any limits you could not reach.','research/practices/index.html'],
    ['counterexample-suite','Challenge your regression tests','Both versions of Coach caught 78 of 81 planted faults. See the shared blind spot before adding this instruction.',
      'When choosing regression tests, aim to expose every plausible one-line bug within the requested budget. First predict how a broken implementation could still pass your examples. Replace redundant cases with counterexamples that separate those behaviors. Independently trace each expected output against the contract.','research/coach-stretch/index.html'],
    ['loop','Review loop','Worth trying for this bug. Set a limit and a stopping condition so an agent knows when to finish.'],
    ['keywords','Emphasis words','Words like “meticulous” used more tokens in both trials. They added no correct orders.'],
    ['plan','Plan first','Useful for clarifying scope. Planning added no correct orders here.'],
    ['second','Fresh reviewer','Ask a second agent to check the work without seeing the first agent’s explanation. The extra session found no incorrect fees here.',
      'Give a fresh reviewer the original request, changed files and tests. Ask them to reproduce any defect independently, propose the smallest correction, then rerun the checks.',multi],
    ['criteria','Acceptance criteria','Specify what success looks like in terms you can check.',
      'Before editing, list the outcomes I should be able to observe. Include one normal case, one boundary and one failure. Verify each and list anything you could not test.'],
    ['reference','Give an example','Show a real example of the result you like and say which details matter.',
      'Use the attached example for tone and structure. Preserve my facts and existing behavior. If an example is missing, ask me for it before copying the format.'],
    ['scope','Limit the changes','Useful in a working project where a broad rewrite would be costly.',
      'Inspect the relevant files first. Change only what this task requires. Preserve unrelated edits and public interfaces. Show which files changed and why.'],
    ['repro','Reproduce the bug','Ask the agent to make the problem visible before fixing it.',
      'Reproduce the bug with a minimal failing test. Save the failure, make a focused fix, then rerun the same test and the related suite. Report the actual results.',agentGuide],
    ['browser','Test the buttons','Useful when a page looks right but might break on a phone.',
      'Open the page at 390 and 1366 pixels. Use the main controls with a keyboard and a pointer, check the empty state, and report any clipped text or errors.',agentGuide],
    ['parallel','Parallel reviewers','Use separate reviewers when the work naturally divides into independent checks.',
      'If multiple agents are available, ask one to review correctness and another to check accessibility. Keep reviews read-only. Verify the findings yourself before editing. If working alone, say so.',multi],
    ['grill-me','Resolve open decisions','Inspired by Grill Me. Our pilot only tested picking questions from a list.',
      'Inspect the project for answers first. Identify the decision that most changes the implementation. Ask about it with a recommendation and a concrete tradeoff. Group independent questions together and wait for my answer before committing to a design.','research/framing/index.html'],
    ['reframe','Reframe a vague request','Inspired by Lauren Tan’s Reframe. Check the observable symptom before choosing a solution.',
      'Give two plausible interpretations of my request. For each, name the observation that would distinguish it. Rewrite the brief around the best-supported explanation, preserving scope and calling out unresolved assumptions.','research/framing/index.html'],
    ['tiered','Assign work by model','Use when your environment supports separate model choices. The same tasks passed across all three lineups in the follow-up.',
      'Use the strongest available model for the plan, acceptance tests and edge cases. Give a mid-tier coding agent ownership of implementation and coordination. Delegate only deterministic syntax edits to a smaller model with exact inputs and expected output. Have the owner verify the diff and tests. Escalate failed checks or ambiguous semantics. Record the models actually used.','research/tiering/index.html'],
    ['stage-files','Prepare a focused handoff','Adapted from staged context management. The original evidence must remain retrievable.',
      'Save the current goal, constraints, verified state and next check in a short handoff. Link the exact source records and keep unrelated logs separate. Reopen the source when a decision depends on an omitted detail.','research/handoffs/index.html'],
    ['clarify','Ask before guessing','A short question can prevent work based on the wrong assumption.',
      'If a missing requirement would change the implementation, ask me one concise question. Otherwise state your assumptions briefly and continue.'],
    ['handoff','Save a handoff','Leave a record so another session can continue without repeating the work.',
      'Write a short handoff with the goal, changed files, checks actually run, remaining risks and the next concrete step. Omit credentials and private data.'],
    ['evidence','Show evidence','Make the answer easier to check.',
      'Separate what you observed from what you inferred. Include the exact verification commands, results and any unresolved limitations.']
  ];
