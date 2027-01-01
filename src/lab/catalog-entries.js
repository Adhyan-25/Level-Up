  const kindLabel=k=>k==='Workflow'?'Conventions & workflows':k==='MCP operation'?'MCP':k;
  const itemKind=i=>({agents:'Convention',handoff:'Convention',routing:'Agent practice','spec-kit':'Workflow toolkit'}[i.id]||kindLabel(i.kind));
  const pairs=[['catCategory','category'],['catKind','kind'],['catEvidence','evidence']];
  const search=pick('catSearch'),sort=pick('catSort');
  for(const [id,field] of pairs){
    const values=field==='evidence'?Object.keys(catalog.definitions):[...new Set(items.map(item=>item[field]))];
    for(const v of values.sort())pick(id).add(new Option(v==='Unverified'?'Not tested':field==='kind'?kindLabel(v):v,v));
  }
  for(const option of pick('catEvidence').options){
    option.dataset.count=items.filter(item=>item.evidence===option.value).length;
    option.disabled=!!option.value&&option.dataset.count==='0';
  }
  const destination={native:'design',impeccable:'design',uiux:'design',anthropic:'design',taste:'design',apple:'frontend',agents:'workflow',tdd:'backend',coach:'playbook'};
  const evidenceOrder=Object.keys(catalog.definitions);
  function appendReports(links,item){
    for(const report of item.reports||[])links.append(link(report.label+' ↗',report.href));
  }
  function scoreView({metric,results}){
    const heading=el('div',null,'score-heading');
    heading.append(el('span',metric,'eyeline'));
    const scores=el('dl',null,'catalog-scores');
    scores.setAttribute('aria-label',metric);
    const entries=Object.entries(results);
    const columns=entries.map(([label,value])=>{
      const column=el('div');
      column.append(el('dt',label));
      scores.append(column);
      return value.split(', ');
    });
    scores.style.setProperty('--score-rows',columns[0].length+1);
    if(entries.length===3)scores.classList.add('three-scores');
    const multiple=columns[0].length>1;
    const tiers=metric==='Easy, medium, hard'?['Easy','Medium','Hard']:null;
    const round=metric.endsWith('by round')?'Round':'Task';
    // Highlight more checks passed or less time taken, only within a matching pair.
    for(let i=0;i<columns[0].length;i++){
      const values=columns.map(column=>column[i]);
      const measures=values.map(v=>/^(\d+(?:\.\d+)?)(\/\d+| ms| s)$/.exec(v));
      const comparable=entries.length>1&&measures.every(m=>m&&m[2]===measures[0][2]);
      const unit=comparable?measures[0][2]:'';
      const timed=unit.startsWith(' ');
      const points=comparable?measures.map(m=>Number(m[1])):[];
      const best=timed?Math.min(...points):Math.max(...points);
      const tied=comparable&&points.every(p=>p===best);
      if(comparable&&!multiple&&entries.length===2){
        const label=entries[points.indexOf(best)][0].replace(/^With /,'');
        const leader=label[0].toUpperCase()+label.slice(1);
        const gap=Math.abs(points[0]-points[1]);
        const delta=timed?(unit===' ms'?gap.toFixed(2)+' ms less':'≈'+gap+' s less'):'+'+gap;
        heading.append(el('strong',tied?'Same score':leader+' '+delta,'score-outcome'));
      }
      values.forEach((value,j)=>{
        const result=el('dd');
        if(multiple)result.append(el('span',tiers?tiers[i]:round+' '+(i+1)));
        const number=el('strong',value);
        if(comparable&&!tied&&points[j]===best)number.className='score-lead';
        if(value.length>5)number.classList.add('score-long');
        result.append(number);
        scores.children[j].append(result);
      });
    }
    return [heading,scores];
  }
  function evidenceView(item){
    const proof=el('div',null,'catalog-evidence');
    proof.dataset.evidence=item.evidence;
    if(!item.comparison){
      const status=item.evidence==='Unverified'?'Not tested':item.evidence;
      proof.append(el('span',status,'eyeline'),el('p',item.review));
      return proof;
    }
    proof.classList.add('catalog-comparison');
    const toggle=el('button','Full notes','catalog-notes');
    const notes=el('p',item.review);
    notes.id='notes-'+item.id;
    notes.hidden=true;
    toggle.type='button';
    toggle.setAttribute('aria-controls',notes.id);
    toggle.setAttribute('aria-expanded','false');
    toggle.addEventListener('click',()=>{
      notes.hidden=!notes.hidden;
      toggle.setAttribute('aria-expanded',String(!notes.hidden));
      toggle.textContent=notes.hidden?'Full notes':'Hide notes';
    });
    proof.append(...scoreView(item.comparison),el('p',item.comparison.note),toggle,notes);
    return proof;
  }
  function itemView(item,reason){
    const d=el('details'),summary=el('summary');
    d.dataset.entry=item.id;
    const title=el('span');title.append(el('strong',item.name),el('small',reason||itemKind(item)));
    const popular=item.community;
    const count=reason?'':popular?.installs!=null?numeric(popular.installs)+' installs':item.stars==null?'':'★ '+numeric(item.stars);
    summary.append(title,el('span',item.evidence==='Unverified'?'Not tested':item.evidence,'status kind'+evidenceOrder.indexOf(item.evidence)),
      el('span',count,'starCount'));
    d.append(summary);
    const details=el('div',null,'catalogDetails');
    const overview=el('div',null,'catalog-overview');
    const role=el('p',item.role,'catalog-role');
    overview.append(evidenceView(item));
    if(item.comparison)overview.append(role);
    else overview.prepend(role);
    details.append(overview);
    const trial=item.trial;
    if(trial){const view=el('button','Try the new comparison','start-trial');view.dataset.trial=trial;details.append(view)}
    if(popular){
      const demo=el('blockquote',popular.example,'practice');
      const tryIt=el('button','See what Coach uses');
      tryIt.type='button';
      tryIt.addEventListener('click',()=>pick('open-coach').click());
      const links=el('div',null,'labLinks');
      appendReports(links,item);
      links.append(tryIt,link('Skill instructions ↗',popular.source),link('Install counts ↗',popular.board));
      const note=popular.rank?'Rank '+popular.rank+' on '+popular.asOf+'. ':'';
      if(item.id==='popular23'||item.id==='popular25'){const compare=el('button','See the shipping trial');compare.addEventListener('click',()=>{pick('open-tips').click();pick('prompt-scores').closest('details').open=true;pick('prompt-scores').scrollIntoView({block:'center'})});links.prepend(compare)}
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
    appendReports(links,item);
    if(!item.reports?.some(report=>report.href===src))links.append(link('Source ↗',src));
    details.append(links);
    d.append(details);
    return d;
  }
