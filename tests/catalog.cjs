const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const dist = path.resolve(__dirname, '../dist');
const base = process.argv[2] || pathToFileURL(path.join(dist,'index.html')).href;
const catalog = require('../public/research/catalog.json');
const {items} = catalog;
const entries = new Map(items.map(i=>[i.id,i]));
assert.equal(entries.size, items.length);
for(const id of ['coach-project','karpathy-guidelines','100x-engineer','pstack-bank','agent-practices']){
  assert.equal(entries.get(id).evidence,'Reference');
  assert(!entries.get(id).comparison);
}
for(const id of ['coach-current','coach-project']){
  const row = entries.get(id);
  const bytes = fs.readFileSync(path.join(dist,new URL(row.source).pathname));
  assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),row.pin);
}
assert.notEqual(entries.get('coach-current').pin,entries.get('coach-project').pin);
const guide = fs.readFileSync(path.join(dist,'research/skill-guide.html'),'utf8');
const definitions = JSON.parse(guide.split('id="records">')[1].split('</script>')[0]);
for (const item of items) {
  const stack = item.stack || 'Library';
  const name = item.stack ? item.name.slice(stack.length+3) : item.name;
  const matches = definitions.filter(d=>d.stack===stack && d.name===name);
  assert.equal(matches.length,1,item.id);
  assert.equal(!!item.comparison,['Measured','One run'].includes(item.evidence),item.id);
  if (['Measured','One run'].includes(item.evidence)) {
    const {metric,results,note}=item.comparison;
    assert(metric && note && Object.keys(results).length,item.id);
    for(const value of Object.values(results)){
      for(const score of value.match(/\d+\/\d+/g)||[]){
        if(metric!=='Easy, medium, hard')assert(item.review.includes(score),item.id+' '+score);
      }
    }
    assert(matches[0].evidence.includes(item.review),item.name);
    assert.equal(matches[0].source,item.source);
  }
  for (const {href} of item.reports||[]) {
    if(href.startsWith('https://')){
      assert(['github.com','learn.chatgpt.com','developers.openai.com','code.claude.com','www.anthropic.com','orcabot.com','www.phenx.ai','plainreckoner.com'].includes(new URL(href).hostname),href);
      continue;
    }
    const [file,anchor] = href.split('#');
    const data = fs.readFileSync(path.join(dist,file),'utf8');
    if (anchor) assert(data.includes('id="'+anchor+'"'),href);
  }
}
const scores = Object.values(require('../src/data/scores.json'));
const receipts = require('../public/research/skill-checks.json').runs;
for(const rank of new Set(scores.map(s=>s.rank))) {
  if(rank==='default')continue;
  const completed=scores.filter(s=>s.rank===rank&&!s.partial);
  const row=items.find(i=>String(i.trial)===rank);
  assert.equal(completed.length,2);
  assert.equal(row.source,completed[0].source);
  for (const [id,run] of Object.entries(receipts)) {
    if (!id.startsWith('run'+rank+'-') || run.receipt.turnStatus!=='completed')continue;
    assert.equal(row.pin,run.source.sha256);
    assert.equal(row.guidanceSha256,run.receipt.guidanceSha256);
  }
  assert(row.review.includes((completed[0].score+completed[1].score)+'/60'));
  assert.deepEqual(Object.values(row.comparison.results),['54/60',(completed[0].score+completed[1].score)+'/60']);
}
for (const pair of require('../public/research/native-skills.json').pairs) {
  const item = entries.get('pstack-'+pair.name);
  assert.equal(item.installedSha256,pair.sha256);
  const tier=['Low','Mid','High'].indexOf(pair.tier);
  for(const [arm,label] of [['plain','Just prompt'],['skill','With skill']]){
    assert.equal(item.comparison.results[label].split(', ')[tier],pair[arm].score+'/'+pair[arm].maximum);
  }
  assert(item.review.includes(pair.tier+' '+pair.plain.score+' → '+pair.skill.score+' of '+pair.skill.maximum));
}
const trials = require('../public/research/claude-trials.json');
for (const trial of [...trials.claude_code.trials,...trials.claude_duet.trials]) {
  if(trial.kind==='Rule')continue;
  assert(items.some(i=>i.source===trial.source && i.evidence==='Measured'),trial.name);
}
assert.equal(entries.get('popular10').availability,'Claude Duet supplied text');
assert.equal(entries.get('popular5').availability,'Supplied excerpt');
assert.equal(entries.get('pstack-tdd').availability,'Claude Duet supplied text');
assert.equal(entries.get('react-best-practices').evidence,'Unverified');
assert.equal(entries.get('playwright-snapshot').evidence,'Unverified');

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const width of [320,390,1366]) {
      const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
      page.setDefaultTimeout(15000);
      await page.goto(new URL('?lab=catalog#research',base).href);
      await page.locator('#initial-loader').waitFor({state:'hidden'});
      const list=page.locator('#catalogList details');
      const ids=async()=>list.evaluateAll(nodes=>nodes.map(n=>n.dataset.entry).sort());
      const picks=['impeccable','web-guidelines','popular17','runtime','agents','coach-readme',
        'pstack-principle-type-system-discipline','pdf-index','context-work'].sort();
      assert.deepEqual(await ids(),picks);
      const agents=page.locator('[data-entry="agents"]');
      await agents.locator('summary').click();
      assert.deepEqual(await agents.locator('.catalog-scores dt, .catalog-scores dd').allTextContents(),
        ['Just prompt','16/16','With AGENTS.md','16/16']);
      const [plain,guided]=await agents.locator('.catalog-scores dd').evaluateAll(nodes=>
        nodes.map(n=>n.getBoundingClientRect().toJSON()));
      assert(plain.right<=guided.left && Math.abs(plain.top-guided.top)<1,'Baseline left, guidance right');
      assert.equal(await agents.locator('.score-outcome').innerText(),'Same score');
      assert.equal(await agents.locator('.score-lead').count(),0);
      const style=await agents.locator('.catalog-scores strong').first().evaluate(n=>{
        const s=getComputedStyle(n);
        return [parseFloat(s.fontSize),Number(s.fontWeight)];
      });
      assert(style[0]>=(width<600?28:48)&&style[1]>=700,'Large bold scores');
      const proof=agents.locator('.catalog-evidence');
      const notes=proof.getByRole('button',{name:'Full notes'});
      assert.deepEqual(await proof.locator('.usage-values strong').allTextContents(),
        ['54.406 s','59.921 s','7,950','13,391']);
      assert.deepEqual(await proof.locator('.usage-change.extra').allTextContents(),['5.515 s extra','5,441 extra']);
      assert.deepEqual(await proof.locator('.usage-settings strong').allTextContents(),['GPT-6.3 Astra','Medium']);
      assert.doesNotMatch(await agents.innerText(),/Repository|Review date|Version or pin|Not reported|Set project expectations/i);
      assert.doesNotMatch(await proof.innerText(),/migration/);
      await notes.focus();
      await page.keyboard.press('Enter');
      assert.equal(await proof.getByRole('button',{name:'Hide notes'}).getAttribute('aria-expanded'),'true');
      assert((await proof.innerText()).includes(entries.get('agents').review));
      await page.keyboard.press('Space');
      assert.equal(await notes.getAttribute('aria-expanded'),'false');
      await agents.locator('summary').click();
      const types=page.locator('[data-entry="pstack-principle-type-system-discipline"]');
      await types.locator('summary').click();
      assert.deepEqual(await types.locator('.usage-values strong').allTextContents(),
        ['152.581 s','214.622 s','713,209','860,132']);
      assert.deepEqual(await types.locator('.usage-change.extra').allTextContents(),['62.041 s extra','146,923 extra']);
      assert.deepEqual(await types.locator('.usage-settings strong').allTextContents(),['Sonnet 5.6','Medium']);
      await types.locator('summary').click();
      const rule=page.locator('[data-entry="coach-readme"]');
      await rule.locator('summary').click();
      assert.deepEqual(await rule.locator('.usage-change.saved').allTextContents(),['17.874 s saved','61,349 saved']);
      await rule.locator('summary').click();
      const tested=items.filter(i=>['Measured','One run'].includes(i.evidence));
      const testedIds=tested.map(i=>i.id).sort();
      for (const category of new Set(tested.map(i=>i.category))) {
        const area=page.locator('.catalog-area[data-category="'+category+'"]');
        const more=area.locator('.catalog-more');
        const first=area.locator('details').first();
        await first.locator('summary').click();
        await more.focus();
        await page.keyboard.press('Enter');
        assert.equal(await more.getAttribute('aria-expanded'),'true');
        const expected=tested.filter(i=>i.category===category).map(i=>i.id).sort();
        assert.deepEqual(await area.locator('details').evaluateAll(nodes=>nodes.map(n=>n.dataset.entry).sort()),expected);
        await page.keyboard.press('Space');
        assert.equal(await more.getAttribute('aria-expanded'),'false');
        assert(await first.evaluate(n=>n.open));
        await first.locator('summary').click();
        assert.deepEqual(await ids(),picks);
      }
      await page.locator('#catTested').click();
      assert.deepEqual(await ids(),testedIds);
      assert.equal(await list.locator('.catalog-scores').count(),tested.length);
      assert.equal(await list.locator('.catalog-notes[aria-expanded=false]').count(),tested.length);
      await page.locator('#catTested').click();
      assert.deepEqual(await ids(),picks);
      await page.locator('#catTested').click();
      await page.locator('#catSearch').fill('React Best Practices');
      assert((await ids()).includes('react-best-practices'));
      await page.locator('#catReset').click();
      assert(await page.locator('#catSearch').evaluate(n=>document.activeElement===n));
      assert.deepEqual(await ids(),picks);
      await page.locator('#catAll').click();
      assert.deepEqual(await ids(),[...entries.keys()].sort());
      assert((await page.locator('#research .intro p').innerText()).includes(String(items.length)));
      assert.equal(await page.locator('.proof-row[data-evidence]').count(),5);
      for(const status of Object.keys(catalog.definitions)) {
        const button=page.locator('.proof-row[data-evidence="'+status+'"]');
        const expected=items.filter(i=>i.evidence===status).map(i=>i.id).sort();
        assert.equal(Number(await button.locator('strong').innerText()),expected.length);
        assert.equal(await button.isDisabled(),expected.length===0);
        if (!expected.length) continue;
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        assert.deepEqual(await ids(),expected);
      }
      await page.locator('#catReset').click();
      assert.deepEqual(await ids(),picks);
      assert.equal(await page.locator('.proof-row[aria-pressed="true"]').count(),0);
      const current=page.url();
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('a[download][href="research/catalog.json"]').click()]);
      assert.equal(download.suggestedFilename(),'catalog.json');
      assert.equal(page.url(),current);
      assert.deepEqual(JSON.parse(fs.readFileSync(await download.path())),catalog);
      await download.delete();
      await page.locator('#catSearch').fill('diagnosing bugs');
      const result=page.locator('[data-entry="popular10"]');
      await result.locator('summary').focus();
      await page.keyboard.press('Enter');
      assert((await result.locator('.catalog-evidence').innerText()).includes('14/14'));
      await result.locator('a[href="research/claude-trials.html#duet"]').waitFor();
      await page.locator('#catReset').click();
      await page.locator('#catAll').click();
      await list.evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await list.locator('.catalog-facts').count(),0);
      assert.equal(await list.locator('.usage-row[data-metric="tokens"]').count(),65);
      assert.equal(await list.locator('.usage-row[data-metric="ms"]').count(),67);
      assert.equal(await list.locator('.usage-settings').count(),66);
      const actual=await list.locator('.catalog-usage').evaluateAll(nodes=>nodes.map(panel=>{
        const entry=panel.closest('[data-entry]');
        const labels=entry.querySelectorAll('.catalog-scores dt');
        const centered=(a,b)=>Math.abs(a.left+a.right-b.left-b.right)<4;
        const variants=panel.querySelector('select');
        return [entry.dataset.entry,Array.from(variants?.options||[null],option=>{
          if(option){
            variants.value=option.value;
            variants.dispatchEvent(new Event('change'));
          }
          return Array.from(panel.querySelectorAll('.usage-row'),row=>{
            const figures=[...row.querySelectorAll('.usage-values strong')];
            return [row.dataset.metric,figures.map(n=>n.textContent),
              figures.every((n,i)=>centered(n.getBoundingClientRect(),labels[i].getBoundingClientRect()) &&
                n.scrollWidth<=n.clientWidth+1 && n.clientHeight<parseFloat(getComputedStyle(n).fontSize)*1.5),
              Array.from(row.querySelectorAll('.usage-change'),n=>n.textContent)];
          });
        })];
      }));
      for(const [id,views] of actual){
        const usage=entries.get(id).comparison.usage;
        const expected=usage.variants?Object.values(usage.variants):[usage.values];
        assert.equal(views.length,expected.length);
        views.forEach((rows,i)=>rows.forEach(([key,figures,aligned,deltas])=>{
          const format=n=>key==='ms'?n/1000+' s':n.toLocaleString('en-US');
          const values=expected[i].map(v=>v[key]);
          assert(aligned,id+' '+key+' at '+width);
          assert.deepEqual(figures,values.map(format),id);
          assert.deepEqual(deltas,values.slice(1).map(n=>n===values[0]?'Same':
            format(Math.abs(n-values[0]))+(n<values[0]?' saved':' extra')),id);
        }));
      }
      const layout=await page.locator('.catalog-scores').evaluateAll(nodes=>nodes.map(n=>{
        const columns=[...n.children];
        const rect=el=>el.getBoundingClientRect();
        const values=columns.map(c=>[...c.querySelectorAll('dd strong')]);
        const aligned=columns.every((column,i)=>{
          const box=rect(column);
          return (!i||box.left>=rect(columns[i-1]).right-1) &&
            Math.abs(box.width-rect(columns[0]).width)<1 &&
            values[i].every((v,j)=>rect(v).left>=box.left && rect(v).right<=box.right &&
              Math.abs((rect(v).top+rect(v).bottom)-(rect(values[0][j]).top+rect(values[0][j]).bottom))<2 &&
              (!v.textContent.includes('/')||rect(v).height<parseFloat(getComputedStyle(v).fontSize)*1.5));
        });
        return {id:n.closest('details').dataset.entry,aligned,
          results:columns.map((c,i)=>[c.querySelector('dt').textContent,values[i].map(v=>v.textContent).join(', ')])};
      }));
      assert.equal(layout.length,tested.length);
      for(const row of layout){
        assert(row.aligned,row.id+' alignment at '+width);
        assert.deepEqual(row.results,Object.entries(entries.get(row.id).comparison.results),row.id);
      }
      for(const [id,value] of [['impeccable','60/60'],['anthropic','54/60'],['coach-current','58/60'],
        ['pdf-index','0.12 ms'],['handoff-team','103 s']]){
        assert.equal(await page.locator('[data-entry="'+id+'"] .score-lead').innerText(),value);
      }
      assert.equal(await page.locator('[data-entry="pstack-principle-type-system-discipline"] .score-lead').count(),2);
      for(const id of ['context7','spotlight','popular0','native']){
        assert.equal(await page.locator('[data-entry="'+id+'"] .score-lead').count(),0);
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width);
      await page.locator('#catSearch').fill('web design guidelines');
      await list.locator('summary').click();
      await list.locator('[data-trial="23"]').click();
      await page.waitForURL('**#results');
      assert.equal(await page.locator('#results select').last().inputValue(),'run23-1');
      console.log('Catalog evidence, filters, links and download passed',width);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
