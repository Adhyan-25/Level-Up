'use strict';
const pair = document.querySelector('.pair');
const cards = [...pair.querySelectorAll('[data-app]')];
const views = [...document.querySelectorAll('[data-shot]')];
const roomButtons = [...document.querySelectorAll('[data-room]')];
const player = document.querySelector('dialog');
const stage = document.querySelector('#stage');
const expand = document.querySelector('#expand');

const studio = document.querySelector('#studio');
let studioReady;
function showStudio() {
  if (studioReady) return;
  const status = document.querySelector('#asset-status');
  studioReady = import('./studio.js').then(({mount}) => {
    mount(cards);
    document.querySelector('#asset-controls').hidden = false;
    status.textContent = 'Drag to rotate both models under the same lighting. Select Try room to start designing.';
  }).catch(() => {
    status.textContent = 'Showing saved desk views. Live rotation needs WebGL 2 and an HTTP connection.';
  });
}

showStudio();

for (const button of views) {
  button.addEventListener('click', () => {
    const shot = button.dataset.shot;
    const mobile = shot === 'phone';
    pair.dataset.showing = shot;
    studio.hidden = shot !== 'desk';
    if (!studio.hidden) showStudio();
    for (const view of views) view.setAttribute('aria-pressed', String(view === button));
    for (const card of cards) {
      const img = card.querySelector('img');
      img.width = mobile ? 390 : 1280;
      img.height = mobile ? 844 : 800;
      img.alt = card.querySelector('strong').textContent + ' · ' + button.textContent.trim();
      img.src = card.dataset.app + (shot === 'room' ? '' : '-' + shot) + '.webp';
    }
  });
}

// WebGL is only loaded when requested. Release the previous canvas on each switch.
function showRoom(id) {
  const card = cards.find(link => link.dataset.app === id);
  if (stage.firstChild?.dataset.room === id) return;
  for (const button of roomButtons) button.setAttribute('aria-pressed', String(button.dataset.room === id));
  const frame = document.createElement('iframe');
  frame.dataset.room = id;
  frame.title = card.querySelector('strong').textContent + ' gaming room';
  frame.allowFullscreen = true;
  expand.href = card.href;
  frame.src = card.href;
  stage.replaceChildren(frame);
}

for (const card of cards) {
  card.addEventListener('click', event => {
    if (event.target.tagName === 'CANVAS') {
      event.preventDefault();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !player.showModal) return;
    event.preventDefault();
    player.showModal();
    showRoom(card.dataset.app);
  });
}

for (const button of roomButtons) button.addEventListener('click', () => showRoom(button.dataset.room));
document.querySelector('#close').addEventListener('click', () => player.close());
player.addEventListener('close', () => stage.replaceChildren());
