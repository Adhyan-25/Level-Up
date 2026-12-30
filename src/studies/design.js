(() => {
  const root = document.getElementById('design');
  const slots = Array.from(root.querySelectorAll('.design-slot'));
  const pickers = slots.map(slot => slot.querySelector('select'));
  const selected = pickers.map(s => s.value);
  const cards = Array.from(root.querySelectorAll('[data-skill]'));
  const status = root.querySelector('[role=status]');
  let device = matchMedia('(max-width: 700px)').matches ? 'mobile' : 'desktop', position = 'top';
  function updatePairVerdict(){
    const box=root.querySelector('.pair-verdict');
    if(!box)return;
    const pill=box.querySelector('.verdict-pill'),note=box.querySelector('.verdict-note');
    const show=(kind,text,reason)=>{box.dataset.verdict=kind;pill.textContent=text;note.textContent=reason;};
    if(selected.includes('taste')){
      show('unknown','Insufficient evidence','Taste Skill saved a partial result (10/18 checks). No fair comparison or ranking.');return;
    }
    if(!selected.includes('default')){
      show('neutral','Two skills','To see what a skill added, select Default prompt on one side.');return;
    }
    const n=selected.find(id=>id!=='default');
    const getCard=id=>cards.find(card=>card.dataset.skill===id)?.content;
    const current=getCard(n),baseline=getCard('default');
    if(!current||!baseline){show('unknown','Insufficient evidence','Recorded comparison unavailable.');return;}
    const checks=current.querySelector('.design-metrics strong')?.textContent.trim();
    const baseChecks=baseline.querySelector('.design-metrics strong')?.textContent.trim();
    const tokens=card=>{const value=card.querySelector('.design-metrics span:last-child')?.textContent.match(/([0-9,]+) tokens/);return value?Number(value[1].replace(/,/g,'')):null;};
    const a=tokens(current),b=tokens(baseline);
    const delta=a!==null&&b!==null?'; '+(a>=b?'+':'')+(a-b).toLocaleString('en-US')+' observed tokens':'';
    const stamp=current.querySelector('.reward');
    if(stamp?.classList.contains('yes')){
      show('yes','Worth it here',checks+' compared with '+baseChecks+'. One redesign tested.');
    }else if(stamp?.classList.contains('no')){
      show('no','Not worth it here',checks+' compared with '+baseChecks+'. One redesign tested.');
    }else show('unknown','Insufficient evidence','No verified comparative recommendation for this pair.');
  }
  function draw(){
    const frame = device + (position === 'top' ? '' : '-workshops');
    root.querySelector('.design-pair').classList.toggle('narrow', device === 'mobile');
    for (const btn of root.querySelectorAll('[data-view]')) {
      btn.setAttribute('aria-pressed',String([device,position].includes(btn.dataset.view)));
    }
    const labels=[];
    slots.forEach((slot,i)=>{
      pickers[i].value=selected[i];
      const card=cards.find(item=>item.dataset.skill===selected[i]);
      const wasOpen=slot.dataset.renderedSkill===selected[i] && slot.querySelector('.design-evidence')?.open;
      slot.querySelector('.design-body').replaceChildren(card.content.cloneNode(true));
      slot.dataset.renderedSkill=selected[i];
      const role=slot.querySelector('.role-label');
      if(role)role.textContent=selected[i]==='default' ? 'Prompt alone' : 'With a skill';
      const evidence=slot.querySelector('.design-evidence');
      if(evidence&&wasOpen)evidence.open=true;
      const img=slot.querySelector('.rendered img');
      const src=img.dataset[frame.includes('workshops') ? device+'Workshops' : device];
      const label=pickers[i].selectedOptions[0].textContent;
      labels.push(label);
      img.alt=label+' • '+device+' • '+(position==='top'?'page top':'workshops');
      img.width=device==='desktop'?1280:390;
      img.height=device==='desktop'?720:844;
      img.loading='lazy';img.src=src;
      img.parentElement.href=src;
    });
    status.textContent=labels.join(' versus ')+', '+device+', '+position;
    updatePairVerdict();
  }
  pickers.forEach((s,i)=>s.addEventListener('change',()=>{
    if(s.value===selected[1-i])selected[1-i]=selected[i];
    selected[i]=s.value;
    draw();
  }));
  root.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
    const value=btn.dataset.view;
    if(['desktop','mobile'].includes(value))device=value;
    else position=value;
    draw();
  }));
  root.querySelectorAll('[data-compare]').forEach(btn=>btn.addEventListener('click',()=>{
    selected[0]='default';
    selected[1]=btn.dataset.compare;
    draw();
    pickers[1].focus({preventScroll:true});
    root.querySelector('.design-bar').scrollIntoView({block:'start'});
  }));
  root.querySelector('.reset-pair').addEventListener('click',()=>{
    selected[0]='default';selected[1]='impeccable';draw();
  });
  root.querySelector('.find-decisions').addEventListener('click',()=>{
    const heading=root.querySelector('.decisions h2');
    heading.closest('.more-evidence').open=true;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  });
  draw();

  // Start in markup to avoid painting unfinished controls before deferred scripts.
  document.getElementById('startup-fallback').hidden=true;

})();
