  // Use the same run records as the detailed tables below the fold.
  const promptRows=studies.rows.filter(row=>row.group===study).map(row=>({
    key:row.key,name:displayNames[row.key],
    tokens:row.runs.reduce((sum,r)=>sum+r.tokens,0)
  }));
  const minimum=Math.min(...promptRows.map(row=>row.tokens));
  const panels={
    tips:{
      caption:['Shipping bug · two rounds','Total tokens'],
      rows:promptRows.map(r=>[r.name,r.tokens.toLocaleString('en-US'),r.tokens===minimum,r.key]),
      action:'Build a prompt',focus:'prompt-task'
    },
    coach:{
      caption:['Browser planner','Correct categories'],
      rows:[['Previous rules','19/28'],['Updated rules','22/28',true]],
      action:'Try the planner',focus:'planTask'
    },
    catalog:{
      caption:['Evidence','Entries'],
      rows:Array.from(by('catEvidence').options).slice(1).map(o=>[
        o.textContent, String(o.dataset.count),false,o.value
      ]),action:'Search the library',focus:'catSearch'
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
    if(active==='tips'&&key){
      chooser.value=key;
      chooser.dispatchEvent(new Event('change'));
    }
    if(active==='catalog'&&key){
      by('catReset').click();
      by('catEvidence').closest('details').open=true;
      by('catEvidence').value=key;
      by('catEvidence').dispatchEvent(new Event('input'));
    }
    const target=by(panel.focus)||q('a',sheet);
    target.focus({preventScroll:true});
    sheet.scrollIntoView({block:'start'});
  }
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
        row.type='button';
        row.addEventListener('click',()=>showTool(active,key));
      }
      board.append(row);
    }
    const action=node('button',panel.action+' ↓','proof-action');
    action.type='button';
    action.addEventListener('click',()=>showTool(active));
    board.append(action);
  }
