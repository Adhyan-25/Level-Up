(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const data = node ? require('./lineup.js') : root.lineup;

  function schedule(live) {
    return data.sets.map(set => {
      const delay = live && set.id === 'K' ? 25 : 0;
      return {
        ...set, start: set.start + delay, end: set.end + delay,
        cancelled: Boolean(live && set.id === 'H'), delay
      };
    }).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  }

  function walk(a, b, stepFree) {
    return data.walk[a.stage][b.stage] * (stepFree ? 2 : 1);
  }

  function better(a, b) {
    if (!b) return true;
    if (a.points !== b.points) return a.points > b.points;
    if (a.minutes !== b.minutes) return a.minutes < b.minutes;
    return a.key < b.key;
  }

  function plan({want = [], must = [], stepFree = false, live = false} = {}) {
    const required = new Set(must);
    const requested = new Set([...want, ...must]);
    const sets = schedule(live).filter(s => requested.has(s.id) && !s.cancelled);
    if (sets.filter(s => required.has(s.id)).length !== required.size) return null;

    // Every prefix in the frontier contains all musts seen so far.
    // Once the final set is fixed, future walks only depend on that set.
    let frontier = [{last: null, points: 0, minutes: 0, key: ''}];
    for (const set of sets) {
      let best;
      for (const path of frontier) {
        const minutes = path.last ? walk(path.last, set, stepFree) : 0;
        if (path.last && path.last.end + minutes > set.start) continue;
        const next = {
          last: set, points: path.points + set.points,
          minutes: path.minutes + minutes, key: path.key + set.id
        };
        if (better(next, best)) best = next;
      }
      if (required.has(set.id)) {
        if (!best) return null;
        frontier = [best];
      } else if (best) frontier.push(best);
    }
    return [...frontier.reduce((a, b) => better(a, b) ? a : b).key];
  }

  plan.schedule = schedule;
  plan.walk = walk;
  if (node) module.exports = plan;
  else root.plan = plan;
})(globalThis);
