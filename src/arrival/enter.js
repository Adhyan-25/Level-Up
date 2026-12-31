(() => {
  // The app owns scroll positions. History must not restore a lower Home chapter.
  history.scrollRestoration='manual'
  const onHome=()=>!location.hash||location.hash==='#home'
  function resetHome(){
    if(!onHome())return
    const url=new URL(location.href)
    for(const key of ['lab','demo','a','b','view','at'])url.searchParams.delete(key)
    if(url.href!==location.href)history.replaceState(history.state,'',url)
    window.scrollTo({top:0,behavior:'instant'})
  }
  // Run before the page sections are parsed, preserving first visits to shared links.
  if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
    history.replaceState(history.state,'','#home')
  }
  resetHome()
  window.addEventListener('pageshow',resetHome)
  window.addEventListener('hashchange',resetHome)
  window.addEventListener('popstate',()=>requestAnimationFrame(resetHome))

  const loader=document.getElementById('initial-loader')
  const art=loader.querySelector('.splash-art')
  const title=loader.querySelector('#loader-title')
  const target=document.querySelector('header .brand img')
  const brand=target.closest('.brand')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const play=loader.querySelector('#loader-hop'),skip=loader.querySelector('#loader-skip')
  const climber=art.querySelector('#level-up-climber'),sprite=climber.firstElementChild
  const bounce=document.createElementNS('http://www.w3.org/2000/svg','g')
  climber.insertBefore(bounce,sprite);bounce.append(sprite)
  bounce.style.transformBox='fill-box'
  bounce.style.transformOrigin='center bottom'
  const steps=[...art.querySelectorAll('.step')]
  const stride=340,rest=90,duration=(steps.length-1)*stride+140
  let scene=[]
  function climb(){
    if(reduced.matches||!climber.animate)return
    const points=steps.map(step=>{
      const {e:x,f:y}=step.transform.baseVal.getItem(0).matrix
      return {x,y}
    })
    const path=[]
    function pose(ms,x,y,sx=1,sy=1){
      path.push({offset:ms/duration,transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'})
    }
    steps.forEach((step,i)=>{
      const t=i*stride,{x,y}=points[i],next=points[i+1]
      const turf=step.querySelector('.turf')
      const effect={delay:t,duration:rest,fill:'both'}
      pose(t,x,y)
      if(i){
        pose(t+30,x,y+3,1.17,.8)
        scene.push(turf.animate([{transform:'translateY(0)'},{transform:'translateY(3px)',offset:1/3},{transform:'translateY(0)'}],effect))
        scene.push(step.querySelector('.spray').animate([
          {opacity:0,transform:'none'},
          {opacity:1,transform:'translateY(-4px) scaleX(1.1)',offset:.24},
          {opacity:0,transform:'translateY(-11px) scaleX(1.6)'}
        ],{...effect,duration:170}))
      }
      scene.push(step.querySelector('.footprint').animate([
        {opacity:i?0:1},{opacity:1,offset:.28},{opacity:1,offset:.77},{opacity:next?0:1}
      ],{...effect,delay:t-20,duration:140}))
      pose(t+rest,x,y)
      if(!next)return
      for(let j=1;j<16;j++){
        const u=j/16
        pose(t+rest+u*(stride-rest),x+(next.x-x)*u,y+(next.y-y)*u-112*u*(1-u))
      }
    })
    pose(duration,points.at(-1).x,points.at(-1).y)
    const run=climber.animate(path,{duration,fill:'both'})
    scene.push(run)
    run.onfinish=land
  }
  let moving=false,timer,flight,reaction,replayTrigger
  let touch=null,tapReady=false
  function clearPress(){
    touch=null
    play.classList.remove('is-pressed')
  }
  play.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!e.isPrimary||moving||loader.hidden)return
    tapReady=false
    touch={id:e.pointerId,x:e.clientX,y:e.clientY}
    if(!reduced.matches)play.classList.add('is-pressed')
    play.setPointerCapture(e.pointerId)
  })
  play.addEventListener('pointermove',e=>{
    if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>10){
      tapReady=false
      clearPress()
    }
  })
  play.addEventListener('pointerup',e=>{
    if(touch?.id!==e.pointerId)return
    const rect=play.getBoundingClientRect()
    tapReady=Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<=10&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom
    clearPress()
  })
  for(const type of ['pointercancel','lostpointercapture'])play.addEventListener(type,()=>{
    if(touch){tapReady=false;clearPress()}
  })
  function splashKey(e){
    if(e.key==='Escape'){
      e.preventDefault()
      finish()
    }else if(e.key==='Tab'){
      e.preventDefault()
      const controls=[title,play,skip]
      const index=controls.indexOf(document.activeElement)
      const next=index<0?(e.shiftKey?skip:title):controls[(index+(e.shiftKey?2:1))%3]
      next.focus({preventScroll:true})
    }
  }
  function hop(e){
    e.stopPropagation()
    const touchTap=tapReady&&e.pointerType==='touch'
    tapReady=false
    if(moving||loader.hidden)return
    if(reduced.matches){
      play.querySelector('.loader-play-label').textContent='Hello!';
      return
    }
    reaction?.cancel()
    if(touchTap)navigator.vibrate?.(45)
    reaction=bounce.animate([
      {transform:'translateY(0) scale(1)'},
      {transform:'translateY(-7px) scale(1.38)',offset:.2},
      {transform:'translateY(-13px) scale(1.04)',offset:.42},
      {transform:'translateY(0) scale(.96)',offset:.78},
      {transform:'translateY(0) scale(1)'}
    ],{duration:320,easing:'ease-out'})
  }
  function finish(){
    tapReady=false
    clearPress()
    const restoreFocus=loader.contains(document.activeElement) && replayTrigger
    replayTrigger=null
    clearTimeout(timer)
    flight?.cancel()
    flight=null
    reaction?.cancel();reaction=null
    for(const effect of scene)effect.cancel()
    scene=[]
    moving=false
    resetHome()
    loader.hidden=true
    loader.classList.remove('landing')
    document.removeEventListener('keydown',splashKey,true)
    window.removeEventListener('resize',resized)
    if(restoreFocus)restoreFocus.focus({preventScroll:true})
  }
  function resized(){if(moving)finish()}
  function land(){
    if(moving||loader.hidden)return
    tapReady=false
    clearPress()
    if(reduced.matches||!title.animate||!title.firstElementChild.complete)return finish()
    moving=true
    const start=title.getBoundingClientRect(),end=target.getBoundingClientRect()
    if(!start.width||!end.width||end.bottom<0)return finish()
    const x=end.left-start.left,y=end.top-start.top,k=end.width/start.width
    loader.classList.add('landing')
    flight=title.animate([
      {transform:'translate(0,0) scale(1)'},
      {transform:'translate('+x+'px,'+y+'px) scale('+k+')'}
    ],{duration:450,easing:'cubic-bezier(.67,0,.16,1)',fill:'both'})
    flight.onfinish=finish
    clearTimeout(timer)
    timer=setTimeout(finish,950)
  }
  function start(trigger=null){
    // The hidden state ends prior CSS animations; flush it before replaying.
    if(loader.hidden)void loader.offsetWidth
    loader.hidden=false
    play.querySelector('.loader-play-label').textContent=reduced.matches?'Tap to say hi':'Tap to hop'
    play.setAttribute('aria-label',reduced.matches?'Say hello to the mascot':'Make the mascot hop')
    replayTrigger=trigger
    document.addEventListener('keydown',splashKey,true)
    window.addEventListener('resize',resized)
    timer=setTimeout(land,reduced.matches?300:duration+130)
    climb()
  }
  // Keep mouse presses from selecting or focusing the logo during its flight.
  title.addEventListener('mousedown',event=>event.preventDefault())
  title.addEventListener('dragstart',event=>event.preventDefault())
  title.addEventListener('click',()=>{
    if(!onHome())location.hash='home'
    resetHome()
    land()
  })
  play.addEventListener('click',hop)
  skip.addEventListener('click',finish)
  loader.addEventListener('click',e=>{if(e.target===loader)finish()})
  reduced.addEventListener('change',()=>{if(reduced.matches&&!loader.hidden)finish()})
  brand.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!loader.hidden)return
    start(brand)
    // Let the link finish navigating to #home before moving keyboard focus.
    if(e.detail===0)setTimeout(()=>{
      if(!loader.hidden)skip.focus({preventScroll:true})
    },0)
  })
  start()
})()
