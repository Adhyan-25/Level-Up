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
  const button=(id,text)=>{
    const b=node('button',text);
    b.type='button';b.id=id;return b;
  };
  const studies=window.LevelUpStudies;
  delete window.LevelUpStudies;
  const open=window.openLevelUpSheet;
  if(!studies||!open)return;
  const study='methods-trial', skillStudy='skill-trial';
  const intro=q('#research .intro'), home=q('#home .pitch');
/* INCLUDE guide/prompt-templates.js */
/* INCLUDE guide/prompt-builder.js */
/* INCLUDE guide/study-results.js */
/* INCLUDE guide/tour-view.js */
/* INCLUDE guide/tour-navigation.js */
/* INCLUDE guide/tour-events.js */
/* INCLUDE guide/comparison-controls.js */
  let done=false;
  try{done=localStorage.getItem(key)==='done'}catch{}
  if(!location.hash&&!location.search&&!done)step=0;
  paint();
})();
