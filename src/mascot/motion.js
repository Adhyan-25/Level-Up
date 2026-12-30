  engine.behavior('navbar', (actor, [track]) => {
    actor.node.style.position='fixed';
    actor.pinned=true;
    actor.cv.style.pointerEvents='none';
    actor.node.classList.add('ghost');
    const nav=track.closest('nav'),bar=nav.closest('header');
    const hero=document.querySelector('#home > .intro');
    const playground=homePlayground(hero,actor);
    const labels=[...nav.querySelectorAll(':scope > :is(a,button)')];
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    const pick=items=>items[Math.floor(Math.random()*items.length)];
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const pad=5, hw=actor.w/2, height=actor.h;
    const narrow=()=>document.documentElement.clientWidth<=480;
    const visible=el=>el && el.getClientRects().length && !el.hidden;
    const textRects=el=>{
      const range=document.createRange();range.selectNodeContents(el);
      return [...range.getClientRects()];
    };
    function geometry(){
      const lane=track.getBoundingClientRect(),head=bar.getBoundingClientRect();
      const width=document.documentElement.clientWidth, bottom=innerHeight;
      const bounds={left:hw+2,right:width-hw-2,top:height+2,bottom:bottom-2};
      const blocked=[];
      // Work in feet coordinates. A full actor may not touch an expanded content box.
      function block(rect){
        if(rect.width>0 && rect.height>0)
          blocked.push({left:rect.left-hw-pad,right:rect.right+hw+pad,
            top:rect.top-pad,bottom:rect.bottom+height+pad});
      }
      labels.forEach(el=>textRects(el).forEach(block));
      bar.querySelectorAll('.brand,.repo-star').forEach(el=>{if(visible(el))block(el.getBoundingClientRect())});
      const home=visible(hero)?hero.getBoundingClientRect():null;
      // Launch straight from the current letter or step when Home moves.
      const heroActive=home && home.bottom>Math.max(head.bottom+height+8,bottom*.29)
        && scrollY<2;
      if(home && home.bottom>head.bottom){
        // Full art, every button and each actual text line remain unobstructed.
        const blockHero=rect=>{
          const top=Math.max(head.bottom,rect.top);
          if(rect.bottom>top)block({left:rect.left,right:rect.right,top,bottom:rect.bottom,width:rect.width,height:rect.bottom-top});
        };
        // Collapse glyph rectangles into one obstacle per rendered line.
        for(const el of hero.querySelectorAll('.pitch h1,.pitch p')){
          const lines=new Map();
          for(const r of textRects(el)){
            const key=Math.round(r.top),line=lines.get(key);
            if(line){
              line.left=Math.min(line.left,r.left);line.right=Math.max(line.right,r.right);
              line.width=line.right-line.left;
            }else lines.set(key,r.toJSON());
          }
          lines.forEach(blockHero);
        }
        hero.querySelectorAll('.pitch a,.pitch button,.lab-art,.next-stop').forEach(el=>{
          if(visible(el))blockHero(el.getBoundingClientRect());
        });
      }
      function clear(point){
        return point.x>=bounds.left && point.x<=bounds.right && point.y>=bounds.top && point.y<=bounds.bottom &&
          !blocked.some(r=>point.x>r.left&&point.x<r.right&&point.y>r.top&&point.y<r.bottom);
      }
      // A continuous line-of-sight test (not discrete hit samples) keeps paths off text.
      function segment(a,b){
        if(!clear(a)||!clear(b))return false;
        return !blocked.some(r=>{
          let enter=0,exit=1;
          for(const [p,q,lo,hi] of [[a.x,b.x,r.left,r.right],[a.y,b.y,r.top,r.bottom]]){
            const d=q-p;
            if(!d){if(p<=lo||p>=hi)return false;continue}
            const t1=(lo-p)/d,t2=(hi-p)/d;
            enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
            if(enter>=exit)return false;
          }
          return true;
        });
      }
      const corners=blocked.flatMap(r=>[
        {x:r.left-1,y:r.top-1},{x:r.right+1,y:r.top-1},
        {x:r.left-1,y:r.bottom+1},{x:r.right+1,y:r.bottom+1}
      ]).filter(clear);
      const navSpots=[];
      const labelTops=labels.flatMap(textRects).map(r=>r.top);
      const navTop=Math.min(lane.top+3,...labelTops.map(t=>t-pad-1));
      const y=clamp(navTop,bounds.top,bounds.bottom);
      for(let i=0;i<7;i++){
        const point={x:clamp(lane.left+hw+i*Math.max(0,lane.width-2*hw)/6,bounds.left,bounds.right),y};
        if(clear(point))navSpots.push(point);
      }
      if(!navSpots.length){
        for(const point of [{x:bounds.left,y},{x:bounds.right,y},{x:bounds.right,y:clamp(head.bottom-2,bounds.top,bounds.bottom)}])
          if(clear(point))navSpots.push(point);
      }
      const heroSpots=[];
      if(heroActive){
        const top=Math.max(bounds.top,head.bottom+height+4,home.top+height+3);
        const end=Math.min(bounds.bottom,home.bottom-4);
        const xs=Array.from({length:10},(_,i)=>bounds.left+(bounds.right-bounds.left)*i/9);
        const ys=Array.from({length:8},(_,i)=>top+(end-top)*i/7);
        if(end>=top)
          for(const x of xs)for(const y of ys){
            const point={x,y};if(clear(point))heroSpots.push(point);
          }
      }
      return {clear,segment,corners,mode:heroSpots.length?'hero':'nav',spots:heroSpots.length?heroSpots:navSpots,
        bounds,lane};
    }

    // The obstacle-corner visibility graph is deliberately small; compute only
    // when choosing/replanning a destination, never on every animation frame.
    function routeTo(from,to,g){
      if(g.segment(from,to))return [to];
      const nodes=[from,to,...g.corners],cost=nodes.map(()=>Infinity),prev=[],done=new Set;
      cost[0]=0;
      for(let i=0;i<nodes.length;i++){
        let at=-1;
        for(let j=0;j<nodes.length;j++)if(!done.has(j)&&cost[j]<(at<0?Infinity:cost[at]))at=j;
        if(at<0)break;
        if(at===1){const result=[];for(let j=1;j!==0;j=prev[j])result.unshift(nodes[j]);return result}
        done.add(at);
        for(let j=1;j<nodes.length;j++)if(!done.has(j)&&g.segment(nodes[at],nodes[j])){
          const next=cost[at]+distance(nodes[at],nodes[j]);
          if(next<cost[j]){cost[j]=next;prev[j]=at}
        }
      }
      return null;
    }

    let g,mode='',position=null,path=[],wait=0,speed=0,maxSpeed=90,face=1,opacity=1,handoff=false;
    let hop=0,hopLength=.4,hopHeight=10,untilHop=random(2,6),cooldown=0,startled=0;
    let idle='idle',pointer=null,wasInside=false,geometryTime=0,lastScroll=-1,lastW=-1,lastH=-1,hash='';
    const setHop=(length,lift)=>{hop=hopLength=length;hopHeight=lift};
    let flight=null;
    function jumpToLane(destination){
      // Start from the rendered feet, including any interrupted hop or jump.
      const from={x:actor.x,y:actor.y};
      const to=destination||g.spots.reduce((a,b)=>distance(a,from)<distance(b,from)?a:b);
      const length=distance(from,to);
      const bend=from.x<innerWidth/2?1:-1;
      flight={from,to,time:0,duration:clamp(.23+length/2400,.24,.53),
        x:clamp((from.x+to.x)/2+bend*Math.min(110,length*.5),g.bounds.left,g.bounds.right),
        y:Math.min(from.y,to.y)-Math.min(78,length*.45)};
      path=[];hop=speed=0;untilHop=8;handoff=true;
    }
    function nearestRoute(){
      if(!position||!g.clear(position))return null;
      const candidates=[...g.spots].sort((a,b)=>distance(a,position)-distance(b,position));
      for(const target of candidates.slice(0,mode==='nav'?candidates.length:10)){
        const route=routeTo(position,target,g);
        if(route)return route;
      }
      return null;
    }
    function relocateToMode(jump){
      const route=nearestRoute();
      handoff=Boolean(jump&&route);
      if(!route){opacity=0;return}
      path=route;maxSpeed=handoff?720:250;wait=0;
      if(handoff){
        if(!hop)setHop(.48,16);
        untilHop=8;
      }
    }
    function choose(away){
      if(!g.spots.length){path=[];return}
      let candidates=g.spots.filter(p=>distance(p,position)>34);
      if(away){
        const escapes=candidates.filter(p=>distance(p,away)>distance(position,away)+35);
        if(escapes.length)candidates=escapes;
      }
      if(!candidates.length){path=[];wait=random(1,3);return}
      // A varied short-list rather than a repeated end-to-end patrol.
      if(!away&&mode==='hero'&&Math.random()<.6){
        const nearby=candidates.filter(p=>distance(p,position)<250);
        if(nearby.length)candidates=nearby;
      }
      for(let i=0;i<Math.min(candidates.length,10);i++){
        const target=pick(candidates);
        const route=g.clear(position)?routeTo(position,target,g):null;
        if(route){path=route;wait=0;maxSpeed=away?random(180,240):mode==='hero'?random(74,125):random(55,92);return}
        candidates=candidates.filter(p=>p!==target);
        if(!candidates.length)break;
      }
      // On a very tight mobile layout there may be no physical corridor.
      // Jump to another open area when walking is blocked.
      if(mode==='hero'&&candidates.length){jumpToLane(pick(candidates));return}
      path=[];wait=random(1.5,3);
    }
    function poke(px,py){
      if(cooldown>0||!position||!g)return;
      cooldown=random(1.3,2.1);startled=.42;untilHop=random(3.5,8);
      if(!flight&&(!handoff||!hop))setHop(.44,16);
      if(!handoff)choose({x:px??position.x,y:py??position.y});
    }
    function hit(px,py){
      if(!position||opacity<.8||!actor.node.isConnected||getComputedStyle(actor.node).visibility==='hidden')return false;
      const r=actor.cv.getBoundingClientRect();
      return px>=r.left-6&&px<=r.right+6&&py>=r.top-7&&py<=r.bottom+7;
    }
    function pointerMove(e){
      if(tap?.pointerId===e.pointerId&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>=12){
        tap=null;pulseStart=release=-Infinity;
      }
      if(e.pointerType==='touch'||e.buttons)return;
      pointer={x:e.clientX,y:e.clientY};
      const inside=hit(pointer.x,pointer.y);
      if(mode!=='hero'&&inside&&!wasInside)poke(pointer.x,pointer.y);
      wasInside=inside;
    }
    let pulseStart=-Infinity, tap=null, release=-Infinity, ignoreClick=false;
    function pointerDown(e){
      ignoreClick=false;
      tap=null;
      if(e.button!==0 || !hit(e.clientX,e.clientY))return;
      pulseStart=performance.now();
      release=-Infinity;
      tap=e;
      ignoreClick=true;
    }
    function pointerEnd(e){
      if(!tap || tap.pointerId!==e.pointerId)return;
      const start=tap;
      tap=null;
      if(e.type==='pointerup' && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<12){
        release=performance.now();
        if(start.pointerType==='touch'&&start.isPrimary)navigator.vibrate?.(20);
        if(!playground.visiting)poke(e.clientX,e.clientY);
      }else pulseStart=release=-Infinity;
    }
    function consumeClick(e){
      if(ignoreClick&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
      ignoreClick=false;
    }
    document.addEventListener('click',consumeClick,true);
    function pointerLeave(){pointer=null;wasInside=false}
    function blur(){tap=null;ignoreClick=false;pulseStart=release=-Infinity}
    window.addEventListener('blur',blur);
    const passive={passive:true,capture:true};
    document.addEventListener('pointermove',pointerMove,passive);
    document.addEventListener('pointerdown',pointerDown,passive);
    document.addEventListener('pointerup',pointerEnd,passive);
    document.addEventListener('pointercancel',pointerEnd,passive);
    document.addEventListener('pointerleave',pointerLeave,{passive:true});
    function advance(dt,held){
      const hiddenRelocation=!flight&&(!g.clear(position)||opacity===0);
      if(hiddenRelocation){
        // Never flash over content during resize or a fast scroll.
        position=g.spots.reduce((a,b)=>distance(a,position)<distance(b,position)?a:b);
        path=[];opacity=.001;wait=.7;speed=0;handoff=false;
      }
      if(!hiddenRelocation)opacity=Math.min(1,opacity+dt*5);
      actor.node.style.opacity=hiddenRelocation?'0':String(opacity);
      cooldown=Math.max(0,cooldown-dt);startled=Math.max(0,startled-dt);
      if(pointer){
        const inside=hit(pointer.x,pointer.y);
        if(mode!=='hero'&&inside&&!wasInside)poke(pointer.x,pointer.y);
        wasInside=inside;
      }
      if(flight){
        const {from,to,x,y,duration}=flight;
        // A delayed frame must not skip the takeoff or the entire arc.
        flight.time+=Math.min(dt,1/30);
        const progress=Math.min(1,flight.time/duration);
        const t=progress*progress*(3-2*progress),u=1-t;
        position={x:u*u*from.x+2*u*t*x+t*t*to.x,
          y:Math.max(g.bounds.top,u*u*from.y+2*u*t*y+t*t*to.y)};
        face=u*(x-from.x)+t*(to.x-x)>0?1:-1;
        if(progress===1){flight=null;handoff=false;wait=mode==='hero'?random(.5,1.6):2.5;idle='idle'}
      }else if(held){
        speed=0;
      }else if(path.length){
        const next=path[0],d=distance(position,next);
        const acceleration=handoff?2000:280;
        speed=Math.min(maxSpeed,speed+dt*acceleration,Math.max(30,Math.sqrt(d*(handoff?4000:430))));
        const step=Math.min(d,speed*dt);
        if(d){
          if(Math.abs(next.x-position.x)>2)face=next.x>position.x?1:-1;
          position={x:position.x+(next.x-position.x)*step/d,y:position.y+(next.y-position.y)*step/d};
        }
        if(d<=step+.01){
          path.shift();
          if(!path.length){handoff=false;wait=mode==='hero'?random(.9,3.9):random(2.5,6.5);idle=pick(['idle','look','sniff']);speed=0}
        }
      }else{
        wait-=dt;
        if(wait<=0)choose();
      }
    }
    return {
      awake:()=>true,
      poke(e){poke(e?.clientX,e?.clientY)},
      destroy(){
        playground.destroy();
        window.removeEventListener('blur',blur);
        document.removeEventListener('click',consumeClick,true);
        document.removeEventListener('pointermove',pointerMove,passive);
        document.removeEventListener('pointerdown',pointerDown,passive);
        document.removeEventListener('pointerup',pointerEnd,passive);
        document.removeEventListener('pointercancel',pointerEnd,passive);
        document.removeEventListener('pointerleave',pointerLeave);
      },
      tick(dt){
        geometryTime-=dt;
        const changed=lastScroll!==scrollY||lastW!==innerWidth||lastH!==innerHeight||hash!==location.hash;
        if(!g||changed||geometryTime<=0){
          // A nearly finished route can leave the actor idle at the old lane's
          // endpoint. Pick a destination in the resized lane even mid-stride.
          if(lastW!==innerWidth && position && mode==='nav' && !handoff){
            path=[];speed=0;wait=.3;
          }
          const next=geometry(),hasSpots=next.spots.length>0;
          const needsNav=position&&hasSpots&&next.mode==='nav'&&position.y>bar.getBoundingClientRect().bottom&&!handoff;
          const relocate=hasSpots&&mode!==next.mode,launch=(mode==='hero'&&next.mode==='nav')||needsNav;
          g=next;geometryTime=.2;
          if(hasSpots)mode=g.mode;
          lastScroll=scrollY;lastW=innerWidth;lastH=innerHeight;hash=location.hash;
          if(!position&&g.spots.length){position=pick(g.spots);wait=random(.6,2.3)}
          else if(position && hasSpots && (flight || (narrow()&&!playground.visiting) || launch) &&
            (relocate || needsNav || !g.clear(flight?.to ?? position))){
            jumpToLane();
          }else if(position&&(relocate||needsNav||path.length&&!g.segment(position,path[0]))){
            path=[];
            if(g.spots.length&&(relocate||needsNav||handoff)){
              relocateToMode(launch||(!relocate&&handoff));
            }else choose();
          }
        }
        if(!position||!g.spots.length){playground.tick(false);actor.node.style.opacity='0';return}
        const now=performance.now();
        const held=tap&&now-pulseStart<1800;
        const visiting=playground.visiting;
        const play=playground.tick(mode==='hero'&&scrollY<2,held);
        if(visiting&&!play&&mode==='hero')jumpToLane(pick(g.spots));
        if(play){
          position={x:play.x,y:play.y};
          face=play.face;opacity=1;flight=null;handoff=false;path=[];hop=0;
          actor.node.style.opacity='1';
        }else{
          advance(dt,held);
        }
        untilHop-=dt;
        if(!play&&untilHop<=0&&!handoff){
          if(Math.random()<.65)setHop(random(.32,.49),random(7,13));
          untilHop=random(3,8);
        }
        hop=Math.max(0,hop-dt);
        const lift=hop?hopHeight*Math.sin(Math.PI*(1-hop/hopLength)):0;
        const lifted={x:position.x,y:position.y-lift};
        actor.x=position.x;actor.y=g.clear(lifted)?lifted.y:position.y;actor.face=face;
        // A short press pulse, independent of the longer hop cooldown.
        const elapsed=now-pulseStart,back=now-release;
        const pulse=held?Math.min(1,elapsed/55):
          back<330?Math.cos(back*.027)*Math.exp(-back/110):
          elapsed<280?Math.sin(elapsed*Math.PI/280):0;
        if(play&&back<310)actor.y-=Math.sin(Math.PI*back/310)*10;
        actor.sx=1+(play ? .28 : .21)*pulse;
        actor.sy=Math.min(actor.sx,(actor.y-.5)/height);
        if(pulse>0){
          const edge=hw*actor.sx+.5;
          const lane=mode==='nav'&&!handoff ? g.lane : {left:0,right:innerWidth};
          actor.x=clamp(actor.x,lane.left+edge,lane.right-edge);
        }
        actor.rot=0;
        actor.play(held||startled>.25?'eep':(play?.jumping||back<310||handoff||hop)?'hop':play?'idle':path.length?'walk':idle,{fps:path.length?10:5});
      }
    };
  });
