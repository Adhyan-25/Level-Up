  // Keep the existing actor and move its feet between real, measured perches.
  function homePlayground(hero,actor){
    const title=hero.querySelector('.pitch h1');
    const events=new AbortController();
    const options={signal:events.signal};
    const letters=[];
    const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    for(const node of nodes){
      node.replaceWith(...Array.from(node.data,char=>{
        if(char===' ')return char;
        const glyph=document.createElement('i');
        glyph.textContent=char;
        letters.push(glyph);
        return glyph;
      }));
    }
    title.tabIndex=0;
    title.setAttribute('aria-label',title.textContent);
    title.setAttribute('aria-keyshortcuts','Enter Space');
    title.addEventListener('click',e=>{
      if(letters.includes(e.target))go(e.target);
    },options);
    title.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        go(letters[(letters.indexOf(target)+3)%letters.length]);
      }
    },options);
    let target=null,from,to,start,until,ceiling,pausedAt=0;
    const delay=()=>performance.now()+4500+Math.random()*6500;
    let next=delay();
    function reset(){
      for(const letter of letters)letter.style.left='';
      target=null;pausedAt=0;
    }
    window.addEventListener('resize',reset,options);
    function go(el){
      reset();
      title.classList.add('measuring');
      const rects=letters.map(l=>l.getBoundingClientRect());
      title.classList.remove('measuring');
      ceiling=document.querySelector('header').getBoundingClientRect().bottom+actor.h;
      const top=rects[letters.indexOf(el)].top;
      const row=rects.map((r,i)=>({r,i})).filter(({r})=>Math.abs(r.top-top)<2);
      if(row.length<2)return null;
      const cut=Math.min(row.length-2,row.findIndex(({i})=>letters[i]===el));
      const a=row[cut].r,b=row[cut+1].r;
      const gap=Math.max(0,actor.w+8-(b.left-a.right));
      const limit=title.getBoundingClientRect().right;
      const left=Math.max(0,gap+row.at(-1).r.right-limit);
      if(row[0].r.left-left<2)return null;
      row.forEach(({i},j)=>letters[i].style.left=(j<=cut?-left:gap-left)+'px');
      to={x:(a.right+b.left+gap)/2-left,y:a.top+a.height*.79};
      from={x:actor.x,y:actor.y};
      target=el;
      start=performance.now();
      until=start+1400+Math.random()*650;
    }
    return {
      get visiting(){return !!target},
      tick(enabled,pressed){
        if(!enabled){
          if(target)reset();
          return null;
        }
        let now=performance.now();
        if(!target&&now>=next&&!pressed){
          next=delay();
          go(letters[Math.floor(Math.random()*letters.length)]);
        }
        if(!target)return null;
        if(pressed&&!pausedAt)pausedAt=now;
        if(pausedAt&&!pressed){
          start+=now-pausedAt;until+=now-pausedAt;pausedAt=0;
        }
        if(pressed)now=pausedAt;
        if(now>=until){
          reset();next=delay();
          return null;
        }
        const t=Math.min(1,(now-start)/430),ease=t*t*(3-2*t);
        return {x:from.x+(to.x-from.x)*ease,
          y:Math.max(ceiling,from.y+(to.y-from.y)*ease-Math.sin(Math.PI*t)*40),
          jumping:t<1,face:to.x>=from.x?1:-1};
      },
      destroy(){
        events.abort();
        title.removeAttribute('aria-label');title.removeAttribute('tabindex');title.removeAttribute('aria-keyshortcuts');
        for(const letter of letters)letter.replaceWith(letter.textContent);
        title.normalize();
      }
    };
  }
