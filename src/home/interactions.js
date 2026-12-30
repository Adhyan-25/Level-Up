;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  const status = home.querySelector('#home-lab-status');
  const results = {
    plain: 'Plain prompt: 54/60 across two completed runs (30 + 24). The second run failed six filtering checks.',
    impeccable: 'Impeccable guidance: 60/60 across two completed runs (30 + 30). Every measured check passed.'
  };
  // These totals come from the four completed runs in research/skill-checks.json.
  const computers = home.querySelectorAll('[data-home-result]');
  computers.forEach(button => button.addEventListener('click', () => {
    computers.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    status.textContent = results[button.dataset.homeResult];
  }));
  const tour = home.querySelector('#home-quick-tour');
  const launcher = document.getElementById('quick-tour');
  if (tour && launcher) {
    tour.addEventListener('click', () => launcher.click());
    const sync = () => { tour.textContent = launcher.textContent.trim(); };
    sync();
    new MutationObserver(sync).observe(launcher, { childList: true, characterData: true, subtree: true });
  }
})();
