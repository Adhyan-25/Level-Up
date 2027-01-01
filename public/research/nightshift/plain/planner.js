(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const key = 'nightshift.planner.v1';
  const ids = new Set(lineup.sets.map(s => s.id));
  const colors = ['halo', 'vault', 'bloom', 'echo'];
  const stage = index => lineup.stages[index];
  const color = index => '--color:var(--' + colors[index] + ')';
  const icon = (id, css = 'icon') => '<svg aria-hidden="true" class="' + css + '"><use href="#ico-' + id + '"/></svg>';
  const emblem = index => icon('stage' + index, 'emblem');
  const dot = index => '<i class="dot" style="' + color(index) + '"></i>';
  const plural = (number, word, ending = 's') => number + ' ' + word + (number === 1 ? '' : ending);
  const pad = n => String(n).padStart(2, '0');
  const clock = minute => pad((Math.floor(minute / 60) + 18) % 24) + ':' + pad(minute % 60);
  const interval = show => clock(show.start) + '–' + clock(show.end);
  const percent = minute => (minute / 420 * 100) + '%';
  const sheet = $('#sheet'), content = $('#content'), table = $('#table');
  const narrow = window.matchMedia('(max-width: 1110px)');
  const styleNotes = {
    A: 'Dusk house • Warm chords and a slow-building pulse',
    B: 'Dub techno • Chord stabs in a deep echo chamber',
    C: 'Ambient pop • Soft vocals over rippling synths',
    D: 'Breakbeat • Skipping drums and rubbery bass',
    E: 'Progressive house • Long builds and glassy melodies',
    F: 'Electro • Acid lines over machine drums',
    G: 'UK garage • Shuffled kicks and cut-up vocals',
    H: 'Bass music • Twin drops and low-end pressure',
    I: 'Trance • Bright arpeggios and racing snares',
    J: 'Minimal techno • A hypnotic rolling groove',
    K: 'Melodic techno • Wide pads over a steady kick',
    L: 'Liquid drum & bass • Airy hooks and fast breaks',
    M: 'Disco house • Funk bass and looping strings',
    N: 'Industrial techno • Metallic percussion and heavy kicks',
    O: 'Jungle • Chopped breaks and dub bass',
    P: 'Ambient rave • A final rush of synths before lights up'
  };

  // Only known IDs, integer times and known settings can enter the planner.
  function clean(raw = {}) {
    function list(value) {
      return Array.isArray(value) ? [...new Set(value.filter(id => ids.has(id)))] : [];
    }
    const must = list(raw.must);
    return {
      want: list(raw.want).filter(id => !must.includes(id)), must,
      stepFree: raw.stepFree === true, live: raw.live === true,
      time: Number.isInteger(raw.time) && raw.time >= 0 && raw.time <= 420 ? raw.time : 30,
      stage: ['0','1','2','3'].includes(raw.stage) ? raw.stage : 'all',
      query: typeof raw.query === 'string' ? raw.query.slice(0, 100) : ''
    };
  }

  function sharedState() {
    if (!location.hash.startsWith('#night=')) return null;
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get('night') !== '1') return null;
    return clean({
      want: Array.from(params.get('want') || ''),
      must: Array.from(params.get('must') || ''),
      live: params.get('live') === '1',
      stepFree: params.get('stepFree') === '1',
      time: Number(params.get('time') ?? 30)
    });
  }

  function shareUrl() {
    const hash = new URLSearchParams({
      night: 1, want: state.want.join(''), must: state.must.join(''),
      stepFree: Number(state.stepFree), live: Number(state.live), time: state.time
    });
    return location.href.split('#')[0] + '#' + hash;
  }

  let state, past = [];
  try {
    const local = JSON.parse(localStorage.getItem(key));
    if (local) {
      state = clean(local.current);
      if (Array.isArray(local.past)) past = local.past.slice(-100).map(item => clean(item));
    }
  } catch { /* The planner also works without storage. */ }
  const imported = sharedState();
  if (imported) { state = imported; past = []; }
  state ??= clean();

  function persist() {
    try { localStorage.setItem(key, JSON.stringify({ current: state, past })); } catch {}
    if (location.hash.startsWith('#night=')) {
      try { history.replaceState(null, '', location.href.split('#')[0]); }
      catch { location.hash = ''; }
    }
  }

  let shows, byId, picks, route, clashes, cancellations;
  let panel = '', detailId = '', notice;
  let scrubStart = null, searchStart = null;

  function remember(previous) {
    if (JSON.stringify(previous) === JSON.stringify(state)) return;
    past.push(previous);
    if (past.length > 100) past.shift();
    persist();
  }

  function change(patch, message = '') {
    const previous = state;
    state = { ...state, ...patch };
    remember(previous);
    update();
    if (message) notify(message);
  }

  function undo() {
    if (!past.length) return;
    const old = state;
    state = past.pop();
    persist();
    update();
    if (state.time !== old.time) centerTime();
    if (state.query !== old.query || state.stage !== old.stage) revealResults();
    notify('Change undone');
  }

  function notify(text) {
    clearTimeout(notice);
    const toast = $('#toast');
    if (sheet.open) {
      const status = $('#sheet-status');
      if (status) status.textContent = text;
      return;
    }
    toast.textContent = text;
    toast.classList.add('visible');
    notice = setTimeout(() => toast.classList.remove('visible'), 2350);
  }

  const must = show => state.must.includes(show.id);
  const picked = show => must(show) || state.want.includes(show.id);
  const travel = (a, b) => plan.minutes(a.stage, b.stage, state.stepFree);
  function conflict(a, b) {
    const walk = travel(a, b), gap = b.start - a.end;
    if (a.cancelled || b.cancelled || gap >= walk) return null;
    const overlap = Math.min(a.end, b.end) - b.start;
    const reason = overlap > 0
      ? 'The sets overlap by ' + overlap + ' min.'
      : 'Only ' + gap + ' min between sets. ' + (state.stepFree ? 'Step-free travel' : 'The walk') +
        ' from ' + stage(a.stage) + ' to ' + stage(b.stage) + ' takes ' + walk + ' min (' + (walk - gap) + ' min short).';
    return { a, b, reason };
  }

  function compareTo(show, others) {
    return others.filter(s => s.id !== show.id)
      .map(s => s.start <= show.start ? conflict(s, show) : conflict(show, s))
      .filter(Boolean);
  }

  function compute() {
    shows = plan.schedule(state.live);
    byId = Object.fromEntries(shows.map(s => [s.id, s]));
    picks = shows.filter(picked);
    route = plan(state)?.map(id => byId[id]) ?? null;
    clashes = picks.flatMap((s, i) => compareTo(s, picks.slice(0, i)));
    cancellations = picks.filter(s => s.cancelled);
  }

  function pick(id, level) {
    const show = byId[id];
    if (!show || (level && show.cancelled)) return;
    const want = state.want.filter(item => item !== id);
    const required = state.must.filter(item => item !== id);
    if (level === 'want') want.push(id);
    if (level === 'must') required.push(id);
    const message = show.name + (level ? ' added as a ' + (level === 'must' ? 'Must' : 'Want') : ' removed');
    change({ want, must: required }, message);
  }

  function initGrid() {
    lineup.stages.forEach((name, i) => $('#stage').add(new Option(name, i)));
    $$('.ticks').forEach(ticks => {
      ticks.setAttribute('aria-hidden', 'true');
      for (let i = 0; i <= 7; i++) {
        const label = document.createElement('span');
        label.style.left = percent(60 * i);
        label.textContent = ticks.closest('.compact-time') ? clock(i * 60).slice(0, 2) : clock(i * 60);
        ticks.append(label);
      }
    });
    // Keep every button in place across edits so focus survives rerendering.
    $('#rows').innerHTML = lineup.stages.map((name, i) =>
      '<div class="row" data-row="' + i + '"><div class="nameplate">' + emblem(i) + '<h3>' + name + '</h3></div>' +
        '<div class="slots">' + lineup.sets.filter(s => s.stage === i).map(s =>
          '<article class="act" id="set-' + s.id + '" style="' + color(i) + '">' +
            '<button class="details" data-act="details" data-id="' + s.id + '">' +
              '<span class="times"></span><strong>' + s.name + '</strong></button>' +
            '<button class="pick" data-act="quick" data-id="' + s.id + '"></button>' +
          '</article>').join('') + '</div></div>'
    ).join('');
  }

  function renderGrid() {
    const query = state.query.trim().toLowerCase();
    let total = 0;
    shows.forEach(show => {
      const act = $('#set-' + show.id);
      const selected = picked(show);
      const issue = clashes.some(c => c.a === show || c.b === show) || (selected && show.cancelled);
      act.hidden = !show.name.toLowerCase().includes(query)
        || (state.stage !== 'all' && Number(state.stage) !== show.stage);
      if (!act.hidden) total++;
      act.style.left = percent(show.start);
      act.style.width = percent(show.end - show.start);
      act.classList.toggle('chosen', selected);
      act.classList.toggle('clash', issue);
      act.classList.toggle('cancelled', show.cancelled);
      act.classList.toggle('shifted', !!show.delay);
      act.querySelector('.times').textContent = show.cancelled ? 'CANCELLED' : interval(show);
      const label = show.name + ', ' + stage(show.stage) + ', ' + (show.cancelled ? 'cancelled' : interval(show))
        + (show.delay ? ', delayed by 25 minutes' : '')
        + (selected ? (must(show) ? ', Must' : ', Want') : '') + (issue ? ', has a clash' : '');
      act.querySelector('.details').setAttribute('aria-label', label + '. View details');
      const button = act.querySelector('.pick');
      button.hidden = show.cancelled && !selected;
      button.classList.toggle('saved', selected);
      button.classList.toggle('must', must(show));
      button.innerHTML = icon(selected ? must(show) ? 'star' : 'check' : 'plus');
      button.title = selected ? 'Remove ' + show.name + ' from picks' : 'Add ' + show.name + ' as a Want';
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(selected));
    });
    $$('.row').forEach(row => { row.hidden = !row.querySelector('.act:not([hidden])'); });
    $('#empty').hidden = total !== 0;
    renderTime();
  }

  function renderTime() {
    const playing = shows.filter(s => !s.cancelled && s.start <= state.time && state.time < s.end)
      .sort((a,b) => a.stage - b.stage);
    const time = clock(state.time);
    const description = time + ', ' + (playing.map(s => s.name).join(', ') || 'no sets playing');
    $$('.time').forEach(output => { output.value = time; });
    $$('.rail input').forEach(input => {
      input.value = state.time;
      input.setAttribute('aria-valuetext', description);
    });
    $('section').style.setProperty('--location', percent(state.time));
    $('.grid').style.setProperty('--location', percent(state.time));
    shows.forEach(show => {
      const card = $('#set-' + show.id);
      card.classList.toggle('playing-now', playing.includes(show));
      if (playing.includes(show)) card.style.setProperty('--playhead', (state.time - show.start) / (show.end - show.start) * 100 + '%');
    });
    $('#on-at').textContent = 'On at ' + time;
    $('#now').innerHTML = playing.length ? playing.map(s =>
      '<button data-act="details" data-id="' + s.id + '" aria-label="' + s.name + ' on ' + stage(s.stage) + '">' +
      dot(s.stage) + s.name + '</button>').join('') : '<span>' + (state.time === 420 ? 'Lights up. See you next time!' : 'Between sets') + '</span>';
  }

  function centerTime() {
    if (!narrow.matches) return;
    const rail = $('.axis .rail');
    const space = table.clientWidth - $('.nameplate').offsetWidth;
    table.scrollLeft = Math.max(0, rail.clientWidth * state.time / 420 - space / 2 + 14);
  }
  function revealResults() {
    if (!narrow.matches) return;
    const first = shows.find(s => !$('#set-' + s.id).hidden);
    table.scrollLeft = first ? first.start / 420 * $('.axis .rail').clientWidth : 0;
  }

  function renderAlerts() {
    const messages = [];
    if (state.live) messages.push('<div class="alert info">' + icon('clock') +
      '<p><b>Live changes</b> · Nova Twin cancelled. Luma starts 25 min later at ' + clock(byId.K.start) +
      ' and ends at ' + clock(byId.K.end) + '.</p></div>');
    const count = clashes.length + cancellations.length;
    if (count) {
      const summary = !route ? 'Your Musts can’t all fit.' : 'Some picks won’t fit.';
      messages.push('<div class="alert">' + icon('warning') + '<p><b>' + plural(count, 'clash', 'es') +
        '</b> · ' + summary + '</p><button class="link" data-act="route">' +
        (route ? 'Review route' : 'Resolve Musts') + icon('arrow') + '</button></div>');
    }
    $('#alerts').innerHTML = messages.join('');
    $('#count').classList.toggle('trouble', count > 0);
  }

  function update() {
    compute();
    $('#step').checked = state.stepFree;
    $('#live').checked = state.live;
    $('#stage').value = state.stage;
    if ($('#search').value !== state.query) $('#search').value = state.query;
    $('#count').textContent = picks.length;
    $('#undo').disabled = !past.length;
    renderAlerts();
    renderGrid();
    if (sheet.open && panel !== 'share') renderSheet(true);
  }

  function action(label, name, id, css = 'pill', extra = '') {
    return '<button class="' + css + '" data-act="' + name + '" data-id="' + id + '" ' + extra + '>' + label + '</button>';
  }

  function problemText(c) {
    return '<b>' + c.a.name + ' → ' + c.b.name + '</b><p>' + c.reason + '</p>';
  }

  function detailsMarkup(show) {
    const conflicts = compareTo(show, picks);
    const selection = must(show) ? 'Must' : picked(show) ? 'Want' : '';
    const delayed = show.delay ? '<p class="marker">Delayed 25 min · Originally ' + clock(show.start - show.delay) + '</p>' : '';
    const notes = styleNotes[show.id].split(' • ');
    return '<div class="artist-head" style="' + color(show.stage) + '">' +
        '<span class="tag">' + emblem(show.stage) + stage(show.stage) + '</span>' +
        '<h2 id="sheet-title">' + show.name + '</h2>' +
        '<b class="duration">' + interval(show) + ' · ' + (show.end - show.start) + ' min · ' +
           show.points + ' pts</b>' + delayed + '</div>' +
      '<div class="inside">' +
        '<p><b>' + notes[0] + '</b> · ' + notes[1] + '.</p>' +
        (show.cancelled ? '<div class="conflict"><b>Cancelled</b><p>Live changes removed this set from the timetable.</p></div>'
          : '<div class="choices">' +
            action(icon('check') + 'Want', 'want', show.id, 'pill' + (selection === 'Want' ? ' ink' : ''), 'aria-pressed="' + (selection === 'Want') + '"') +
            action(icon('star') + 'Must', 'must', show.id, 'pill' + (selection === 'Must' ? ' ink' : ''), 'aria-pressed="' + (selection === 'Must') + '"') + '</div>' +
            '<p class="muted"><b>Musts</b> lock into your route. <b>Wants</b> fill the remaining time for the most points.</p>') +
        (conflicts.length ? '<h3>Clashes with your picks</h3>' + conflicts.map(c =>
          '<div class="conflict">' + problemText(c) + '</div>').join('') : '') +
        (selection ? '<div class="selection">' + action('Remove ' + selection, 'remove', show.id, 'link') +
          action('My route' + icon('arrow'), 'route', '', 'pill ink') + '</div>' : '') +
      '</div>';
  }

  function leg(a,b) {
    const walk = travel(a,b);
    const spare = b.start - a.end - walk;
    return '<div class="leg">' + icon(walk ? 'walk' : 'clock') + '<span>' +
      (walk ? '<b>' + (state.stepFree ? 'Step-free' : 'Walk') + ' ' + walk + ' min</b> · ' +
        stage(a.stage) + ' → ' + stage(b.stage) : '<b>Stay at ' + stage(a.stage) + '</b>') +
      ' · ' + (spare ? spare + ' min spare' : 'Just in time') + '</span></div>';
  }

  function stop(show) {
    const level = must(show) ? 'Must' : 'Want';
    const next = must(show) ? 'Want' : 'Must';
    return '<div class="stop" style="' + color(show.stage) + '">' +
      '<div><b>' + show.name + '</b> · ' + stage(show.stage) + '<small>' +
      (show.cancelled ? 'Cancelled' : interval(show)) + ' · ' + show.points + ' pts · ' + level + '</small></div>' +
      (!show.cancelled ? action('Make ' + next, next.toLowerCase(), show.id, 'tiny', 'aria-label="Make ' + show.name + ' a ' + next + '"') : '') +
      action(icon('close'), 'remove', show.id, 'remove', 'aria-label="Remove ' + show.name + '" title="Remove ' + show.name + '"') +
      '</div>';
  }

  function impossibleMarkup() {
    const impossible = clashes.filter(c => must(c.a) && must(c.b));
    return '<h3 class="urgent">' + icon('warning') + 'Your Musts can’t all fit</h3>' +
      '<p>Remove a cancelled set or change one Must in each clash to a Want. The route updates after each change.</p>' +
      cancellations.filter(must).map(show =>
        '<div class="conflict"><b>' + show.name + ' was cancelled.</b><div>' +
        action('Remove ' + show.name, 'remove', show.id, 'tiny') + '</div></div>').join('') +
      impossible.map(c =>
        '<div class="conflict">' + problemText(c) + '<div class="resolutions">' +
        [c.a, c.b].map(show => action('Make ' + show.name + ' a Want', 'want', show.id, 'tiny')).join('') +
        '</div></div>').join('') +
      '<h3>All picks</h3>' + picks.map(stop).join('');
  }

  function routeMarkup() {
    const title = '<div class="sheet-heading"><h2 id="sheet-title">My route</h2></div><div class="inside">';
    if (!picks.length) return title + (past.length ? action(icon('undo') + 'Undo', 'undo', '', 'link') : '') + '<div class="empty-route">' + icon('route') +
      '<h3>No picks yet</h3><p>Tap + to save a Want. Open a set to mark it as a Must.</p>' +
      action('Explore sets', 'close', '', 'pill ink') + '</div></div>';
    const options = '<div class="route-options">' +
      action('Step-free', 'toggle-step', '', 'tiny' + (state.stepFree ? ' ink' : ''), 'aria-pressed="' + state.stepFree + '"') +
      action('Live changes', 'toggle-live', '', 'tiny' + (state.live ? ' ink' : ''), 'aria-pressed="' + state.live + '"') +
      action(icon('undo') + 'Undo', 'undo', '', 'link', past.length ? '' : 'disabled') + '</div>';
    if (!route) return title + options + impossibleMarkup() + '</div>';
    const skip = picks.filter(s => !route.includes(s));
    const points = route.reduce((sum, s) => sum + s.points, 0);
    const walk = route.reduce((sum, s, i) => sum + (i ? travel(route[i-1], s) : 0), 0);
    return title + options +
      '<h3>Best route</h3><div class="stats"><b>' + route.length + ' of ' + picks.length + ' picks</b><b>' +
      points + ' pts</b><b>' + walk + ' min walking</b></div>' +
      '<p class="muted">All Musts first, then the most points. Ties go to the shorter walk.</p>' +
      '<div class="itinerary">' + route.map((s, i) => (i ? leg(route[i-1], s) : '') + stop(s)).join('') + '</div>' +
      (skip.length ? '<h3>Why these didn’t fit</h3>' + skip.map(s => '<div class="skipped">' + stop(s) +
        (s.cancelled ? '<p>Cancelled by live changes.</p>' : compareTo(s, route).map(c =>
          '<div class="conflict">' + problemText(c) + '</div>').join('')) + '</div>').join('') : '') + '</div>';
  }

  function shareMarkup() {
    return '<div class="sheet-heading"><h2 id="sheet-title">Share my plan</h2></div>' +
      '<div class="inside"><p>This link includes ' + plural(picks.length, 'pick') + ', your selected time, step-free setting and live changes.</p>' +
      '<input type="text" id="url" readonly aria-label="Shareable plan URL">' +
      action(icon('copy') + 'Copy link', 'copy', '', 'pill ink') +
      '<p id="copy-status" role="status"></p></div>';
  }

  function renderSheet(restore) {
    const focused = document.activeElement?.dataset;
    const previousKey = focused?.act, previousId = focused?.id;
    const scroll = $('.sheet-scroll');
    const wasBlocked = !!$('.urgent');
    const y = restore ? scroll.scrollTop : 0;
    sheet.className = panel;
    content.innerHTML = (panel === 'route' ? routeMarkup() : panel === 'share' ? shareMarkup() : detailsMarkup(byId[detailId])) +
      '<p class="sr-only" id="sheet-status" role="status"></p>';
    if (panel === 'share') $('#url').value = shareUrl();
    if (sheet.open) {
      const target = wasBlocked === !!$('.urgent') && restore && previousKey && $$('#content button').find(button =>
        button.dataset.act === previousKey && button.dataset.id === previousId && !button.disabled);
      (target || $('.dismiss')).focus({ preventScroll: true });
    }
    scroll.scrollTop = wasBlocked !== !!$('.urgent') ? 0 : y;
  }

  function openPanel(name, id = '') {
    panel = name;
    detailId = id;
    $('#toast').classList.remove('visible');
    renderSheet(false);
    if (!sheet.open) sheet.showModal();
    $('.sheet-scroll').scrollTop = 0;
  }

  async function copyLink() {
    const input = $('#url');
    const status = $('#copy-status');
    input.focus();
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Link copied!';
    } catch {
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      status.textContent = copied ? 'Link copied!' : 'Select and copy the link above.';
    }
  }

  $('#step').addEventListener('change', event => {
    change({ stepFree: event.target.checked }, event.target.checked ? 'Step-free on · Walking times doubled' : 'Standard walking times');
  });
  $('#live').addEventListener('change', event => change({ live: event.target.checked }));
  $('#stage').addEventListener('change', event => {
    change({ stage: event.target.value });
    revealResults();
  });
  $('#search').addEventListener('input', event => {
    searchStart ??= state;
    state = { ...state, query: event.target.value };
    persist();
    renderGrid();
    revealResults();
    $('#undo').disabled = !past.length && searchStart.query === state.query;
  });
  $('#search').addEventListener('blur', () => {
    if (searchStart) remember(searchStart);
    searchStart = null;
    $('#undo').disabled = !past.length;
  });
  $$('.rail input').forEach(input => {
    input.addEventListener('input', () => {
      scrubStart ??= state;
      state = { ...state, time: Number(input.value) };
      renderTime();
      centerTime();
    });
    input.addEventListener('change', () => {
      if (scrubStart) remember(scrubStart);
      scrubStart = null;
      $('#undo').disabled = !past.length;
    });
  });
  $('#jump').onclick = centerTime;
  $('#route').onclick = () => openPanel('route');
  $('#share').onclick = () => openPanel('share');
  $('#undo').onclick = undo;
  $('.dismiss').onclick = () => sheet.close();
  sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => { panel = ''; });
  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-act]');
    if (!button) return;
    const { act, id } = button.dataset;
    switch (act) {
      case 'reset': change({ query: '', stage: 'all' }); revealResults(); $('#search').focus(); break;
      case 'details': openPanel('details-panel', id); break;
      case 'route': openPanel('route'); break;
      case 'quick': pick(id, picked(byId[id]) ? '' : 'want'); break;
      case 'want': case 'must': if (!state[act].includes(id)) pick(id, act); break;
      case 'remove': pick(id, ''); break;
      case 'close': sheet.close(); break;
      case 'undo': undo(); break;
      case 'toggle-step': change({ stepFree: !state.stepFree }); break;
      case 'toggle-live': change({ live: !state.live }); break;
      case 'copy': copyLink(); break;
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z'
      && !event.target.closest('input[type=search],input[type=text]') && panel !== 'share') {
      event.preventDefault();
      undo();
    }
  });
  table.addEventListener('focusin', event => {
    const act = event.target.closest('.act');
    if (!act || !narrow.matches || !event.target.matches(':focus-visible')) return;
    const { left, right } = act.getBoundingClientRect();
    const start = $('.nameplate').getBoundingClientRect().right + 8;
    const end = table.getBoundingClientRect().right - 12;
    if (left < start) table.scrollLeft -= start - left;
    else if (right > end) table.scrollLeft += right - end;
  });
  window.addEventListener('hashchange', () => {
    const next = sharedState();
    if (!next) return;
    sheet.close();
    change(next, 'Shared plan loaded');
    centerTime();
  });

  initGrid();
  update();
  if (state.query || state.stage !== 'all') revealResults();
  else centerTime();
  persist();
})();
