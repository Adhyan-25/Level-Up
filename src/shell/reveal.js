;(() => {
  // Portfolio-inspired exact scroll timeline, restricted to explanatory copy.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches)return;
  const nodes=document.querySelectorAll('main .decisions > h2, main .decisions > p, main .decision p, main .coach-start li, main .article > h2, main .inside > p, #home .landing-lead, #home .landing-stats, #home .landing-card');
  nodes.forEach(node=>{
    node.dataset.editorialReveal='';
    node.addEventListener('focusin',()=>{node.classList.remove('editorial-edge-top','editorial-edge-bottom');});
  });
  if(CSS.supports('animation-timeline: view()')&&CSS.supports('animation-range: entry 0% exit 100%'))return;
  if(!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      const el=entry.target,edge=entry.intersectionRatio<.22;
      const isTop=entry.boundingClientRect.top<0;
      el.classList.toggle('editorial-edge-top',edge&&isTop);
      el.classList.toggle('editorial-edge-bottom',edge&&!isTop);
    });
  },{threshold:[0,.22,.78,1]});
  nodes.forEach(node=>observer.observe(node));
})();

