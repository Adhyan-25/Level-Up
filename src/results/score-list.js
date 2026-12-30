function renderScoreList(container, choose) {
  const ranks = ['default', '12', '15', '23', '47', '97', '100', '127', '151'];
  for (const rank of ranks) {
    const [, row] = readyEntries(rank)[0];
    const result = verdict(rank);
    const line = document.createElement('div');
    const name = document.createElement(rank === 'default' ? 'strong' : 'button');
    name.textContent = row.name + (row.source ? ' ↗' : '');
    if (row.source) {
      name.onclick = () => choose(rank);
      name.setAttribute('aria-label', 'Compare ' + row.name + ' with the plain prompt');
    }

    const points = document.createElement('span');
    points.textContent = result.points;

    const call = document.createElement('strong');
    call.textContent = result.answer;
    call.className = result.good ? 'yes' : rank === 'default' ? '' : 'no';
    line.append(name, points, call);
    if (row.source) {
      const link = document.createElement('a');
      link.href = row.source;
      link.textContent = 'Source';
      line.append(link);
    }
    container.append(line);
  }

  document.getElementById('to-scores').onclick = event => {
    event.preventDefault();
    const heading = document.getElementById('scores');
    heading.focus();
    heading.scrollIntoView();
  };
}
