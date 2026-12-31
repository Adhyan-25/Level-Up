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
  const header = document.querySelector('body > header');
  const desktop = matchMedia('(min-width:901px) and (hover:hover) and (pointer:fine)');
  const touchPointer = matchMedia('(any-pointer:coarse)');
  let lastWheel = -Infinity, wheelDistance = 0, momentumEndsAt = 0;
  let lockedUntil = 0;

  // Let the browser scroll normally when text zoom or a short viewport
  // makes a chapter taller than the available space.
  function measureChapters() {
    if (!desktop.matches || touchPointer.matches || navigator.maxTouchPoints > 0) {
      home.removeAttribute('data-paged');
      return;
    }
    const space = document.documentElement.clientHeight - header.offsetHeight;
    const fits = home.offsetHeight > 0 && stops.every(stop => stop.offsetHeight <= space + 1);
    home.toggleAttribute('data-paged', fits && (window.visualViewport?.scale ?? 1) <= 1);
  }
  const resize = new ResizeObserver(measureChapters);
  for (const el of [header,...stops]) resize.observe(el);
  window.visualViewport?.addEventListener('resize',measureChapters);
  for (const state of [desktop,touchPointer]) state.addEventListener('change',measureChapters);
  measureChapters();

  document.addEventListener('scrollend',()=>{lockedUntil=0});
  function canPage() {
    return desktop.matches && !touchPointer.matches && !navigator.maxTouchPoints &&
      home.hasAttribute('data-paged') && home.offsetHeight > 0 &&
      document.getElementById('initial-loader').hidden;
  }
  function currentStop() {
    const center = (innerHeight + header.offsetHeight) / 2;
    return stops.findIndex(stop => stop.getBoundingClientRect().bottom > center);
  }
  function go(index,focus=false) {
    const next = stops[index];
    if (!next) return;
    lockedUntil = performance.now() + (reduced.matches ? 100 : 550);
    next.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    if (focus) {
      const heading = next.querySelector('h1,h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  }
  home.querySelector('[data-home-coach]').onclick = () =>
    go(stops.indexOf(home.querySelector('.coach-stop')),true);
  stops.forEach((stop,index) => {
    stop.querySelector('.next-stop').onclick = () => go((index+1)%stops.length,true);
  });

  window.addEventListener('wheel',event => {
    const code = event.target?.closest?.('#coach-install-command');
    if (code && (event.deltaY < 0 ? code.scrollTop > 0 :
        code.scrollTop + code.clientHeight < code.scrollHeight - 1)) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !canPage()) return;
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (now-lastWheel > 145 || delta*wheelDistance < 0) {
      wheelDistance = 0;
      momentumEndsAt = 0;
    }
    lastWheel = now;
    if (now < lockedUntil || now < momentumEndsAt) return;
    wheelDistance += delta;
    if (Math.abs(wheelDistance) < 16) return;
    const direction = Math.sign(wheelDistance);
    wheelDistance = 0;
    momentumEndsAt = now + (reduced.matches ? 180 : 420);
    go(currentStop()+direction);
  },{passive:false});

  // Touch scrolling is always native; only explicit chapter buttons navigate.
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
