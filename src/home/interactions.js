;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  // Reuse the exact sandboxed live-page data already reviewed and shipped by the arena.
  // app.js executes before deferred pages.js; its load event occurs before live.js
  // consumes and deletes LevelUpPages. No generated graphics or extra assets.
  const frames = [...home.querySelectorAll('[data-preview-run]')];
  const motion = home.querySelector('#home-preview-motion');
  const lab = home.querySelector('.lab-art');
  const loader = document.querySelector('#initial-loader');
  if (frames.length && motion && lab) {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = preference.matches, playing = false, inView = false, timer = null;
    let elapsed = 0, last = 0;
    const ready = new Set();
    const updateLabel = () => {
      motion.textContent = paused ? 'Play previews' : 'Pause previews';
    };
    const fit = frame => {
      const width = frame.parentElement.clientWidth;
      if (width > 0) frame.style.setProperty('transform', 'scale(' + width / 1280 + ')', 'important');
    };
    const canPlay = () => !paused && inView && !document.hidden && (!loader || loader.hidden) && home.offsetWidth > 0 && ready.size > 0;
    const draw = now => {
      if (!canPlay()) { playing = false; timer = null; return; }
      if (last) elapsed += Math.max(0, now - last);
      last = now;
      const cycle = elapsed % 13000;
      const ratio = Math.max(0, Math.min(1, cycle < 11000 ? (cycle - 1700) / 8300 : (19000 - cycle) / 6800));
      for (const frame of ready) {
        const view = frame.contentWindow;
        const max = Math.max(0, view.document.documentElement.scrollHeight - view.innerHeight);
        view.scrollTo({top: Math.round(max * ratio), behavior: 'instant'});
      }
      timer = requestAnimationFrame(draw);
    };
    const sync = () => {
      updateLabel();
      if (canPlay() && !playing) {
        playing = true; last = 0; timer = requestAnimationFrame(draw);
      } else if (!canPlay() && playing) {
        cancelAnimationFrame(timer); timer = null; playing = false;
      }
    };
    const mount = () => {
      const pages = window.LevelUpPages;
      if (!pages) return;
      for (const frame of frames) {
        const page = pages[frame.dataset.previewRun];
        if (typeof page !== 'string') continue;
        frame.addEventListener('load', () => {
          const doc = frame.contentDocument;
          if (!doc || doc.URL !== 'about:srcdoc' || doc.querySelector('script') || !doc.getElementById('workshops')) return;
          fit(frame);
          frame.parentElement.setAttribute('data-ready', '');
          ready.add(frame);
          motion.hidden = false;
          sync();
        });
        frame.srcdoc = page;
        if ('ResizeObserver' in window) new ResizeObserver(() => fit(frame)).observe(frame.parentElement);
        fit(frame);
      }
    };
    if (window.LevelUpPages) mount();
    else document.querySelector('script[src="pages.js"]')?.addEventListener('load', mount, {once: true});
    motion.addEventListener('click', () => { paused = !paused; sync(); });
    preference.addEventListener('change', event => { if (event.matches) paused = true; sync(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { inView = entries.some(entry => entry.isIntersecting); sync(); }, {threshold: .15}).observe(lab);
    } else inView = true;
    document.addEventListener('visibilitychange', sync);
    if (loader) new MutationObserver(sync).observe(loader, { attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', () => { frames.forEach(fit); sync(); });
    window.addEventListener('hashchange', sync);
    updateLabel();
  }
  const tour = home.querySelector('#home-quick-tour');
  const launcher = document.getElementById('quick-tour');
  if (tour && launcher) {
    tour.addEventListener('click', () => launcher.click());
    const sync = () => { tour.textContent = launcher.textContent.trim(); };
    sync();
    new MutationObserver(sync).observe(launcher, { childList: true, characterData: true, subtree: true });
  }
})();
