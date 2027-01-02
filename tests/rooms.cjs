// Match the Home preview and comparison player to the same two submitted builds.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { names, score } = require('../public/research/rooms/grade.cjs');
const root = path.resolve(__dirname, '../dist');
const folder = path.join(root, 'research/rooms');
const study = JSON.parse(fs.readFileSync(path.join(folder, 'results.json')));
const base = process.argv[2] || 'https://levelup.invalid/';
const arms = ['plain','coach'];

async function compare(browser,width,height) {
  const phone = width < 700;
  const p = await browser.newPage({
    viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'
  });
  p.setDefaultTimeout(25000);
  const errors = [], loads = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{
    if(r.url().includes('/research/rooms/')) loads.push(r.url());
  });
  if(!process.argv[2]) await p.route('**/*',route=>{
    const u = new URL(route.request().url());
    const file = path.resolve(root, '.' + (u.pathname.endsWith('/') ? u.pathname+'index.html' : u.pathname));
    if (u.origin!==new URL(base).origin || !file.startsWith(root+path.sep) || !fs.existsSync(file))
      return route.abort();
    return route.fulfill({path:file});
  });
  const noWebGL = () => assert(!loads.some(url=>/rooms\/(plain|coach)\//.test(url)),'Live scene loaded before user interaction');
  await p.goto(base);
  await p.locator('#initial-loader').waitFor({state:'hidden'});
  noWebGL();
  const entry = p.locator('#home .starts .play');
  assert.equal(await entry.getAttribute('href'),'research/rooms/index.html');
  const walk=p.locator('.lab-view');
  for(const suffix of ['-walk','']) {
    await walk.click();
    await p.locator('.lab-view[aria-busy]').waitFor({state:'detached'});
    assert.deepEqual(await p.locator('.store-preview').evaluateAll(imgs=>imgs.map(img=>new URL(img.src).pathname.split('/').pop())),
      arms.map(arm=>arm+suffix+'.webp'));
    assert.equal(await walk.innerText(),suffix?'Room view':'Walk view');
  }
  noWebGL();
  await entry.click();
  const report = p.frameLocator('#viewer iframe');
  await report.locator('h1').waitFor();
  assert.equal(await report.locator('q').textContent(),study.prompt);
  const table = await report.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(c=>c.textContent.trim())));
  assert.deepEqual(table,names.map((name,i)=>[name,...arms.map(a=>study.runs[a].checks[i][1]?'Pass':'Fail')]));
  assert.deepEqual(await report.locator('tfoot td').allTextContents(),arms.map(arm=>score(study.runs[arm].checks)+'/'+names.length));
  await report.locator('.pair canvas').first().waitFor();
  assert.equal(await report.locator('.pair canvas').count(),2);
  const sample = () => report.locator('.pair canvas').evaluateAll(nodes=>nodes.map(c=>c.toDataURL().length));
  const desks = await sample();
  await report.locator('#model').selectOption('chair');
  await report.locator('#angle').press('ArrowLeft');
  await report.locator('#zoom').press('ArrowRight');
  await report.locator('#model').evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const chairs = await sample();
  assert(chairs.every((size,i)=>size>10000 && size!==desks[i]));
  await report.locator('#reset').click();
  await report.locator('#model').selectOption('station');
  for (const shot of ['walk','desk','phone','room']) {
    await report.locator('[data-shot="'+shot+'"]').click();
    const images = await report.locator('.pair img').evaluateAll(async nodes=>Promise.all(nodes.map(async img=>{
      await img.decode();
      return [img.getAttribute('src'),img.naturalWidth,img.naturalHeight];
    })));
    assert.deepEqual(images,arms.map(arm=>[arm+(shot==='room'?'':'-'+shot)+'.webp',...(shot==='phone'?[390,844]:[1280,800])]));
    assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  assert(!loads.some(url=>url.endsWith('/app.js')),'Editor loaded without user action');
  // Shortest viewport checks the report only. The other two exercise the WebGL player.
  if(width>320) {
    await report.locator('[data-app=plain]').click();
    for(const arm of arms) {
      if(arm==='coach') await report.locator('button[data-room=coach]').click();
      const frame = report.locator('#stage iframe');
      assert.equal(await frame.count(),1);
      const href = new URL('research/rooms/'+arm+'/index.html',base).href;
      assert.equal(await frame.getAttribute('src'),href);
      assert.equal(await report.locator('#expand').getAttribute('href'),href);
      assert.equal(await report.locator('button[data-room='+arm+']').getAttribute('aria-pressed'),'true');
      await report.frameLocator('#stage iframe').locator('canvas').first().waitFor({state:'attached'});
      assert(await report.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    }
    await report.locator('#close').click();
    await report.locator('#stage iframe').waitFor({state:'detached'});
  }
  await report.locator('.top a').first().click();
  await p.waitForFunction(()=>location.hash==='#home'&&!location.search.includes('demo='));
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width, 'Home preview, screenshot paths and comparison passed');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [w,h] of [[1280,800],[390,844],[320,568]])await compare(browser,w,h);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
