(() => {
  const stage = document.querySelector('.stage');
  const slider = stage.querySelector('input');
  const choices = document.querySelectorAll('[data-split]');
  function render() {
    stage.style.setProperty('--split', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '% prompt alone, ' + (100-slider.value) + '% optimized');
    choices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.split === slider.value)));
  }
  slider.addEventListener('input',render);
  for (const button of choices) button.onclick = () => {
    slider.value = button.dataset.split;
    render();
  };
  render();
  const modes = document.querySelectorAll('.modes button');
  for (const button of modes) button.onclick = () => {
    for (const option of modes) {
      option.setAttribute('aria-pressed',String(button === option));
      const view = document.getElementById(option.getAttribute('aria-controls'));
      view.hidden = option !== button;
      for (const frame of view.querySelectorAll('iframe[data-src]')) {
        if (view.hidden && frame.hasAttribute('src')) {
          const placeholder = frame.cloneNode(false);
          placeholder.removeAttribute('src');
          frame.replaceWith(placeholder);
        } else if (!view.hidden && !frame.hasAttribute('src')) {
          const active = frame.cloneNode(false);
          active.src = active.dataset.src;
          frame.replaceWith(active);
        }
      }
    }
  };
})();
