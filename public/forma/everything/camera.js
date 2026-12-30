const find = selector => document.querySelector(selector);
const finishes = [...document.querySelectorAll('.options button')];
const images = [...document.querySelectorAll('.product img')];
const minimal = matchMedia('(prefers-reduced-motion: reduce)');
const stage = find('.stage');
const product = find('.product');
let finish = 0;
let touchStart;

function selectFinish(index) {
  const previous=finish;
  finish = (index + finishes.length) % finishes.length;
  const selected = finishes[finish];
  finishes.forEach((button, i) => {
    button.setAttribute('aria-pressed', i === finish);
    images[i].setAttribute('aria-hidden', i !== finish);
  });
  find('output').textContent = selected.getAttribute('aria-label');
  find('.counter').textContent = '0' + (finish + 1) + ' / 03';
  document.documentElement.style.setProperty('--accent', getComputedStyle(selected).getPropertyValue('--swatch'));
  if(previous!==finish) find('.dial')?.style.setProperty('--dial-angle',String(finish*24)+'deg');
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
let detail = 0, requestedDetail = 0, detailRequest = 0;
function cancelGalleryMotion(){
  [find('.detail img'),find('.gallery-copy h2'),find('.gallery-copy p')].forEach(el=>el?.getAnimations().forEach(animation=>animation.cancel()));
}
minimal.addEventListener('change',e=>{if(e.matches){cancelGalleryMotion();product.style.transform='';}});
async function step(direction) {
  requestedDetail = (requestedDetail + direction + details.length) % details.length;
  const next=requestedDetail, request=++detailRequest;
  const [file, title, caption, alt] = details[next];
  const picture=find('.detail img'), holder=picture.parentElement;
  const copy=find('.gallery-copy'), heading=copy.querySelector('h2'), description=copy.querySelector('p');
  let status=copy.querySelector('.gallery-status');
  if(!status){status=document.createElement('span');status.className='gallery-status';status.setAttribute('role','status');copy.append(status);}
  status.textContent='';
  holder.setAttribute('aria-busy','true');
  const image=new Image();
  image.src=file+'.webp';
  try{await image.decode();}catch{
    if(request===detailRequest){holder.setAttribute('aria-busy','false');requestedDetail=detail;status.textContent='Image unavailable. Try again.';}
    return;
  }
  if(request!==detailRequest)return;
  detail=next;
  holder.setAttribute('aria-busy','false');
  cancelGalleryMotion();
  picture.src = file + '.webp';
  picture.alt = alt;
  heading.textContent = title;
  description.textContent = caption;
  find('.arrows span').textContent = '0' + (detail + 1) + ' / 03';
  if (!minimal.matches) {
    picture.animate([{opacity:.65,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:300,easing:'ease-out'});
    [heading,description].forEach(el=>el.animate([{opacity:.55,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'ease-out'}));
  }
}
find('.arrows button:first-child').onclick = () => step(-1);
find('.arrows button:last-child').onclick = () => step(1);

const viewer = find('#viewer');
const wrap = find('#canvas-wrap');
const modelControls = ['#left','#reset','#right'].map(find);
let model, request = 0;
function modelState(state, message) {
  const busy = state === 'loading';
  wrap.dataset.modelState = state;
  wrap.setAttribute('aria-busy', String(busy));
  modelControls.forEach(button => button.disabled = state !== 'ready');
  if (message) {
    const status = document.createElement('span');
    status.className = 'model-status';
    status.setAttribute('role','status');
    status.textContent = message;
    if (busy) {
      const poster = document.createElement('img');
      poster.className = 'model-poster';
      poster.src = images[finish].getAttribute('src');
      poster.alt = '';
      poster.width = 1120;
      poster.height = 870;
      poster.decoding = 'async';
      wrap.replaceChildren(poster,status);
    } else {
      wrap.replaceChildren(status);
    }
  }
}
modelControls.forEach(button => button.disabled = true);
find('#exit3d').onclick = () => viewer.close();
async function loadModel() {
  if (typeof window.loadForma !== 'function') {
    await new Promise((resolve,reject) => {
      const code = document.createElement('script');
      code.src = 'viewer.js';
      code.onload = resolve;
      code.onerror = () => { code.remove(); reject(new Error('Viewer script unavailable.')); };
      document.head.append(code);
    });
  }
  return window.loadForma(wrap);
}
find('#inspect').onclick = async () => {
  const id = ++request;
  viewer.showModal();
  try {
    if (!model) {
      modelState('loading','Loading the model.');
      model = loadModel();
    } else {
      const poster = wrap.querySelector('.model-poster');
      if (poster) poster.src = images[finish].getAttribute('src');
    }
    const show = await model;
    if (viewer.open && id === request) {
      show(finish);
      modelState('ready');
    }
  } catch {
    if (id !== request) return;
    model = undefined;
    modelState('error','The 3D view is unavailable. Close and retry, or explore the product photos.');
  }
};
