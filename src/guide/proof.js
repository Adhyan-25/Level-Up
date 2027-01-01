  const panels={
    catalog:{
      caption:['Evidence','Entries'],
      rows:Array.from(by('catEvidence').options).slice(1).map(o=>[
        o.textContent, String(o.dataset.count),false,o.value
      ]),focus:'catSearch'
    },
    shipping:{
      caption:['Shipping rules','Orders correct'],
      rows:Array.from(by('shippingRows').rows,row=>[
        row.cells[0].textContent,row.dataset.total
      ]),action:'Try an order',focus:'shipHour'
    },
    pdf:{
      caption:['Cached search','Median per batch'],
      rows:[['Direct search','3.22 ms'],['Index','0.12 ms',true]],
      action:'See the study'
    }
  };
  const board=node('div',null,'proof-board');
  intro.firstElementChild.append(board);
  function showTool(active,key){
    const panel=panels[active];
    const sheet=q('[data-sheet="'+active+'"]');
    if(active==='catalog'&&key){
      const query=by('catSearch').value;
      by('catReset').click();
      by('catSearch').value=query;
      by('catEvidence').closest('details').open=true;
      by('catEvidence').value=key;
      by('catEvidence').dispatchEvent(new Event('input'));
    }
    const target=by(panel.focus)||q('a',sheet);
    target.focus({preventScroll:true});
    sheet.scrollIntoView({block:'start'});
  }
  const syncProof=()=>board.querySelectorAll('[data-evidence]').forEach(row=>
    row.setAttribute('aria-pressed',String(by('catEvidence').value===row.dataset.evidence)));
  by('catEvidence').addEventListener('input',syncProof);
  by('catalogList').addEventListener('catalog-view',syncProof);
  by('catReset').addEventListener('click',()=>queueMicrotask(syncProof));
  function paintProof(active){
    board.replaceChildren();
    const panel=panels[active];
    if(!panel)return;
    const label=node('div',null,'proof-label');
    label.append(...panel.caption.map(t=>node('span',t)));
    board.append(label);
    for(const [name,value,mark,key] of panel.rows){
      const row=node(key?'button':'div',null,'proof-row');
      row.append(node('span',name),node('strong',value,mark?'highlight':''));
      if(key){
        row.type='button';row.dataset.evidence=key;
        row.disabled=value==='0';
        row.setAttribute('aria-pressed',String(by('catEvidence').value===key));
        row.addEventListener('click',()=>showTool(active,key));
      }
      board.append(row);
    }
    if(!panel.action)return;
    const action=node('button',panel.action+' ↓','proof-action');
    action.type='button';
    action.addEventListener('click',()=>showTool(active));
    board.append(action);
  }
