function pairNote(rows) {
  if (rows.some(row => row.partial)) {
    return '* Interrupted after saving. This preview is excluded from the verdict.';
  }
  const skills = rows.filter(row => row.rank !== 'default');
  if (!skills.length) return 'Two plain prompt attempts';
  if (skills.length === 2) {
    const labels = skills.map(row => row.name + ' · build ' + row.num + ' · ' + formatScore(row) + '/30');
    return labels.join(' vs ') + '.';
  }
  const result = verdict(skills[0].rank);
  return skills[0].name + ' · ' + result.points + ' vs ' + verdict('default').points +
    ' across two builds each · Helped? ' + result.answer;
}

function setupComparison(section) {
  const menus = [...section.querySelectorAll('select')];
  const note = document.getElementById('pair-note');

  function draw() {
    const rows = menus.map(menu => data[menu.value]);
    rows.forEach((row, index) => {
      const slot = menus[index].closest('article');
      slot.querySelector('.points').textContent = formatScore(row) + '/30';
      const receipt = usage[menus[index].value];
      const seconds = Math.round(receipt.ms / 1000);
      slot.querySelector('.reason').textContent =
        seconds + ' s · ' + receipt.tokens.toLocaleString('en-US') + ' tokens';
    });
    note.textContent = pairNote(rows);
  }

  function choose(rank) {
    menus[0].value = 'rundefault-1';
    menus[1].value = readyEntries(rank)[0][0];
    menus[1].dispatchEvent(new Event('change', {bubbles: true}));
    location.hash = 'results';
    requestAnimationFrame(() => {
      window.scrollTo({top:0,behavior:'instant'});
      menus[1].focus({preventScroll: true});
    });
  }

  section.addEventListener('change', event => {
    if (!menus.includes(event.target)) return;
    if (menus[0].value === menus[1].value) {
      const other = menus.find(menu => menu !== event.target);
      other.value = event.target.value === 'rundefault-1' ? 'run23-1' : 'rundefault-1';
    }
    draw();
  });

  section.addEventListener('click', event => {
    const view = event.target.dataset.view;
    if (!view) return;
    for (const button of event.target.parentElement.children) {
      button.setAttribute('aria-pressed', String(button === event.target));
    }
    if (view === 'mobile' || view === 'desktop') {
      section.querySelector('.design-pair').classList.toggle('narrow', view === 'mobile');
    }
  });

  document.addEventListener('click', event => {
    const rank = event.target.closest('[data-trial]')?.dataset.trial;
    if (rank) choose(rank);
  });
  draw();
  return choose;
}
