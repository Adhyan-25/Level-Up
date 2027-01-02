const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
// Chrome needs a real origin for the report's iframe downloads.
const dist=path.resolve(__dirname,'../dist');
const server=require('node:http').createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(dist,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.md':'text/plain'};
 res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream'}).end(fs.readFileSync(file));
});
const evidence=path.resolve(__dirname,'../public/research/coach-home.json');
const study=JSON.parse(fs.readFileSync(evidence,'utf8'));
const {runs}=study;
const folder=path.resolve(__dirname,'../public/research/nightshift');
const api=JSON.parse(fs.readFileSync(path.join(folder,'timing.json')));
const ms=n=>(n/1000).toFixed(3)+' ms';
const queueFolder=path.resolve(folder,'../render-queue');
const measurements=JSON.parse(fs.readFileSync(path.join(queueFolder,'measurements.json')));
const outage=JSON.parse(fs.readFileSync(path.join(queueFolder,'outage.json')));
const arms=['plain','coach'];
const totals=arms.map(arm=>outage[arm].map(r=>r.within3s).sort((a,b)=>a-b)[1]);
const shortMs=n=>(n/1000).toFixed(1)+' ms';
const titles=['JustPrompt','Coach'];
assert.equal(runs.length,6);
assert.equal(new Set(runs.filter(r=>r.receipt).map(r=>r.receipt)).size,4);
assert(runs.filter(r=>r.receipt).every(r=>/^[0-9a-f]{64}$/.test(r.receipt)));
assert.equal(study.checks.length,15);
assert.equal(new Set(study.checks).size,15);
assert.equal(study.skill,createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../public/research/coach-home-skill.md'))).digest('hex'));
assert.equal(study.model,'gpt-6.3-astra');
assert.equal(study.effort,'high');
assert.equal(study.served_model,null);
assert.equal(study.budget.retries,0);
const fmt=n=>n.toLocaleString('en-US');
const groups=['plain','coach'].map(arm=>runs.filter(r=>r.arm===arm));
for (const rows of groups){
  assert.deepEqual(rows.map(r=>r.round),[1,2,3]);
  assert.deepEqual(rows.map(r=>r.status),['completed','credit-stop','not-started']);
  for (const r of rows){
    assert.equal(r.cost,null);
    if(r.status==='completed'){
      assert.equal(r.exit_code,0);
      assert.equal(r.passed,15-r.missed.length);
      assert.equal(r.passed,15); // this recorded pair is a score tie
      assert.deepEqual(Object.keys(r.checks).sort(),[...study.checks].sort());
      assert.deepEqual(Object.keys(r.checks).filter(k=>!r.checks[k]),r.missed);
      assert(r.cached>=0&&r.cached<=r.input&&r.output>0&&r.ms>0);
      assert.equal(r.total_tokens,r.input+r.output);
      assert.equal(r.uncached_tokens,r.total_tokens-r.cached);
      assert.equal(r.edited,true);
    }else{
      for(const k of ['passed','missed','checks','input','cached','output','total_tokens','uncached_tokens'])
        assert.equal(r[k],null,k);
      if(r.status==='credit-stop'){
        assert.equal(r.exit_code,1);
        assert(r.receipt&&r.ms>0&&r.stop_reason);
        assert.equal(r.edited,false);
      }else{
        for(const k of ['ms','receipt','exit_code','read','edited']) assert.equal(r[k],null,k);
      }
    }
  }
}
assert.equal(groups[0][0].full_read_before_edit,false);
assert.equal(groups[1][0].full_read_before_edit,true);
const seconds=n=>n===null?'—':(n/1000).toFixed(1)+' s';
const tokens=n=>n===null?'—':fmt(n);
const statusLabel={'completed':'Completed','credit-stop':'Credit stop','not-started':'Not started'};
(async()=>{
 const browser=await chromium.launch(process.env.LEVEL_UP_CHROME?{executablePath:process.env.LEVEL_UP_CHROME}:{channel:'chrome'});
 try{
  if(!process.argv[2])await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/index.html';
  for(const [width,height] of [[320,568],[390,844],[844,390],[1366,768]]){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(15000);
   await p.goto(width===320?url:url+'#home');
   await p.locator('#initial-loader').waitFor({state:'hidden'});
   await p.evaluate(()=>document.fonts.ready);
   const box=p.locator('#home-scores'),toggle=p.locator('.lab-switch');
   assert(await box.isHidden());
   await toggle.focus();
   await toggle.press('Enter');
   await box.waitFor();
   assert(await box.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1));
   assert.deepEqual(await box.locator('section').evaluateAll(nodes=>nodes.map(el=>[...el.children].map(c=>c.textContent))),
    arms.map((arm,i)=>[titles[i],fmt(totals[i]),'jobs in 3 seconds','Median '+shortMs(measurements[arm].medianUs),
      'p95 '+shortMs(measurements[arm].p95Us),measurements[arm].passed+'/20 checks']));
   assert.equal(await p.locator('.lab-kicker span').textContent(),'Render queue crash');
   assert.match(await p.locator('.lab-report').innerText(),/1,200 jobs · Local test/);
   const geometry=await p.evaluate(()=>{
     const art=document.querySelector('#home .lab-art'),nav=document.querySelector('header nav');
     const floor=getComputedStyle(nav).position==='fixed'?nav.getBoundingClientRect().top:innerHeight;
     const rect=art.getBoundingClientRect();
     return {top:rect.top,bottom:rect.bottom,floor,left:rect.left,right:rect.right,width:innerWidth,header:document.querySelector('header').offsetHeight,overflow:document.documentElement.scrollWidth-innerWidth};
   });
   assert(geometry.top>=geometry.header-1&&geometry.bottom<=geometry.floor+1&&geometry.left>=-1&&geometry.right<=geometry.width+1&&geometry.overflow===0,JSON.stringify({width,height,...geometry}));
   await toggle.focus();
   await toggle.press('Enter');await p.locator('#home-stores').waitFor();
   assert(await box.isHidden());
   assert.equal(await p.getByRole('link',{name:'Open JustPrompt page',exact:true}).count(),1);
   assert.equal(await p.getByRole('link',{name:'Open Coach page',exact:true}).count(),1);
   const slider=p.locator('.lab-wipe');
   await slider.press('End');
   assert.equal(await slider.inputValue(),'100');
   await toggle.press('Space');await box.waitFor();
   assert(await p.locator('#home-stores').isHidden());
   const link=p.locator('.lab-report a');
   await link.focus();
   await link.press('Enter');
   const report=p.frameLocator('#viewer iframe');
   await report.locator('#replay').waitFor();
   const counts=report.locator('#replay strong');
   assert.deepEqual(await counts.allTextContents(),totals.map(fmt));
   assert.equal(await report.locator('blockquote').innerText(),fs.readFileSync(path.join(queueFolder,'prompt.txt'),'utf8').trim());
   assert.deepEqual(await report.locator('#metrics tbody tr').first().locator('td').allTextContents(),arms.map(a=>ms(measurements[a].medianUs)));
   for(const n of [1,2,3]){
    await report.locator('#pass').selectOption(String(n));
    assert.deepEqual(await counts.allTextContents(),arms.map(a=>fmt(outage[a][n-1].within3s)));
   }
   await report.locator('#time').press('Home');
   assert.deepEqual(await counts.allTextContents(),['0','0']);
   await report.locator('#time').press('End');
   assert.deepEqual(await counts.allTextContents(),arms.map(a=>fmt(outage[a][2].timesUs.filter(t=>t!==null).length)));
   await report.locator('#reset').click();
   assert.deepEqual(await counts.allTextContents(),totals.map(fmt));
   if(width===390){
    const downloadPromise=p.waitForEvent('download');
    await report.locator('a[download][href="replay.zip"]').click();
    const saved=await downloadPromise;
    assert.equal(saved.suggestedFilename(),'replay.zip');
    assert.deepEqual(fs.readFileSync(await saved.path()),fs.readFileSync(path.join(queueFolder,'replay.zip')));
   }
   await report.locator('#checks summary').click();
   assert.deepEqual(await report.locator('#checks tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(c=>c.textContent))),
    measurements.plain.checks.map(([name],i)=>[name,...arms.map(a=>measurements[a].checks[i][1]?'Pass':'Fail')]));
   assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await report.locator('nav a').first().press('Enter');
   await p.waitForFunction(()=>location.hash==='#home'&&!location.search.includes('demo='));
   if(url.startsWith('http')){
    await p.waitForFunction(()=>document.activeElement===document.querySelector('.lab-report a'));
    assert.equal(await p.evaluate(()=>scrollY),0);
   }
   await p.evaluate(()=>{location.hash='studies'});
   await p.locator('#studies a[href="research/nightshift/index.html"]').click();
   await report.locator('#metrics').waitFor();
   assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   const cells=await report.locator('#metrics tr').evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('td')].map(cell=>cell.textContent)));
   assert.deepEqual(cells,[api.results.map(r=>ms(r.medianUs)),api.results.map(r=>ms(r.p95Us)),api.results.map(r=>r.passed+'/'+api.cases)]);
   const ui=JSON.parse(fs.readFileSync(path.join(folder,'results.json')));
   assert.deepEqual(await report.locator('#checks tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(c=>c.textContent))),
     ui.checks.map(row=>[row.name,...row.passed.map(ok=>ok?'Pass':'Fail')]));
   assert.equal(await report.locator('blockquote').textContent(),fs.readFileSync(path.join(folder,'prompt.txt'),'utf8').trim());
   for(const suffix of ['-clash','-phone','']) {
    await report.locator('.views button[data-view="'+suffix+'"]').click();
    const images=report.locator('.pair img');
    await images.evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));
    assert.deepEqual(await images.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src'))),['plain','coach'].map(arm=>arm+suffix+'.webp'));
    assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
   for (const arm of ['plain','coach','plain']) {
    await report.locator('nav [data-app='+arm+']').click();
    const active=report.locator('iframe:visible');
    assert.equal(await active.getAttribute('id'),arm);
    await report.frameLocator('#'+arm).locator('input[type=range]').first().waitFor({state:'attached'});
   }
   await report.locator('nav a[href="#results"]').click();
   assert.equal(await report.locator('iframe:visible').count(),0);
   await report.locator('nav a').first().press('Enter');
   await p.waitForFunction(()=>location.hash==='#studies'&&!location.search.includes('demo='));
   await p.locator('#studies a[href="research/coach-home.html"]').click();
   await report.locator('#totals').waitFor();
   assert.equal(await report.locator('blockquote').innerText(),study.prompt);
   assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   for(const [i,rows] of groups.entries()){
    const tr=report.locator('.grid table').nth(i).locator('tbody tr');
    assert.deepEqual(await tr.evaluateAll(nodes=>nodes.map(el=>[
      el.dataset.status,el.querySelector('th').firstChild.textContent,
      el.querySelector('th span').textContent,...[...el.querySelectorAll('td')].map(c=>c.textContent)])),
     rows.map(r=>[r.status,String(r.round),statusLabel[r.status],r.passed===null?'—':r.passed+'/15',seconds(r.ms),tokens(r.total_tokens),tokens(r.uncached_tokens)]));
   }
   const jsonLink=report.locator('a[download][href="coach-home.json"]');
   assert.equal(await jsonLink.count(),1);
   const downloadPromise=p.waitForEvent('download');
   await jsonLink.click();
   const download=await downloadPromise;
   assert.equal(download.suggestedFilename(),'coach-home.json');
   assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync(evidence));
   const revisionLink=report.locator('a[download][href="coach-home-skill.md"]');
   const revisionPromise=p.waitForEvent('download');
   await revisionLink.click();
   assert.equal(createHash('sha256').update(fs.readFileSync(await (await revisionPromise).path())).digest('hex'),study.skill);
   await report.locator('nav a').press('Enter');
   await p.waitForFunction(()=>['#home','#studies'].includes(location.hash)&&!location.search.includes('demo='));
   assert.deepEqual(errors,[]);
   await p.close();
   console.log('Home, queue replay, festival and migration records match',width,height);
  }
 }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
