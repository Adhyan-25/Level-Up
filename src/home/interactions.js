;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  const frames = [...home.querySelectorAll('.store-preview')];
  const display = home.querySelector('.lab-display');
  const loader = document.getElementById('initial-loader');
  let visible = false;
  function updatePlayback() {
    const ready = frames.every(img => img.complete);
    display.toggleAttribute('data-playing', ready && visible && loader.hidden && !document.hidden);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(display);
  new MutationObserver(updatePlayback).observe(loader,{attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',updatePlayback);
  for(const frame of frames){
    const screen=frame.parentElement, status=screen.querySelector('.lab-wait');
    screen.setAttribute('aria-busy','true');
    status?.setAttribute('role','status');
    function settled(ok){
      screen.setAttribute('aria-busy','false');
      updatePlayback();
      if(ok){ screen.setAttribute('data-ready',''); screen.removeAttribute('data-error'); }
      else { screen.setAttribute('data-error',''); screen.removeAttribute('data-ready'); if(status) status.textContent='Preview unavailable â€” open store'; }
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

  // Keep local demonstrations inside the same navigation shell. Only load
  // HTML files linked by this page, never an arbitrary URL from a query.
  const viewer = document.getElementById('viewer');
  const demos = new Set();
  for (const link of document.querySelectorAll('main a[href$=".html"]:not([href*=":"]):not([href^="/"])')) {
    const path = link.getAttribute('href');
    if (!/^(forma|research|coach-holdout|coach-study)\/[a-z0-9_/-]+\.html$/i.test(path) || link.hasAttribute('download')) continue;
    demos.add(path);
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.searchParams.set('demo', path);
      url.hash = 'viewer';
      // Native fragment navigation updates CSS :target and creates one history entry.
      location.hash = url.hash;
      history.replaceState(history.state, '', url);
    });
  }
  function onDemoLoad({target:frame}) {
    const doc = frame.contentDocument;
    if (!doc) return;
    protect(doc);
    doc.addEventListener('click', event => {
      const anchor = event.target.closest('a[href]');
      if (!anchor) return;
      const url = new URL(anchor.href);
      const index = path => path.replace(/\/index\.html$/, '/');
      if (index(url.pathname) !== index(location.pathname) || url.origin !== location.origin) return;
      event.preventDefault();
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
        frame.title = viewer.getAttribute('aria-label');
        frame.addEventListener('load', onDemoLoad);
        frame.src = path;
        viewer.replaceChildren(frame);
        frame.focus({preventScroll:true});
      }
    } else {
      viewer.replaceChildren();
      if (path) {
        url.searchParams.delete('demo');
        history.replaceState(history.state, '', url);
      }
    }
    const route = location.hash;
    const group = ['#scores','#design','#frontend'].includes(route) ? '#results' : route;
    for (const link of document.querySelectorAll('.study-switch a')) {
      if (link.hash === group) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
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
  stops.forEach((stop,index) => {
    stop.querySelector('.next-stop').onclick = () => go((index+1)%stops.length);
  });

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
