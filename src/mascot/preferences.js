  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const host=document.createElement('div'),pal=document.createElement('piix-pal')
  host.id='traveller';host.setAttribute('aria-hidden','true')
  pal.setAttribute('pal','level-up');
  const loader=document.querySelector('#initial-loader')
  const header=document.querySelector('body > header .head')
  function appear(){
    if(motion.matches||!loader.hidden||document.documentElement.hasAttribute('data-still')){host.remove();return}
    if(!host.isConnected){
      header.append(host)
      host.append(pal)
    }
  }
  motion.addEventListener('change',appear)
  new MutationObserver(appear).observe(loader,{attributes:true,attributeFilter:['hidden']})
  new MutationObserver(appear).observe(document.documentElement,{attributes:true,attributeFilter:['data-still']})
  appear()
})();
