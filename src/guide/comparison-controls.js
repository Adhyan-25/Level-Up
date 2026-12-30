  const filters=q('.catalogFilters');
  const extra=node('details',null,'extra-filters');
  extra.append(node('summary','More filters'));
  const choices=node('div');
  for(const id of ['catCategory','catKind','catEvidence'])choices.append(by(id).parentElement);
  extra.append(choices);filters.after(extra);
  const sorts=by('catSort');
  for(const o of sorts.options)if(o.value==='installs')o.textContent='Installs';
  const more=q('.more-tests');
  for(const dock of document.querySelectorAll('.mascot-dock'))more.before(dock);
  by('catSearch').placeholder='Search skills';
  const live=q('#design .live-controls'),pair=q('#design .design-pair');
  if(live){
    const actions=q('#design .tour-links');
    const share=q('#design .live-link');
    if(share)live.append(share);
    pair.after(live);
    live.append(q('#design .reset-pair'));
    if(actions)actions.prepend(q('#design .find-decisions'));
    if(by('design-sharing'))live.after(by('design-sharing'));
  }
