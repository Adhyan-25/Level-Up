  function useExample(prompt){
    if(task.value!==prompt)resetEdit();
    task.setCustomValidity('');
    task.value=prompt;
    plan();
  }
  function plan(){
    if(!task.value.trim()){task.setCustomValidity('Describe what you want to change.');task.reportValidity();return}
    const example=['native','agents','browser','tests','impeccable','anthropic','uiux','tdd','docs'];
    const opts={available:tools.value==='native'?['native']:example,denied:tools.value==='denied'?['browser']:[]};
    const p=window.LevelUpRouter.plan(task.value,opts);
    pick('planStatus').textContent=p.category+' · '+p.mode+' plan';
    const result=pick('planResult');
    result.replaceChildren(el('h3',p.summary));
    request=null;clearPreview();
    try{request=window.LevelUpCorrections.parse(task.value)}
    catch(error){result.append(el('p',error.message))}
    scratch.hidden=!request;
    if(request)result.append(el('p','Check the highlighted word before applying it to your draft.'));
    const list=(name,arr,tag='ul')=>{
      if(!arr.length)return;
      const values=el(tag);values.append(...arr.map(x=>el('li',x)));
      const section=el('details');
      section.append(el('summary',name),values);
      result.append(section);
    };
    list('Steps',p.steps,'ol');
    list('Tools and guidance',p.routes.map(x=>x.name+' — '+x.reason));
    list('How to check the result',p.checks);
    list('Workspace limits',p.limitations);
  }
  pick('planForm').addEventListener('submit',e=>{
    e.preventDefault();
    plan();
    if(task.validity.valid && e.submitter){
      const result=pick('planResult');
      result.querySelector('details')?.setAttribute('open','');
      result.focus({preventScroll:true});
      if(matchMedia('(max-width:905px)').matches) result.closest('section').scrollIntoView({block:'start'});
    }
  });
  task.addEventListener('input',()=>{request=null;resetEdit();scratch.hidden=true;task.setCustomValidity('');pick('planStatus').textContent='Draft changed';pick('planResult').textContent='Choose Show my plan to update the steps.'});
  tools.addEventListener('change',plan);
  for(const b of document.querySelectorAll('[data-example]'))b.addEventListener('click',()=>{
    useExample(b.dataset.example);
  });
  plan();
