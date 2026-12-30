  const task=by('prompt-task'), chooser=by('technique'), result=by('prompt-output');
  for(const [key,title] of templates)chooser.add(new Option(title,key));
  chooser.value='loop';
  let selectedStack=null;
  function renderPrompt(){
    if(selectedStack){
      by('tip-note').textContent='Proposed '+selectedStack.name+' stack. Combined performance has not been measured.';
      const link=by('tip-reference');link.textContent='See related measured study';link.href=selectedStack.route;link.target='_self';link.onclick=null;
      result.value=[task.value.trim(),selectedStack.guidance].filter(Boolean).join('\n\n');
      by('send-plan').disabled=by('copy-prompt').disabled=!task.value.trim();by('copy-state').textContent='';return;
    }
    const [key,,note,extra,source]=templates[chooser.selectedIndex];
    const measured=studies.rows.find(r=>r.group===study&&r.key===key);
    by('tip-note').textContent=note;
    const link=by('tip-reference');
    const localStudy=source?.startsWith('research/');
    link.textContent=measured?'See our test results':localStudy?'Read the related experiment':'Suggested technique · Read the guide';
    link.href=measured?'#prompt-scores':source||modelGuide;
    link.target=measured||localStudy?'_self':'_blank';
    link.onclick=measured?e=>{e.preventDefault();by('prompt-scores').closest('details').open=true;by('prompt-scores').scrollIntoView({block:'center'})}:null;
    result.value=[task.value.trim(),extra??measured?.prompt].filter(Boolean).join('\n\n');
    by('send-plan').disabled=by('copy-prompt').disabled=!task.value.trim();
    by('copy-state').textContent='';
  }
  task.addEventListener('input',renderPrompt);
  chooser.addEventListener('change',()=>{selectedStack=stacks.find(stack=>chooser.value==='stack-'+stack.name)||null;renderPrompt()});
  by('copy-prompt').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(result.value);by('copy-state').textContent='Copied'}
    catch{result.focus();result.select();by('copy-state').textContent='Select Copy to save this text.'}
  });
  renderPrompt();

  const stacks=[
    {name:'Frontend',parts:['Impeccable or UI UX Pro Max','Acceptance criteria','Review loop'],evidence:'Frontend comparisons measured these skills individually; review-loop timing was tested on shipping, not frontend.',route:'#results',guidance:'Use one reviewed frontend skill (Impeccable or UI UX Pro Max), not both by default. State acceptance criteria, verify layout and keyboard controls at mobile and desktop widths, then run a focused review loop and fix confirmed issues.'},
    {name:'Backend',parts:['TDD guidance','AGENTS.md convention','Acceptance tests'],evidence:'Booking and shipping studies tested TDD or project instructions. Easy tasks tied; combined performance remains untested.',route:'#backend',guidance:'Read project AGENTS.md. Reproduce the failure with a focused test before changing code; implement the smallest correction and independently verify normal, boundary, retry and unauthorized cases. Record actual time, tests and limitations.'},
    {name:'Whole workflow',parts:['Plan first','Role-matched subagents','HANDOFF.md convention','Verification'],evidence:'Individual prompt methods and project instructions have recorded receipts. This combined stack is not a benchmark result.',route:'#workflow',guidance:'Make a short plan with acceptance checks. Delegate genuinely independent work to suitable agents when available, keep changes coordinated, request a targeted independent review where useful, then verify the actual diff and tests. Save a concise HANDOFF.md at a verified checkpoint, without secrets.'}
  ];
  for(const stack of stacks){chooser.add(new Option('Stack: '+stack.name,'stack-'+stack.name));const card=node('article',null,'stack-card');card.append(node('h3',stack.name));const tags=node('div',null,'stack-parts');for(const part of stack.parts)tags.append(node('span',part));card.append(tags,node('p',stack.evidence));const actions=node('div',null,'stack-actions');const use=node('button','Use stack');use.type='button';use.addEventListener('click',()=>{selectedStack=stack;chooser.value='stack-'+stack.name;renderPrompt();by('copy-state').textContent='Stack applied';result.focus();result.scrollIntoView({block:'nearest'});});const see=node('a','Related evidence');see.href=stack.route;actions.append(use,see);card.append(actions);by('stack-list').append(card);}
