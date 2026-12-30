/* Level Up companion: one decorative, keyboard-operable guide, no run data changes. */
;(() => {
  'use strict';
  if (document.getElementById('mascot-companion')) return;
  const routes = [
    ['home','Welcome','Choose Try a comparison to explore two versions of the same website.'],
    ['results','Results','Use the two menus to pick a skill and run. Type in either preview to test both filters.'],
    ['design','Frontend','Try Browse workshops. Search either page, or expand the preview to try it at full size.'],
    ['backend','Backend','Try a sold-out retry case, then inspect the recorded tests.'],
    ['research','Lab','Replay a shipping order, browse the catalog or plan your own task.'],
    ['workflow','Workflow','Compare the same task with and without AGENTS.md and inspect the evidence.'],
    ['frontend','Pilot','Toggle desktop, mobile and original to inspect the separate Apple Design pilot.'],
    ['playbook','Playbook','Download the Coach instructions. File validation does not establish its effectiveness.']
  ];
  const main = document.querySelector('main');
  if (!main || !routes.every(([id]) => document.getElementById(id)?.querySelector('.intro'))) return;
  const docks = routes.map(([id]) => {
    const dock = document.createElement('div');
    dock.className = 'mascot-dock';
    document.querySelector('#'+id+' > .intro').after(dock);
    return dock;
  });
  const companion = document.createElement('aside');
  companion.id = 'mascot-companion';
  companion.setAttribute('aria-label','Level Up companion');
  companion.innerHTML =
    '<button id="mascot-toggle" type="button" aria-label="Open companion hint" aria-expanded="false" aria-controls="mascot-hint"><img src="icon.svg" width="32" height="32" alt=""></button>' +
    '<div id="mascot-hint" hidden><div class="mascot-hint-title"><strong></strong><button id="mascot-close" type="button" aria-label="Close companion hint">Close</button></div><p></p><div class="mascot-actions"><a id="mascot-next"></a><button id="mascot-dismiss" type="button">Dismiss companion</button></div></div>';
  const toggle = companion.querySelector('#mascot-toggle');
  const hint = companion.querySelector('#mascot-hint');
  const next = companion.querySelector('#mascot-next');
  const close = companion.querySelector('#mascot-close');
  const dismiss = companion.querySelector('#mascot-dismiss');
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.id = 'mascot-restart';
  restart.textContent = 'Bring back companion';
  restart.hidden = true;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let route = 0, expanded = false, dismissed = false, raf = 0, hop, hover = false;
  function hush() {
    return document.body.classList.contains('tour-running') || !!document.querySelector('dialog[open], #initial-loader:not([hidden])');
  }
  function changeRoute() {
    route = Math.max(0,routes.findIndex(([id]) => '#'+id === location.hash));
    const [,name,copy] = routes[route];
    const [nextId,nextName] = routes[(route+1)%routes.length];
    hint.querySelector('strong').textContent = name+' hint';
    hint.querySelector('p').textContent = copy;
    next.href = '#'+nextId;
    next.textContent = 'Next: '+nextName+' →';
    companion.dataset.side = route%2 ? 'left' : 'right';
  }
  function move(parent, el) {
    if (el.parentElement === parent) return;
    const focused = el.contains(document.activeElement) ? document.activeElement : null;
    parent.append(el);
    if (focused) focused.focus({preventScroll:true});
  }
  function update() {
    raf = 0;
    const dock = docks[route];
    restart.hidden = !dismissed;
    move(dock,restart);
    companion.hidden = dismissed;
    if (dismissed) return;
    const bounds = main.getBoundingClientRect();
    const rail = Math.min(bounds.left, document.documentElement.clientWidth - bounds.right) >= 52;
    const float = rail && !expanded;
    companion.dataset.mode = float ? 'rail' : 'dock';
    move(float ? document.body : dock,companion);
    if (float && !hover && !companion.contains(document.activeElement)) {
      const step = Math.floor(window.scrollY/Math.max(innerHeight*.7,320));
      companion.dataset.band = motion.matches ? '0' : String((step+route)%3);
    }
  }
  function schedule() {
    if (!raf) raf=requestAnimationFrame(update);
  }
  function setOpen(open) {
    expanded = open;
    hint.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'Close companion hint' : 'Open companion hint');
    update();
    if (open) {
      if (!motion.matches && toggle.animate) {
        hop?.cancel();
        hop = toggle.animate([{transform:'translateY(0)'},{transform:'translateY(-7px) scale(1.04)'},{transform:'translateY(0)'}],{duration:340,easing:'cubic-bezier(.22,.75,.28,1)'});
      }
      companion.scrollIntoView({block:'nearest',behavior:motion.matches?'instant':'smooth'});
    }
  }
  toggle.addEventListener('click', () => setOpen(!expanded));
  close.addEventListener('click', () => {setOpen(false);toggle.focus({preventScroll:true});});
  dismiss.addEventListener('click', () => {
    dismissed = true;
    setOpen(false);
    restart.focus({preventScroll:true});
  });
  restart.addEventListener('click', () => {
    dismissed = false;
    update();
    toggle.focus({preventScroll:true});
  });
  next.addEventListener('click',() => setOpen(false));
  companion.addEventListener('pointerenter',() => {hover=true;});
  companion.addEventListener('pointerleave',() => {hover=false;schedule();});
  companion.addEventListener('focusout',schedule);
  companion.addEventListener('keydown',event => {
    if(event.key==='Escape' && expanded && !hush()){
      event.preventDefault();setOpen(false);toggle.focus({preventScroll:true});
    }
  });
  window.addEventListener('hashchange',() => {changeRoute();setOpen(false);});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  motion.addEventListener('change',schedule);
  changeRoute();
  update();
})();




