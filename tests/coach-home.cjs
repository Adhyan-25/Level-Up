const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const url=process.argv[2]||require('node:url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const evidence=path.resolve(__dirname,'../public/research/coach-home.json');
const study=JSON.parse(fs.readFileSync(evidence,'utf8'));
const {runs}=study;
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
    groups.map(([r],i)=>[i?'With Coach':'Just prompt',r.passed+'/15','checks passed',seconds(r.ms),tokens(r.total_tokens)+' total tokens']));
   assert.match(await p.locator('.lab-report').innerText(),/1 of 3 pairs completed/);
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
   assert.equal(await p.getByRole('link',{name:'Open Just Prompt page',exact:true}).count(),1);
   assert.equal(await p.getByRole('link',{name:'Open With Coach page',exact:true}).count(),1);
   const slider=p.locator('.lab-wipe');
   await slider.press('End');
   assert.equal(await slider.inputValue(),'100');
   await toggle.press('Space');await box.waitFor();
   assert(await p.locator('#home-stores').isHidden());
   const link=p.locator('.lab-report a');
   await link.focus();
   await link.press('Enter');
   const report=p.frameLocator('#viewer iframe');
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
   await p.waitForFunction(()=>location.hash==='#home'&&!location.search.includes('demo='));
   if(url.startsWith('http')){
    await p.waitForFunction(()=>document.activeElement===document.querySelector('.lab-report a'));
    assert.equal(await p.evaluate(()=>scrollY),0);
   }
   assert.deepEqual(errors,[]);
   await p.close();
   console.log('Home and all six assignments match',width,height);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
