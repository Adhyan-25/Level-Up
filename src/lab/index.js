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
  const {experiment,studies,...catalog}=window.LevelUpData;
  const {items,research}=catalog;
  // Chrome opens a file: JSON link as a document. Save the same embedded rows offline.
  if(location.protocol==='file:'){
    const download=document.querySelector('a[download][href="research/catalog.json"]');
    download.addEventListener('click',event=>{
      event.preventDefault();
      const file=new Blob([JSON.stringify(catalog,null,2)+'\n'],{type:'application/json'});
      const save=link('Download catalog',URL.createObjectURL(file),false);
      save.download='catalog.json';
      save.click();
      setTimeout(()=>URL.revokeObjectURL(save.href),1000);
    });
  }
  window.LevelUpStudies=studies;
  delete window.LevelUpData;
  const numeric=n=>n.toLocaleString('en-US');
/* INCLUDE lab/sheet-navigation.js */
/* INCLUDE lab/shipping.js */
/* INCLUDE lab/catalog-entries.js */
/* INCLUDE lab/catalog-filters.js */
/* INCLUDE lab/reading-list.js */
})();
