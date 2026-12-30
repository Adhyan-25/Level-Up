(()=>{
  'use strict';
  const pick = id => document.getElementById(id);
  const el = (name,text,cls) => {
    const node=document.createElement(name);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  const link=(name,url,external=true)=>{
    const a=el('a',name);
    a.href=url;
    if(external){a.target='_blank';a.rel='noopener noreferrer'}
    return a;
  };
  const {items,research,experiment,studies}=window.LevelUpData;
  window.LevelUpStudies=studies;
  delete window.LevelUpData;
  const numeric=n=>n.toLocaleString('en-US');
/* INCLUDE lab/sheet-navigation.js */
/* INCLUDE lab/shipping.js */
/* INCLUDE lab/catalog-entries.js */
/* INCLUDE lab/catalog-filters.js */
/* INCLUDE lab/reading-list.js */
  const task=pick('planTask'),tools=pick('toolSet');
/* INCLUDE lab/edit-preview.js */
/* INCLUDE lab/coach-plan.js */
})();
