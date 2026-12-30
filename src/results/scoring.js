// The build guarantees two completed attempts per variant. Archived previews
// keep their original keys, so use actual entries instead of guessing run IDs.
function readyEntries(rank) {
  return Object.entries(data).filter(([, row]) => row.rank === rank && !row.partial);
}

function formatScore(row) {
  return row.score + (row.partial ? '*' : '');
}

function totals(rows) {
  return {
    score: rows.reduce((sum, row) => sum + row.score, 0),
    functional: rows.reduce((sum, row) => sum + row.functional, 0),
  };
}

function explainDelta(delta, lostFunctionality) {
  if (lostFunctionality) return 'It passed fewer functional checks.';
  if (delta === 0) return 'It tied the plain prompt.';
  if (delta > 0) return 'It passed ' + delta + ' more checks.';
  return 'It passed ' + (-delta) + ' fewer checks.';
}

function verdict(rank) {
  const rows = readyEntries(rank).map(([, row]) => row);
  const plain = totals(readyEntries('default').map(([, row]) => row));
  const result = totals(rows);
  const delta = result.score - plain.score;
  const lostFunctionality = result.functional < plain.functional;
  const good = delta > 0 && !lostFunctionality;
  return {
    good,
    answer: rank === 'default' ? 'Baseline' : good ? 'Yes' : delta === 0 && !lostFunctionality ? 'Tie' : 'No',
    score: result.score,
    points: result.score + '/60',
    scores: rows.map(formatScore).join(' + '),
    reason: result.score + ' vs ' + plain.score + ' across both runs. ' +
      explainDelta(delta, lostFunctionality),
  };
}
