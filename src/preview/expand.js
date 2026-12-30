  zoom.addEventListener('close',()=>{remove(big);big=null;zoom.classList.remove('actual');toggleSize.textContent='Actual size'});
  function showLarge(entry){
    const other=entry.group.other(entry.key);
    const letter=entry.group.first(entry.key)?'A':'B';
    heading.textContent=letter+' · '+entry.label+' · '+(entry.mobile?'390 × 844':'1280 × 720');
    swap.textContent=letter==='A'?'Show B':'Show A';
    swap.title=other?.label||'';
    swap.setAttribute('aria-label',swap.textContent+' · '+swap.title);
    zoom.classList.toggle('small-view',entry.mobile);
    const expanded=mount(zoom,entry.group,entry.key,entry.label,entry.mobile,entry.position,true);
    if(entry.update)follow(expanded,progress(entry));
  }
  function enlarge(entry){
    if(!entry)return;
    zoom.showModal();
    showLarge(entry);
    dismiss.focus();
  }
