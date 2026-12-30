;(() => {
  const home = document.getElementById('home');
  if (!home) return;
  const frames = [...home.querySelectorAll('.store-preview')];
  const loader = document.querySelector('#initial-loader');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const optimized = home.querySelector('.lab-with-guidance .store-preview');
  let previewMotion, played = false, inView = false;
  function stopMotion(){ previewMotion?.cancel(); previewMotion=null; }
  function present(){
    if(played || preference.matches || !inView || document.hidden || (loader && !loader.hidden) || !optimized?.parentElement.hasAttribute('data-ready')) return;
    played=true;
    const travel=Math.min(36,Math.max(0,optimized.offsetHeight-optimized.parentElement.clientHeight));
    if(travel && optimized.animate) previewMotion=optimized.animate([{transform:'translateY(0)'},{transform:'translateY(-'+travel+'px)',offset:.52},{transform:'translateY(0)'}],{duration:2800,easing:'ease-in-out'});
  }
  for(const frame of frames){
    const screen=frame.parentElement, status=screen.querySelector('.lab-wait');
    screen.setAttribute('aria-busy','true');
    status?.setAttribute('role','status');
    function settled(ok){
      screen.setAttribute('aria-busy','false');
      if(ok){ screen.setAttribute('data-ready',''); screen.removeAttribute('data-error'); present(); }
      else { screen.setAttribute('data-error',''); screen.removeAttribute('data-ready'); if(status) status.textContent='Preview unavailable — open store'; }
    }
    frame.addEventListener('load',()=>settled(Boolean(frame.naturalWidth)),{once:true});
    frame.addEventListener('error',()=>settled(false),{once:true});
    if(frame.complete) settled(Boolean(frame.naturalWidth));
  }
  if(optimized){
    if('IntersectionObserver' in window) new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);if(inView)present();else stopMotion();},{threshold:.15}).observe(optimized.parentElement);
    else {inView=true;present();}
    preference.addEventListener('change',()=>{if(preference.matches)stopMotion();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMotion();else present();});
    if(loader)new MutationObserver(present).observe(loader,{attributes:true,attributeFilter:['hidden']});
  }
  const tour = home.querySelector('#home-quick-tour');
  const launcher = document.getElementById('quick-tour');
  if (tour && launcher) {
    tour.addEventListener('click', () => launcher.click());
    const sync = () => { tour.textContent = launcher.textContent.trim(); };
    sync();
    new MutationObserver(sync).observe(launcher, { childList: true, characterData: true, subtree: true });
  }
})();
