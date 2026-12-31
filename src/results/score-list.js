function renderScoreList(container, choose, round) {
  const ranks = ['default', '12', '15', '23', '47', '97', '100', '127', '151'];
  const results = ranks.map(rank => verdict(rank, round));
  const best = Math.max(...results.map(result => result.score));
  for (const [index, rank] of ranks.entries()) {
    const [, row] = recordedEntries(rank, round)[0];
    const result = results[index];
    const line = document.createElement('div');
    const name = document.createElement(rank === 'default' ? 'strong' : 'button');
    name.textContent = displayName(row) + (row.source ? ' ↗' : '');
    if (row.source) {
      name.onclick = () => choose(rank, round);
      name.setAttribute('aria-label', 'Compare ' + row.name + ' with Just prompt');
    }

    const identity = document.createElement('div');
    identity.className = 'score-identity';
    const measured = document.createElement('small');
    measured.className = 'score-resources';
    measured.textContent = result.resourceText;
    identity.append(name, measured);
    if (result.resourceDelta !== null) {
      const delta = document.createElement('small');
      delta.className = 'score-tradeoff';
      delta.textContent = result.resourceDelta;
      identity.append(delta);
    }

    const points = document.createElement('span');
    points.textContent = result.points;
    if (result.score === best && result.good) points.className = 'best';

    const call = document.createElement('strong');
    call.textContent = result.qualityLabel;
    call.className = 'score-quality' + (result.good ? ' yes' : rank === 'default' ? '' : ' no');
    line.append(identity, points, call);
    if (row.source) {
      const link = document.createElement('a');
      link.href = row.source;
      link.textContent = 'Source';
      link.setAttribute('aria-label', 'Source for ' + row.name);
      line.append(link);
    }
    container.append(line);
  }
}
