  const kindLabel=k=>k==='Workflow'?'Conventions & workflows':k==='MCP operation'?'MCP':k;
  const itemKind=i=>({agents:'Convention',handoff:'Convention',routing:'Agent practice','spec-kit':'Workflow toolkit'}[i.id]||kindLabel(i.kind));
  const pairs=[['catCategory','category'],['catKind','kind'],['catEvidence','evidence']];
  const search=pick('catSearch'),sort=pick('catSort');
  for(const [id,field] of pairs){
    for(const v of [...new Set(items.map(item=>item[field]))].sort())pick(id).add(new Option(v==='Unverified'?'Not tested':field==='kind'?kindLabel(v):v,v));
  }
  for(const option of pick('catEvidence').options){
    option.dataset.count=items.filter(item=>item.evidence===option.value).length;
  }
  const destination={native:'design',impeccable:'design',uiux:'design',anthropic:'design',taste:'design',apple:'frontend',agents:'workflow',tdd:'backend',coach:'playbook'};
  const evidenceOrder=['Measured','Partial','One run','Reference','Unverified'];
  function itemView(item){
    const d=el('details'),summary=el('summary');
    const title=el('span');title.append(el('strong',item.name),el('small',itemKind(item)));
    const popular=item.community;
    const count=popular?.installs!=null?numeric(popular.installs)+' installs':item.stars==null?'':'★ '+numeric(item.stars);
    summary.append(title,el('span',item.evidence==='Unverified'?'Not tested':item.evidence,'status kind'+evidenceOrder.indexOf(item.evidence)),
      el('span',count,'starCount'));
    d.append(summary);
    const details=el('div',null,'catalogDetails');
    const overview=el('div',null,'catalog-overview');
    overview.append(el('p',item.role,'catalog-role'));
    const proof=el('div',null,'catalog-evidence');proof.dataset.evidence=item.evidence;
    proof.append(el('span',item.evidence==='Unverified'?'NOT TESTED':item.evidence.toUpperCase(),'eyeline'),el('p',item.review));
    overview.append(proof);details.append(overview);
    const trial={impeccable:127,uiux:100,taste:47,anthropic:12}[item.id]||([23,97,151,15].includes(popular?.rank)?popular.rank:null);
    if(trial){const view=el('button','Try the new comparison','start-trial');view.dataset.trial=trial;details.prepend(view)}
    if(popular){
      const demo=el('blockquote',popular.example,'practice');
      const tryIt=el('button','Plan this example');
      tryIt.type='button';
      tryIt.addEventListener('click',()=>{
        pick('open-coach').click();
        pick('planTask').value=popular.example;
        pick('planTask').dispatchEvent(new Event('input'));
        pick('planForm').requestSubmit();
        pick('planForm').scrollIntoView({block:'center'});
      });
      const links=el('div',null,'labLinks');
      links.append(tryIt,link('Skill instructions ↗',popular.source),link('Install counts ↗',popular.board));
      const note=popular.rank?'Rank '+popular.rank+' on '+popular.asOf+'. ':'';
      if(item.evidence==='One run'){const compare=el('button','See the shipping trial');compare.addEventListener('click',()=>{pick('open-tips').click();pick('prompt-scores').closest('details').open=true;pick('prompt-scores').scrollIntoView({block:'center'})});links.prepend(compare)}
      details.append(el('h4','Example request'),demo,links,el('small',note+'By '+popular.author+'. Review the instructions and access before installing.'));
      d.append(details);
      return d;
    }
    const fields=el('dl',null,'catalog-facts'); const unknown=[];
    for(const [name,value] of [
      ['Edition',item.edition],['Review date',item.date],['Availability',item.availability],
      ['Dependencies',item.dependencies],['Conflicts or limits',item.conflicts],
      ['Permission',item.permission],['Data destination',item.destination],['Cost',item.cost],
      ['Repository',item.repo],['Stars recorded',item.starsAt],['Version or pin',item.pin]
    ]){if(value==null||value==='Unknown'||value==='')unknown.push(name);else{const fact=el('div');fact.append(el('dt',name),el('dd',value));fields.append(fact);}}
    details.append(fields);if(unknown.length)details.append(el('p','Not reported: '+unknown.join(' · '),'fine'));
    const links=el('div',null,'labLinks');
    const jump=destination[item.id];
    if(jump){
      const a=link(jump==='design'?'Try in Frontend →':'Open report →','#'+jump,false);
      if(jump==='design')a.addEventListener('click',()=>{
        const option=item.id==='native'?'impeccable':item.id;
        document.querySelector('#design .live-switch button')?.click();
        document.querySelector('#design [data-compare="'+option+'"]')?.click();
      });
      links.append(a);
    }
    const src=item.source.replace('https://level-up-lab-red.vercel.app/','');
    links.append(link('Source ↗',src));
    details.append(links);
    d.append(details);
    return d;
  }
