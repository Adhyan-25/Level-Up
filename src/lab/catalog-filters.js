  // Each pick cites one study. Do not rank unrelated tasks by a pooled score.
  const reasons=new Map([
    ['impeccable','Skill · Workshop CSS · 60/60'],
    ['web-guidelines','Skill · Workshop CSS · 60/60'],
    ['popular17','Skill · Workshop CSS · 60/60'],
    ['runtime','Workflow · Three prompts scored 14/14 vs 2/14 plain in one pilot'],
    ['coach-readme','Rule · Codex Auto trial · 43/45 vs 32/45 plain'],
    ['agents','Convention · Showed the failing test first in a 16/16 tie'],
    ['pstack-principle-type-system-discipline','Skill · TypeScript prevention checks · 5/5 twice'],
    ['pdf-index','Workflow · Repeated PDF lookup · 0.12 ms vs 3.22 ms per batch'],
    ['context-work','Workflow · Kept 36/36 facts vs 9/36 with trimmed logs']
  ]);
  const tested=items.filter(i=>i.evidence==='Measured'||i.evidence==='One run');
  const testedButton=pick('catTested'),allButton=pick('catAll'),reset=pick('catReset');
  const count=pick('catCount'),catalogList=pick('catalogList');
  const areas=[...new Set(items.map(i=>i.category))];
  const kinds=['Skill','Workflow','Library','MCP operation','Plugin','Native tool'];
  function grouped(members){
    const fragment=document.createDocumentFragment();
    for(const kind of new Set([...kinds,...members.map(i=>i.kind)])){
      const subset=members.filter(i=>i.kind===kind);
      if(!subset.length)continue;
      const section=el('div',null,'catalog-kind');
      section.dataset.kind=kind;
      section.append(el('h4',kindLabel(kind)+(kind==='Skill'?'s':'')));
      section.append(...subset.map(item=>itemView(item)));
      fragment.append(section);
    }
    return fragment;
  }
  function categorySection(category,total){
    const area=el('section',null,'catalog-area');
    area.dataset.category=category;
    const heading=el('h3',null,'catalog-area-title');
    heading.append(el('span',category),el('small',total));
    area.append(heading);
    return area;
  }
  function renderPicks(){
    const sections=[];
    function updateCount(){
      const shown=catalogList.querySelectorAll('[data-entry]').length;
      count.textContent=shown===reasons.size?shown+' top picks':shown+' of '+tested.length+' tested';
    }
    for(const category of areas){
      const members=tested.filter(i=>i.category===category);
      if(!members.length)continue;
      const area=categorySection(category,members.length+' tested');
      const featured=el('div',null,'catalog-kind catalog-picks');
      for(const [id,reason] of reasons){
        const item=members.find(i=>i.id===id);
        if(item)featured.append(itemView(item,reason));
      }
      area.append(featured);
      const others=members.filter(i=>!reasons.has(i.id));
      if(others.length){
        const more=el('button',null,'catalog-more');
        const results=el('div');
        results.id='catMore-'+category.toLowerCase();
        more.type='button';
        more.setAttribute('aria-controls',results.id);
        function expand(open){
          more.setAttribute('aria-expanded',String(open));
          more.textContent=open?'− Show fewer':'+ Show '+others.length+' more tested '+(others.length===1?'entry':'entries');
          more.setAttribute('aria-label',more.textContent.slice(2)+' in '+category);
          results.replaceChildren();
          if(open)results.append(grouped(others));
        }
        expand(false);
        more.addEventListener('click',()=>{
          expand(more.getAttribute('aria-expanded')!=='true');
          updateCount();
        });
        area.append(more,results);
      }
      sections.push(area);
    }
    catalogList.replaceChildren(...sections);
    updateCount();
  }
  let view='picks';
  let currentView;
  function filter(){
    const term=search.value.trim().toLowerCase();
    const filtering=term||pairs.some(([id])=>pick(id).value)||sort.value!=='evidence';
    const mode=term||pick('catEvidence').value||(filtering&&view==='picks')?'all':view;
    currentView=mode;
    testedButton.textContent=mode==='tested'?'Top picks':'Show all '+tested.length+' tested';
    allButton.textContent=mode==='all'?'Top picks':'All '+items.length+' entries';
    reset.hidden=!filtering;
    allButton.hidden=!!filtering&&mode==='all';
    testedButton.hidden=!!filtering&&mode==='tested';
    if(mode==='picks')return renderPicks();
    const source=mode==='tested'?tested:items;
    const list=source.filter(i=>[i.name,i.name.replaceAll('-',' '),i.role,i.repo,i.kind,i.category,i.community?.when].join(' ').toLowerCase().includes(term)&&pairs.every(([id,field])=>!pick(id).value||i[field]===pick(id).value));
    if(sort.value==='installs')list.sort((a,b)=>(b.community?.installs??-1)-(a.community?.installs??-1));
    else if(sort.value==='stars')list.sort((a,b)=>(b.stars??-1)-(a.stars??-1));
    else if(sort.value==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'en'));
    else list.sort((a,b)=>evidenceOrder.indexOf(a.evidence)-evidenceOrder.indexOf(b.evidence));
    count.textContent=mode==='tested'?list.length+' tested entries':list.length+' of '+items.length+' entries';
    const groups=[];
    for(const category of areas){
      const members=list.filter(i=>i.category===category);if(!members.length)continue;
      const area=categorySection(category,members.length+(members.length===1?' entry':' entries'));
      area.append(grouped(members));
      groups.push(area);
    }
    catalogList.replaceChildren(...(groups.length?groups:[el('p','No matches. Try another search or clear the filters.')]));
  }
  for(const field of [search,sort,...pairs.map(([id])=>pick(id))])field.addEventListener('input',filter);
  function clearFilters(){
    search.value='';for(const [id] of pairs)pick(id).selectedIndex=0;
    sort.selectedIndex=0;
  }
  reset.addEventListener('click',()=>{
    clearFilters();view='picks';filter();search.focus();
  });
  for(const [button,mode] of [[testedButton,'tested'],[allButton,'all']]){
    button.addEventListener('click',()=>{
      const back=mode===currentView;
      clearFilters();
      view=back?'picks':mode;
      filter();
      catalogList.dispatchEvent(new Event('catalog-view'));
    });
  }
  filter();
