(() => {
  const data = /* INCLUDE data/scores.json */;
  const usage = /* INCLUDE data/usage.json */;
  const root = document.getElementById('results');

  /* INCLUDE results/scoring.js */
  /* INCLUDE results/comparison.js */
  /* INCLUDE results/score-list.js */

  const choose = setupComparison(root);
  renderScoreList(document.getElementById('score-list'), choose);
})();
