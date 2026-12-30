  const displayNames={
    plain:'Plain request',keywords:'Emphasis words',plan:'Plan first',loop:'Review loop',second:'Fresh reviewer',
    verify:'Verify before finishing',debug:'Systematic debugging',tdd:'Test-driven development'
  };
  const modelGuide='https://developers.openai.com/codex/learn/best-practices/';
  const agentGuide='https://code.claude.com/docs/en/best-practices';
  const multi='https://code.claude.com/docs/en/sub-agents';
  const templates=[
    ['plain','Plain request','Start with the task itself. Try this first so you have something to compare against.',''],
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
    ['clarify','Ask before guessing','A short question can prevent work based on the wrong assumption.',
      'If a missing requirement would change the implementation, ask me one concise question. Otherwise state your assumptions briefly and continue.'],
    ['handoff','Save a handoff','Leave a record so another session can continue without repeating the work.',
      'Write a short handoff with the goal, changed files, checks actually run, remaining risks and the next concrete step. Omit credentials and private data.'],
    ['evidence','Show evidence','Make the answer easier to check.',
      'Separate what you observed from what you inferred. Include the exact verification commands, results and any unresolved limitations.']
  ];
