  function filter(){
    const term=search.value.trim().toLowerCase();
    const list=items.filter(i=>[i.name,i.name.replaceAll('-',' '),i.role,i.repo,i.kind,i.category,i.community?.when].join(' ').toLowerCase().includes(term)&&pairs.every(([id,field])=>!pick(id).value||i[field]===pick(id).value));
    if(sort.value==='installs')list.sort((a,b)=>(b.community?.installs??-1)-(a.community?.installs??-1));
    else if(sort.value==='stars')list.sort((a,b)=>(b.stars??-1)-(a.stars??-1));
    else if(sort.value==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'en'));
    else list.sort((a,b)=>evidenceOrder.indexOf(a.evidence)-evidenceOrder.indexOf(b.evidence));
    pick('catCount').textContent=list.length+' of '+items.length+' entries';
    const groups=[];
    const areas=new Set(['Frontend','Backend','Workflow','Documents','Deployment','Creative',...list.map(i=>i.category)]);
    for(const category of areas){
      const members=list.filter(i=>i.category===category);if(!members.length)continue;
      const area=el('section',null,'catalog-area');area.dataset.category=category;
      const heading=el('h3',null,'catalog-area-title');heading.append(el('span',category),el('small',members.length+(members.length===1?' entry':' entries')));area.append(heading);
      const kinds=new Set(['Skill','Workflow','Library','MCP operation','Plugin','Native tool',...members.map(i=>i.kind)]);
      for(const kind of kinds){
        const subset=members.filter(i=>i.kind===kind);if(!subset.length)continue;
        const section=el('div',null,'catalog-kind');section.dataset.kind=kind;section.append(el('h4',kindLabel(kind)+(kind==='Skill'?'s':'')));section.append(...subset.map(itemView));area.append(section);
      }groups.push(area);
    }
    pick('catalogList').replaceChildren(...(groups.length?groups:[el('p','No matches. Try another search or clear the filters.')]));
  }
  for(const field of [search,sort,...pairs.map(([id])=>pick(id))])field.addEventListener('input',filter);
  pick('catReset').addEventListener('click',()=>{
    search.value='';for(const [id] of pairs)pick(id).selectedIndex=0;
    sort.selectedIndex=0;filter();search.focus();
  });
  filter();
