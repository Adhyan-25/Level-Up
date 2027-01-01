(function (root) {
  'use strict';

  const commonJS = typeof module !== 'undefined' && module.exports;
  const data = commonJS ? require('./lineup.js') : root.lineup;

  function schedule(live) {
    return data.sets.map(set => {
      const delay = live && set.id === 'K' ? 25 : 0;
      return {
        ...set,
        start: set.start + delay,
        end: set.end + delay,
        cancelled: !!live && set.id === 'H',
        delay
      };
    }).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  }

  function minutes(from, to, stepFree) {
    return data.walk[from][to] * (stepFree ? 2 : 1);
  }

  function better(a, b) {
    if (!b) return true;
    if (a.score !== b.score) return a.score > b.score;
    if (a.walk !== b.walk) return a.walk < b.walk;
    return a.key < b.key;
  }

  function plan({ want = [], must = [], stepFree = false, live = false } = {}) {
    const required = new Set(must);
    const requested = new Set([...want, ...must]);
    const shows = schedule(live).filter(s => requested.has(s.id) && !s.cancelled);
    if (shows.filter(s => required.has(s.id)).length !== required.size) return null;

    // best[i] is the best complete continuation after attending show i.
    // A transition may skip optional shows, but never pass the next must.
    const best = [];
    const end = { score: 0, walk: 0, key: '', ids: [] };
    for (let i = shows.length - 1; i >= -1; i--) {
      let winner = null;
      let canEnd = true;
      for (let j = i + 1; j < shows.length; j++) {
        const next = shows[j], tail = best[j];
        const walk = i < 0 ? 0 : minutes(shows[i].stage, next.stage, stepFree);
        if (tail && (i < 0 || shows[i].end + walk <= next.start)) {
          const option = {
            score: next.points + tail.score,
            walk: walk + tail.walk,
            key: next.id + tail.key,
            ids: [next.id, ...tail.ids]
          };
          if (better(option, winner)) winner = option;
        }
        if (required.has(next.id)) {
          canEnd = false;
          break;
        }
      }
      if (canEnd && better(end, winner)) winner = end;
      if (i === -1) return winner ? winner.ids : null;
      best[i] = winner;
    }
  }

  plan.schedule = schedule;
  plan.minutes = minutes;
  if (commonJS) module.exports = plan;
  else root.plan = plan;
})(globalThis);
