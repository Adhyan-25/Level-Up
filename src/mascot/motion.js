  engine.behavior('navbar', (actor, [track]) => {
    actor.node.style.position='fixed';
    // Piixpal's canvas lives in a shadow root and is interactive by default.
    actor.cv.style.pointerEvents='none';
    actor.node.classList.add('ghost');
    const nav=track.closest('nav'),bar=nav.closest('header');
    const labels=[...nav.querySelectorAll(':scope > :is(a,button)')];
    const coach=labels.find(el=>el.id==='open-coach' && el.textContent.trim()==='Coach' && !el.childElementCount);
    const oldName=coach?.getAttribute('aria-label');
    let c,rest;
    if(coach){
      c=document.createElement('span');rest=document.createElement('span');
      c.className='pal-coach-c';c.textContent='C';
      rest.className='pal-coach-rest';rest.textContent='oach';
      coach.replaceChildren(c,rest);coach.setAttribute('aria-label','Coach');
    }
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const closeGap=()=>coach?.classList.remove('pal-squeeze');
    const textRect=el=>{
      const range=document.createRange();range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    function geometry(){
      const lane=track.getBoundingClientRect(),head=bar.getBoundingClientRect();
      const rects=labels.map(textRect);
      const y=Math.min(lane.top,...rects.map(r=>r.top-3),head.bottom-1);
      const normal=Math.min(.9,Math.max(.15,(y-head.top-1)/actor.h));
      const left=lane.left,right=lane.right;
      const safeX=x=>clamp(x,left+actor.w*normal/2,right-actor.w*normal/2);
      const spots=[];
      rects.forEach((r,i)=>{
        spots.push({key:i+':above',kind:'above',x:safeX((r.left+r.right)/2),y,sx:normal,sy:normal});
        // The glyph gaps, not button hitboxes, determine side-perches.
        for(const side of [-1,1]){
          const edge=side<0?r.left:r.right;
          const outside=side<0?(rects[i-1]?.right??left):(rects[i+1]?.left??right);
          const room=side*(outside-edge)-5;
          const sx=Math.min(.63,room/actor.w),sy=.65;
          if(sx>=.36){
            const x=edge+side*(3+actor.w*sx/2);
            if(x-actor.w*sx/2>=left && x+actor.w*sx/2<=right)
              spots.push({key:i+':'+side,kind:'side',x,y:Math.min(r.bottom+2,head.bottom-2),sx,sy});
          }
        }
      });
      if(coach){
        const i=labels.indexOf(coach),a=c.getBoundingClientRect(),b=rest.getBoundingClientRect();
        const center=(a.right+b.left)/2;
        if((coach.classList.contains('pal-squeeze') || ((rects[i-1]?.right??left)<a.left-8 && b.right+7<head.right)) && center>left+8 && center<right-8)
          spots.push({key:'coach-gap',kind:'squeeze',x:center,y:Math.min(a.bottom,head.bottom-2),sx:.27,sy:.56});
      }
      return {lane,head,y,normal,left,right,spots,safeX};
    }
    let x,y,scaleX=1,scaleY=1,face=1,layout='',target,phase='travel',wait=0;
    let speed=100,retreat=null,hop=0,untilHop=random(1.3,3.5),startled=0,cooldown=0;
    let pointer=null,wasInside=false;
    const move=(v,to,step)=>v+clamp(to-v,-step,step);
    function choose(g,away){
      const normalSpots=g.spots.filter(s=>s.kind!=='squeeze');
      let options=normalSpots.filter(s=>Math.abs(s.x-x)>25);
      if(away!=null){
        const fleeing=options.filter(s=>(s.x-away)*(x-away||1)>0 && Math.abs(s.x-away)>Math.abs(x-away)+18);
        if(fleeing.length) options=fleeing;
      }else if(Math.random()<.18){
        const squeeze=g.spots.find(s=>s.kind==='squeeze');
        if(squeeze && target?.key!==squeeze.key) options=[squeeze];
      }
      if(!options.length) options=normalSpots.filter(s=>s.key!==target?.key);
      target=(options.length?options:normalSpots)[Math.floor(Math.random()*(options.length||normalSpots.length))];
      speed=away!=null?random(155,210):random(75,125);
      phase='travel';wait=0;retreat=null;
    }
    function poke(px){
      if(cooldown>0) return;
      startled=.46;hop=.46;cooldown=.85;untilHop=random(2,5);
      retreat=typeof px==='number'?px:x;
      if(phase!=='travel') phase='exit';
    }
    function hit(px,py){
      if(!actor.node.isConnected || getComputedStyle(actor.node).visibility==='hidden') return false;
      const r=actor.cv.getBoundingClientRect();
      return px>=r.left-2 && px<=r.right+2 && py>=r.top-2 && py<=r.bottom+2;
    }
    function pointerMove(e){
      if(e.pointerType==='touch') return;
      pointer={x:e.clientX,y:e.clientY};
      const inside=hit(pointer.x,pointer.y);
      if(inside&&!wasInside) poke(pointer.x);
      wasInside=inside;
    }
    function pointerDown(e){
      if(hit(e.clientX,e.clientY)) poke(e.clientX);
    }
    function pointerLeave(){pointer=null;wasInside=false}
    const passive={passive:true,capture:true};
    document.addEventListener('pointermove',pointerMove,passive);
    document.addEventListener('pointerdown',pointerDown,passive);
    document.addEventListener('pointerleave',pointerLeave,{passive:true});
    return {
      awake:()=>true,
      poke(e){poke(e?.clientX)},
      destroy(){
        document.removeEventListener('pointermove',pointerMove,passive);
        document.removeEventListener('pointerdown',pointerDown,passive);
        document.removeEventListener('pointerleave',pointerLeave);
        closeGap();
        if(coach){
          coach.textContent='Coach';
          if(oldName===null)coach.removeAttribute('aria-label');else coach.setAttribute('aria-label',oldName);
        }
      },
      tick(dt){
        const g=geometry(),key=[g.left,g.right,g.y,g.head.bottom].map(Math.round).join(',');
        if(!g.spots.length)return;
        if(key!==layout){
          layout=key;closeGap();y=g.y;
          x=g.safeX(x??random(g.left,g.right));
          scaleX=scaleY=g.normal;choose(g);
        }
        const spot=g.spots.find(s=>s.key===target?.key);
        if(!spot){closeGap();y=g.y;scaleX=scaleY=g.normal;choose(g);return}
        cooldown=Math.max(0,cooldown-dt);
        if(pointer){
          const inside=hit(pointer.x,pointer.y);
          if(inside&&!wasInside)poke(pointer.x);
          wasInside=inside;
        }
        // Take the clear upper lane between visits; only descend into verified gaps.
        if(phase==='travel'){
          if(retreat!=null){choose(g,retreat);return}
          if(Math.abs(x-spot.x)>1)face=spot.x>x?1:-1;
          x=move(x,spot.x,speed*dt);y=g.y;
          scaleX=scaleY=g.normal;
          if(Math.abs(x-spot.x)<.5){
            if(spot.kind==='above'){phase='rest';wait=random(.15,.8)}
            else {
              if(spot.kind==='squeeze')coach.classList.add('pal-squeeze');
              phase='enter';
            }
          }
        }else if(phase==='enter'){
          scaleX=spot.sx;scaleY=spot.sy;
          x=spot.x;y=move(y,spot.y,80*dt);
          if(Math.abs(y-spot.y)<.5){phase='rest';wait=random(.6,1.7)}
        }else if(phase==='rest'){
          wait-=dt;
          if(wait<=0)phase='exit';
        }else if(phase==='exit'){
          y=move(y,g.y,(startled?150:88)*dt);
          if(Math.abs(y-g.y)<.5){closeGap();scaleX=scaleY=g.normal;choose(g,retreat)}
        }
        untilHop-=dt;
        if(untilHop<=0){hop=.36;untilHop=random(2,5)}
        hop=Math.max(0,hop-dt);startled=Math.max(0,startled-dt);
        const liftPhase=clamp(hop/.46,0,1);
        const visibleYScale=scaleY*(hop?.8+.2*Math.abs(1-2*liftPhase):1);
        const lift=Math.min(Math.max(0,y-g.head.top-actor.h*visibleYScale-1),8)*4*liftPhase*(1-liftPhase);
        x=clamp(x,g.left+actor.w*scaleX/2,g.right-actor.w*scaleX/2);
        actor.x=x;actor.y=y-lift;actor.face=face;
        actor.sx=scaleX;actor.sy=visibleYScale;
        actor.play(startled>.3?'eep':hop?'hop':phase==='rest'?'look':phase==='travel'?'walk':'hop',{fps:phase==='rest'?5:10});
      }
    };
  });
