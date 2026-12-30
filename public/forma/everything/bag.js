(() => {
  'use strict';
  const finishes = ['Citrus', 'Silver', 'Ocean'];
  const key = 'forma-c1.demo.bag.v1';
  const price = units => '$' + (349 * units).toLocaleString('en-US');
  const quantity = new Map();
  let opener;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const name of finishes) {
      const n = saved[name];
      if (Number.isSafeInteger(n) && n > 0 && n <= 999) quantity.set(name, n);
    }
  } catch { /* The bag also works in memory when storage is unavailable. */ }

  const sheet = document.createElement('style');
  sheet.textContent = `
    html:has(#forma-bag[open]){overflow:hidden}
    #forma-bag{position:fixed;inset:0 0 0 auto;margin:0;padding:0;width:min(100%,530px);height:100vh;height:100dvh;max-width:none;max-height:none;overflow:hidden;border:0;background:#f6f5ee;color:#191914;--pad:clamp(16px,4vw,32px);--rule:1px solid #19191438;font:16px/1.35 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-.025em;text-align:left;font-variant-numeric:tabular-nums;color-scheme:light}
    #forma-bag[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
    #forma-bag::backdrop{background:rgb(16 16 12 / .38)}
    #forma-bag *{box-sizing:border-box}
    #forma-bag :is(h2,h3,p,button){margin:0;padding:0;color:inherit;text-align:inherit;font:inherit;letter-spacing:inherit;text-transform:none}
    #forma-bag button{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;width:auto;height:auto;border:0;background:none;border-radius:0;cursor:pointer;touch-action:manipulation}
    #forma-bag button:focus-visible{outline:3px solid #191914;outline-offset:2px;box-shadow:0 0 0 2px #fff}
    #forma-bag button:hover{background:#e9e8dc}
    #forma-bag .fb-head,#forma-bag .fb-total,#forma-bag .fb-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    #forma-bag .fb-head{padding:max(18px,env(safe-area-inset-top)) var(--pad) 18px;border-bottom:1px solid}
    #forma-bag h2{font-size:clamp(32px,7vw,44px);letter-spacing:-.06em;font-weight:500;line-height:1.05}
    #forma-bag .fb-close{border:1px solid #19191450;border-radius:100%}
    #forma-bag .fb-close:hover{background:#ff5a16}
    #forma-bag .fb-lines{overflow:auto;overscroll-behavior:contain;padding:0 var(--pad);scroll-padding:8px}
    #forma-bag .fb-item{display:grid;grid-template-columns:30% 1fr;gap:clamp(12px,3vw,22px);padding:24px 0;border-bottom:var(--rule)}
    #forma-bag .fb-item:last-child{border:none}
    #forma-bag img{display:block;object-fit:contain;width:100%;height:100%;max-height:150px;align-self:center}
    #forma-bag h3{font-size:clamp(17px,4.7vw,22px);font-weight:600;letter-spacing:-.045em}
    #forma-bag .fb-caption{margin:4px 0 16px;color:#55554d;font-size:14px}
    #forma-bag .fb-step{display:flex;align-items:center;gap:0;border:var(--rule)}
    #forma-bag .fb-step button{font-size:21px}
    #forma-bag button:disabled{color:#797970;cursor:default;background:transparent}
    #forma-bag .fb-step span{min-width:26px;text-align:center}
    #forma-bag .fb-remove{font-size:13px;text-decoration:underline;text-underline-offset:4px}
    #forma-bag .fb-remove:hover{background:transparent;text-decoration-thickness:2px}
    #forma-bag .fb-foot{padding:20px var(--pad) max(20px,env(safe-area-inset-bottom));border-top:1px solid}
    #forma-bag .fb-total{font-size:24px;letter-spacing:-.045em;font-weight:500}
    #forma-bag .fb-continue{width:100%;margin-top:18px;background:#191914;color:#f6f5ee;justify-content:space-between;padding:0 18px;min-height:56px;font-weight:500}
    #forma-bag .fb-continue:hover{color:#191914;background:#ff5a16}
    #forma-bag .fb-empty{text-align:center;display:grid;align-content:center;justify-items:center;gap:16px;min-height:100%;padding:24px 0}
    #forma-bag .fb-empty img{width:65%;height:clamp(96px,23vh,165px);max-height:none}
    #forma-bag .fb-empty h3{font-size:26px;font-weight:500}
    #forma-bag .fb-sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    @media(max-width:370px){#forma-bag .fb-item{grid-template-columns:25% 1fr}#forma-bag .fb-row{gap:4px;flex-wrap:wrap}}
    @media(max-height:480px){#forma-bag .fb-head,#forma-bag .fb-foot{padding-block:8px}#forma-bag h2{font-size:28px}#forma-bag .fb-continue{margin-top:6px;min-height:44px}}
    @media(prefers-reduced-motion:no-preference){#forma-bag[open]{animation:fb-enter .26s cubic-bezier(.22,.74,.21,1)}@keyframes fb-enter{from{transform:translateX(100%)}}}
  `;
  document.head.append(sheet);
  const dialog = document.createElement('dialog');
  dialog.id = 'forma-bag';
  dialog.setAttribute('aria-labelledby','fb-title');
  dialog.innerHTML = `
    <div class="fb-head"><h2 id="fb-title">Your bag</h2>
      <button type="button" autofocus class="fb-close" data-action="close" aria-label="Close bag"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="1.6"/></svg></button>
    </div>
    <div class="fb-lines"></div>
    <div class="fb-foot">
      <div class="fb-total">Subtotal <span></span></div>
      <button type="button" data-action="close" class="fb-continue">Continue shopping <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true"><path d="M22 9H2m7-7L2 9l7 7" stroke="currentColor" stroke-width="1.6"/></svg></button>
    </div>
    <span class="fb-sr" role="status" aria-atomic="true"></span>`;
  document.body.append(dialog);
  const lines = dialog.querySelector('.fb-lines');
  const total = dialog.querySelector('.fb-total span');
  const status = dialog.querySelector('[role=status]');
  function row([name, count]) {
    return `<div class="fb-item" data-finish="${name}">
      <img src="${name.toLowerCase()}.webp" alt="">
      <div><div class="fb-row"><h3>FORMA C1</h3><span>${price(count)}</span></div>
        <p class="fb-caption">${name} · $349 each</p>
        <div class="fb-row">
          <div class="fb-step" role="group" aria-label="${name} quantity">
            <button type="button" aria-label="Decrease ${name} quantity" data-action="less" ${count===1?'disabled':''}>−</button>
            <span>${count}</span>
            <button type="button" aria-label="Increase ${name} quantity" data-action="more" ${count===999?'disabled':''}>+</button>
          </div>
          <button type="button" class="fb-remove" data-action="remove" aria-label="Remove ${name}">Remove</button>
        </div>
      </div>
    </div>`;
  }
  function update() {
    const units = [...quantity.values()].reduce((sum, n) => sum + n, 0);
    document.querySelectorAll('[data-bag-count]').forEach(node => { node.textContent = units; });
    total.textContent = price(units);
    status.textContent = `${units} ${units===1?'camera':'cameras'} in bag. Subtotal ${price(units)}.`;
    lines.innerHTML = units ? [...quantity].map(row).join('') :
      '<div class="fb-empty"><img src="citrus.webp" alt=""><h3>Your bag is empty</h3></div>';
  }
  function set(name, n) {
    if (!finishes.includes(name) || n < 0 || n > 999) return;
    if (n) quantity.set(name, n);
    else quantity.delete(name);
    try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(quantity))); } catch {}
    update();
  }
  function open() {
    if (dialog.open) return;
    opener = document.activeElement;
    dialog.showModal();
    lines.scrollTop = 0;
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open && opener?.isConnected) opener.focus({preventScroll:true});
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) return dialog.close();
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'close') return dialog.close();
    const item = button.closest('[data-finish]');
    const index = [...lines.children].indexOf(item);
    const name = item.dataset.finish;
    set(name, action === 'remove' ? 0 : quantity.get(name) + (action === 'more' ? 1 : -1));
    const next = lines.children[Math.min(index, quantity.size - 1)];
    const focus = next?.querySelector(`[data-action="${action}"]:enabled`) ||
      next?.querySelector('button:enabled') || dialog.querySelector('.fb-continue');
    focus.focus();
  });
  window.formaBag = {
    open,
    add(name) {
      if (!finishes.includes(name)) return;
      set(name, (quantity.get(name) || 0) + 1);
      open();
      lines.querySelector(`[data-finish="${name}"]`).scrollIntoView({block:'nearest'});
    }
  };
  update();
})();
