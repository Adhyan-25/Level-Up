  const panes=[...document.querySelectorAll('[data-sheet]')];
  function openSheet(name,persist=true){
    if(!panes.some(p=>p.dataset.sheet===name))return;
    if(persist){
      const url=new URL(location.href);
      if(url.searchParams.get('lab')!==name){
        url.searchParams.set('lab',name);
        history.replaceState(history.state,'',url);
      }
    }
    for(const p of panes)p.hidden=p.dataset.sheet!==name;
    document.dispatchEvent(new CustomEvent('sheet-change',{detail:name}));
  }
  window.openLevelUpSheet=openSheet;
  for(const a of document.querySelectorAll('[data-goto]'))a.addEventListener('click',()=>openSheet(a.dataset.goto));
  function restoreSheet(){
    const route=new URLSearchParams(location.search).get('lab');
    const name=panes.some(p=>p.dataset.sheet===route)?route:'catalog';
    openSheet(name,false);
  }
  window.addEventListener('popstate',()=>{if(location.hash==='#research')restoreSheet()});
  restoreSheet();
