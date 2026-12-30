const find = selector => document.querySelector(selector);
const finishes = [...document.querySelectorAll('.options button')];
const images = [...document.querySelectorAll('.product img')];
const minimal = matchMedia('(prefers-reduced-motion: reduce)');
const stage = find('.stage');
const product = find('.product');
let finish = 0;
let touchStart;

function selectFinish(index) {
  finish = (index + finishes.length) % finishes.length;
  const selected = finishes[finish];
  finishes.forEach((button, i) => {
    button.setAttribute('aria-pressed', i === finish);
    images[i].setAttribute('aria-hidden', i !== finish);
  });
  find('output').textContent = selected.getAttribute('aria-label');
  find('.counter').textContent = '0' + (finish + 1) + ' / 03';
  document.documentElement.style.setProperty('--accent', getComputedStyle(selected).getPropertyValue('--swatch'));
}
finishes.forEach((button, index) => button.onclick = () => selectFinish(index));
stage.onpointerdown = e => { touchStart = e.clientX; };
stage.onpointercancel = () => { touchStart = undefined; };
stage.onpointerup = e => {
  const dx = e.clientX - touchStart;
  if (Math.abs(dx) > 35) selectFinish(finish - Math.sign(dx));
  touchStart = undefined;
};
stage.onpointermove = e => {
  if (minimal.matches || e.pointerType !== 'mouse') return;
  const bounds = stage.getBoundingClientRect();
  const x = (e.clientX - bounds.left) / bounds.width - .5;
  const y = (e.clientY - bounds.top) / bounds.height - .5;
  product.style.transform = 'translate(' + x * 3 + '%, ' + y * 3 + '%) rotate(' + x * 5 + 'deg)';
};
stage.onpointerleave = () => { product.style.transform = ''; };
find('#bag').onclick = () => window.formaBag.open();
find('#add').onclick = () => window.formaBag.add(['Citrus','Silver','Ocean'][finish]);

const details = [
  ['lens', 'The lens.', 'A wide 28 mm view keeps the street in the portrait. Open up to ƒ/2.8 as the light fades.', 'Engraved lens ring on the Citrus camera'],
  ['shutter', 'The shutter.', 'The raised red button sits just above the top plate. Find it by touch while you compose.', 'Red shutter and knurled dial on the Silver camera'],
  ['grip', 'The grip.', 'A narrow ridge of ribbed rubber gives your fingertips a place to rest.', 'Ribbed front grip on the Ocean camera']
];
let detail = 0;
function step(direction) {
  detail = (detail + direction + details.length) % details.length;
  const [file, title, caption, alt] = details[detail];
  const picture = find('.detail img');
  picture.src = file + '.webp';
  picture.alt = alt;
  find('.gallery-copy h2').textContent = title;
  find('.gallery-copy p').textContent = caption;
  find('.arrows span').textContent = '0' + (detail + 1) + ' / 03';
  if (!minimal.matches) {
    picture.getAnimations().forEach(a => a.cancel());
    picture.animate([{opacity:.55, transform:'scale(1.06)'},{opacity:1, transform:'scale(1)'}], {duration:380,easing:'ease-out'});
  }
}
find('.arrows button:first-child').onclick = () => step(-1);
find('.arrows button:last-child').onclick = () => step(1);

const viewer = find('#viewer');
const wrap = find('#canvas-wrap');
let model;
find('#exit3d').onclick = () => viewer.close();
function loadModel() {
  return new Promise((resolve, reject) => {
    const code = document.createElement('script');
    code.src = 'viewer.js';
    code.onload = () => resolve(window.loadForma(wrap));
    code.onerror = reject;
    document.head.append(code);
  });
}
find('#inspect').onclick = async () => {
  viewer.showModal();
  try {
    model ??= loadModel();
    const show = await model;
    if (viewer.open) show(finish);
  } catch {
    model = undefined;
    wrap.textContent = 'The 3D view needs WebGL 2. Close this window to explore the product photos.';
  }
};
