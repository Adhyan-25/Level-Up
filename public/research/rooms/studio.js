// The two builds use byte-identical Three.js modules. The report import map
// shares one copy, leaving the standalone submissions and their assets intact.
import * as T from './plain/vendor/three.module.min.js';
import {object, items, initial} from './plain/model.js';
import {catalog} from './coach/models.js';

export function mount(cards) {
  const model = document.querySelector('#model');
  const angle = document.querySelector('#angle');
  const zoom = document.querySelector('#zoom');
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setSize(1280,800,false);
  const camera = new T.OrthographicCamera(-1.6,1.6,1,-1,0.05,50);
  const scenes = cards.map(() => {
    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xfff4e7,2.1);
    const rim = new T.DirectionalLight(0xc6d2ff,2.2);
    key.position.set(-3,5,4);
    rim.position.set(2,3,-3);
    scene.add(key, rim, new T.HemisphereLight(0xf4f4ff,0xadabed,1.65));
    return scene;
  });
  const panels = cards.map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 800;
    return canvas.getContext('2d');
  });
  const assets = new Map();
  let pair;
  function select() {
    const id = model.value;
    if (!assets.has(id)) {
      const meshes = [
        object(id, items[id][4], initial().accent),
        catalog[id === 'station' ? 'desk' : id].make('#ff387f','#685aff')
      ];
      assets.set(id, meshes);
    }
    if (pair) pair.forEach((mesh,i)=>scenes[i].remove(mesh));
    pair = assets.get(id);
    pair.forEach((mesh,i)=>{
      scenes[i].add(mesh);
      panels[i].canvas.setAttribute('aria-label', (i ? 'Coach' : 'JustPrompt') + ' ' + model.selectedOptions[0].text);
    });
    update();
  }
  function draw() {
    const yaw = Number(angle.value)*Math.PI/180;
    const desk = model.value === 'station';
    const target = desk ? .81 : model.value === 'chair' ? .68 : .92;
    camera.position.set(6*Math.sin(yaw),target+(desk ? 2.15 : 1.45),6*Math.cos(yaw));
    camera.lookAt(0,target,0);
    camera.zoom = (desk ? .83 : model.value === 'chair' ? 1.12 : .90)*Number(zoom.value)/100;
    camera.updateProjectionMatrix();
    for (const [i,ctx] of panels.entries()) {
      const bg = ctx.createRadialGradient(640,350,30,640,350,800);
      bg.addColorStop(0,'#414058');
      bg.addColorStop(1,'#161623');
      ctx.fillStyle=bg;
      ctx.fillRect(0,0,1280,800);
      const y = new T.Vector3(0,0,0);
      renderer.render(scenes[i],camera);
      const floor=(1-y.project(camera).y)*400;
      ctx.save();
      ctx.translate(640,floor);
      ctx.scale((desk ? 550 : 270)*camera.zoom,80*camera.zoom);
      const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,'rgba(0,0,0,.55)');
      shadow.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=shadow;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
      ctx.drawImage(renderer.domElement,0,0);
    }
  }
  // No animation loop. One render per change even during pointer drags.
  let frame;
  function update(){
    if (!frame) frame = requestAnimationFrame(()=>{frame=0;draw()});
  }
  model.addEventListener('change',select);
  angle.addEventListener('input',update);
  zoom.addEventListener('input',update);
  document.querySelector('#reset').addEventListener('click',()=>{
    angle.value=angle.defaultValue;
    zoom.value=zoom.defaultValue;
    update();
  });
  select();
  panels.forEach(({canvas},i)=>{
    let start, heading;
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      start=e.clientX;
      heading=Number(angle.value);
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!e.isPrimary || !canvas.hasPointerCapture(e.pointerId))return;
      const degrees = heading - 300*(e.clientX-start)/canvas.clientWidth;
      angle.value=((degrees+180)%360+360)%360-180;
      update();
    });
    cards[i].draggable=false;
    cards[i].append(canvas);
  });
}
