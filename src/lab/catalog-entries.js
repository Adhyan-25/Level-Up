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
  function usageView({results,usage}){
    const panel=el('div',null,'catalog-usage');
    const labels=Object.keys(results);
    const readings=el('div');
    function render(values){
      readings.replaceChildren();
      for(const [key,title,format] of [
        ['ms','Time',ms=>ms/1000+' s'],
        ['tokens','Total tokens',numeric]
      ]){
        if(values.some(v=>v[key]==null))continue;
        const row=el('div',null,'usage-row');
        row.dataset.metric=key;
        const heading=el('div',title,'usage-heading');
        const numbers=el('div',null,'usage-values');
        values.forEach((v,index)=>{
          const cell=el('div');
          cell.append(el('span',labels[index],'usage-label'),el('strong',format(v[key])));
          if(index){
            const delta=v[key]-values[0][key];
            const text=delta===0?'Same':format(Math.abs(delta))+(delta<0?' saved':' extra');
            const badge=el('span',text,'usage-change');
            if(delta)badge.classList.add(delta<0?'saved':'extra');
            (values.length===2?heading:cell).append(badge);
          }
          numbers.append(cell);
        });
        row.append(heading,numbers);
        readings.append(row);
      }
    }
    if(usage.variants){
      const select=el('select');
      select.setAttribute('aria-label','Compare time and tokens with');
      for(const name of Object.keys(usage.variants))select.add(new Option(name,name));
      select.addEventListener('change',()=>render(usage.variants[select.value]));
      readings.setAttribute('aria-live','polite');
      panel.append(select);
      render(usage.variants[select.value]);
    }else render(usage.values);
    panel.append(readings);
    if(usage.model){
      const settings=el('div',null,'usage-settings');
      for(const [title,value] of [['Model',usage.model],['Effort',usage.effort]]){
        const field=el('div');
        field.append(el('span',title),el('strong',value));
        settings.append(field);
      }
      panel.append(settings);
    }
    return panel;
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
    const notes=el('div',null,'study-notes');
    notes.append(el('p',item.role,'catalog-role'),el('p',item.review));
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
    const {usage}=item.comparison;
    proof.append(...scoreView(item.comparison));
    if(usage){
      proof.append(usageView(item.comparison));
      if(usage.model && (usage.variants||usage.values[0].tokens)){
        notes.append(el('p','Time adds up the recorded runs. Total tokens include cached input where reported. Model and effort reflect the recorded settings.'+(usage.scope?' '+usage.scope:''),'fine'));
      }
    }
    proof.append(toggle,notes);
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
    overview.append(evidenceView(item));
    if(!item.comparison)overview.prepend(el('p',item.role,'catalog-role'));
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
      const extra=overview.querySelector('.study-notes')||details;
      extra.append(el('h4','Example request'),demo,el('small',note+'By '+popular.author+'. Review the instructions and access before installing.'));
      details.append(links);
      d.append(details);
      return d;
    }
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
