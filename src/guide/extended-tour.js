;(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const top = one('body > header .head');
  const intro = one('#design .intro > div');
  if (!intro || !top || one('#demo-tour')) return;

  const start = document.createElement('button');
  start.type = 'button';
  start.id = 'demo-tour';
  start.textContent = 'Demo tour';
  start.setAttribute('aria-controls','tour-panel');
  start.setAttribute('aria-expanded','false');
  const links=document.createElement('div');
  links.className='tour-links';
  links.append(start,one('.film-link'));
  one('#design .design-pair').after(links);
  start.textContent='Full 12-step demo';

  const bar = document.createElement('aside');
  bar.id = 'tour-panel';
  bar.setAttribute('aria-label','Demo tour');
  bar.hidden = true;
  bar.innerHTML = '<div class="tour-copy" aria-live="polite" aria-atomic="true"><span></span><strong></strong><p></p></div>' +
    '<div class="tour-buttons"><button type="button" data-tour="back">Back</button>' +
    '<button type="button" data-tour="next">Next</button><button type="button" data-tour="exit">Exit</button></div>';
  document.body.append(bar);
  const back = one('[data-tour="back"]');
  const next = one('[data-tour="next"]');
  const select = (element, value) => {
    if (element.value !== value) {
      element.value = value;
      element.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };
  const press = selector => {
    const button = one(selector);
    if (button.getAttribute('aria-pressed') !== 'true') button.click();
  };
  const design = (device,section) => {
    const choices = all('#design .design-slot select');
    if (choices[0].value !== 'default' || choices[1].value !== 'impeccable') one('#design .reset-pair').click();
    press('#design [data-view="'+device+'"]');
    press('#design [data-view="'+section+'"]');
  };
  const example = (page,id) => {
    press('#'+page+' [data-scope="fixed"]');
    select(one('#'+page+' .case-choice'),id);
  };
  const prompt = one('#design .proof pre')?.closest('details') || all('#design details.proof').at(-1);
  const steps = [
    ['design','.design-bar','Compare two designs','Default and Impeccable got the same brief. Only the selected skill added written guidance. Use either menu to compare another attempt.',()=>design('desktop','top')],
    ['design','.design-bar','Switch to mobile','These previews use a 390-pixel viewport. Expand either one to interact at full size.',()=>design('mobile','top')],
    ['design','.design-bar','Find the filters','Compare how the baseline and selected skill arrange controls on the same mobile page.',()=>design('mobile','workshops')],
    ['design','.decisions','Check the verdicts','The baseline passed 17/18 checks; Impeccable passed 18/18. Compare time and token counts for this one task.'],
    ['design',prompt,'Read the shared prompt','The five runs used identical starter files, tasks and tests. Only the written guidance changed.',()=>{prompt.open=true}],
    ['backend','#booking-02','Compare supplied TDD guidance','Both runs caught the error before editing and passed 35 checks. TDD used 931 more tokens.'],
    ['backend','.casebox','Retry a sold-out booking','This separate example shows why a repeat request should return “duplicate”. Try another case with the arrows.',()=>example('backend','7')],
    ['backend','.runtime','Measure runtime','Each bar shows the median for 24 calls over 10,000 rows. Open the seven batches to check the variation.'],
    ['workflow','.intro','Add AGENTS.md','Both fixes passed all 16 checks. Only the guided run showed a failing test before the edit.'],
    ['workflow','.casebox','Combine two filters','No to-do task matches “routes”. The starter returned all three tasks. The fix returns none.',()=>example('workflow','1')],
    ['frontend','.toolbar','Revisit the first pilot','The pilot compared a default request with an explicit Apple Design prompt. Open the original to see the starting point.'],
    ['playbook','.intro','Take the Coach with you','Download the instructions or read them on this page. The Coach trials compare installation alone with explicit requests.']
  ];
  let current = -1;
  let original;
  let changing = false;
  const capture = () => ({
    href:location.href, y:window.scrollY, choices:all('#design .design-slot select').map(s=>s.value),
    views:all('#design [data-view][aria-pressed="true"]'), open:prompt.open,
    cases:all('.explorer').map(el=>[el.querySelector('[data-scope][aria-pressed="true"]'),el.querySelector('.case-choice'),el.querySelector('.case-choice').value])
  });
  function route(url) {
    if (url === location.href) return;
    changing = true;
    try {
      const oldURL = location.href;
      history.replaceState(history.state,'',url);
      window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));
    } finally { changing = false }
  }
  function finish(restore) {
    if (current < 0) return;
    current = -1;
    bar.hidden = true;
    start.setAttribute('aria-expanded','false');
    document.body.classList.remove('tour-running');
    all('main > .tour-current').forEach(el=>el.classList.remove('tour-current'));
    if (!restore) return;
    route(original.href);
    prompt.open = original.open;
    all('#design .design-slot select').forEach((s,i)=>select(s,original.choices[i]));
    original.views.forEach(button=>button.click());
    original.cases.forEach(([button,chooser,value])=>{button.click();select(chooser,value)});
    window.scrollTo({top:original.y,behavior:'instant'});
    start.focus({preventScroll:true});
  }
  function show(index) {
    if (index === steps.length) return finish(true);
    if (index < 0 || index >= steps.length) return;
    current = index;
    const [page,selector,title,body,setup] = steps[index];
    // replaceState changes the address without updating CSS :target.
    all('main > .page').forEach(el=>el.classList.toggle('tour-current',el.id===page));
    route(new URL('#'+page,location.href).href);
    if (selector !== prompt) prompt.open = original.open;
    if (setup) setup();
    const target = typeof selector === 'string' ? one('#'+page+' '+selector) : selector;
    one('#tour-panel span').textContent = (index+1)+' / '+steps.length;
    one('#tour-panel strong').textContent = title;
    one('#tour-panel p').textContent = body;
    back.disabled = !index;
    next.textContent = index === steps.length-1 ? 'Finish' : 'Next';
    bar.hidden = false;
    const active = document.activeElement;
    if (!bar.contains(active) || active.disabled) next.focus({preventScroll:true});
    if (target) {
      for (let node=target;node;node=node.parentElement) {
        if(node.matches('details.more-evidence'))node.open=true;
      }
    }
    if (target) window.scrollBy({top:target.getBoundingClientRect().top - top.getBoundingClientRect().bottom - 14,behavior:'instant'});
  }
  start.addEventListener('click',()=>{
    if (current>=0) return;
    original=capture();
    start.setAttribute('aria-expanded','true');
    document.body.classList.add('tour-running');
    show(0);
  });
  back.addEventListener('click',()=>show(current-1));
  next.addEventListener('click',()=>show(current+1));
  one('[data-tour="exit"]').addEventListener('click',()=>finish(true));
  document.addEventListener('keydown',event=>{
    if (current>=0 && event.key==='Escape' && !event.defaultPrevented && !one('dialog[open]')) {
      event.preventDefault();
      finish(true);
    }
  });
  window.addEventListener('hashchange',()=>{if(!changing)finish(false)});
  top.addEventListener('click',event=>{if(event.target.closest('nav a,.brand'))finish(false)});
})();
