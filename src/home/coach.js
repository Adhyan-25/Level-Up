;(() => {
  const command = document.getElementById('coach-install-command');
  const panel = command.closest('details');
  const summary = panel.querySelector('summary');
  const copy = panel.querySelector('[data-copy-coach]');
  const status = panel.querySelector('[role="status"]');
  const header = document.querySelector('body > header');
  const host = document.getElementById('coach-host');
  const folder = document.getElementById('coach-folder');
  const invoke = document.getElementById('coach-invoke');
  const codexCommand = command.textContent;
  const codexFolder = folder.textContent;
  function showSetup() {
    const claude = host.value === 'claude';
    folder.textContent = claude ? codexFolder.replace('.agents/', '.claude/') : codexFolder;
    invoke.textContent = claude ? '/level-up-coach' : '$level-up-coach';
    document.getElementById('coach-rule-path').textContent = claude ? '.claude/rules/level-up-coach.md' : 'AGENTS.md';
    document.getElementById('coach-hooks-path').textContent = claude ? '.claude/settings.local.json' : '.codex/hooks.json';
    command.textContent = claude ? codexCommand.replace('.agents/', '.claude/') : codexCommand;
    command.scrollTop = 0;
    status.textContent = '';
  }
  host.addEventListener('change', showSetup);
  window.addEventListener('pageshow', showSetup);
  showSetup();
  host.closest('label').hidden = false;
  panel.addEventListener('toggle', () => {
    status.textContent = '';
    if (document.activeElement !== summary) return;
    // Reflow on short screens can put the disclosure behind the fixed header.
    const box = summary.getBoundingClientRect();
    if (box.top < header.getBoundingClientRect().bottom + 4 || box.bottom > innerHeight - 4) {
      summary.scrollIntoView({block:'center',behavior:'instant'});
    }
  });
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const text = command.textContent;
    try {
      await navigator.clipboard.writeText(text);
      if (text !== command.textContent) return;
      status.textContent = 'Command copied.';
    } catch {
      if (text !== command.textContent) return;
      command.focus();
      const range = document.createRange();
      range.selectNodeContents(command);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Command selected. Use Copy on your device.';
    }
  });
})();
