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
      else { screen.setAttribute('data-error',''); screen.removeAttribute('data-ready'); if(status) status.textContent='Preview unavailable — open store'; }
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
      const allowed = 'input:not([readonly]),textarea:not([readonly]),[contenteditable=true],#coach-install-command';
      if (event.target.closest(allowed)) return;
      const selection = doc.getSelection();
      const command = doc.getElementById('coach-install-command');
      if (!(command && selection && command.contains(selection.anchorNode) && command.contains(selection.focusNode))) {
        event.preventDefault();
      }
    });
  }
  protect(document);

  // Only allow demos linked from the shell and the exact nested HoldLedger report.
  const viewer = document.getElementById('viewer');
  const holdLedger = 'research/agent-delegation/page/index.html';
  const demos = new Set([holdLedger]);
  for (const link of document.querySelectorAll('main a[href$=".html"]:not([href*=":"]):not([href^="/"])')) {
    const path = link.getAttribute('href');
    if (!/^(forma|research|coach-holdout|coach-study)\/[a-z0-9_/-]+\.html$/i.test(path) || link.hasAttribute('download')) continue;
    demos.add(path);
    // File-origin frames cannot reliably restore nested history after teardown.
    if (location.protocol === 'file:' && path === 'research/benchmarks/index.html') continue;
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
      // Leaving the viewer removes its iframe and the frame's forward history.
      if (doc.URL === new URL('research/benchmarks/index.html', location.href).href &&
          url.href === new URL(holdLedger, location.href).href) {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey || anchor.target || anchor.hasAttribute('download')) return;
        event.preventDefault();
        const target = new URL(location.href);
        target.searchParams.set('demo', holdLedger);
        history.pushState(history.state, '', target);
        update();
        return;
      }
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
      } else if (showing && viewer.firstElementChild.getAttribute('src') !==
          new URLSearchParams(location.search).get('demo')) {
        update();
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
  const commandDetails = home.querySelector('.coach-command');
  let lastWheel = -Infinity, wheelDistance = 0, wheelHandled = false, touchStart = null;
  let lockedUntil = 0;

  // Let the browser scroll normally when text zoom or a short viewport
  // makes a chapter taller than the available space.
  function measureChapters() {
    const space = document.documentElement.clientHeight - header.offsetHeight;
    const fits = home.offsetHeight > 0 && stops.every(stop => stop.offsetHeight <= space + 1);
    home.toggleAttribute('data-paged', fits && !commandDetails.open && (window.visualViewport?.scale ?? 1) <= 1);
  }
  const resize = new ResizeObserver(measureChapters);
  for (const el of [header,...stops]) resize.observe(el);
  commandDetails.addEventListener('toggle', measureChapters);
  window.visualViewport?.addEventListener('resize',measureChapters);
  measureChapters();

  document.addEventListener('scrollend',()=>{lockedUntil=0});
  function canPage() {
    return home.hasAttribute('data-paged') && home.offsetHeight > 0 &&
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
  stops.forEach((stop,index) => {
    stop.querySelector('.next-stop').onclick = () => {
      if (index === stops.length - 1 && commandDetails.open) {
        commandDetails.open = false;
        measureChapters();
      }
      go((index+1)%stops.length,true);
    };
  });
  window.addEventListener('hashchange', () => {
    if (!home.offsetHeight) commandDetails.open = false;
  });

  // A trackpad sends a stream of decreasing deltas after the fingers lift.
  // Consume that tail as part of the same gesture.
  window.addEventListener('wheel',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !canPage()) return;
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (now-lastWheel > 145 || delta*wheelDistance < 0) {
      wheelDistance = 0;
      wheelHandled = false;
    }
    lastWheel = now;
    if (now < lockedUntil || wheelHandled) return;
    wheelDistance += delta;
    if (Math.abs(wheelDistance) < 16) return;
    const direction = Math.sign(wheelDistance);
    wheelHandled = true;
    go(currentStop()+direction);
  },{passive:false});

  document.addEventListener('touchstart',event => {
    touchStart = event.target.id !== 'mascot-grip' && event.touches.length === 1 && canPage() ? event.touches[0] : null;
  },{passive:true});
  document.addEventListener('touchcancel',()=>{touchStart=null});
  document.addEventListener('touchend',event => {
    const start = touchStart;
    touchStart = null;
    if (!start || event.touches.length || !canPage()) return;
    const end = event.changedTouches[0];
    const dy = start.clientY-end.clientY;
    if (Math.abs(dy) < 28 || Math.abs(dy) <= Math.abs(start.clientX-end.clientX)) return;
    if (event.cancelable) event.preventDefault();
    if (performance.now() >= lockedUntil) go(currentStop()+Math.sign(dy));
  },{passive:false});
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

;(() => {
  const command = document.getElementById('coach-install-command');
  const kit = command.closest('.coach-kit');
  const copy = kit.querySelector('[data-copy-coach]');
  const status = kit.querySelector('[role="status"]');
  const copyLabel = copy.textContent;
  let reset;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(command.textContent);
      status.textContent = 'Command copied.';
      copy.textContent = 'Copied!';
      clearTimeout(reset);
      reset = setTimeout(() => { copy.textContent = copyLabel; }, 1500);
    } catch {
      // Offline or without clipboard access, keep the same command available to select.
      command.closest('details').open = true;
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
