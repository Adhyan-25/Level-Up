  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const footer=document.querySelector('body > footer');
  const host=document.createElement('div'),pal=document.createElement('piix-pal')
  host.id='traveller';host.setAttribute('aria-hidden','true')
  pal.setAttribute('pal','level-up');
  const button=document.createElement('button')
  button.id='pet-choice';footer.append(button)
  let off=false
  try{off=localStorage.getItem('hide-pal')==='1'}catch{}
  const loader=document.querySelector('#initial-loader')
  const header=document.querySelector('body > header .head')
  function appear(){
    button.hidden=motion.matches
    button.textContent=off?'Show mascot':'Hide mascot'
    if(off||motion.matches||!loader.hidden){host.remove();return}
    if(!host.isConnected){
      header.querySelector('nav').prepend(host)
      host.append(pal)
    }
  }
  button.onclick=()=>{off=!off;try{localStorage.setItem('hide-pal',off?'1':'0')}catch{}appear()}
  motion.addEventListener('change',appear)
  new MutationObserver(appear).observe(loader,{attributes:true,attributeFilter:['hidden']})
  appear()
})();
