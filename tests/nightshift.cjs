// Replay the planner interactions on each submitted build. No network required.
'use strict';
const {chromium}=require('playwright');
const {strict:assert}=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../public/research/nightshift');
const {sets}=require(path.join(root,'lineup.js'));
const {grade}=require(path.join(root,'grade.cjs'));
const base=process.argv[2] || 'https://levelup.invalid/';
const capture=process.env.CAPTURE_NIGHTSHIFT==='1';

async function run(browser,arm){
  const guided=arm==='coach';
  const folder=path.join(root,arm);
  const pageUrl=new URL('research/nightshift/'+arm+'/index.html',base);
  const errors=[];
  async function open(url=pageUrl.href,phone=false){
    const p=await browser.newPage({
      viewport:phone?{width:390,height:844}:{width:1280,height:800},
      reducedMotion:'reduce',hasTouch:phone,isMobile:phone
    });
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await p.route('**/*',route=>{
      const link=new URL(route.request().url());
      if(link.origin!==pageUrl.origin){errors.push(link.origin);return route.abort()}
      if(link.hostname!=='levelup.invalid')return route.continue();
      const file=path.resolve(folder,path.basename(link.pathname));
      if(!file.startsWith(folder+path.sep)||!fs.existsSync(file))return route.abort();
      return route.fulfill({path:file});
    });
    await p.goto(url);
    await p.evaluate(()=>document.fonts.ready);
    return p;
  }
  async function snap(p,suffix){
    if(!capture)return;
    await p.mouse.move(0,0);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const session=await p.context().newCDPSession(p);
    const {data}=await session.send('Page.captureScreenshot',{format:'webp',quality:91});
    fs.writeFileSync(path.join(root,arm+suffix+'.webp'),Buffer.from(data,'base64'));
    await session.detach();
  }
  const engine=require(path.join(folder,'engine.js'));
  const checks=grade(engine);
  const failed=checks.flatMap((ok,i)=>ok?[]:[i]);
  const recorded=JSON.parse(fs.readFileSync(path.join(root,'timing.json'))).results.find(r=>r.arm===arm);
  assert.deepEqual(failed,recorded.failedIndices);
  console.log(arm,'route checks',checks.filter(Boolean).length);
  const p=await open();
  const dialog=p.locator('dialog');
  const step=guided?'#stepFree':'#step';
  const now=guided?'#onNow':'#now';
  const cards=p.locator(guided?'#tracks .set':'#rows .act');
  const details=name=>cards.filter({hasText:name}).locator('.details').first();
  const close=async()=>{if(await dialog.isVisible())await p.keyboard.press('Escape')};
  async function edit(name,action,keyboard=false){
    const button=details(name);
    if(keyboard)await button.press('Enter');else await button.click();
    await dialog.waitFor();
    assert.match(await dialog.innerText(),new RegExp(name,'i'));
    const choice=dialog.getByRole('button',{name:action}).first();
    if(keyboard){
      for(let i=0;i<10&&!await choice.evaluate(el=>el===document.activeElement);i++)await p.keyboard.press('Tab');
      assert(await choice.evaluate(el=>el===document.activeElement && el.matches(':focus-visible')));
      await p.keyboard.press('Enter');
    }else await choice.click();
    await close();
  }
  const route=async()=>{await p.locator('button#route').click();await dialog.waitFor();return dialog.innerText()};
  const toggle=id=>p.locator('label').filter({has:p.locator(id)}).click();
  await snap(p,'');
  assert.equal(await cards.count(),16);
  for(const s of sets)assert(await details(s.name).isVisible(),s.name);
  const geometry=await cards.evaluateAll(nodes=>nodes.map(n=>[n.querySelector('strong').textContent,n.offsetLeft,n.offsetWidth]));
  // All four tracks share the same minute scale. Allow rounding and a small card gutter.
  const scale=geometry.find(([name])=>name==='Afterimage')[1]/350;
  assert(scale>1);
  for(const [name,left,width] of geometry){
    const set=sets.find(s=>s.name===name);
    assert(Math.abs(left-set.start*scale)<4,name+' start');
    assert(Math.abs(width-(set.end-set.start)*scale)<9,name+' length');
  }
  await p.locator('#search').fill('iris');
  await p.locator('#stage').selectOption({label:'Bloom'});
  assert(await details('Iris FM').isVisible());
  await p.locator('#stage').selectOption({label:'Echo'});
  assert(!await details('Iris FM').isVisible());
  await p.locator('#stage').selectOption('all');
  await p.locator('#search').fill('');
  assert(await details('Kite Theory').isVisible());
  await edit('Iris FM',/want/i,true);
  assert.equal(await p.locator('#count').textContent(),'1');
  assert(await p.evaluate(()=>document.activeElement.matches(':focus-visible')));
  await edit('Iris FM',/must/i);
  await edit('Iris FM',/remove/i);
  assert.equal(await p.locator('#count').textContent(),'0');
  await edit('Iris FM',/must/i);
  await edit('Kite Theory',/must/i);
  const normal=await route();
  assert.match(normal,/Iris FM[\s\S]*Kite Theory/i);
  assert.match(normal,/5\s*m/i);
  await close();
  await toggle(step);
  const conflict=await route();
  assert.match(conflict,/must[\s\S]*can.t/i);
  assert.match(conflict,/10\s*m/i);
  await snap(p,'-clash');
  await close();
  await edit('Kite Theory',/remove/i);
  assert.match(await route(),/Best route[\s\S]*Iris FM/i);
  await close();
  await toggle('#live');
  assert.match(await details('Luma').innerText(),/21:50/);
  assert.match(await details('Nova Twin').getAttribute('aria-label')||await details('Nova Twin').innerText(),/cancel/i);
  await p.locator('button#undo').click();
  assert(!await p.locator('#live').isChecked());
  assert.equal(await p.locator('#count').textContent(),'1');
  await p.locator('button#undo').click();
  assert.equal(await p.locator('#count').textContent(),'2');
  await toggle('#live');
  async function restored(tab){
    assert(await tab.locator('#live').isChecked());
    assert(await tab.locator(step).isChecked());
    assert.equal(await tab.locator('#count').textContent(),'2');
    await tab.locator('button#route').click();
    const text=await tab.locator('dialog').innerText();
    for(const re of [/Iris FM/i,/Kite Theory/i,/10\s*m/i])assert.match(text,re);
    await tab.keyboard.press('Escape');
  }
  await p.reload();
  await restored(p);
  await p.locator('button#share').click();
  const link=await dialog.locator('input,textarea').first().inputValue();
  assert.equal(new URL(link).origin,pageUrl.origin);
  const fresh=await open(link);
  await restored(fresh);
  await fresh.close();
  await close();
  const scrub=p.locator('#scrub');
  await scrub.press('Home');
  assert.match(await p.locator(now).innerText(),/Vela/i);
  const box=await scrub.boundingBox();
  const y=box.y+box.height/2;
  await p.mouse.move(box.x+8,y);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.92,y,{steps:12});await p.mouse.up();
  assert.match(await p.locator(now).innerText(),/Afterimage/i);
  await scrub.press('Home');
  assert.match(await p.locator(now).innerText(),/Vela/i);
  await p.close();
  const mobile=await open(pageUrl.href,true);
  await snap(mobile,'-phone');
  await mobile.setViewportSize({width:320,height:568});
  assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.locator('button#route').tap();
  await mobile.locator('dialog').waitFor();
  await mobile.getByRole('button',{name:'Close',exact:true}).first().tap();
  await mobile.locator('button#share').tap();
  await mobile.locator('dialog').waitFor();
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log(arm,'interaction replay complete');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const arm of ['plain','coach']){
      try{await run(browser,arm)}
      catch(e){console.error(arm,e);process.exitCode=1}
    }
  }finally{await browser.close()}
})();
