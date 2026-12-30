  function logsLink(caption,href){
    const a=node('a',caption);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  by('method-task').textContent=studies.groups[study].prompt;
  by('method-answer').textContent='No extra orders passed. The plain request already solved all 60. Asking for a review loop used 13% fewer tokens across two rounds. Emphasis words, planning and a second reviewer used more.';
  for(const group of [study,skillStudy]){
    const data=studies.groups[group],target=by('prompt-scores'), log=by('method-log');
    const caption=group===study?'Prompt techniques · Two rounds':'Superpowers skills · One round';
    const table=node('table'), head=table.createTHead().insertRow();
    table.createCaption().textContent=caption;
    for(const name of ['Approach','Orders correct','Tokens used','Time taken','Proof']){
      const th=node('th',name);th.scope='col';head.append(th);
    }
    const tbody=table.createTBody();
    const links=node('div',null,'labLinks');
    links.append(logsLink('Test setup',data.url+'protocol.json'),logsLink('All orders',data.url+'cases.json'));
    log.append(node('h3',caption),links);
    if(group===skillStudy)links.append(logsLink('Interrupted TDD attempt',data.url+'tdd-1.json'));
    for(const item of studies.rows.filter(i=>i.group===group)){
      const label=displayNames[item.key];
      const tr=tbody.insertRow(), cell=node('th',label);cell.scope='row';tr.append(cell);
      for(const format of [r=>r.score+'/60',r=>r.tokens.toLocaleString('en-US'),r=>(r.ms/1000).toFixed(1)+'s']){
        tr.insertCell().textContent=item.runs.map(format).join(' · ');
      }
      const evidence=tr.insertCell();evidence.className='prompt-proof';item.runs.forEach((run,i)=>{const a=logsLink('Run '+(i+1),run.href);a.setAttribute('aria-label','Run '+(i+1)+' — '+label+', '+caption);evidence.append(a)});
      const line=node('div',null,'labLinks');
      line.append(node('strong',label));
      item.runs.forEach((run,i)=>line.append(logsLink('Run '+(i+1),run.href)));
      if(item.source)line.append(logsLink('Skill instructions',item.source));
      log.append(line);
      if(item.prompt)log.append(node('p',item.prompt));
    }
    const holder=node('div',null,'labTable');holder.tabIndex=0;holder.setAttribute('role','region');holder.setAttribute('aria-label',caption);
    holder.append(table);target.append(holder);
    if(group===study)target.append(node('p','Each pair shows rounds 1 and 2. All scores come from an independent check. In the first planning run, the agent’s own test command was rejected.','fine'));
    else target.append(node('p','Only one round finished for these three approaches. Neither guide added correct orders. The test-driven development run was interrupted and the second round never started. No ranking is possible.','fine'));
  }
