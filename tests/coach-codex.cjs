const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const base = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;
const {pilots, runs, controls, model, effort} = require('../public/research/coach-codex.json');
const all = [...pilots, ...runs];
const tasks = ['easy','medium','hard1','hard2'];
assert.equal(new Set(all.map(r => r.receipt)).size, 25);
assert.equal(pilots.length, 9);
assert.equal(runs.length, 16);
for (const r of all) {
  assert.match(r.receipt, /^[a-f0-9]{64}$/);
  assert.equal(r.model, model);
  assert.equal(r.effort, effort);
  assert.equal(r.tokens, r.usage.input_tokens + r.usage.output_tokens);
  assert.equal(r.guidance, r.arm === 'guided');
  assert.deepEqual(r.tools, []);
  assert.equal(r.maximum - r.score, r.failed.length);
  const c = controls[r.task];
  assert.equal(c.solution, r.maximum);
  assert(c.symptom < r.maximum && c.starter < r.maximum);
}
for (const task of ['hard1','hard2','hard3']) {
  const trial = pilots.filter(r => r.task === task);
  assert.deepEqual(trial.map(r => r.run), [1,2,3]);
  assert(trial.every(r => r.arm === 'pilot'));
  assert.equal(trial.filter(r => r.failed.length).length >= 2, tasks.includes(task));
}
const expected = [];
for (const task of tasks) {
  const group = runs.filter(r => r.task === task);
  assert.equal(new Set(group.map(r => r.prompt)).size, 1);
  for (const arm of ['plain','guided']) {
    const pair = group.filter(r => r.arm === arm);
    assert.deepEqual(pair.map(r => r.run), [1,2]);
    const sum = key => pair.reduce((s,r) => s + r[key], 0);
    expected.push([arm === 'plain' ? 'Plain' : 'Coach', sum('score')+'/'+sum('maximum'),
      sum('tokens').toLocaleString('en-US'), sum('seconds').toFixed(1)+' s']);
  }
}
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const width of [320,390,1366]) {
      const p = await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
      p.setDefaultTimeout(15000);
      await p.goto(new URL('?lab=coach#research', base).href);
      await p.locator('#initial-loader').waitFor({state:'hidden'});
      await p.evaluate(() => window.originalCoachPage = true);
      const link = p.locator('[data-sheet="coach"] a[href="research/coach-codex.html"]');
      await link.click();
      const frame = p.frameLocator('#viewer iframe');
      await frame.locator('h1').waitFor();
      assert.deepEqual(await frame.locator('tbody tr').evaluateAll(rows =>
        rows.map(r => [...r.cells].map(c => c.textContent))), expected);
      await frame.locator('summary').click();
      assert(await frame.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.equal(await frame.locator('a[download]').getAttribute('href'),'coach-codex.json');
      assert.equal(await frame.locator('#teams ~ ul a').count(),4);
      if (base.startsWith('http')) {
        await frame.locator('nav a').click();
        await p.waitForFunction(() => document.activeElement?.getAttribute('href') === 'research/coach-codex.html');
        assert(await p.evaluate(() => {
          const u = new URL(location.href);
          return window.originalCoachPage && u.hash === '#research' && u.searchParams.get('lab') === 'coach' && !u.searchParams.has('demo');
        }));
      }
      await p.close();
      console.log('Codex Coach evidence, summary and layout passed',width);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
