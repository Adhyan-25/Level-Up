  // Keep the existing actor and move its feet between real, measured perches.
  function homePlayground(hero,actor){
    const title=hero.querySelector('.pitch h1');
    const pitch=title.parentElement;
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
    const stairs=document.createElement('div');
    stairs.className='pixel-stairs';
    title.after(stairs);
    const steps=[0,1,2].map(i=>{
      const step=document.createElement('button');
      step.type='button';
      step.setAttribute('aria-label','Jump to step '+(i+1));
      step.addEventListener('click',()=>go(step),options);
      stairs.append(step);
      return step;
    });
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
    let target=null,from=null,to=null,start=0,next=0,landed=false;
    let rects,ceiling,pausedAt=0;
    let dirty=true,active=false,index=0;
    const resize=new ResizeObserver(()=>{dirty=true});
    resize.observe(title);
    window.addEventListener('resize',()=>{dirty=true},options);
    document.fonts.ready.then(()=>{dirty=true});
    function reset(){
      for(const letter of letters)letter.style.left='';
      for(const step of steps)step.classList.remove('occupied');
    }
    function layout(){
      reset();
      const box=title.getBoundingClientRect();
      const line=parseFloat(getComputedStyle(title).lineHeight);
      title.classList.add('measuring');
      rects=letters.map(l=>l.getBoundingClientRect());
      title.classList.remove('measuring');
      ceiling=document.querySelector('header').getBoundingClientRect().bottom+actor.h;
      const first=rects[0];
      const row=rects.filter(r=>Math.abs(r.top-first.top)<2);
      const room=box.right-row.at(-1).right;
      const width=Math.min(174,Math.max(84,room-34));
      stairs.style.width=width+'px';
      stairs.style.top=(box.top-pitch.getBoundingClientRect().top+line*.84-27)+'px';
      stairs.style.setProperty('--rise',Math.min(19,line*.22,Math.max(0,(box.top+line*.84-28-ceiling)/2))+'px');
      dirty=false;
    }
    function perch(el){
      if(steps.includes(el)){
        const r=el.getBoundingClientRect();
        return {x:r.left+r.width/2,y:r.top+20};
      }
      // Measure the unshifted line, then translate glyphs without reflow or scaling.

      const top=rects[letters.indexOf(el)].top;
      const row=rects.map((r,i)=>({r,i})).filter(({r})=>Math.abs(r.top-top)<2);
      if(row.length<2)return null;
      const cut=Math.min(row.length-2,row.findIndex(({i})=>letters[i]===el));
      const a=row[cut].r,b=row[cut+1].r;
      const gap=Math.max(0,actor.w+8-(b.left-a.right));
      const limit=row[0].i===0?stairs.getBoundingClientRect().left-3:title.getBoundingClientRect().right;
      const left=Math.max(0,gap+row.at(-1).r.right-limit);
      if(row[0].r.left-left<2)return null;
      row.forEach(({i},j)=>letters[i].style.left=(j<=cut?-left:gap-left)+'px');
      return {x:(a.right+b.left+gap)/2-left,y:a.top+a.height*.79};
    }
    function go(el,instant=false){
      if(!active)return;
      reset();
      const point=perch(el);
      target=point?el:steps[1];
      to=point||perch(target);
      from=instant?to:{x:actor.x,y:actor.y};
      start=performance.now()-(instant?400:0);
      landed=false;
      next=start+(steps.includes(target)?3900:1600);
    }
    const tour=[steps[0],steps[1],steps[2],letters[4],letters[2],steps[1],letters[14]];
    return {
      tick(enabled,pressed){
        if(!enabled){
          if(active){reset();active=false;dirty=true;pausedAt=0}
          return null;
        }
        let now=performance.now();
        if(pressed && !pausedAt)pausedAt=now;
        if(pausedAt && !pressed){start+=now-pausedAt;pausedAt=0}
        if(pressed)now=pausedAt;
        if(!active||dirty){
          active=true;layout();go(steps[1],true);index=2;
        }else if(pressed)next=now+2200;
        else if(now>=next)go(tour[index++%tour.length]);
        const t=Math.min(1,(now-start)/380),ease=t*t*(3-2*t);
        if(t===1&&!landed){
          landed=true;
          if(steps.includes(target))target.classList.add('occupied');
        }
        return {x:from.x+(to.x-from.x)*ease,
          y:Math.max(ceiling,
            from.y+(to.y-from.y)*ease-Math.sin(Math.PI*t)*40),
          jumping:!landed,face:to.x>=from.x?1:-1};
      },
      destroy(){
        events.abort();resize.disconnect();stairs.remove();
        title.removeAttribute('aria-label');title.removeAttribute('tabindex');title.removeAttribute('aria-keyshortcuts');
        for(const letter of letters)letter.replaceWith(letter.textContent);
        title.normalize();
      }
    };
  }
