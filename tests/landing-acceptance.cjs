'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const dist=path.resolve(process.argv[2]||path.join(__dirname,'../dist'));
const origin='http://levelup.invalid', base=origin+'/index.html';
const asset='forma/plain.webp';
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',woff2:'font/woff2',mp4:'video/mp4',pdf:'application/pdf'};
const manifest=new Map(), changed=[];
function scan(dir=''){
  for(const e of fs.readdirSync(path.join(dist,dir),{withFileTypes:true})){
    const rel=path.posix.join(dir,e.name);
    if(e.isDirectory())scan(rel);
    else if(e.isFile()){
      const file=path.join(dist,rel),s=fs.statSync(file);
      manifest.set(rel,{file,size:s.size,mtime:s.mtimeMs});
    }
  }
}
function capture(rel){
  const x=manifest.get(rel);
  if(!x)return null;
  if(x.bytes)return x.bytes;
  const before=fs.statSync(x.file);
  if(before.size!==x.size||before.mtimeMs!==x.mtime){changed.push(rel);throw Error('Asset changed since snapshot: '+rel)}
  const bytes=fs.readFileSync(x.file), after=fs.statSync(x.file);
  if(after.size!==x.size||after.mtimeMs!==x.mtime){changed.push(rel);throw Error('Asset changed while capturing: '+rel)}
  x.bytes=bytes;return bytes;
}
scan();
for(const rel of manifest.keys())if(!rel.includes('/')||rel.startsWith('vendor/')||rel===asset||rel==='forma/everything.webp') {
  if(!/\.(mp4|zip|pdf|srt)$/i.test(rel))capture(rel);
}
const passed=[], failed=[];
function check(name,fn){
  try{fn();passed.push(name)}catch(e){failed.push([name,e.message])}
}
async function group(name,fn){
  try{await fn();passed.push(name)}catch(e){failed.push([name,e.message.split('\n').slice(0,3).join(' ')])}
}
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function ready(p){
  await p.goto(base+'#home',{waitUntil:'domcontentloaded'});
  await p.locator('#initial-loader').waitFor({state:'hidden',timeout:15000});
}
async function visibleAfterNav(p,selector,target,hash,sheet){
  await p.locator(selector).click();
  await frames(p);
  const state=await p.evaluate(({target,hash,sheet})=>{
    const el=document.querySelector(target);
    return {
      hash:location.hash,
      sheet:document.querySelector('#research')?.dataset.current,
      visible:!!el?.getClientRects().length&&getComputedStyle(el).visibility==='visible',
      inert:!!el?.closest('[inert]'),
      splash:document.querySelector('#initial-loader').hidden,
      animation:el?.closest('.page')&&getComputedStyle(el.closest('.page')).animationName
    };
  },{target,hash,sheet});
  assert.equal(state.hash,hash); if(sheet)assert.equal(state.sheet,sheet);
  assert(state.visible&&!state.inert&&state.splash,JSON.stringify(state));
  return state;
}
async function browserPage(b,{width=1280,reducedMotion='no-preference',gate,abort=false}={}){
  const c=await b.newContext({viewport:{width,height:850},reducedMotion,serviceWorkers:'block'});
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
    let rel=decodeURIComponent(u.pathname).replace(/^\/+/, '')||'index.html';
    if(rel.endsWith('/'))rel+='index.html';
    if(rel===asset&&abort)return r.abort('failed');
    if(rel===asset&&gate){gate.seen();await gate.promise}
    try{
      const bytes=capture(rel);
      if(!bytes)return r.fulfill({status:404,body:'Missing local asset'});
      return r.fulfill({status:200,contentType:types[rel.split('.').pop()]||'application/octet-stream',body:bytes});
    }catch(e){return r.abort('failed')}
  });
  const p=await c.newPage();p.setDefaultTimeout(7000);
  return {p,c};
}
async function landing(p,name){
  await p.locator('#home-scores').waitFor();
  assert.deepEqual(await p.locator('#home-scores strong').allTextContents(),['Just prompt','With Coach']);
  await p.locator('.lab-switch').click();
  const labels=await p.locator('#home .lab-result').allTextContents();
  const links=await p.locator('#home .lab-screen-link').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('href'),n.getAttribute('aria-label')]));
  const kicker=await p.locator('#home .lab-kicker span').first().textContent();
  check(name+' monitor labels',()=>assert.deepEqual(labels.map(s=>s.trim()),['Just Prompt','Optimized']));
  check(name+' monitor destinations',()=>assert.deepEqual(links.map(x=>x[0]),['forma/plain/index.html','forma/everything/index.html']));
  check(name+' accessible monitor names',()=>assert.deepEqual(links.map(x=>x[1]),['Open Just Prompt store','Open Optimized store']));
  check(name+' different workflows label',()=>assert.equal(kicker.trim().toLowerCase(),'different workflows'));
  const prior=await p.locator('#home-lab-status,#home .method-note,#home-preview-motion').count();
  check(name+' old instructional controls removed',()=>assert.equal(prior,0));
  const wordCounts=await p.locator('#studies .landing-card p').evaluateAll(nodes=>nodes.map(n=>n.textContent.trim().split(/\s+/).length));
  check(name+' card descriptions shortened',()=>assert(wordCounts.reduce((n,x)=>n+x,0)<155,'Old baseline has 155 description words'));
  await group(name+' actual accessible link roles',async()=>{
    assert.equal(await p.getByRole('link',{name:'Open Just Prompt store',exact:true}).count(),1);
    assert.equal(await p.getByRole('link',{name:'Open Optimized store',exact:true}).count(),1);
  });
  console.log(name+' card-description word counts:',wordCounts);
  await group(name+' loaded preview images remain visibly usable',()=>p.waitForFunction(()=>[...document.querySelectorAll('#home .store-preview')].length===2&&[...document.querySelectorAll('#home .store-preview')].every(img=>img.complete&&img.naturalWidth>0&&getComputedStyle(img).visibility==='visible'&&img.getClientRects().length),{},{timeout:7000}));
}
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}}
(async()=>{
  const b=await chromium.launch({channel:'chrome',chromiumSandbox:true,headless:true});
  try{
    for(const width of [1280,390]){
      const {p,c}=await browserPage(b,{width});
      try{
        await ready(p);
        await landing(p,width+' landing');
        await group(width+' GitHub replaces Quick tour',async()=>{
          assert.equal(await p.locator('#quick-tour,#home-quick-tour,.walk-controls').count(),0);
          const star=p.locator('header').getByRole('link',{name:'Star on GitHub',exact:true});
          assert(await star.isVisible());
          assert.equal(await star.getAttribute('href'),'https://github.com/Adhyan-25/Level-Up');
          assert.equal(await star.getAttribute('target'),'_blank');
          assert.match(await star.getAttribute('rel'),/\bnoopener\b/);
        });
        await group(width+' ordinary route clicks render without artificial wait',async()=>{
          await visibleAfterNav(p,'header nav [href="#research"]','#catSearch','#research','catalog');
          await visibleAfterNav(p,'#open-tips','#prompt-comparison','#research','tips');
          await visibleAfterNav(p,'#open-coach','#coachTasks','#research','coach');
          await visibleAfterNav(p,'header nav [href="#results"]','#results h1','#results');
        });
      }finally{await c.close()}
    }
    await group('reduced-motion route readiness',async()=>{
      const {p,c}=await browserPage(b,{reducedMotion:'reduce'});
      try{
        await ready(p);
        const state=await visibleAfterNav(p,'#open-coach','#coachTasks','#research','coach');
        assert.equal(state.animation,'none');
        await visibleAfterNav(p,'header nav [href="#results"]','#results h1','#results');
      }finally{await c.close()}
    });
    await group('slow real preview is local/nonblocking; no stale route',async()=>{
      const pending=deferred(),seen=deferred(),gate={promise:pending.promise,seen:seen.resolve};
      const {p,c}=await browserPage(b,{gate});
      try{
        await ready(p);
        let timeout;try{await Promise.race([seen.promise,new Promise((_,rej)=>{timeout=setTimeout(()=>rej(Error('Preview request was not intercepted')),7000)})])}finally{clearTimeout(timeout)}
        await p.locator('.lab-switch').click();
        const screen=p.locator('#home .lab-screen').first();
        const img=screen.locator('.store-preview');
        assert.equal(await img.evaluate(i=>i.complete),false,'held actual image unexpectedly completed');
        const placeholder=await screen.locator('.lab-wait').isVisible()||await screen.getAttribute('aria-busy')==='true';
        assert(placeholder,'pending asset has no local loading state');
        await visibleAfterNav(p,'#open-coach','#coachTasks','#research','coach');
        pending.resolve();
        await p.waitForFunction(()=>document.querySelector('#home .store-preview')?.complete);
        assert.equal(await p.evaluate(()=>location.hash),'#research');
        assert(await p.locator('#coachTasks').isVisible());
      }finally{pending.resolve();await c.close()}
    });
    await group('failed real preview stops reporting loading; controls still work',async()=>{
      const {p,c}=await browserPage(b,{abort:true});
      try{
        await ready(p);
        await p.locator('.lab-switch').click();
        const screen=p.locator('#home .lab-screen').first();
        await p.waitForFunction(()=>{const i=document.querySelector('#home .store-preview');return i?.complete&&!i.naturalWidth});
        const waiting=await screen.locator('.lab-wait').isVisible();
        const text=await screen.innerText();
        await visibleAfterNav(p,'#open-coach','#coachTasks','#research','coach');
        assert(!waiting||!/opening|loading/i.test(text),'Failed preview still reports loading: '+text);
        assert.notEqual(await screen.getAttribute('aria-busy'),'true');
      }finally{await c.close()}
    });
  }finally{await b.close()}
  console.log(JSON.stringify({snapshot:dist,manifestFiles:manifest.size,passed,failed,changed},null,2));
  if(failed.length||changed.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
