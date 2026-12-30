  const panes=[...document.querySelectorAll('[data-sheet]')];
  const buttons=[...document.querySelectorAll('[data-notebook]')];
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
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.notebook===name));
    document.dispatchEvent(new CustomEvent('sheet-change',{detail:name}));
  }
  window.openLevelUpSheet=openSheet;
  for(const b of buttons)b.addEventListener('click',()=>openSheet(b.dataset.notebook));
  for(const a of document.querySelectorAll('[data-goto]'))a.addEventListener('click',()=>openSheet(a.dataset.goto));
  function restoreSheet(){
    const route=new URLSearchParams(location.search).get('lab');
    const name=buttons.some(b=>b.dataset.notebook===route)?route:'catalog';
    openSheet(name,false);
  }
  window.addEventListener('popstate',()=>{if(location.hash==='#research')restoreSheet()});
  restoreSheet();
