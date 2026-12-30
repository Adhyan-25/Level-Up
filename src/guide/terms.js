;(() => {
  'use strict';
  const main=document.querySelector('main');
  if(!main)return;
  // One short explanation per concept. Match common singular/plural forms.
  const terms=[
    ['tdd','TDD','TDD','Test-driven development means writing a test that fails before changing the code to make it pass.'],
    ['mcp','MCPs?','MCP','Model Context Protocol is a standard way for an AI assistant to connect to tools and information.'],
    ['agents','AGENTS\\.md','AGENTS.md','This is a project file that tells coding agents which rules, commands and checks to follow.'],
    ['handoff','HANDOFF\\.md','HANDOFF.md','This file records what was done, what passed and what the next agent should do when work resumes.'],
    ['token','tokens?','token','A token is a small piece of text the AI reads or writes, and token counts help track usage.'],
    ['latency','latency','latency','Latency is the delay between making a request and receiving a response.'],
    ['baseline','baselines?','baseline','A baseline is the starting result used as the reference for comparing changes.'],
    ['regression','regressions?','regression','A regression is a bug that makes behavior that used to work stop working.'],
    ['api','APIs?','API','An application programming interface lets one program request a service or data from another.'],
    ['acceptance','acceptance criteria|acceptance tests','acceptance checks','These are specific conditions or tests that tell you when the requested work is complete.'],
    ['agent','subagents?','subagent','A subagent is a separate AI worker assigned a focused part of a larger task.'],
    ['cache','cached input','cached input','Cached input is text the AI system has already processed and may be able to reuse.'],
    ['idempotency','idempotency|idempotent','idempotency','Idempotency means repeating the same request does not repeat its effect, such as charging twice.'],
    ['cli','CLI','CLI','A command-line interface lets you run a program by typing commands instead of clicking menus.'],
    ['rag','RAG','RAG','Retrieval-augmented generation lets AI look up relevant information before answering.'],
    ['schema','schemas?','schema','A schema defines the expected shape and types of data.'],
    ['compaction','compaction','compaction','Compaction shortens an AI session’s history while retaining important context for the next steps.'],
    ['webhook','webhooks?','webhook','A webhook sends an automatic notification to another service when an event happens.'],
  ];
  const pattern=new RegExp(terms.map(([,source])=>'\\b('+source+')\\b').join('|'),'gi');
  const views='main > .page:not(#research), #research [data-sheet]';
  const prose='h1,h2,h3,h4,p,li,.stack-parts > span';
  const skip='a,button,label,summary,input,textarea,select,pre,code,kbd,samp,blockquote,table,svg,[role="status"],[aria-live],[aria-hidden="true"],[contenteditable],.sr,.run-log,.run-numbers,.design-metrics,.design-slot,.score-list,.context-term-help,details:not([open])';
  const definitions=new Map();
  let current=null,pinned=false,hideTimer,frame=0;
  function tooltip(term){
    if(definitions.has(term[0]))return definitions.get(term[0]);
    const tip=document.createElement('div');
    tip.className='context-term-tip';tip.id='context-term-'+term[0];
    tip.setAttribute('role','tooltip');tip.textContent=term[3];tip.hidden=true;
    document.body.append(tip);definitions.set(term[0],tip);return tip;
  }
  function hide(){
    clearTimeout(hideTimer);
    if(current){
      current.tip.hidden=true;
      current.button.setAttribute('aria-expanded','false');
    }
    current=null;pinned=false;
  }
  function place(){
    frame=0;
    if(!current)return;
    const {button,tip}=current;
    const r=button.getBoundingClientRect(),w=document.documentElement.clientWidth;
    const header=document.querySelector('body > header')?.getBoundingClientRect();
    const topLimit=Math.max(8,(header?.bottom??0)+6);
    const bottomLimit=window.innerHeight-8;
    if(!button.isConnected||!r.width||r.bottom<topLimit||r.top>bottomLimit){hide();return}
    const t=tip.getBoundingClientRect();
    const left=Math.max(8,Math.min(w-t.width-8,r.left+r.width/2-t.width/2));
    const above=r.top-t.height-7;
    const top=above>=topLimit?above:Math.max(topLimit,Math.min(bottomLimit-t.height,r.bottom+7));
    if(top+t.height>bottomLimit){hide();return}
    tip.style.left=left+'px';tip.style.top=top+'px';
  }
  function show(button,tip){
    clearTimeout(hideTimer);
    if(current?.button===button)return;
    hide();
    if(document.body.classList.contains('tour-running')||document.querySelector('dialog[open],#initial-loader:not([hidden])'))return;
    current={button,tip};tip.hidden=false;button.setAttribute('aria-expanded','true');place();
  }
  function leave(){
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{
      if(current&&!pinned&&document.activeElement!==current.button&&!current.button.matches(':hover')&&!current.tip.matches(':hover'))hide();
    },140);
  }
  function icon(term){
    const tip=tooltip(term),button=document.createElement('button');
    button.type='button';button.className='context-term-help';button.dataset.term=term[0];
    // The visible question mark is CSS; original paragraph/heading text stays byte-for-byte.
    button.setAttribute('aria-label','What is '+term[2]+'?');
    button.setAttribute('aria-describedby',tip.id);
    button.setAttribute('aria-expanded','false');
    button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(button,tip)});
    button.addEventListener('pointerleave',leave);
    button.addEventListener('focus',()=>show(button,tip));
    button.addEventListener('blur',()=>{if(current?.button===button){pinned=false;leave()}});
    button.addEventListener('click',e=>{
      e.stopPropagation();
      if(current?.button===button&&pinned)hide();
      else {show(button,tip);pinned=!!current}
    });
    return button;
  }
  function scan(view){
    const seen=new Set([...view.querySelectorAll('.context-term-help')].map(b=>b.dataset.term));
    const walker=document.createTreeWalker(view,NodeFilter.SHOW_TEXT,{
      acceptNode(node){
        const parent=node.parentElement;
        return parent?.closest(prose)&&!parent.closest(skip)&&node.data.trim()
          ?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
      }
    });
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    for(const text of nodes){
      const original=text.data,matches=[...original.matchAll(pattern)];
      if(!matches.length)continue;
      const fragment=document.createDocumentFragment();
      let start=0;
      for(const match of matches){
        const term=terms[match.slice(1).findIndex(group=>group!==undefined)];
        if(!term||seen.has(term[0]))continue;
        const end=match.index+match[0].length;
        fragment.append(document.createTextNode(original.slice(start,end)),icon(term));
        seen.add(term[0]);start=end;
      }
      if(start){fragment.append(document.createTextNode(original.slice(start)));text.replaceWith(fragment)}
    }
  }
  const allViews=()=>[...document.querySelectorAll(views)];
  allViews().forEach(scan);
  let pending=false;
  function rescan(){
    if(pending)return;
    pending=true;requestAnimationFrame(()=>{
      pending=false;allViews().forEach(scan);
      if(current&&!current.button.isConnected)hide();
    });
  }
  // Only user-facing dynamic text is rescanned; exact evidence, prompts and tables stay intact.
  const observer=new MutationObserver(rescan);
  document.querySelectorAll('#tip-note,#stack-list,#planResult,#catalogList,#method-answer').forEach(el=>observer.observe(el,{childList:true,subtree:true,characterData:true}));
  document.addEventListener('toggle',e=>{
    if(e.target.matches?.('details[open]'))rescan();
    else if(current&&e.target.contains?.(current.button))hide();
  },true);
  document.addEventListener('sheet-change',()=>{hide();rescan()});
  window.addEventListener('hashchange',hide);
  document.addEventListener('pointerdown',e=>{
    if(current&&!current.button.contains(e.target)&&!current.tip.contains(e.target))hide();
  },{capture:true,passive:true});
  document.addEventListener('pointerover',e=>{if(current?.tip.contains(e.target))clearTimeout(hideTimer)});
  document.addEventListener('pointerout',e=>{
    if(current?.tip.contains(e.target)&&!current.tip.contains(e.relatedTarget))leave();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&current){e.preventDefault();e.stopPropagation();hide()}
  },true);
  function schedulePlace(){if(current&&!frame)frame=requestAnimationFrame(place)}
  window.addEventListener('scroll',schedulePlace,{passive:true});
  window.addEventListener('resize',schedulePlace,{passive:true});
})();
