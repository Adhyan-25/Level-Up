  engine.behavior('navbar', (actor, [track]) => {
    actor.node.style.position='fixed';
    let progress=.2,target=.85,wait=0,hop=0,untilHop=1.1,face=1;
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    function choose(){let next=random(.04,.96);if(Math.abs(next-progress)<.22)next=progress>.5?random(.04,.35):random(.65,.96);target=next;wait=0;}
    return {
      awake:()=>true,
      poke(){hop=.55;untilHop=random(2,5);choose()},
      tick(dt){
        const bounds=track.getBoundingClientRect(),run=Math.max(0,bounds.width-actor.w);
        const distance=target-progress;
        if(Math.abs(distance)<.008){progress=target;wait-=dt;if(wait<=0){choose();wait=random(.2,.9)}}
        else {face=distance<0?-1:1;progress+=face*Math.min(Math.abs(distance),dt*Math.max(.17,85/Math.max(run,1)));}
        untilHop-=dt;if(untilHop<=0){hop=.38;untilHop=random(2,6)}
        hop=Math.max(0,hop-dt);const phase=hop/.55;
        const lift=Math.min(8,Math.max(0,bounds.top-actor.h-1));
        actor.x=bounds.left+actor.w/2+Math.min(1,Math.max(0,progress))*run;
        actor.y=bounds.top-lift*4*phase*(1-phase);
        actor.face=face;
        actor.play(hop?'hop':Math.abs(target-progress)<.02?'idle':'walk',{fps:10});
      }
    };
  });
