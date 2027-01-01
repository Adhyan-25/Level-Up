const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const base = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;
const data = require('../public/research/coach-auto.json');
const {pilots, runs, controls, tasks, arms} = data;
const previous = require('../public/research/coach-installed.json');
const all = [...pilots, ...runs];
assert.equal(data.skillSha256,previous.skillSha256);
assert.equal(pilots.length, 6);
assert.equal(runs.length,23);
assert.deepEqual(data.unscored.map(r=>[r.task,r.block,r.arm,r.activation]),[['desk',2,'auto','read']]);
assert(!('score' in data.unscored[0]));
assert(!all.some(r=>r.receipt===data.unscored[0].receipt));
assert.equal(new Set([...all,...previous.runs,...previous.pilots].map(r=>r.receipt)).size,all.length+33);
assert.deepEqual(Object.keys(tasks),['label','range','desk']);
assert.deepEqual(Object.keys(arms),['plain','readme','auto','explicit']);
for (const r of all) {
  assert.equal(r.tokens, r.usage.input_tokens+r.usage.output_tokens);
  assert.equal(r.maximum, controls[r.task].solution);
  assert(controls[r.task].starter<r.maximum && controls[r.task].symptom<r.maximum);
  assert.equal(r.failed.length,r.maximum-r.score);
  assert.equal(new Set(r.failed).size,r.failed.length);
  assert.equal(r.listed,['auto','explicit'].includes(r.arm));
  if (!r.listed) assert.equal(r.activation,'none');
  if (!r.edited) assert.equal(r.score, controls[r.task].starter);
  for (const field of ['receipt','implementation','prompt']) assert.match(r[field],/^[0-9a-f]{64}$/);
}
const eligible=['desk','relay'].filter(task=>{
  const group=pilots.filter(r=>r.task===task&&r.arm==='pilot');
  assert.deepEqual(group.map(r=>r.block),[1,2,3]);
  return group.filter(r=>r.failed.length).length>=2;
});
assert.deepEqual(eligible, ['desk']);
assert.deepEqual(data.eligible,eligible);
assert.deepEqual(runs.filter(r=>r.arm==='auto' && r.activation==='read').map(r=>[r.task,r.block]),
  [['desk',1],['range',1]]);
assert(runs.filter(r=>r.arm==='explicit').every(r=>r.activation==='invoked'));
assert(runs.filter(r=>['auto','readme'].includes(r.arm)).every(r=>r.readme));
assert.equal(runs.filter(r=>!r.edited).length,2);
const expected=[];
for (const arm of Object.keys(arms)) {
  const group=runs.filter(r=>r.arm===arm && !(r.task==='desk' && r.block===2));
  assert.equal(group.length,5);
  assert.equal(runs.filter(r=>r.arm===arm && r.task==='desk' && r.block===2).length,arm==='auto'?0:1);
  for (const [task,label] of [...Object.entries(tasks),[null,'Total']]) {
    const rows=group.filter(r=>!task||r.task===task);
    if (task) {
      assert.deepEqual(rows.map(r=>r.block),task==='desk'?[1]:[1,2]);
      const ordinary=runs.filter(r=>r.task===task&&r.arm!=='explicit');
      assert.equal(new Set(ordinary.map(r=>r.prompt)).size,1);
      if (arm==='explicit') assert(rows.every(r=>r.prompt!==ordinary[0].prompt));
    }
    const sum=k=>rows.reduce((n,r)=>n+r[k],0);
    const ms=rows.reduce((n,r)=>n+Math.round(r.seconds*1000),0);
    expected.push([label,sum('score')+'/'+sum('maximum'),sum('tokens').toLocaleString('en-US'),
      (Math.round(ms/100)/10).toFixed(1)+' s']);
  }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const width of [320,390,1366]){
      const p=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
      p.setDefaultTimeout(15000);
      await p.goto(new URL('?lab=coach#research',base).href);
      await p.locator('#initial-loader').waitFor({state:'hidden'});
      const summary=p.locator('[data-sheet="coach"] #coach-trial-summary');
      await summary.waitFor();
      for (const name of ['Codex','Claude','Auto']) assert((await summary.innerText()).includes(name));
      const open=p.locator('[data-sheet="coach"] a[href="research/coach-trials.html"]');
      await open.focus();
      await p.keyboard.press('Enter');
      const report=p.frameLocator('#viewer iframe');
      await report.locator('h1').waitFor();
      assert.deepEqual(await report.locator('caption').allTextContents(),Object.values(arms));
      assert.deepEqual(await report.locator('tbody tr').evaluateAll(rows=>
        rows.map(row=>[...row.cells].map(c=>c.textContent))),expected);
      for(const file of ['claude-trials.html','coach-codex.html','coach-auto.json']){
        assert(await report.locator('a[href="'+file+'"]').count());
      }
      assert(await report.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(base.startsWith('http')){
        await report.locator('nav a').click();
        await p.waitForFunction(()=>document.activeElement?.getAttribute('href')==='research/coach-trials.html');
        assert(await p.evaluate(()=>location.hash==='#research' && location.search==='?lab=coach'));
      }else await p.goto(base+'#playbook');
      if(base.startsWith('http'))await p.locator('.coachLinks a[href="#playbook"]').click();
      await p.locator('#coach-auto summary').click();
      const kit=p.locator('#coach-auto a[download]');
      assert.equal(await kit.count(),4);
      assert.equal(await p.locator('#coach-auto a[download][href$="coach-auto.zip"]').count(),1);
      const [download]=await Promise.all([p.waitForEvent('download'),
        p.locator('#coach-auto a[download][href$="coach-auto.zip"]').click()]);
      const fs=require('node:fs');
      assert.deepEqual(fs.readFileSync(await download.path()),
        fs.readFileSync(path.resolve(__dirname,'../public/downloads/level-up-coach-auto/coach-auto.zip')));
      await download.delete();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await p.close();
      console.log('Coach Auto records, combined trials and setup passed',width);
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
