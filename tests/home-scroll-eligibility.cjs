const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/home/interactions.js'), 'utf8');
const marker = ';(() => {\n  const stops =';
const script = source.slice(source.lastIndexOf(marker));
assert(script.startsWith(marker));
function harness({desktop=true, coarse=false, touches=0, fits=true}={}) {
  const attrs = new Set(), handlers = {}, media = {};
  const home = {
    offsetHeight: 1000,
    querySelector(){return {};},
    toggleAttribute(name, force){ if(force) attrs.add(name); else attrs.delete(name); },
    removeAttribute(name){attrs.delete(name);},
    hasAttribute(name){return attrs.has(name);}
  };
  const header={offsetHeight:80};
  const stops=[{offsetHeight:fits?720:850,querySelector(){return{};},getBoundingClientRect(){return{bottom:1000};}}];
  const document={
    querySelectorAll:()=>stops,
    getElementById:id=>id==='home'?home:{hidden:true},
    querySelector:selector=>selector==='body > header'?header:{querySelectorAll:()=>[]},
    documentElement:{clientHeight:800},
    addEventListener:(name,fn)=>{handlers[name]=fn;}
  };
  const window={
    visualViewport:{scale:1,addEventListener(){}},
    addEventListener:(name,fn)=>{handlers[name]=fn;}
  };
  vm.runInNewContext(script,{
    document,window,navigator:{maxTouchPoints:touches},
    matchMedia(q){const state={matches:q.includes('min-width')?desktop:q.includes('any-pointer')?coarse:false,addEventListener(_e,fn){this.change=fn;}};media[q]=state;return state;},
    ResizeObserver:class{observe(){}},performance:{now:()=>0},innerHeight:800
  });
  return {attrs,handlers,media};
}
const cases=[
  [{},true],[{desktop:false},false],[{coarse:true},false],
  [{touches:1},false],[{fits:false},false]
];
for(const [options,expected] of cases){
  const h=harness(options);
  assert.equal(h.attrs.has('data-paged'),expected,JSON.stringify(options));
  assert(!h.handlers.touchstart && !h.handlers.touchend,'Native touch must not be intercepted');
  let prevented=false;
  h.handlers.wheel({deltaY:1,deltaX:0,deltaMode:0,cancelable:true,preventDefault(){prevented=true;}});
  assert.equal(prevented,expected,'Only eligible desktop wheel may be intercepted');
}
const h=harness();
const desktop=h.media['(min-width:901px) and (hover:hover) and (pointer:fine)'];
desktop.matches=false;desktop.change();
assert.equal(h.attrs.has('data-paged'),false);
desktop.matches=true;desktop.change();
assert.equal(h.attrs.has('data-paged'),true);
const coarse=h.media['(any-pointer:coarse)'];
coarse.matches=true;coarse.change();
assert.equal(h.attrs.has('data-paged'),false);
const css=fs.readFileSync(path.join(__dirname,'../src/home/page.css'),'utf8');
assert.match(css,/@media \(min-width:901px\) and \(hover:hover\) and \(pointer:fine\)\s*\{\s*html[^{}]*\{scroll-snap-type:y mandatory\}/);
assert(!css.includes('touch-action:pan-x pinch-zoom'));
console.log('PASS: 5 matched scroll eligibility scenarios, 3 dynamic changes, no touch interception');
