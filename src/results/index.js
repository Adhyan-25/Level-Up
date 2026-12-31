(() => {
  const data = /* INCLUDE data/scores.json */;
  const usage = /* INCLUDE data/usage.json */;
  const root = document.getElementById('results');

  /* INCLUDE results/scoring.js */
  /* INCLUDE results/comparison.js */
  /* INCLUDE results/score-list.js */

  // Reuse the same immutable, receipt-backed selection in the Skills catalog.
  window.LevelUpArena = Object.freeze({
    first(rank) {
      const row = recordedEntries(String(rank), 1)[0]?.[1];
      return row && Object.freeze({score: row.score, functional: row.functional});
    }
  });
  const choose = setupComparison(root);
  const board = document.getElementById('score-list');
  const switcher = [...document.querySelectorAll('#scores [data-round]')];
  function showRound(round) {
    switcher.forEach(button => button.setAttribute('aria-pressed', String(+button.dataset.round === round)));
    board.replaceChildren();
    renderScoreList(board, choose, round);
    const labels = [...board.querySelectorAll('.score-quality')].map(el => el.textContent);
    const gains = labels.filter(value => value === 'Quality gain').length;
    const ties = labels.filter(value => value === 'Quality tie').length;
    document.getElementById('score-caption').textContent =
      'Run ' + round + ' of 2 · ' + gains + ' improved, ' + ties + ' tied, ' + (labels.length-1-gains-ties) + ' fell short of Just prompt.';
  }
  switcher.forEach(button => button.addEventListener('click', () => showRound(+button.dataset.round)));
  showRound(1);
})();
