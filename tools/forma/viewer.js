import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import model from './packed.js';

window.loadForma = async function (wrap) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .02, 100);
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const environment = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = environment.fromScene(room, .04).texture;
  environment.dispose();
  room.dispose();
  const bytes = Uint8Array.from(atob(model), c => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const file = await new Response(stream).arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(file, '');
  let shell;
  gltf.scene.traverse(object => {
    if (object.material?.name === 'Citrus') shell = object.material;
  });
  scene.add(gltf.scene);
  const key = new THREE.DirectionalLight(0xfff7ef, 1.8);
  key.position.set(-2, 5, 4);
  scene.add(key);
  const canvas = renderer.domElement;
  wrap.replaceChildren(canvas);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minDistance = 4.1;
  orbit.maxDistance = 16;
  const render = () => renderer.render(scene, camera);
  orbit.addEventListener('change', render);
  function reset() {
    camera.position.set(-3.1, 2.9, 7.9).setLength(Math.max(8.4, 9.3 / camera.aspect));
    orbit.update();
    render();
  }
  function resize() {
    if (!wrap.clientHeight) return;
    camera.aspect = wrap.clientWidth / wrap.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
    render();
  }
  new ResizeObserver(resize).observe(wrap);
  function turn(direction) {
    camera.position.applyAxisAngle(new THREE.Vector3(0,1,0), direction * Math.PI / 6);
    orbit.update();
  }
  document.querySelector('#left').onclick = () => turn(-1);
  document.querySelector('#right').onclick = () => turn(1);
  document.querySelector('#reset').onclick = reset;
  return index => {
    shell.color.setRGB(...[[1,.105,.002],[.59,.61,.60],[.018,.22,.74]][index]);
    resize();
    reset();
  };
};
