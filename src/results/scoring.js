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
  if (delta === 0) return 'It tied Just prompt.';
  if (delta > 0) return 'It passed ' + delta + ' more checks.';
  return 'It passed ' + (-delta) + ' fewer checks.';
}

// Aggregate telemetry only for the exact completed entries used for quality.
// A missing measurement stays unknown instead of silently becoming zero.
function resourceTotals(entries) {
  const receipts = entries.map(([key]) => usage[key]);
  const sum = field => receipts.length && receipts.every(row =>
    Number.isSafeInteger(row?.[field]) && row[field] >= 0)
    ? receipts.reduce((total, row) => total + row[field], 0) : null;
  return {ms: sum('ms'), tokens: sum('tokens')};
}

const seconds = ms => (ms / 1000).toFixed(2);
const tokenCount = count => count.toLocaleString('en-US');

function resourceText(resources) {
  return (resources.ms === null ? 'Duration unknown' : seconds(resources.ms) + ' s') +
    ' · ' + (resources.tokens === null ? 'Tokens unknown' : tokenCount(resources.tokens) + ' tokens');
}

function resourceDelta(resources, baseline) {
  const difference = (a, b, format, label) => {
    if (a === null || b === null) return label + ' unknown';
    const n = a - b;
    return (n > 0 ? '+' : n < 0 ? '−' : '') + format(Math.abs(n)) + ' ' +
      (label === 'Duration' ? 's' : 'tokens');
  };
  return 'vs baseline: ' + difference(resources.ms, baseline.ms, seconds, 'Duration') +
    ' · ' + difference(resources.tokens, baseline.tokens, tokenCount, 'Tokens');
}

function displayName(row) {
  return row.rank === 'default' ? 'Just prompt' : row.name;
}

function recordedEntries(rank, round) {
  const rows = readyEntries(rank);
  return round == null ? rows : rows.filter(([,row]) => String(row.num) === String(round));
}

function quality(row, baseline) {
  if (row.functional < baseline.functional) return 'Functional loss';
  if (row.score === baseline.score) return 'Quality tie';
  return row.score > baseline.score ? 'Quality gain' : 'Quality loss';
}

function verdict(rank, round = null) {
  const entries = recordedEntries(rank, round);
  const baseEntries = recordedEntries('default', round);
  if (!entries.length || entries.length !== baseEntries.length) throw new Error('Missing matched run');
  const rows = entries.map(([, row]) => row);
  const plain = totals(baseEntries.map(([, row]) => row));
  const result = totals(rows);
  const delta = result.score - plain.score;
  const lostFunctionality = result.functional < plain.functional;
  const good = delta > 0 && !lostFunctionality;
  const qualityLabel = rank === 'default' ? 'Baseline' : quality(result, plain);
  const resources = resourceTotals(entries);
  const baselineResources = resourceTotals(baseEntries);
  return {
    good,
    qualityLabel,
    resources,
    resourceText: resourceText(resources),
    resourceDelta: rank === 'default' ? null : resourceDelta(resources, baselineResources),
    score: result.score,
    points: result.score + '/' + (30 * entries.length),
    scores: rows.map(formatScore).join(' + '),
    reason: result.score + ' vs ' + plain.score + (round == null ? ' across both runs. ' : ' on run ' + round + '. ') +
      explainDelta(delta, lostFunctionality),
  };
}
