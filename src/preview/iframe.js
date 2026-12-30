  function remove(entry){
    if(!entry)return;
    clearTimeout(entry.timeout);
    entry.observer.disconnect();frames.delete(entry);entry.holder.remove();
  }
  function mount(parent,group,key,label,mobile,position,large=false){
    if(!Object.hasOwn(pages,key))throw Error('Unknown Buildroom version');
    const holder=el('div','live-canvas');
    const frame=el('iframe');
    frame.setAttribute('sandbox','allow-same-origin');
    frame.referrerPolicy='no-referrer';frame.title=label+' — interactive workshop directory';
    frame.setAttribute('allow','camera '+ "'none'; microphone 'none'; geolocation 'none'");
    const sheet=el('div','live-sheet');
    const entry={group,key,frame,holder,sheet,label,mobile,position,observer:null};
    const waiting=el('span','live-wait','Opening preview…');
    frames.add(entry);
    if(large)big=entry;
    frame.addEventListener('load',()=>{
      if(!frames.has(entry))return;
      const doc=frame.contentDocument;
      if(!doc||doc.URL!=='about:srcdoc'||doc.querySelector('script')||
         !['category','query','clear','count','empty','workshops'].every(id=>doc.getElementById(id)))return;
      entry.update=attachDirectory(doc,data=>receive(entry,data));
      entry.update({state:cache.get(key),position:entry.position});
      if(entry.progress!=null)follow(entry,entry.progress);
      entry.lastScroll=doc.defaultView.scrollY;
      doc.defaultView.addEventListener('scroll',()=>track(entry),{passive:true});
      clearTimeout(entry.timeout);
      waiting.remove();
    });
    frame.srcdoc=pages[key];
    sheet.append(frame);holder.append(sheet,waiting);parent.append(holder);
    entry.observer=new ResizeObserver(()=>fit(entry));
    entry.observer.observe(holder);
    fit(entry);
    entry.timeout=setTimeout(()=>{
      if(!waiting.isConnected)return;
      if(group.arena){waiting.replaceChildren('Preview unavailable. ',btn('Reload','',()=>location.reload()));return}
      waiting.replaceChildren('Preview unavailable. ',btn('Show screenshots','',()=>{if(big)zoom.close();group.show(false)}));
    },5500);
    return entry;
  }
