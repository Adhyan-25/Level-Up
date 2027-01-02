;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  const frames = [...home.querySelectorAll('.store-preview')];
  const display = home.querySelector('.lab-display');
  const wipe = display.querySelector('.lab-wipe');
  const swap = home.querySelector('.lab-switch');
  const title = home.querySelector('.lab-kicker span');
  const scores = home.querySelector('#home-scores');
  const view = home.querySelector('.lab-view');
  const originals = frames.map(frame => ({src:frame.src, alt:frame.alt}));
  let inside = false;
  const roomTitle = () => inside ? 'Inside the room' : '3D gaming room';
  view.addEventListener('click', async () => {
    if (view.getAttribute('aria-busy') === 'true') return;
    view.setAttribute('aria-busy', 'true');
    view.textContent = 'Loading…';
    // Decode both before changing either side, so the wipe always shows matched views.
    try {
      const next = frames.map((frame,i) => {
        const image = new Image();
        image.src = inside ? originals[i].src : frame.dataset.walk;
        return image;
      });
      await Promise.all(next.map(image => image.decode()));
      inside = !inside;
      frames.forEach((frame,i) => {
        frame.src = next[i].src;
        frame.alt = originals[i].alt + (inside ? ', first-person view' : '');
      });
      if (!display.hidden) title.textContent = roomTitle();
      view.textContent = inside ? 'Room view' : 'Walk view';
    } catch {
      view.textContent = inside ? 'Retry room' : 'Retry walk';
    } finally {
      view.removeAttribute('aria-busy');
    }
  });
  swap.addEventListener('click', () => {
    const showRoom = display.hidden;
    scores.hidden = home.querySelector('.lab-report').hidden = showRoom;
    display.hidden = home.querySelector('.lab-stores').hidden = !showRoom;
    title.textContent = showRoom ? roomTitle() : 'Festival route API';
    swap.textContent = showRoom ? 'Backend test ↔' : '3D rooms ↔';
  });
  // The slider position is the seam: JustPrompt to its left, Coach to its right.
  function cut() {
    display.style.setProperty('--cut', wipe.value + '%');
    wipe.setAttribute('aria-valuetext', wipe.value + '% JustPrompt, ' + (100 - wipe.value) + '% Coach');
  }
  wipe.addEventListener('input', cut);
  cut();
  for(const frame of frames){
    const screen=frame.parentElement, status=screen.querySelector('.lab-wait');
    screen.setAttribute('aria-busy','true');
    status?.setAttribute('role','status');
    function settled(ok){
      screen.setAttribute('aria-busy','false');
      if(ok){ screen.setAttribute('data-ready',''); screen.removeAttribute('data-error'); }
      else { screen.setAttribute('data-error',''); screen.removeAttribute('data-ready'); if(status) status.textContent='Preview unavailable. Open the page below.'; }
    }
    frame.addEventListener('load',()=>settled(Boolean(frame.naturalWidth)),{once:true});
    frame.addEventListener('error',()=>settled(false),{once:true});
    if(frame.complete) settled(Boolean(frame.naturalWidth));
  }
})();
;(() => {
  const header = document.querySelector('body > header');
  const measure = () => document.documentElement.style.setProperty('--nav-height', header.offsetHeight + 'px');
  measure();
  new ResizeObserver(measure).observe(header);

  function protect(doc) {
    doc.documentElement.style.userSelect = 'none';
    doc.addEventListener('copy', event => {
      const command = doc.getElementById('coach-install-command');
      const selection = doc.getSelection();
      if (command && selection?.rangeCount && command.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
      if (!event.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable=true]')) event.preventDefault();
    });
  }
  protect(document);

  // Keep the previous Home links working for people who bookmarked the viewer.
  // Only these two archived apps and explicitly linked demos can open here.
  const viewer = document.getElementById('viewer');
  const demos = new Map([
    ['research/nightshift/plain/index.html', 'JustPrompt festival planner'],
    ['research/nightshift/coach/index.html', 'Coach festival planner']
  ]);
  let opener;
  for (const link of document.querySelectorAll('main a[href$=".html"]:not([href*=":"]):not([href^="/"])')) {
    const path = link.getAttribute('href');
    if (!/^(forma|research|coach-holdout|coach-study)\/[a-z0-9_/-]+\.html$/i.test(path) || link.hasAttribute('download')) continue;
    if (!demos.has(path)) demos.set(path, (link.querySelector('h3,strong') || link).textContent.replace(/[→↗←]/g, '').trim());
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = {link, hash:location.hash, y:scrollY};
      const url = new URL(location.href);
      url.searchParams.set('demo', path);
      url.hash = 'viewer';
      // Native fragment navigation updates CSS :target and creates one history entry.
      location.hash = url.hash;
      history.replaceState(history.state, '', url);
    });
  }
  function name(frame, title) {
    title = title.replace(/^Level Up\s*[—·|-]\s*|\s*[—·|-]\s*Level Up$/g, '');
    frame.title = title;
    viewer.setAttribute('aria-label', title);
    if (location.hash === '#viewer') document.title = 'Level Up — ' + title;
  }
  function onDemoLoad({target:frame}) {
    const doc = frame.contentDocument;
    if (!doc) return;
    protect(doc);
    if (doc.title) name(frame, doc.title);
    doc.addEventListener('click', event => {
      const anchor = event.target.closest('a[href]');
      if (!anchor) return;
      const url = new URL(anchor.href);
      const index = path => path.replace(/\/index\.html$/, '/');
      if (index(url.pathname) !== index(location.pathname) || url.origin !== location.origin) return;
      event.preventDefault();
      // A report's back link returns to the card that opened it, without reloading the site.
      if (!url.search) {
        const back = anchor.textContent.trim().startsWith('←');
        location.hash = back && opener?.hash || url.hash || '#home';
        return;
      }
      const target = new URL(location.href);
      target.search = url.search;
      target.hash = url.hash || '#home';
      location.href = target.href;
    });
  }
  function update() {
    const url = new URL(location.href);
    const path = url.searchParams.get('demo');
    if (url.hash === '#viewer') {
      if (!demos.has(path)) {location.replace('#studies');return}
      if (viewer.firstElementChild?.getAttribute('src') !== path) {
        const frame = document.createElement('iframe');
        name(frame, demos.get(path));
        frame.addEventListener('load', onDemoLoad);
        frame.src = path;
        viewer.replaceChildren(frame);
        frame.focus({preventScroll:true});
      }
    } else {
      viewer.replaceChildren();
      // Restore the opener on return; Home still starts at its top.
      const page = url.hash || '#home';
      if (opener && (opener.hash || '#home') === page) {
        const {link, y} = opener;
        requestAnimationFrame(() => {
          if ((location.hash || '#home') !== page || !link.isConnected) return;
          if(page !== '#home') window.scrollTo({top:y,behavior:'instant'});
          const r = link.getBoundingClientRect();
          if(page !== '#home' || (r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight))
            link.focus({preventScroll:true});
        });
      }
      opener = null;
      if (path) {
        url.searchParams.delete('demo');
        history.replaceState(history.state, '', url);
      }
    }
  }
  // History traversal across query strings fires popstate without hashchange.
  // Let native fragment changes finish before reconciling the shell.
  window.addEventListener('popstate', () => {
    setTimeout(() => {
      const showing = location.hash === '#viewer';
      if (showing !== Boolean(viewer.firstElementChild)) {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    }, 0);
  });
  window.addEventListener('hashchange',update);
  update();
})();
;(() => {
  const stops = [...document.querySelectorAll('#home .home-stop')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const home = document.getElementById('home');
  function go(index) {
    const next = stops[index];
    if (!next) return;
    next.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    const heading = next.querySelector('h1,h2');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
  home.querySelector('[data-home-coach]').onclick = () =>
    go(stops.indexOf(home.querySelector('.coach-stop')));
  const sample = document.querySelector('.design-sample');
  const buttons = [...sample.querySelectorAll('button')];
  const images = [...sample.querySelectorAll('img')];
  buttons.forEach((button,index) => {
    button.onclick = () => {
      buttons.forEach((option,i) => {
        option.setAttribute('aria-pressed',String(i===index));
        images[i].hidden = i!==index;
      });
      const key = index ? 'impeccable' : 'default';
      const card = document.querySelector('#design template[data-skill="'+key+'"]').content;
      const metrics = card.querySelector('.design-metrics');
      sample.querySelector('.sample-label').replaceChildren(...[...metrics.children].map(el=>el.cloneNode(true)));
    };
  });
})();
