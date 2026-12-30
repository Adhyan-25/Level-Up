;(() => {
  if (!CSS.supports('animation-timeline: view()')) return;
  const nodes=document.querySelectorAll('main .decisions > h2, main .decisions > p, main .decision p, main .coach-start li, main .article > h2, main .inside > p, #home .landing-lead, #home .landing-stats, #home .landing-card');
  nodes.forEach(node => { node.dataset.editorialReveal = ''; });
})();
