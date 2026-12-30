function renderScoreList(container, choose) {
  const ranks = ['default', '12', '15', '23', '47', '97', '100', '127', '151'];
  const results = ranks.map(rank => verdict(rank));
  const best = Math.max(...results.map(result => result.score));
  for (const [index, rank] of ranks.entries()) {
    const [, row] = readyEntries(rank)[0];
    const result = results[index];
    const line = document.createElement('div');
    const name = document.createElement(rank === 'default' ? 'strong' : 'button');
    name.textContent = row.name + (row.source ? ' ↗' : '');
    if (row.source) {
      name.onclick = () => choose(rank);
      name.setAttribute('aria-label', 'Compare ' + row.name + ' with the plain prompt');
    }

    const points = document.createElement('span');
    points.textContent = result.points;
    if (result.score === best) points.className = 'best';

    const call = document.createElement('strong');
    call.textContent = result.answer;
    call.className = result.good ? 'yes' : rank === 'default' ? '' : 'no';
    line.append(name, points, call);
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
