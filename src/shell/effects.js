// Pixel effects: bursts, page dissolves, the headline wave and the hills you can plant.
// Loaded after the intro, and only when motion is welcome. Nothing here carries information.
(() => {
  const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const hero=document.querySelector('#home > .intro'),scene=hero.querySelector('.scene');
  const store={
    get(key){try{return localStorage.getItem(key)}catch{return null}},
    set(key,value){try{localStorage.setItem(key,value)}catch{}}
  };
  const still=()=>reduced.matches||root.hasAttribute('data-still');
  const svg=(tag,attrs)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const key in attrs)el.setAttribute(key,attrs[key]);
    return el;
  };

  /* One canvas draws everything short-lived. It sleeps when nothing is moving. */
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.id='sparks';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
  document.body.append(canvas);
  const U=4,limes=['#c1f44d','#a9d63c','#55800f','#1e231a'];
  let bits=[],veil=null,frame=0,last=0;
  function wake(){
    if(frame)return;
    canvas.width=root.clientWidth;canvas.height=innerHeight;canvas.hidden=false;
    last=performance.now();frame=requestAnimationFrame(draw);
  }
  function rest(){cancelAnimationFrame(frame);frame=0;bits=[];veil=null;canvas.hidden=true}
  function draw(now){
    const dt=Math.min(.04,(now-last)/1000);last=now;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(veil){
      const t=(now-veil.start)/veil.time;
      if(t>=1)veil=null;
      else for(const cell of veil.cells)if(cell.at>t){
        ctx.fillStyle=cell.at-t<.09?'#c1f44d':'#f8f9ef';
        ctx.fillRect(cell.x,cell.y,veil.size,veil.size);
      }
    }
    bits=bits.filter(bit=>(bit.life-=dt)>0);
    for(const bit of bits){
      bit.vy+=bit.g*dt;bit.x+=bit.vx*dt;bit.y+=bit.vy*dt;
      const size=bit.life<.14?U:bit.size;
      ctx.fillStyle=bit.color;
      ctx.fillRect(Math.round(bit.x/U)*U,Math.round(bit.y/U)*U,size,size);
    }
    if(bits.length||veil)frame=requestAnimationFrame(draw);else rest();
  }
  function burst(x,y,count=12,{colors=limes,speed=210,g=620,life=.5}={}){
    if(still())return;
    wake();
    for(let i=0;i<count&&bits.length<240;i++){
      const angle=Math.PI*2*(i+Math.random())/count,power=speed*(.45+Math.random()*.55);
      bits.push({x,y,vx:Math.cos(angle)*power,vy:Math.sin(angle)*power-speed*.45,g,
        life:life*(.6+Math.random()*.4),size:Math.random()<.35?U*2:U,color:colors[i%colors.length]});
    }
  }
  function center(el){const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}

  addEventListener('click',event=>{
    const control=event.target.closest?.('a[href],button,summary,[role=button]');
    if(!control||control.closest('.plant,#initial-loader'))return;
    const [x,y]=event.detail&&event.clientX?[event.clientX,event.clientY]:center(control);
    if(control.hasAttribute('download'))burst(x,y,48,{speed:420,g:760,life:1.1});
    else burst(x,y);
  },true);

  /* A new page assembles from blocks, left to right. The page underneath is live at once. */
  const pageNow=()=>{const el=document.getElementById(location.hash.slice(1));return el?.classList.contains('page')?el.id:'home'};
  let page=pageNow();
  addEventListener('hashchange',()=>{
    const next=pageNow();
    if(next===page)return;
    page=next;
    if(still()||document.body.classList.contains('tour-running'))return;
    wake();
    const size=canvas.width<600?28:44,cells=[];
    const nav=document.querySelector('body>header nav');
    const top=document.querySelector('body>header .head').getBoundingClientRect().bottom+2;
    const bottom=getComputedStyle(nav).position==='fixed'?nav.getBoundingClientRect().top:canvas.height;
    for(let y=top;y<bottom;y+=size)for(let x=0;x<canvas.width;x+=size){
      const height=Math.min(size,bottom-y);
      if(height>=size)cells.push({x,y,at:.12+.5*x/canvas.width+Math.random()*.38});
    }
    veil={start:performance.now(),time:420,size,cells};
  });

  /* The headline hops letter by letter. Its box, name and line breaks stay put. */
  const title=hero.querySelector('h1');
  title.setAttribute('aria-label',title.textContent.trim());
  for(const node of [...title.childNodes]){
    const line=node.nodeType===3?document.createElement('span'):node;
    const text=node.textContent.trim();
    line.setAttribute('aria-hidden','true');
    line.replaceChildren(...[...text].map(letter=>{const i=document.createElement('i');i.textContent=letter;return i}));
    if(line!==node)node.replaceWith(line,' ');
  }
  const letters=[...title.querySelectorAll('i')];
  function hop(letter,delay=0){
    if(still()||letter.hopping||!letter.animate)return;
    letter.hopping=true;
    const jump=letter.animate(
      [{transform:'none'},{transform:'translateY(-.16em)',offset:.35},{transform:'none',offset:.8},{transform:'scaleY(.94)',offset:.9},{transform:'none'}],
      {duration:420,delay,easing:'steps(7)'});
    jump.onfinish=jump.oncancel=()=>{letter.hopping=false};
  }
  const wave=()=>letters.forEach((letter,i)=>hop(letter,i*45));
  title.addEventListener('pointerover',event=>{if(event.target.localName==='i')hop(event.target)});
  title.addEventListener('click',wave);

  /* The comparison slides once by itself, so it reads as something to drag. */
  const display=hero.querySelector('.lab-display'),wipe=display.querySelector('.lab-wipe');
  let demo=0;
  function stopDemo(){if(demo){cancelAnimationFrame(demo);demo=0;display.style.setProperty('--cut',wipe.value+'%')}}
  function showSlide(){
    const start=performance.now();
    demo=requestAnimationFrame(function step(now){
      const t=Math.min(1,(now-start)/1500);
      if(still())return stopDemo();
      display.style.setProperty('--cut',Number(wipe.value)+Math.round(Math.sin(t*Math.PI*2)*(1-t)*26)+'%');
      if(t<1)demo=requestAnimationFrame(step);else stopDemo();
    });
  }
  for(const type of ['pointerdown','keydown','focus'])wipe.addEventListener(type,stopDemo);
  let dust=0;
  wipe.addEventListener('input',()=>{
    stopDemo();
    if(performance.now()-dust<60)return;
    dust=performance.now();
    const r=display.getBoundingClientRect();
    burst(r.left+r.width*wipe.value/100,r.top+r.height/2+(Math.random()-.5)*r.height*.6,3,{speed:120,g:380,life:.4});
  });

  /* Plant the hills. The same seed always grows the same plant, and a visit keeps its trees. */
  const grove=scene.querySelector('.grove');
  const plants=[
    ['#526941','M4 11h1v-1h-1z','#64831f','M1 10h7v-2h-7zM2 8h5v-2h-5zM3 6h3v-2h-3zM4 4h1v-2h-1z'],
    ['#526941','M4 11h1v-3h-1z','#789451','M2 8h5v-1h1v-3h-1v-1h-5v1h-1v3h1z'],
    ['#55800f','M4 11h1v-5h-1zM5 9h1v-1h-1z','#fff6c7','M3 6h3v-3h-3z','#e0a92e','M4 5h1v-1h-1z'],
    ['#f3ead0','M4 11h2v-3h-2z','#c9553b','M2 8h6v-2h-1v-1h-4v1h-1z','#fff','M3 7h1v-1h-1zM6 7h1v-1h-1z']
  ];
  let seeds=(store.get('level-up-grove')||'').split(',').filter(s=>/^\d{1,3}:[0-3]$/.test(s)).slice(-36);
  function grow(seed,fresh){
    const [at,kind]=seed.split(':').map(Number),plant=plants[kind];
    const el=svg('svg',{viewBox:'0 0 9 11','shape-rendering':'crispEdges'});
    for(let i=0;i<plant.length;i+=2)el.append(svg('path',{fill:plant[i],d:plant[i+1]}));
    el.style.left=at/10+'%';
    if(fresh)el.classList.add('fresh');
    grove.append(el);
    while(grove.children.length>36)grove.firstChild.remove();
  }
  seeds.forEach(seed=>grow(seed));
  const plant=document.createElement('button');
  plant.type='button';plant.className='plant';
  plant.setAttribute('aria-label','Plant something on the hills');
  if(!seeds.length)plant.dataset.hint='';
  plant.addEventListener('click',event=>{
    const r=scene.getBoundingClientRect();
    const x=event.detail?event.clientX-r.left:r.width*(.06+Math.random()*.8);
    const seed=Math.round(Math.max(0,Math.min(.99,x/r.width))*1000)+':'+Math.floor(Math.random()*plants.length);
    seeds=[...seeds,seed].slice(-36);
    store.set('level-up-grove',seeds.join());
    delete plant.dataset.hint;
    grow(seed,!still());
    burst(r.left+x,r.bottom-parseFloat(getComputedStyle(grove).bottom),10,{speed:160,colors:['#1e231a','#526941','#c1f44d']});
  });

  /* Sections play their entrance once, and scenery only runs while it is on screen. */
  const watch=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting,intersectionRatio} of entries){
      target.toggleAttribute('data-on',isIntersecting);
      if(intersectionRatio>=.2)target.setAttribute('data-seen','');
    }
  },{threshold:[0,.2]});
  document.querySelectorAll('#home .home-stop').forEach(stop=>watch.observe(stop));

  /* Anything that keeps moving can be paused, and the choice is remembered. */
  const pause=document.createElement('button');
  pause.type='button';pause.className='still-toggle';
  pause.append(svg('svg',{viewBox:'0 0 9 9','aria-hidden':'true','shape-rendering':'crispEdges'}));
  const icon=pause.firstChild.appendChild(svg('path',{}));
  function setStill(on){
    root.toggleAttribute('data-still',on);
    pause.setAttribute('aria-label',on?'Play motion':'Pause motion');
    pause.title=on?'Play motion':'Pause motion';
    icon.setAttribute('d',on?'M2 1h2v7h-2zM4 2h2v5h-2zM6 3h1v3h-1z':'M1 1h3v7h-3zM5 1h3v7h-3z');
    if(on)rest();
  }
  pause.addEventListener('click',()=>{
    const on=!root.hasAttribute('data-still');
    setStill(on);store.set('level-up-still',on?'1':'');
  });
  setStill(store.get('level-up-still')==='1');
  hero.append(plant,pause);
  root.setAttribute('data-effects','');
  reduced.addEventListener('change',()=>{root.toggleAttribute('data-effects',!reduced.matches);if(reduced.matches)rest()});

  if(page==='home'&&!still()){wave();setTimeout(()=>{if(scrollY<40&&document.activeElement!==wipe&&!still())showSlide()},900)}
})();
