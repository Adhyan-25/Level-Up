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
  const sheets={
    catalog:['Find a skill for your task','A skill gives your AI a reusable set of instructions. Search by what you want to do or sort the list by installs.'],
    tips:['Try a better prompt','Describe your task, then add one technique. Copy the result into your AI assistant or see our test results below.'],
    coach:['Get a plan from Coach','Coach suggests tools and checks using local rules. No files leave this tab.'],
    shipping:['Does test-first guidance help?','We tested four approaches to the same shipping bug. Try the rules yourself.'],
    pdf:['Search a PDF','We compared two ways to find the answers to 12 questions in the same document.'],
    reading:['Check the sources','Read the published evidence and see where the guidance came from.']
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
    by('planForm').requestSubmit();go('coach');
  });
  document.addEventListener('sheet-change',paint);
  window.addEventListener('hashchange',paint);
  coach.addEventListener('click',()=>go('coach'));
  tips.addEventListener('click',()=>go('tips'));
  document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.open)));
/* INCLUDE guide/comparison-controls.js */
  paint();
})();
