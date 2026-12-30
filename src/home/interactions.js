;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  const frames = [...home.querySelectorAll('.store-preview')];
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
    const canPlay = () => !preference.matches && !paused && inView && !document.hidden && (!loader || loader.hidden) && home.offsetWidth > 0 && ready.size > 0;
    const draw = now => {
      if (!canPlay()) { playing = false; timer = null; return; }
      if (last) elapsed += Math.max(0, now - last);
      last = now;
      const cycle = elapsed % 20000;
      const ratio = Math.max(0, Math.min(1, Math.min((cycle - 3200) / 10000, (20000 - cycle) / 4500)));
      for (const frame of ready) {
        const max = Math.max(0, frame.offsetHeight - frame.parentElement.clientHeight);
        frame.style.transform = 'translateY(' + Math.round(-max * ratio) + 'px)';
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
    for (const frame of frames) {
      const mount = () => {
        if (!frame.naturalWidth) return;
        frame.parentElement.setAttribute('data-ready', '');
        ready.add(frame);
        motion.hidden = preference.matches;
        sync();
      };
      frame.addEventListener('load', mount, {once:true});
      if (frame.complete) mount();
    }
    motion.addEventListener('click', () => { paused = !paused; sync(); });
    preference.addEventListener('change', event => {
      motion.hidden = event.matches || !ready.size;
      if (event.matches) {
        paused = true;
        elapsed = 0;
        for (const frame of ready) frame.style.transform = '';
      }
      sync();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { inView = entries.some(entry => entry.isIntersecting); sync(); }, {threshold: .15}).observe(lab);
    } else inView = true;
    document.addEventListener('visibilitychange', sync);
    if (loader) new MutationObserver(sync).observe(loader, { attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', () => { sync(); });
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
