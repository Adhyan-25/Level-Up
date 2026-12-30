'use strict';
(() => {
  const art = document.querySelector('header .brand .wordmark-art');
  const svg = art?.querySelector('[data-wordmark-brush]');
  const path = svg?.querySelector('path');
  if (!path) return;
  const ink = path.getAttribute('d');
  const matches = [...ink.matchAll(/M([\d.]+) ([\d.]+)h\.8v\.8h-\.8Z/g)];
  const cells = matches.map(match => match[0]);
  if (!matches.length || cells.join('') !== ink) return;
  const points = matches.map(match => [Number(match[1]), Number(match[2])]);
  const square = 'h.8v.8h-.8Z';

  // Same cell radius, impulse and sampled timing curve as the portfolio pixel brush.
  function timingCurve(x1, y1, x2, y2) {
    const bezier = (a, b, t) => 3 * (1 - t) * t * ((1 - t) * a + t * b) + t ** 3;
    const samples = new Float32Array(1001);
    let index = 0;
    for (let i = 0; i <= 2000; i++) {
      const t = i / 2000;
      const x = Math.round(bezier(x1, x2, t) * 1000);
      while (index <= x) samples[index++] = bezier(y1, y2, t);
    }
    return progress => progress >= 1 ? 1 : samples[Math.max(0, Math.round(progress * 1000))];
  }
  const radius = 4.5;
  const ease = timingCurve(.2, .72, .27, 1);
  function brushOffsets(point) {
    const offsets = new Map();
    if (!point) return offsets;
    points.forEach(([x, y], index) => {
      const dx = x + .4 - point.x, dy = y + .4 - point.y;
      const squared = dx * dx + dy * dy;
      if (squared >= radius * radius) return;
      const distance = Math.sqrt(squared);
      const strength = 2.7 * (1 - distance / radius);
      offsets.set(index, distance < .05 ? [2.1, 0] : [dx / distance * strength, dy / distance * strength]);
    });
    return offsets;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const title = document.getElementById('loader-title');
  attachBrush(art, svg, art.closest('.brand'));
  if (title) {
    const copy = svg.cloneNode(true);
    title.append(copy);
    attachBrush(title, copy, title);
  }

  function attachBrush(art, svg, control) {
    const path = svg.querySelector('path');
    let active, pointer, frame = 0, pending = false;

    function aimBrush(now) {
      const matrix = pointer && svg.getScreenCTM();
      const local = matrix && new DOMPoint(pointer.x, pointer.y).matrixTransform(matrix.inverse());
      const target = brushOffsets(local);
      const start = active?.current ?? new Map();
      if (!target.size && !start.size) return;
      active = {target, start, current: start, since: now,
        indices: new Set([...start.keys(), ...target.keys()])};
      art.classList.add('is-brushing');
    }

    function paintBrush(now) {
      if (!active) return false;
      const {target, start, since, indices} = active;
      const progress = ease((now - since) / 150);
      if (progress === 1 && !target.size) {
        path.setAttribute('d', ink);
        active = null;
        art.classList.remove('is-brushing');
        return false;
      }
      if (active.current === target) return false;
      const nextCells = cells.slice();
      const current = new Map();
      for (const index of indices) {
        const [sx, sy] = start.get(index) ?? [0, 0];
        const [tx, ty] = target.get(index) ?? [0, 0];
        const dx = sx + (tx - sx) * progress;
        const dy = sy + (ty - sy) * progress;
        const [x, y] = points[index];
        current.set(index, [dx, dy]);
        nextCells[index] = 'M' + (x + dx).toFixed(3) + ' ' + (y + dy).toFixed(3) + square;
      }
      path.setAttribute('d', nextCells.join(''));
      active.current = progress === 1 ? target : current;
      return progress < 1;
    }

    function draw(now) {
      frame = 0;
      const moving = paintBrush(now);
      if (pending) {
        aimBrush(now);
        pending = false;
        if (active) frame = requestAnimationFrame(draw);
      } else if (moving) frame = requestAnimationFrame(draw);
    }

    function queue(event) {
      if (reduced.matches) return;
      pointer = event ? {x: event.clientX, y: event.clientY} : null;
      pending = true;
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = false;
      pointer = active = null;
      path.setAttribute('d', ink);
      art.classList.remove('is-brushing');
    }

    function hover(event) {
      if (control === title || event.pointerType !== 'touch') queue(event);
    }
    function leave() {
      queue(null);
    }
    control.addEventListener('pointerenter', hover, {passive: true});
    control.addEventListener('pointermove', hover, {passive: true});
    control.addEventListener('pointerleave', leave);
    control.addEventListener('pointercancel', leave);
    if (control === title) {
      title.addEventListener('pointerdown', hover, {passive: true});
      title.addEventListener('pointerup', leave);
      title.addEventListener('focus', () => {
        if (!title.matches(':focus-visible')) return;
        const rect = title.getBoundingClientRect();
        queue({clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2});
      });
      title.addEventListener('blur', leave);
      title.addEventListener('click', leave);
      new MutationObserver(reset).observe(title.closest('#initial-loader'), {attributeFilter: ['hidden']});
    }
    reduced.addEventListener('change', reset);
    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
  }
})();
