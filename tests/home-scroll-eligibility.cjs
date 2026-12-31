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
for(const options of [{},{desktop:false},{coarse:true},{touches:1},{fits:false}]){
  const h=harness(options);
  assert(!h.attrs.has('data-paged'));
  for(const event of ['wheel','touchstart','touchmove','touchend'])assert(!h.handlers[event],event);
}
const css=fs.readFileSync(path.join(__dirname,'../src/home/page.css'),'utf8');
assert.doesNotMatch(css,/scroll-snap-type|data-paged/);
console.log('Native scrolling for all input types');
