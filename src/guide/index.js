(() => {
  'use strict';
  const q=(sel,parent=document)=>parent.querySelector(sel);
  const by=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const studies=window.LevelUpStudies;
  delete window.LevelUpStudies;
  const open=window.openLevelUpSheet;
  if(!studies||!open)return;
  const study='methods-trial', skillStudy='skill-trial';
  const intro=q('#research .intro');
/* INCLUDE guide/prompt-templates.js */
/* INCLUDE guide/prompt-builder.js */
/* INCLUDE guide/study-results.js */
/* INCLUDE guide/proof.js */
  const sheets={
    catalog:['Find a skill for your task','Browse 76 skills, tools and guides by evidence.'],
    tips:['Compare prompts','All five scored 120/120. The review loop used 13% fewer tokens than the plain request.'],
    coach:['Get a plan from Coach','The updated planner matched three more requests. It still missed six.'],
    shipping:['Does test-first guidance help?','Four approaches fixed the same bug in both rounds.'],
    pdf:['Search a PDF','Both methods answered 12/12 questions correctly.'],
    reading:['Check the sources','13 sources behind the experiments.']
  };
  const skills=q('header nav [href="#research"]');
  const tips=by('open-tips'),coach=by('open-coach');
  function paint(){
    const active=q('[data-sheet]:not([hidden])').dataset.sheet;
    const [title,description]=sheets[active];
    const heading=q('h1',intro).firstChild;
    if(heading?.nodeType===3&&heading.data!==title)heading.data=title;
    const summary=q('p',intro);
    if(summary.textContent!==description)summary.textContent=description;
    if(by('research').dataset.current!==active)paintProof(active);
    by('research').dataset.current=active;
    for(const control of [skills,tips,coach])control.removeAttribute('aria-current');
    if(location.hash==='#research'){
      q('header nav [href="#results"]').removeAttribute('aria-current');
      const current=active==='coach'?coach:active==='tips'?tips:skills;
      current.setAttribute('aria-current','page');
      document.title='Level Up — '+title;
    }
  }
  function go(name){
    open(name);
    if(location.hash!=='#research')location.hash='#research';
    window.scrollTo({top:0,behavior:'instant'});
    const title=q('h1',intro);
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
  by('send-plan').addEventListener('click',()=>{
    by('planTask').value=result.value;
    by('planTask').dispatchEvent(new Event('input'));
    by('planForm').requestSubmit();go('coach');showTool('coach');
  });
  document.addEventListener('sheet-change',paint);
  q('#research .labTabs').addEventListener('click',e=>{
    if(e.target.closest('[data-notebook]')){
      window.scrollTo({top:0,behavior:'instant'});
      const heading=q('h1',intro);
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
  });
  window.addEventListener('hashchange',paint);
  coach.addEventListener('click',()=>go('coach'));
  tips.addEventListener('click',()=>go('tips'));
  document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.open)));
/* INCLUDE guide/comparison-controls.js */
  paint();
})();
