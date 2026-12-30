  const frames=new Set();
  const cache=new Map();
  let big=null;
  function fit(entry){
    const {holder,frame,sheet,mobile}=entry;
    const w=mobile?390:1280,h=mobile?844:720;
    const available=holder.clientWidth;
    if(!available)return;
    const factor=entry===big&&zoom.classList.contains('actual')?1:Math.min(1,available/w);
    frame.style.width=w+'px';frame.style.height=h+'px';
    frame.style.setProperty('transform','scale('+factor+')','important');
    sheet.style.width=w*factor+'px';
    sheet.style.left=Math.max(0,(available-w*factor)/2)+'px';
    holder.style.height=Math.ceil(h*factor)+'px';
  }
  function send(entry,data){
    if(data.position){
      entry.position=data.position;
      entry.progress=null;
    }
    entry.update?.(data);
    // A section has its own exact offset in each design. Only free scrolling
    // should move the other preview by a percentage of the page.
    if(data.position&&entry.update)entry.lastScroll=entry.frame.contentWindow.scrollY;
  }
  // Link the relative reading position. Ignore the scroll event raised by
  // mirroring a sibling so that rounding cannot create a feedback loop.
  function progress(entry){
    const win=entry.frame.contentWindow;
    const max=win.document.documentElement.scrollHeight-win.innerHeight;
    return max>0?Math.min(1,Math.max(0,win.scrollY/max)):0;
  }
  function follow(entry,amount){
    entry.progress=amount;
    if(!entry.update)return;
    const win=entry.frame.contentWindow;
    win.scrollTo({top:amount*Math.max(0,win.document.documentElement.scrollHeight-win.innerHeight),behavior:'instant'});
    entry.lastScroll=win.scrollY;
  }
  function track(entry){
    if(!frames.has(entry)||!entry.group.following.checked||!entry.holder.offsetWidth||
       (entry===big&&!zoom.open))return;
    const y=entry.frame.contentWindow.scrollY;
    if(y===entry.lastScroll)return;
    entry.lastScroll=y;
    const amount=progress(entry);
    entry.progress=amount;
    for(const x of frames)if(x!==entry&&x.group===entry.group)follow(x,amount);
  }
