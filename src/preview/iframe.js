  function remove(entry){
    if(!entry)return;
    clearTimeout(entry.timeout);
    entry.observer.disconnect();frames.delete(entry);entry.holder.remove();
  }
  function mount(parent,group,key,label,mobile,position,large=false){
    const holder=el('div','live-canvas');
    const frame=el('iframe');
    frame.inert=true;
    frame.tabIndex=-1;
    frame.setAttribute('sandbox','allow-same-origin');
    frame.referrerPolicy='no-referrer';frame.title=label+' — interactive workshop directory';
    frame.setAttribute('allow','camera '+ "'none'; microphone 'none'; geolocation 'none'");
    const sheet=el('div','live-sheet');
    const entry={group,key,frame,holder,sheet,label,mobile,position,observer:null};
    const waiting=el('span','live-wait','Opening preview…');
    waiting.setAttribute('role','status');
    function unavailable(){
      if(!frames.has(entry)||!waiting.isConnected)return;
      const fallback=group.arena?retry():btn('Show screenshots','',()=>{
        const controls=group.linked.closest('.live-controls');
        if(big)zoom.close();
        group.show(false);
        controls?.querySelector('.live-switch [aria-pressed="true"]')?.focus();
      });
      waiting.replaceChildren('Preview unavailable for '+label+'. ',fallback);
    }
    frames.add(entry);
    if(large)big=entry;
    frame.addEventListener('load',()=>{
      if(!frames.has(entry))return;
      const doc=frame.contentDocument;
      if(!doc||doc.URL!=='about:srcdoc'||doc.querySelector('script')||
         !['category','query','clear','count','empty','workshops'].every(id=>doc.getElementById(id)))return;
      doc.documentElement.style.userSelect='none';
      entry.update=attachDirectory(doc,data=>receive(entry,data));
      entry.update({state:cache.get(key),position:entry.position});
      if(entry.progress!=null)follow(entry,entry.progress);
      entry.lastScroll=doc.defaultView.scrollY;
      doc.defaultView.addEventListener('scroll',()=>track(entry),{passive:true});
      // Tabbing into a preview brings it back on screen.
      doc.addEventListener('focusin',event=>{
        if(event.target.matches(':focus-visible'))holder.scrollIntoView({block:'nearest'});
      });
      clearTimeout(entry.timeout);
      const restoreFocus=waiting.contains(document.activeElement);
      frame.inert=false;
      frame.removeAttribute('tabindex');
      waiting.remove();
      if(restoreFocus)frame.focus({preventScroll:true});
    });
    const available=Object.hasOwn(pages,key)&&typeof pages[key]==='string'&&pages[key].trim();
    if(available){
      const skeleton=el('span','live-skeleton');
      skeleton.setAttribute('aria-hidden','true');
      waiting.prepend(skeleton);
      frame.srcdoc=pages[key];
    }
    sheet.append(frame);holder.append(sheet,waiting);parent.append(holder);
    entry.observer=new ResizeObserver(()=>fit(entry));
    entry.observer.observe(holder);
    fit(entry);
    if(available)entry.timeout=setTimeout(unavailable,5500);
    else unavailable();
    return entry;
  }
