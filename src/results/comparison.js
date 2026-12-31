function individualResourceText(receipt) {
  const known = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  return resourceText({ms:known(receipt?.ms),tokens:known(receipt?.tokens)});
}

function pairNote([a, b]) {
  if (a.partial || b.partial) return '* Interrupted after saving. This preview is excluded from the verdict.';
  const marks = a.score + '/30 vs ' + b.score + '/30';
  if (a.rank === b.rank) return marks + ' · Two attempts with the same instructions';
  if (a.rank !== 'default' && b.rank !== 'default') return marks + ' · Two guides, no baseline selected';
  const [guide, base] = a.rank === 'default' ? [b, a] : [a, b];
  if (guide.num !== base.num) return marks + ' · Different rounds · no matched verdict';
  return marks + ' · ' + quality(guide, base);
}

function showMisses(slot, row) {
  const block = slot.querySelector('.run-misses');
  block.hidden = !row.failed.length;
  block.open = false;
  block.querySelector('summary').textContent = row.failed.length + (row.failed.length === 1 ? ' failed check' : ' failed checks');
  block.querySelector('ul').replaceChildren(...row.failed.map(label => {
    const item = document.createElement('li');
    item.textContent = label;
    return item;
  }));
}

function setupComparison(section) {
  const menus = [...section.querySelectorAll('select')];
  const note = document.getElementById('pair-note');

  function draw() {
    const rows = menus.map(menu => data[menu.value]);
    rows.forEach((row, index) => {
      const slot = menus[index].closest('article');
      slot.querySelector('.points').textContent = row.score + '/30' + (row.partial ? '*' : '');
      showMisses(slot, row);
      slot.querySelector('.reason').textContent = individualResourceText(usage[menus[index].value]);
    });
    note.textContent = pairNote(rows);
  }

  function choose(rank, round = 1, archived = null) {
    menus[0].value = recordedEntries('default', round)[0][0];
    menus[1].value = archived || recordedEntries(rank, round)[0][0];
    menus[1].dispatchEvent(new Event('change', {bubbles: true}));
    location.hash = 'results';
    requestAnimationFrame(() => {
      window.scrollTo({top:0,behavior:'instant'});
      const rect = menus[1].getBoundingClientRect();
      const visible = rect.bottom <= innerHeight && rect.top >= document.querySelector('body > header').offsetHeight;
      (visible ? menus[1] : note).focus({preventScroll: true});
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
    const archived = event.target.closest('[data-archive]')?.dataset.archive;
    if (archived && data[archived]?.partial) {
      choose(data[archived].rank, 1, archived);
      return;
    }
    const rank = event.target.closest('[data-trial]')?.dataset.trial;
    if (rank) choose(rank);
  });
  draw();
  return choose;
}
