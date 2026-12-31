'use strict';
(() => {
  const one = (s, el = document) => el.querySelector(s);
  const all = (s, el = document) => Array.from(el.querySelectorAll(s));
  const offlineHelp = 'From the project folder, run python build.py. Keep the entire dist folder and open dist/index.html, or run python build.py --serve and open http://127.0.0.1:4173/.';

  const fail = (reason='This comparison could not be opened.', el=one('#error')) => {
    const retry=document.createElement('button'),dismiss=document.createElement('button');
    retry.type=dismiss.type='button';
    retry.textContent='Reload';
    retry.onclick=()=>location.reload();
    dismiss.textContent='Dismiss notice';
    dismiss.onclick=()=>{el.hidden=true};
    const tip=location.protocol==='file:'?' '+offlineHelp:'';
    el.replaceChildren(reason+tip+' ',retry,dismiss);
    el.hidden=false;
  };
  // A failed analytics request, extension, illustration or unrelated exception
  // says nothing about the availability of these comparisons. Check the UI itself.
  document.addEventListener('DOMContentLoaded',()=>{
    if(!one('#design .live-controls'))fail('Live previews could not start. The saved screenshots are available below.');
    const lab=one('#research');
    if(lab&&(!one('#catalogList > *',lab)||!one('#planResult > *',lab))){
      const notice=document.createElement('p');
      notice.className='section-notice';notice.setAttribute('role','status');
      lab.prepend(notice);
      fail('Some Lab tools could not start.',notice);
    }
  },{once:true});
  function captureState(img){
    if(!(img instanceof HTMLImageElement)||!img.matches('.rendered img,.shot img,#full-image'))return;
    const bad=img.hasAttribute('src')&&img.complete&&!img.naturalWidth;
    img.hidden=bad;
    const notice=img.nextElementSibling;
    if(notice?.classList.contains('capture-notice'))notice.remove();
    if(!bad)return;
    const text=document.createElement('span');
    text.className='capture-notice';
    text.textContent=location.protocol==='file:'?'Screenshot unavailable. '+offlineHelp:'Screenshot unavailable. Reload the page to try again.';
    img.after(text);
  }
  for(const event of ['load','error'])document.addEventListener(event,e=>captureState(e.target),true);
  for(const img of document.images)captureState(img);
  const files = Object.freeze({
    original: ['original-desktop-top.png', 'original-desktop-workshops.png', 'original-mobile-top.png', 'original-mobile-workshops.png'],
    neutral: ['neutral-desktop-top.png', 'neutral-desktop-workshops.png', 'neutral-mobile-top.png', 'neutral-mobile-workshops.png'],
    treatment: ['treatment-desktop-top.png', 'treatment-desktop-workshops.png', 'treatment-mobile-top.png', 'treatment-mobile-workshops.png']
  });
  const names = {original: 'Original', neutral: 'Default prompt', treatment: 'Apple Design'};
  let mobile = false, workshops = false;
  const findings = {
    original: [
      'The starter puts a text link below the introduction and gives every workshop the same plain frame.',
      'The original cards put the topic above the title and seat availability below it.',
      'On a phone the original search and category fields share a row. Clear filters sits below them.',
      'The starter stacks the workshops in source order. Each seat count follows its title.'
    ],
    neutral: [
      'The default run pairs a dark Browse button with a technical drawing. An orange underline marks the active section.',
      'Seat counts line up along the bottom of the cards, even with the three-line Backend title.',
      'Category and search share a single row. Clear filters moves next to the Workshops heading.',
      'The compact filter row leaves all three workshop titles visible. Each seat count follows the title.'
    ],
    treatment: [
      'The Apple Design run repeats the purple accent in the title, illustration and Browse button.',
      'Availability moves next to each category, above the title. The two FAQ answers sit side by side.',
      'Search takes the full width. Category and Clear filters share the row beneath it.',
      'Each card shows availability first. The two-row filter layout still leaves all three titles visible.'
    ]
  };
  const frame = () => Number(mobile) * 2 + Number(workshops);
  const src = key => {
    if (!Object.hasOwn(files, key)) throw Error('Unknown artifact');
    return 'evidence/pilot-01/' + files[key][frame()];
  };
  const label = key => names[key] + ' · ' + (mobile ? '390 × 844' : '1280 × 720') + ' · ' + (workshops ? 'Workshops' : 'Page top');
  const navigation = all('nav a[href^="#"]');
  const routeMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const routePage=()=>{const target=document.getElementById(location.hash.slice(1));return target?.classList.contains('page')?target:one('#home')||one('#design');};
  let previousPage=routePage(),routeAnimation;
  routeMotion.addEventListener('change',()=>{if(routeMotion.matches)routeAnimation?.cancel();});
  const resultsLink=one('header nav a[href="#results"]');
  const studyMenu=one('#study-menu');
  function closeStudies(){
    studyMenu.hidden=true;
    if(resultsLink.hasAttribute('aria-controls'))resultsLink.setAttribute('aria-expanded','false');
  }
  resultsLink.addEventListener('click',event=>{
    if(!resultsLink.hasAttribute('aria-controls')||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(!studyMenu.hidden){closeStudies();return}
    studyMenu.hidden=false;
    const rect=resultsLink.getBoundingClientRect();
    studyMenu.style.left=Math.max(8,Math.min(rect.left,innerWidth-studyMenu.offsetWidth-8))+'px';
    studyMenu.style.top=(rect.bottom+6)+'px';
    resultsLink.setAttribute('aria-expanded','true');
    if(event.detail===0)studyMenu.querySelector('a').focus({preventScroll:true});
  });
  document.addEventListener('click',event=>{
    if(!studyMenu.hidden&&!resultsLink.contains(event.target))closeStudies();
  });
  document.addEventListener('focusin',event=>{
    if(!studyMenu.hidden&&!studyMenu.contains(event.target)&&event.target!==resultsLink)closeStudies();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!studyMenu.hidden){
      closeStudies();
      resultsLink.focus({preventScroll:true});
    }
  });
  window.addEventListener('resize',closeStudies);
  function navigate() {
    closeStudies();
    const page=routePage();
    if(page!==previousPage){
      previousPage=page;routeAnimation?.cancel();
      if(page&&!routeMotion.matches&&!document.body.classList.contains('tour-running')&&page.animate){
        routeAnimation=page.animate([{opacity:.9},{opacity:1}],{duration:165,easing:'ease-out'});
      }
    }
    const study = ['#backend','#workflow','#design','#frontend','#scores','#studies'].includes(location.hash);
    const current = study ? one('header [href="#results"]') :
      navigation.find(a => a.hash === location.hash) || one('.brand');
    if(current===resultsLink){
      resultsLink.setAttribute('aria-controls','study-menu');
      resultsLink.setAttribute('aria-expanded','false');
      const active=['#design','#scores','#frontend'].includes(location.hash)?'#results':location.hash;
      for(const link of studyMenu.querySelectorAll('a')){
        if(link.hash===active)link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      }
    }else{
      resultsLink.removeAttribute('aria-controls');
      resultsLink.removeAttribute('aria-expanded');
    }
    for (const a of navigation) {
      if (a === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    // The guide names the active sheet, including repeat clicks on Skills.
    if (location.hash !== '#research' || !one('#research')?.dataset.current) {
      document.title = 'Level Up — ' + (current === one('.brand') ? 'The AI skills lab' : current.textContent);
    }
    window.scrollTo({top:0,behavior:'instant'});
    // Do not programmatically focus a navigation control on load or pointer navigation.
    // Native keyboard activation already leaves focus on its link.
  }
  window.addEventListener('hashchange', navigate);
  navigation.concat(one('.brand')).forEach(a => a.addEventListener('click', event => {if(!event.defaultPrevented)requestAnimationFrame(navigate)}));
  navigate();
  // Local Chrome may open a file: Markdown link as a page. Keep its canonical
  // static href, but save the checked, embedded copy when running from disk.
  const skillLinks = all('a[download="SKILL.md"]');
  if (location.protocol === 'file:' && window.crypto?.subtle) {
    const skill = one('#playbook pre');
    const bytes = new TextEncoder().encode(skill.textContent);
    const valid = crypto.subtle.digest('SHA-256', bytes).then(buffer =>
      Array.from(new Uint8Array(buffer), v => v.toString(16).padStart(2, '0')).join('') ===
      skill.dataset.sha256
    );
    for (const link of skillLinks) link.addEventListener('click', async event => {
      event.preventDefault();
      if (!await valid.catch(() => false)) return fail('The Coach download failed its integrity check.');
      const file = new Blob([bytes], {type:'application/octet-stream'});
      const save = document.createElement('a');
      const url = URL.createObjectURL(file);
      save.href = url;
      save.download = 'SKILL.md';
      save.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }
  const panels = all('.panel');
  const choices = panels.map(p => one('select', p));
  const selected = ['neutral', 'treatment'];
  function paint() {
    one('.pair').classList.toggle('mobile', mobile);
    one('#dimensions').textContent = mobile ? '390 × 844' : '1280 × 720';
    for (const b of all('[data-mode]')) {
      b.setAttribute('aria-pressed', String([mobile ? 'mobile' : 'desktop', workshops ? 'workshops' : 'top'].includes(b.dataset.mode)));
    }
    panels.forEach((p, i) => {
      choices[i].value = selected[i];
      for (const el of all('[data-output]', p)) {
        const k = el.dataset.output;
        el.hidden = k !== selected[i];
        if (el.hidden) continue;
        const img = one('.shot img', el);
        img.width = mobile ? 390 : 1280;
        img.height = mobile ? 844 : 720;
        img.alt = 'Buildroom · ' + label(k);
        img.loading="lazy"; if (img.getAttribute('src') !== src(k)) img.src = src(k);
        one('.observation', el).textContent = findings[k][frame()];
      }
    });
    one('#message').textContent = 'A ' + label(selected[0]) + '. B ' + label(selected[1]);
  }
  choices.forEach((select, i) => select.addEventListener('change', () => {
    if (!Object.hasOwn(files, select.value)) return fail();
    if (selected[1-i] === select.value) selected[1-i] = selected[i];
    selected[i] = select.value;
    paint();
  }));
  all('[data-mode]').forEach(b => b.addEventListener('click', () => {
    switch (b.dataset.mode) {
      case 'desktop': mobile = false; break;
      case 'mobile': mobile = true; break;
      case 'top': workshops = false; break;
      case 'workshops': workshops = true; break;
    }
    paint();
  }));
  const dialog = one('dialog');
  const large = one('.large');
  const zoom = one('#fit');
  const variants = all('[data-variant]', dialog);
  let activePreview;
  function showVersion(key) {
    if (!Object.hasOwn(files, key)) return fail();
    activePreview = key;
    const img = one('#full-image');
    const left = large.scrollLeft, top = large.scrollTop;
    img.width = mobile ? 390 : 1280;
    img.height = mobile ? 844 : 720;
    img.src = src(key);
    img.alt = 'Buildroom · ' + label(key);
    one('#full-title').textContent = label(key);
    one('#open-file').href = src(key);
    for (const b of variants) b.setAttribute('aria-pressed', String(b.dataset.variant === key));
    large.scrollTo(left, top);
  }
  function magnify(on) {
    large.classList.toggle('native', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? 'Fit to window' : 'Actual size';
    large.scrollTo(0, 0);
  }
  function preview(key) {
    dialog.classList.toggle('portrait', mobile);
    magnify(false);
    showVersion(key);
    dialog.showModal();
    one('#close').focus();
  }
  variants.forEach(b => b.addEventListener('click', () => showVersion(b.dataset.variant)));
  zoom.addEventListener('click', () => magnify(!large.classList.contains('native')));
  dialog.addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey) return;
    if (ev.target === large && large.classList.contains('native')) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
    ev.preventDefault();
    const idx = variants.findIndex(b => b.dataset.variant === activePreview);
    const next = variants[(idx + (ev.key === 'ArrowRight' ? 1 : -1) + variants.length) % variants.length];
    showVersion(next.dataset.variant);
    if (ev.target.matches('[data-variant]')) next.focus();
  });
  panels.forEach((p, i) => all('.expand,.shot', p).forEach(b => b.addEventListener('click', () => preview(selected[i]))));
  one('#original').addEventListener('click', () => preview('original'));
  one('#close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', ev => {
    const r = dialog.getBoundingClientRect();
    if (ev.target === dialog && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)) dialog.close();
  });
  const proof = one('#proof');
  const sections = all('button[data-section]', proof);
  function switchSection(key) {
    const button = sections.find(b => b.dataset.section === key);
    if (!button) return;
    for (const b of sections) b.setAttribute('aria-pressed', String(b === button));
    for (const s of all('.inside > section', proof)) s.hidden = s.id !== key;
    return button;
  }
  sections.forEach(b => b.addEventListener('click', () => switchSection(b.dataset.section)));
  all('[data-show]').forEach(b => b.addEventListener('click', () => {
    proof.open = true;
    const active = switchSection(b.dataset.show);
    if (active) active.focus({preventScroll:true});
    proof.scrollIntoView({block:'start'});
  }));
  switchSection('gates');
  for (const lab of all('[data-lab]')) {
    const chooser = one('.case-choice', lab);
    const options = Array.from(chooser.options);
    const entries = all('.record', lab);
    const filters = all('[data-scope]', lab);
    function showCase() {
      const current = entries.find(el => el.dataset.row === chooser.value);
      if (!current) return fail();
      for (const entry of entries) entry.hidden = entry !== current;
      one('.case-status', lab).textContent =
        chooser.selectedOptions[0].textContent + ', ' + (chooser.selectedIndex + 1) + ' of ' + chooser.length;
    }
    function narrow(scope) {
      const value = chooser.value;
      const visible = options.filter(o => scope === 'all' || o.dataset.fixed === '1');
      chooser.replaceChildren(...visible);
      chooser.value = visible.some(o => o.value === value) ? value : visible[0].value;
      for (const b of filters) b.setAttribute('aria-pressed', String(b.dataset.scope === scope));
      showCase();
    }
    filters.forEach(b => b.addEventListener('click', () => narrow(b.dataset.scope)));
    all('[data-step]', lab).forEach(b => b.addEventListener('click', () => {
      chooser.selectedIndex = (chooser.selectedIndex + Number(b.dataset.step) + chooser.length) % chooser.length;
      showCase();
    }));
    chooser.addEventListener('change', showCase);
    narrow('fixed');
  }
  const text = all('#prompts pre').map(el => el.textContent);
  const manual = one('#manual-copy');
  const feedback = one('#copy-message');
  all('button[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const full = b.dataset.copy === 'treatment' ? text.join('\n') : text[0];
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(full);
      feedback.textContent = b.dataset.copy === 'treatment' ? 'Apple Design prompt copied.' : 'Default prompt copied.';
    } catch {
      manual.value = full;
      manual.hidden = false;
      manual.focus();
      manual.select();
      feedback.textContent = 'The full prompt is selected below. Use Copy on your device.';
    }
  }));
  paint();
})();


// Keep the optional mascot off the splash and reduced-motion load paths.
;(() => {
  const loader = document.querySelector('#initial-loader');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new MutationObserver(start);
  function start() {
    if (!loader.hidden || motion.matches) return;
    observer.disconnect();
    motion.removeEventListener('change', start);
    for (const src of ['vendor/piixpal.min.js', 'pals.js']) {
      const script = document.createElement('script');
      script.async = false;
      script.src = src;
      document.head.append(script);
    }
  }
  observer.observe(loader, {attributes:true, attributeFilter:['hidden']});
  motion.addEventListener('change', start);
  start();
})();
