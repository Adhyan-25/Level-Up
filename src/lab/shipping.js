  pick('shippingPrompt').textContent=experiment.prompt;
  function fee({cutoff,threshold,rush},hour,amount,expedited){
    if(expedited && rush!=='shared')return rush==='always'?500:0;
    const early=hour<(cutoff==='exclusive'?14:15);
    const eligible=amount>=(threshold==='strict'?5001:5000);
    return early&&eligible?0:500;
  }
  const hour=pick('shipHour'),amount=pick('shipAmount'),rush=pick('shipRush'),round=pick('shipRound');
  for(let i=0;i<24;i++)hour.add(new Option(String(i).padStart(2,'0')+':00',String(i)));
  hour.value='13';
  function calculate(){
    const box=pick('fees');
    if(!amount.validity.valid){box.textContent='Enter a whole number from 0 to 100,000 cents.';return}
    const recorded=experiment.groups.map(({name,runs})=>[name,runs[Number(round.value)-1].rules]);
    const rows=[['Original rules',experiment.starter],...recorded].map(([label,conf])=>{
      const cost=fee(conf,Number(hour.value),amount.valueAsNumber,rush.checked);
      const row=el('div',null,'labSpread');
      row.append(el('span',label),el('strong',cost?cost+'¢':'Free',cost?'':'free'));
      return row;
    });
    box.replaceChildren(...rows);
  }
  for(const field of [hour,amount,rush,round])field.addEventListener('input',calculate);
  calculate();
  for(const {name,runs} of experiment.groups){
    const tr=el('tr');
    const both=fn=>el('td',runs.map(fn).join(' / '));
    const logs=el('td');
    for(const run of runs)logs.append(link('R'+run.id.slice(-1)+' ↗','evidence/delivery-03/'+run.id+'.json'));
    const title=el('th',name);title.scope='row';
    tr.append(title,both(r=>r.passed+' of 60'),both(r=>r.first?'Yes':'No'),both(r=>(r.elapsedMs/1000).toFixed(2)+' s'),both(r=>numeric(r.tokens)),logs);
    tr.dataset.total=runs.reduce((sum,run)=>sum+run.passed,0)+'/'+(runs.length*60);
    pick('shippingRows').append(tr);
  }
