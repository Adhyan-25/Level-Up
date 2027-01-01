(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  const stageName = set => lineup.stages[set.stage];
  const time = offset => {
    const digits = value => String(value).padStart(2, '0');
    return `${digits((18 + Math.floor(offset / 60)) % 24)}:${digits(offset % 60)}`;
  };
  const duration = set => `${time(set.start)}–${time(set.end)}`;
  const storageKey = 'nightshift.plan.v1';
  const ids = new Set(lineup.sets.map(s => s.id));
  const defaults = () => ({want: [], must: [], live: false, stepFree: false});

  // Only known IDs enter the planner, even from a hand-edited URL.
  function normalize(value) {
    const list = a => Array.isArray(a) ? [...new Set(a.filter(id => ids.has(id)))] : [];
    const must = list(value?.must);
    return {
      must, want: list(value?.want).filter(id => !must.includes(id)),
      live: value?.live === true, stepFree: value?.stepFree === true
    };
  }

  let state = defaults();
  let historyStack = [];
  let minute = 0;
  let schedule, selected, route, clashes, cancelled;
  let panelMode = '';
  let toastTimer;
  const panel = $('panel');
  const cards = new Map();

  function announce(text) {
    clearTimeout(toastTimer);
    $('toast').textContent = text;
    toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3200);
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({state, minute, historyStack}));
    } catch { $('saveNote').hidden = false; }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        state = normalize(saved.state);
        if (Number.isInteger(saved.minute) && saved.minute >= 0 && saved.minute <= 420) {
          minute = saved.minute;
        }
        if (Array.isArray(saved.historyStack)) historyStack = saved.historyStack.map(normalize);
      }
    } catch { $('saveNote').hidden = true; }
    loadLink();
  }

  function loadLink() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get('night') !== '1') return;
    const entries = ['want', 'must'].map(key => params.get(key));
    if (entries.some(str => str === null || [...str].some(id => !ids.has(id))) ||
        ['stepFree', 'live'].some(key => !['0', '1'].includes(params.get(key)))) {
      announce('Incomplete plan link. Your saved picks are unchanged.');
      return;
    }
    historyStack.push(state);
    state = normalize({
      want: [...entries[0]], must: [...entries[1]],
      stepFree: params.get('stepFree') === '1', live: params.get('live') === '1'
    });
    // Consume the snapshot once. Subsequent edits must survive a reload.
    history.replaceState(null, '', location.href.split('#')[0]);
    save();
    announce('Shared plan loaded.');
  }

  function link() {
    const params = new URLSearchParams({
      night: 1, want: state.want.join(''), must: state.must.join(''),
      stepFree: Number(state.stepFree), live: Number(state.live)
    });
    return location.href.split('#')[0] + '#' + params;
  }

  function priority(id) {
    return state.must.includes(id) ? 'must' : state.want.includes(id) ? 'want' : '';
  }

  function pick(id, next) {
    const set = schedule.find(s => s.id === id);
    if (!set || (set.cancelled && next === 'must')) return;
    const want = state.want.filter(x => x !== id);
    const must = state.must.filter(x => x !== id);
    if (next === 'want') want.push(id);
    if (next === 'must') must.push(id);
    const action = next === 'want' ? 'marked as want' : next === 'must' ? 'marked as must' : 'removed';
    commit({...state, want, must}, `${set.name} ${action}.`);
  }

  function commit(next, message) {
    historyStack.push(state);
    state = next;
    changed(message);
  }

  function undo() {
    if (!historyStack.length) return;
    state = historyStack.pop();
    changed('Last change undone.');
  }

  function changed(message) {
    save();
    render();
    if (panel.open && panelMode === 'route') {
      const previous = document.activeElement;
      const keyboard = previous.matches(':focus-visible');
      showRoute();
      const same = previous.id && $(previous.id);
      const related = previous.dataset.edit &&
        panel.querySelector(`[data-edit="${previous.dataset.edit}"]`);
      const target = same || related || $('dismiss');
      if (target.disabled) $('dismiss').focus();
      else target.focus({preventScroll: !keyboard});
    }
    announce(message);
  }

  // Full sets are mandatory. Distinguish overlap from a short transfer.
  function conflict(one, two) {
    const [a, b] = one.start <= two.start ? [one, two] : [two, one];
    const gap = b.start - a.end;
    const walk = plan.walk(a, b, state.stepFree);
    if (gap >= walk) return null;
    const reason = gap < 0
      ? `Overlap of ${Math.min(a.end, b.end) - b.start} min · ${time(b.start)}–${time(Math.min(a.end, b.end))}`
      : `${stageName(a)} → ${stageName(b)} needs ${walk} min${state.stepFree ? ' step-free' : ''}. Only ${gap} min available, ${walk - gap} min short.`;
    return {a, b, reason};
  }

  function recalculate() {
    schedule = plan.schedule(state.live);
    selected = schedule.filter(s => priority(s.id));
    cancelled = selected.filter(s => s.cancelled);
    const valid = selected.filter(s => !s.cancelled);
    clashes = valid.flatMap((set, i) => valid.slice(i + 1).map(next => conflict(set, next))).filter(Boolean);
    const best = plan(state);
    route = best && best.map(id => schedule.find(s => s.id === id));
  }

  function initializeGrid() {
    lineup.stages.forEach((name, index) => {
      $('stage').add(new Option(name, index));
      $('stages').insertAdjacentHTML('beforeend',
        `<div class="stage ink${index}">${icon(name.toLowerCase())}<span>${name}</span></div>`);
      $('tracks').insertAdjacentHTML('beforeend', `<div id="lane${index}" class="lane ink${index}"></div>`);
    });
    for (let m = 0; m <= 420; m += 60) {
      const pos = `style="--at:${100 * m / 420}%"`;
      $('hours').insertAdjacentHTML('beforeend', `<span ${pos}>${time(m)}</span>`);
      $('ticks').insertAdjacentHTML('beforeend', `<i ${pos}></i>`);
    }
    lineup.sets.forEach(({id, stage}) => {
      const box = document.createElement('div');
      box.className = 'set';
      box.dataset.id = id;
      box.innerHTML = `<button class="details" data-open="${id}"></button>
        <button class="quick" data-quick="${id}"></button>`;
      $('lane' + stage).append(box);
      cards.set(id, box);
    });
  }

  function drawSet(set) {
    const {id, name, start, end, delay, cancelled: off} = set;
    const box = cards.get(id);
    const [info, quick] = box.children;
    const choice = priority(id);
    const clash = clashes.some(({a, b}) => a.id === id || b.id === id);
    const flag = off ? 'Cancelled' : delay ? '+25 min' : '';
    box.style.setProperty('--start', (start / 420 * 100) + '%');
    box.style.setProperty('--length', ((end - start) / 420 * 100) + '%');
    box.dataset.pick = choice;
    box.classList.toggle('cancelled', off);
    box.classList.toggle('clash', clash);
    const title = name === 'Afterimage' ? 'After<wbr>image' : name;
    info.innerHTML = `<strong>${title}</strong><span class="set-time"><time>${time(start)}</time>–<time>${time(end)}</time></span>
      ${flag ? `<small>${flag}</small>` : ''}${clash ? `<i>${icon('warning')}</i>` : ''}`;
    info.setAttribute('aria-label', [name, stageName(set), duration(set), flag, choice, clash && 'Clash', 'Details'].filter(Boolean).join(', '));
    if (quick.dataset.choice !== choice) {
      quick.innerHTML = icon(choice === 'must' ? 'mustIcon' : 'star');
      quick.dataset.choice = choice;
    }
    quick.hidden = off && !choice;
    const label = choice === 'must' ? `Edit must pick for ${name}` : choice ? `Remove ${name} from wants` : `Want ${name}`;
    quick.setAttribute('aria-label', label);
    quick.title = label;
    quick.setAttribute('aria-pressed', String(Boolean(choice)));
  }

  function matches(set) {
    return ($('stage').value === 'all' || $('stage').value === String(set.stage)) &&
      set.name.toLowerCase().includes($('search').value.trim().toLowerCase());
  }

  function filter() {
    let count = 0;
    schedule.forEach(s => {
      cards.get(s.id).hidden = !matches(s);
      if (matches(s)) count++;
    });
    const stage = $('stage').value;
    const shown = stage === 'all' ? 4 : 1;
    $('sheet').style.setProperty('--lanes', shown);
    $('sheet').classList.toggle('single', shown === 1);
    lineup.stages.forEach((name, i) => {
      const hide = shown === 1 && i !== Number(stage);
      $('lane' + i).hidden = hide;
      $('stages').children[i].hidden = hide;
    });
    $('results').hidden = count === schedule.length;
    $('matches').textContent = count ? `${count} matching set${count === 1 ? '' : 's'}` : 'No matching sets. Try another artist or stage.';
    $('sheet').hidden = count === 0;
    $('playing').hidden = count === 0;
    document.querySelector('.key').hidden = count === 0;
    scrub();
  }

  function scrub() {
    $('sheet').style.setProperty('--progress', (minute * 100 / 420) + '%');
    $('clock').textContent = time(minute);
    $('scrub').value = minute;
    $('scrub').setAttribute('aria-valuetext', time(minute));
    const playing = schedule.filter(s => !s.cancelled && matches(s) && s.start <= minute && minute < s.end);
    const current = playing.map(s =>
      `<button data-open="${s.id}" class="ink${s.stage}" title="${stageName(s)} · ${duration(s)}"><i></i>${s.name}</button>`
    ).join('') || (minute === 420 ? 'End of the night' : 'No sets playing');
    if ($('onNow').innerHTML !== current) $('onNow').innerHTML = current;
    cards.forEach((box, id) => {
      const active = playing.some(s => s.id === id);
      box.classList.toggle('playing', active);
      const marker = box.querySelector('.waveform');
      if (marker && !active) marker.remove();
      if (active && !marker && !box.classList.contains('clash')) {
        box.firstElementChild.insertAdjacentHTML('beforeend', `<i class="waveform">${icon('wave')}</i>`);
      }
    });
  }

  function render() {
    recalculate();
    $('stepFree').checked = state.stepFree;
    $('live').checked = state.live;
    $('undo').disabled = !historyStack.length;
    $('count').textContent = selected.length;
    const notices = [];
    if (state.live) notices.push('Nova Twin cancelled · Luma delayed 25 min to ' + duration(schedule.find(s => s.id === 'K')));
    if (state.stepFree) notices.push('Step-free walks take twice as long.');
    $('updates').hidden = !notices.length;
    $('updates').textContent = notices.join('   /   ');
    const alerts = [];
    if (clashes.length) alerts.push(clashes.length + (clashes.length === 1 ? ' clash' : ' clashes'));
    if (cancelled.length) alerts.push(cancelled.length + ' cancelled');
    $('issues').hidden = !alerts.length;
    $('issues').innerHTML = icon('warning') + (route ? alerts.join(' · ') : 'Resolve musts');
    $('route').classList.toggle('blocked', !route);
    schedule.forEach(drawSet);
    filter();
  }

  function display(mode, title, html) {
    const opening = !panel.open;
    panelMode = mode;
    $('panelTitle').textContent = title;
    $('panelBody').innerHTML = html;
    if (opening) {
      panel.showModal();
      panel.scrollTop = 0;
    }
  }

  function editButton(set, kind, text, style = '') {
    return `<button class="${style}" data-edit="${set.id}" data-kind="${kind}" aria-label="${text} ${set.name}">${kind ? icon(kind === 'want' ? 'star' : 'mustIcon') : ''}${text}</button>`;
  }

  function conflictLine({a, b, reason}) {
    return `<p class="problem"><b>${a.name} → ${b.name}</b><br>${reason}</p>`;
  }

  function detail(id) {
    const set = schedule.find(s => s.id === id);
    const choice = priority(id);
    const issues = set.cancelled ? [] : selected.filter(s => s.id !== id && !s.cancelled)
      .map(other => conflict(other, set)).filter(Boolean);
    const buttons = [];
    if (!set.cancelled) {
      buttons.push(editButton(set, 'want', 'Want', choice === 'want' ? 'chosen' : ''));
      buttons.push(editButton(set, 'must', 'Must', choice === 'must' ? 'chosen' : ''));
    }
    if (choice) buttons.push(editButton(set, '', 'Remove'));
    display('set', set.name, `
      <div class="detail-stage ink${set.stage}">${icon(stageName(set).toLowerCase())}${stageName(set)} · ${duration(set)}</div>
      <p>${set.end - set.start} min · ${set.points} route points</p>
      ${set.cancelled ? '<p class="problem">Cancelled in the live changes. This set cannot be included in a route.</p>' : ''}
      ${set.delay ? '<p class="problem">Delayed 25 min. Times above are updated.</p>' : ''}
      ${issues.length ? '<h3>Clashes with your picks</h3>' + issues.map(conflictLine).join('') : ''}
      <div class="pick-actions">${buttons.join('')}</div>
      ${!set.cancelled ? '<p class="hint">Want lets the route choose. Must locks in the full set.</p>' : ''}
      <h3>Walks from ${stageName(set)}${state.stepFree ? ' · step-free' : ''}</h3>
      <ul class="walks">${lineup.stages.map((name, stage) => stage === set.stage ? '' :
        `<li class="ink${stage}">${icon(name.toLowerCase())}${name} <b>${plan.walk(set, {stage}, state.stepFree)} min</b></li>`).join('')}</ul>
    `);
  }

  function routeSet(set, reason = '') {
    const must = priority(set.id) === 'must';
    const change = must ? editButton(set, 'want', 'Make want') :
      set.cancelled ? '' : editButton(set, 'must', 'Make must');
    return `<li class="route-set ink${set.stage}">
      <div class="route-name"><strong>${set.name}</strong><span>${icon(must ? 'mustIcon' : 'star')}${must ? 'Must' : 'Want'}</span></div>
      <p>${stageName(set)} · ${duration(set)} · ${set.points} pts</p>
      ${reason ? `<div class="reason">${reason}</div>` : ''}
      <div class="route-edit">${change}${editButton(set, '', 'Remove')}</div>
    </li>`;
  }

  function showRoute() {
    let html = '';
    if (!selected.length) {
      html = `<p>Star a set to add a want, or open a set and choose Must to lock it in.</p>
        <p>We’ll find the highest-scoring route that fits every must, with time to walk between stages.</p>
        <button class="primary" data-close>Explore sets</button>`;
    } else if (!route) {
      const musts = selected.filter(s => priority(s.id) === 'must');
      const blockers = clashes.filter(({a, b}) => musts.includes(a) && musts.includes(b));
      html = `<h3 class="danger">These musts can’t fit</h3>
        <p>Make a must a want or remove it to unlock your route.</p>
        <ul>${musts.map(set => {
          const related = blockers.filter(({a, b}) => a === set || b === set);
          return set.cancelled || related.length ?
            routeSet(set, set.cancelled ? 'Cancelled by live changes.' : related.map(conflictLine).join('')) : '';
        }).join('')}</ul>`;
      const other = selected.filter(s => !musts.includes(s) || (!s.cancelled && !blockers.some(({a,b}) => a === s || b === s)));
      if (other.length) html += '<h3>Other picks</h3><ul>' + other.map(s => routeSet(s, s.cancelled ? 'Cancelled' : '')).join('') + '</ul>';
    } else {
      let walking = 0;
      const legs = route.map((set, i) => {
        let before = '';
        if (i) {
          const previous = route[i - 1];
          const minutes = plan.walk(previous, set, state.stepFree);
          walking += minutes;
          const spare = set.start - previous.end - minutes;
          before = `<li class="leg">${icon('walk')}<div><b>${minutes ? `Walk ${minutes} min · ${stageName(previous)} → ${stageName(set)}` : 'Same stage · 0 min walk'}</b><br>
            ${minutes ? time(previous.end) + '–' + time(previous.end + minutes) + ' · ' : ''}${spare ? spare + ' min spare' : 'Arrive at start'}</div></li>`;
        }
        return before + routeSet(set);
      }).join('');
      const missed = selected.filter(s => !route.includes(s));
      const points = route.reduce((n, s) => n + s.points, 0);
      html = `<h3>Best route</h3>
        <p class="stats">${route.length} of ${selected.length} picks · ${points} pts · ${walking} min ${state.stepFree ? 'step-free ' : ''}walking</p>
        <p class="hint">All musts first, then the most points. Shorter walks break ties.</p>
        <ol>${legs}</ol>`;
      if (missed.length) {
        html += '<h3>Why picks didn’t fit</h3><ul>' + missed.map(s => {
          const reasons = route.map(other => conflict(s, other)).filter(Boolean);
          return routeSet(s, s.cancelled ? 'Cancelled by live changes.' : reasons.map(conflictLine).join(''));
        }).join('') + '</ul>';
      }
    }
    if (clashes.length) html += `<details><summary>All clashes (${clashes.length})</summary>${clashes.map(conflictLine).join('')}</details>`;
    html += `<div class="panel-tools"><button id="undoRoute" ${historyStack.length ? '' : 'disabled'}>${icon('undoIcon')}Undo</button>
      <button id="shareRoute">${icon('shareIcon')}Share</button></div>`;
    display('route', 'My route', html);
  }

  function showShare() {
    display('share', 'Share plan', `
      <p>This link includes your wants, musts, step-free setting and live changes.</p>
      <label class="url">Plan link<input id="link" type="text" readonly></label>
      <button id="copyLink" class="primary">${icon('copy')}Copy link</button>
      <p id="copyStatus" role="status"></p>`);
    $('link').value = link();
    $('link').select();
    panel.scrollTop = 0;
  }

  async function copyLink() {
    const input = $('link');
    input.select();
    let copied = false;
    try {
      await navigator.clipboard.writeText(input.value);
      copied = true;
    } catch {
      try { copied = document.execCommand('copy'); } catch {}
    }
    if ($('copyStatus')) $('copyStatus').textContent = copied ? 'Link copied.' : 'Select and copy the link above.';
  }

  $('stepFree').onchange = e => commit({...state, stepFree: e.target.checked}, e.target.checked ? 'Step-free walks enabled.' : 'Standard walking times restored.');
  $('live').onchange = e => commit({...state, live: e.target.checked}, e.target.checked ? 'Live changes applied.' : 'Original lineup restored.');
  $('search').oninput = filter;
  $('stage').onchange = filter;
  $('reset').onclick = () => {
    $('search').value = '';
    $('stage').value = 'all';
    filter();
    $('search').focus();
  };
  $('scrub').oninput = e => {
    minute = Number(e.target.value);
    scrub();
  };
  $('scrub').onchange = save;
  $('scrub').onkeydown = e => {
    const vertical = matchMedia('(max-width: 899px)').matches;
    const delta = {
      ArrowUp: vertical ? -1 : 1, ArrowDown: vertical ? 1 : -1,
      ArrowRight: 1, ArrowLeft: -1, PageDown: 15, PageUp: -15,
      Home: -420, End: 420
    };
    if (!Object.hasOwn(delta, e.key)) return;
    e.preventDefault();
    minute = Math.max(0, Math.min(420, minute + delta[e.key]));
    scrub();
    if (vertical) document.querySelector('.thumb').scrollIntoView({block: 'nearest'});
    save();
  };
  $('share').onclick = showShare;
  $('route').onclick = $('issues').onclick = showRoute;
  $('undo').onclick = undo;
  $('dismiss').onclick = () => panel.close();
  panel.addEventListener('click', e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) panel.close();
  });
  document.addEventListener('click', e => {
    const target = e.target.closest('button');
    if (!target) return;
    const {open, quick, edit, kind, close} = target.dataset;
    if (open) detail(open);
    if (quick) {
      const choice = priority(quick);
      if (choice === 'must') detail(quick);
      else pick(quick, choice ? '' : 'want');
    }
    if (edit) {
      if (panelMode === 'set') panel.close();
      if (priority(edit) !== kind) pick(edit, kind);
    }
    if (close !== undefined) panel.close();
    if (target.id === 'undoRoute') undo();
    if (target.id === 'shareRoute') showShare();
    if (target.id === 'copyLink') copyLink();
  });
  window.addEventListener('hashchange', () => {
    panel.close();
    loadLink();
    render();
  });
  restore();
  initializeGrid();
  render();
})();
