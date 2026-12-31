;(() => {
  const command = document.getElementById('coach-install-command');
  const panel = command.closest('details');
  const summary = panel.querySelector('summary');
  const copy = panel.querySelector('[data-copy-coach]');
  const status = panel.querySelector('[role="status"]');
  const header = document.querySelector('body > header');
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
    try {
      await navigator.clipboard.writeText(command.textContent);
      status.textContent = 'Command copied.';
    } catch {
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
