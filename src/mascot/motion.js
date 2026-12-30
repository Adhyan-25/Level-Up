  engine.behavior('navbar', (actor, [track]) => {
    actor.node.style.position='fixed';
    actor.pinned=true;
    actor.cv.style.pointerEvents='none';
    actor.node.classList.add('ghost');
    const nav=track.closest('nav'),bar=nav.closest('header');
    const hero=document.querySelector('#home > .intro');
    const labels=[...nav.querySelectorAll(':scope > :is(a,button)')];
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    const pick=items=>items[Math.floor(Math.random()*items.length)];
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const pad=5, hw=actor.w/2, height=actor.h;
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
      bar.querySelectorAll('.brand,#quick-tour').forEach(el=>{if(visible(el))block(el.getBoundingClientRect())});
      const home=visible(hero)?hero.getBoundingClientRect():null;
      const heroActive=home && home.bottom>Math.max(head.bottom+height+8,bottom*.29);
      if(home && home.bottom>head.bottom){
        // Full art, every button and each actual text line remain unobstructed.
        hero.querySelectorAll('.pitch h1,.pitch p').forEach(el=>textRects(el).forEach(block));
        hero.querySelectorAll('.pitch a,.pitch button,.lab-art').forEach(el=>{
          if(visible(el))block(el.getBoundingClientRect());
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
        bounds};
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

    let g,mode='',position=null,path=[],wait=0,speed=0,maxSpeed=90,face=1,opacity=1;
    let hop=0,hopLength=.4,hopHeight=10,untilHop=random(2,6),cooldown=0,startled=0;
    let idle='idle',pointer=null,wasInside=false,geometryTime=0,lastScroll=-1,lastW=-1,lastH=-1,hash='';
    const setHop=(length,lift)=>{hop=hopLength=length;hopHeight=lift};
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
      // Fade between safe perches rather than crossing labels or shrinking.
      path=[];wait=random(1.5,3);
    }
    function poke(px,py){
      if(cooldown>0||!position||!g)return;
      cooldown=random(1.3,2.1);startled=.42;untilHop=random(3.5,8);
      setHop(.44,16);
      choose({x:px??position.x,y:py??position.y});
    }
    function hit(px,py){
      if(!position||opacity<.8||!actor.node.isConnected||getComputedStyle(actor.node).visibility==='hidden')return false;
      const r=actor.cv.getBoundingClientRect();
      return px>=r.left-2&&px<=r.right+2&&py>=r.top-2&&py<=r.bottom+2;
    }
    function pointerMove(e){
      if(e.pointerType==='touch'||e.buttons)return;
      pointer={x:e.clientX,y:e.clientY};
      const inside=hit(pointer.x,pointer.y);
      if(inside&&!wasInside)poke(pointer.x,pointer.y);
      wasInside=inside;
    }
    function pointerDown(e){if(hit(e.clientX,e.clientY))poke(e.clientX,e.clientY)}
    function pointerLeave(){pointer=null;wasInside=false}
    const passive={passive:true,capture:true};
    document.addEventListener('pointermove',pointerMove,passive);
    document.addEventListener('pointerdown',pointerDown,passive);
    document.addEventListener('pointerleave',pointerLeave,{passive:true});
    return {
      awake:()=>true,
      poke(e){poke(e?.clientX,e?.clientY)},
      destroy(){
        document.removeEventListener('pointermove',pointerMove,passive);
        document.removeEventListener('pointerdown',pointerDown,passive);
        document.removeEventListener('pointerleave',pointerLeave);
      },
      tick(dt){
        geometryTime-=dt;
        const changed=lastScroll!==scrollY||lastW!==innerWidth||lastH!==innerHeight||hash!==location.hash;
        if(!g||changed||geometryTime<=0){
          const next=geometry(),relocate=mode!==next.mode;
          g=next;geometryTime=.2;mode=g.mode;
          lastScroll=scrollY;lastW=innerWidth;lastH=innerHeight;hash=location.hash;
          if(!position&&g.spots.length){position=pick(g.spots);wait=random(.6,2.3)}
          else if(position&&(relocate||path.length&&!g.segment(position,path[0]))){
            path=[];
            if(relocate&&g.spots.length){
              const target=g.spots.reduce((a,b)=>distance(a,position)<distance(b,position)?a:b);
              const route=g.clear(position)?routeTo(position,target,g):null;
              if(route){path=route;maxSpeed=250;wait=0}
              else opacity=0;
            }else choose();
          }
        }
        if(!position||!g.spots.length){actor.node.style.opacity='0';return}
        if(!g.clear(position)||opacity===0){
          // Never flash over content during resize or a fast scroll.
          position=g.spots.reduce((a,b)=>distance(a,position)<distance(b,position)?a:b);
          path=[];opacity=.001;wait=.7;speed=0;
        }
        opacity=Math.min(1,opacity+dt*5);
        actor.node.style.opacity=String(opacity);
        cooldown=Math.max(0,cooldown-dt);startled=Math.max(0,startled-dt);
        if(pointer){
          const inside=hit(pointer.x,pointer.y);
          if(inside&&!wasInside)poke(pointer.x,pointer.y);
          wasInside=inside;
        }
        if(path.length){
          const next=path[0],d=distance(position,next);
          speed=Math.min(maxSpeed,speed+dt*280,Math.max(30,Math.sqrt(d*430)));
          const step=Math.min(d,speed*dt);
          if(d){
            if(Math.abs(next.x-position.x)>2)face=next.x>position.x?1:-1;
            position={x:position.x+(next.x-position.x)*step/d,y:position.y+(next.y-position.y)*step/d};
          }
          if(d<=step+.01){
            path.shift();
            if(!path.length){wait=mode==='hero'?random(.9,3.9):random(2.5,6.5);idle=pick(['idle','look','sniff']);speed=0}
          }
        }else{
          wait-=dt;
          if(wait<=0)choose();
        }
        untilHop-=dt;
        if(untilHop<=0){
          if(Math.random()<.65)setHop(random(.32,.49),random(7,13));
          untilHop=random(3,8);
        }
        hop=Math.max(0,hop-dt);
        const lift=hop?hopHeight*Math.sin(Math.PI*(1-hop/hopLength)):0;
        const lifted={x:position.x,y:position.y-lift};
        actor.x=position.x;actor.y=g.clear(lifted)?lifted.y:position.y;actor.face=face;
        actor.sx=actor.sy=1;actor.rot=0;
        actor.play(startled>.25?'eep':hop?'hop':path.length?'walk':idle,{fps:path.length?10:5});
      }
    };
  });
