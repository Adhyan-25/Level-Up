(() => {
  const loader=document.getElementById('initial-loader')
  const art=loader.querySelector('.splash-art')
  const title=loader.querySelector('img')
  const target=document.querySelector('header .brand img')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let moving=false,timer,flight
  function finish(){
    clearTimeout(timer)
    flight?.cancel()
    loader.hidden=true
    loader.classList.remove('landing')
    document.removeEventListener('keydown',finish,true)
    window.removeEventListener('resize',resized)
  }
  function resized(){if(moving)finish()}
  function land(){
    if(moving||loader.hidden)return
    if(reduced.matches||!title.animate||!title.complete)return finish()
    moving=true
    const start=title.getBoundingClientRect(),end=target.getBoundingClientRect()
    if(!start.width||!end.width||end.bottom<0)return finish()
    const x=end.left-start.left,y=end.top-start.top,k=end.width/start.width
    loader.classList.add('landing')
    flight=title.animate([
      {transform:'translate(0,0) scale(1)'},
      {transform:'translate('+x+'px,'+y+'px) scale('+k+')'}
    ],{duration:660,easing:'cubic-bezier(.67,0,.16,1)',fill:'both'})
    flight.onfinish=finish
    clearTimeout(timer)
    timer=setTimeout(finish,800)
  }
  document.addEventListener('keydown',finish,true)
  window.addEventListener('resize',resized)
  loader.addEventListener('click',finish,{once:true})
  art.addEventListener('animationend',e=>{if(e.animationName==='level-up-hop')land()})
  timer=setTimeout(land,reduced.matches?300:2170)
})()
