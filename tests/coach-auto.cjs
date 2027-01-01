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
for (const field of ['score','usage','tokens']) assert(!(field in data.unscored[0]));
assert.match(data.unscored[0].status,/quota/i);
assert.match(data.unscored[0].receipt,/^[0-9a-f]{64}$/);
assert(!all.some(r=>r.receipt===data.unscored[0].receipt));
assert.equal(new Set([...all,...previous.runs,...previous.pilots].map(r=>r.receipt)).size,all.length+33);
assert.deepEqual(Object.keys(tasks),['label','range','desk']);
assert.deepEqual(Object.keys(arms),['plain','readme','auto','explicit']);
for (const r of all) {
  assert.equal(r.tokens, r.usage.input_tokens+r.usage.output_tokens);
  assert(Number.isSafeInteger(r.usage.cached_input_tokens) && r.usage.cached_input_tokens>=0);
  assert(r.usage.cached_input_tokens<=r.usage.input_tokens);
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
const attempts=[...runs,...data.unscored].filter(r=>r.arm==='auto');
const intended=attempts.filter(r=>r.task!=='label');
assert.equal(attempts.length,6);
assert.equal(intended.length,4);
assert.equal(intended.filter(r=>r.activation==='read').length,3);
assert(attempts.filter(r=>r.task==='label').every(r=>r.activation==='none'));
// Match task and block across assigned setups, even when the guide never loaded.
const matched=runs.filter(r=>!data.unscored.some(u=>u.task===r.task && u.block===r.block));
assert.equal(matched.length,20);
assert.equal(runs.length-matched.length,3);
const totals={};
const expected=[];
for (const arm of Object.keys(arms)) {
  const group=matched.filter(r=>r.arm===arm);
  const total=group.reduce((n,r)=>n+r.tokens,0);
  const cached=group.reduce((n,r)=>n+r.usage.cached_input_tokens,0);
  totals[arm]={total,cached,uncachedAndOutput:total-cached};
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
const withoutCache=Object.values(totals).map(t=>t.uncachedAndOutput);
async function verifyRoughPrompts(report, page) {
  const rough = require('../public/research/claude-rough.json');
  const source = require('../tools/coach-next/claude-rough.json');
  const {createHash} = require('node:crypto');
  const digest = value=>createHash('sha256').update(value).digest('hex');
  const fs = require('node:fs');
  const hash = file=>digest(fs.readFileSync(path.resolve(__dirname,'..',file)));
  const rule = {plain:null,readme:hash('public/downloads/level-up-coach-auto/readme-rule.md'),
    coach:hash('tools/coach-next/draft-3-rule.md')};
  assert.deepEqual(rough.runs.map(({phase,...r})=>r),source.runs);
  assert.equal(new Set(rough.runs.map(r=>r.receipt)).size,20);
  assert.deepEqual(Object.keys(rough.prompts).sort(),[...new Set(rough.runs.map(r=>r.task))].sort());
  for (const r of rough.runs) {
    assert.equal(digest(rough.prompts[r.task]),r.prompt_sha256);
    assert.equal(r.rule_sha256,rule[r.arm]);
    assert.equal(r.score+r.failed.length,r.maximum);
    assert(r.total>=r.uncached && r.uncached>=r.output);
  }
  const section = report.locator('#claude-rough');
  const expected = [];
  for (const tasks of [['cart','payout','refund','stock'],['shopping','habit']]) {
    const apps = tasks.length===2;
    for(const arm of apps?['plain','coach']:['plain','readme','coach']) {
      const rows = rough.runs.filter(r=>tasks.includes(r.task) && r.arm===arm);
      assert.deepEqual(rows.map(r=>r.task).sort(),[...tasks].sort());
      assert(rows.every(r=>r.phase===(apps && arm==='plain'?'pilot':'dev')));
      const sum = key=>rows.reduce((n,r)=>n+r[key],0);
      expected.push([{plain:'Plain',readme:'README',coach:'Draft 3'}[arm],sum('score')+'/'+sum('maximum'),
        sum('uncached').toLocaleString('en-US'),sum('total').toLocaleString('en-US')]);
    }
  }
  assert.deepEqual(await section.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(c=>c.textContent))),expected);
  const pilots=rough.runs.filter(r=>r.phase==='pilot' && !['shopping','habit'].includes(r.task));
  assert.equal(pilots.reduce((n,r)=>n+r.score,0),47);
  assert(pilots.every(r=>r.arm==='plain' && r.score===r.maximum));
  assert.equal(await section.locator('a[download][href="claude-rough.json"]').count(),1);
  await section.locator('summary').focus();
  await page.keyboard.press('Enter');
  await section.locator('a[download]').waitFor({state:'visible'});
  const duet = require('../public/research/duet-planning.json');
  const [plain,...variants] = duet.approaches;
  const copy = await report.locator('#duet-planning').innerText();
  for (const variant of variants) {
    assert.deepEqual(variant.score,duet.maximum);
    const pct=variant.tokens.map((n,i)=>Math.round(100*(n/plain.tokens[i]-1)));
    assert(copy.includes(Math.min(...pct)+'–'+Math.max(...pct)+'%'));
  }
  assert.equal(await report.locator('#duet-planning a[download][href="duet-planning.json"]').count(),1);
  const {rough_prompts: duetRough} = require('../public/research/duet-rough.json');
  assert.equal(await report.locator('a[href="#duet-rough"]').count(),1);
  assert.equal(await report.locator('#duet-rough a[download][href="duet-rough.json"]').count(),1);
  assert.deepEqual(await report.locator('#duet-rough tbody tr').evaluateAll(rows =>
    rows.map(row => [...row.cells].map(cell => cell.textContent))),
    [['plain','Plain'],['readme','README'],['duet_own','Duet rule']].map(([key,label]) => {
      const run = duetRough.totals[key];
      return [label,run.score+'/'+duetRough.maximum,run.tokens.toLocaleString('en-US'),run.seconds+' s'];
    }));
}
async function verifyComparisons(report, page) {
  const seen = new Set(all.map(r => r.receipt));
  for (const id of ['focus','check']) {
    const study = require('../public/research/coach-'+id+'.json');
    assert.equal(study.runs.length,16);
    assert.deepEqual(Object.keys(study.arms),['readme',id]);
    assert.equal(Object.keys(study.tasks).length,4);
    const section = report.locator('#'+id);
    const copy = await report.locator('main').textContent();
    const rowTexts = [];
    let loaded = 0, skipped = 0;
    for (const arm of ['readme',id]) {
      const group = study.runs.filter(r => r.arm===arm);
      assert.equal(group.length,8);
      assert(copy.includes(group.reduce((sum,r)=>sum+r.seconds,0).toFixed(3)));
      assert(copy.includes(group.reduce((sum,r)=>sum+r.usage.cached_input_tokens,0).toLocaleString('en-US')));
      for (const r of group) {
        assert(!seen.has(r.receipt));
        seen.add(r.receipt);
        assert.equal(r.usage.input_tokens+r.usage.output_tokens,r.tokens);
        assert(r.usage.cached_input_tokens>=0 && r.usage.cached_input_tokens<=r.usage.input_tokens);
        assert.equal(r.tokens-r.usage.cached_input_tokens,r.uncached);
        assert.equal(r.listed,arm===id);
        if (arm==='readme') assert.equal(r.activation,'none');
        else if (study.intended.includes(r.task)) loaded+=Number(r.activation==='read');
        else skipped+=Number(r.activation==='none');
        assert.equal(r.maximum,study.controls[r.task].solution);
        assert.equal(r.maximum-r.score,r.failed.length);
        assert.equal(r.failed.length,new Set(r.failed).size);
      }
      for (const [task,label] of [...Object.entries(study.tasks),[null,'Total']]) {
        const rows = group.filter(r=>!task || r.task===task);
        if (task) {
          assert.deepEqual(rows.map(r=>r.block),[1,2]);
          assert.equal(new Set(study.runs.filter(r=>r.task===task).map(r=>r.prompt)).size,1);
        }
        const sum = key => rows.reduce((n,r)=>n+r[key],0);
        rowTexts.push([label,sum('score')+'/'+sum('maximum'),sum('uncached').toLocaleString('en-US'),
          sum('tokens').toLocaleString('en-US')]);
      }
    }
    assert.deepEqual(await section.locator('caption').allTextContents(),Object.values(study.arms));
    assert.deepEqual(await section.locator('tbody tr').evaluateAll(rows=>
      rows.map(row=>[...row.cells].map(c=>c.textContent))),rowTexts);
    const text=await section.innerText();
    assert(text.includes(loaded+'/6') && text.includes(skipped+'/2'));
    assert.equal(await section.locator('a[download][href="coach-'+id+'.json"]').count(),1);
    const archive = 'downloads/level-up-coach-'+id+'/level-up-coach-'+id+'.zip';
    const link = section.locator('a[download][href="../'+archive+'"]');
    const [download] = await Promise.all([page.waitForEvent('download'),link.click()]);
    const fs = require('node:fs');
    assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync(path.resolve(__dirname,'../public',archive)));
    await download.delete();
    if (id==='check') {
      const unchanged = study.runs.filter(r=>!r.edited);
      assert.equal(unchanged.length,1);
      const r = unchanged[0];
      assert.deepEqual([r.task,r.block,r.arm,r.activation,r.checked,r.publicCheck,r.score],
        ['percent',2,'check','late',false,false,2]);
      assert(text.includes('without editing'));
    }
  }
}
assert.deepEqual(withoutCache,[30564,30320,31136,55723]);
const reduction=Math.round(100*(1-totals.auto.total/totals.plain.total));
const increase=(100*(totals.auto.uncachedAndOutput/totals.plain.uncachedAndOutput-1)).toFixed(1);
assert.equal(reduction,25);
assert.equal(increase,'1.9');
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
      assert((await summary.innerText()).includes('README'));
      const open=p.locator('[data-sheet="coach"] a[href="research/coach-trials.html"]');
      await open.focus();
      await p.keyboard.press('Enter');
      const report=p.frameLocator('#viewer iframe');
      await report.locator('h1').waitFor();
      const copy=await report.locator('main').innerText();
      for(const n of withoutCache) assert(copy.includes(n.toLocaleString('en-US')));
      assert(copy.includes(reduction+'% fewer total tokens') && copy.includes(increase+'% more'));
      assert.deepEqual(await report.locator('main > .grid caption').allTextContents(),Object.values(arms));
      assert.deepEqual(await report.locator('main > .grid tbody tr').evaluateAll(rows=>
        rows.map(row=>[...row.cells].map(c=>c.textContent))),expected);
      await verifyComparisons(report,p);
      await verifyRoughPrompts(report,p);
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
