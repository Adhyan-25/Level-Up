const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const base = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;
const {pilots, runs, controls, model, effort} = require('../public/research/coach-codex.json');
const installed = require('../public/research/coach-installed.json');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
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
// Real projects and supplied text have separate tasks, receipts and denominators.
const native = [...installed.pilots, ...installed.runs];
assert.equal(installed.skillSha256, 'e5960eb2cb0e9b4f3da87c0e7ed711bc448da4f4200d312f3a0977f7497bffd2');
assert.equal(installed.skillSha256, createHash('sha256').update(
  readFileSync(path.join(__dirname, '../public/downloads/level-up-coach-current/SKILL.md'))).digest('hex'));
assert.equal(installed.pilots.length, 9);
assert.equal(installed.runs.length, 24);
assert.equal(new Set([...native, ...all].map(r => r.receipt)).size, 58);
assert.deepEqual(Object.keys(installed.tasks), ['badge','agenda','ledger']);
assert.deepEqual(Object.keys(installed.arms), ['plain','installed','pointer','explicit']);
for (const r of native) {
  for (const k of ['receipt','implementation','prompt']) assert.match(r[k], /^[a-f0-9]{64}$/);
  assert.equal(r.tokens, r.usage.input_tokens + r.usage.output_tokens);
  assert.equal(r.listed, !['plain','pilot'].includes(r.arm));
  assert.equal(r.maximum, installed.controls[r.task].solution);
  assert.equal(r.maximum - r.score, new Set(r.failed).size);
  assert.equal(r.failed.length, new Set(r.failed).size);
  assert(installed.controls[r.task].starter < r.maximum && installed.controls[r.task].symptom < r.maximum);
  if (!r.edited) assert.equal(r.score, installed.controls[r.task].starter);
  if (!r.listed) assert.equal(r.activation, 'none');
  assert.equal(r.activation === 'invoked', r.arm === 'explicit');
}
const eligible = ['ledger','redirect','cache'].filter(task => {
  const group = installed.pilots.filter(r => r.task === task && r.arm === 'pilot');
  assert.deepEqual(group.map(r => r.block), [1,2,3]);
  return group.filter(r => r.failed.length).length >= 2;
});
assert.deepEqual(eligible, ['ledger']);
assert.deepEqual(installed.eligible, eligible);
const count = (arm, activation) => installed.runs.filter(r => r.arm === arm && r.activation === activation).length;
assert.equal(count('installed','none'), 6);
assert.equal(count('explicit','invoked'), 6);
assert.equal(count('pointer','partial'), 1);
assert.equal(count('pointer','read'), 1);
assert.deepEqual(installed.runs.filter(r => !r.edited || !r.checked || !r.publicCheck)
  .map(r => [r.task,r.arm,r.block]), [['agenda','pointer',1],['agenda','plain',1]]);
assert.equal(installed.runs.filter(r => r.failed.includes('callerOwnedValues')).length, 7);
for (const r of installed.runs.filter(r => r.task === 'agenda')) assert.equal(r.readme, r.arm === 'explicit');
const nativeExpected = [];
for (const arm of Object.keys(installed.arms)) {
  const group = installed.runs.filter(r => r.arm === arm);
  for (const [task, label] of [...Object.entries(installed.tasks), [null, 'Total']]) {
    const subset = group.filter(r => !task || r.task === task);
    if (task) {
      assert.deepEqual(subset.map(r => r.block), [1,2]);
      const others = installed.runs.filter(r => r.task === task && r.arm !== 'explicit');
      assert.equal(new Set(others.map(r => r.prompt)).size, 1);
      if (arm === 'explicit') assert(subset.every(r => r.prompt !== others[0].prompt));
    }
    const sum = key => subset.reduce((s,r) => s + r[key], 0);
    const ms = subset.reduce((s,r) => s + Math.round(r.seconds * 1000), 0);
    nativeExpected.push([label,sum('score')+'/'+sum('maximum'),sum('tokens').toLocaleString('en-US'),
      (Math.round(ms / 100) / 10).toFixed(1)+' s']);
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
      assert.deepEqual(await frame.locator('main > .grid tbody tr').evaluateAll(rows =>
        rows.map(r => [...r.cells].map(c => c.textContent))), expected);
      await frame.locator('summary').click();
      assert(await frame.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.equal(await frame.locator('main > a[download]').getAttribute('href'),'coach-codex.json');
      assert.equal(await frame.locator('#installed a[download]').getAttribute('href'),'coach-installed.json');
      assert.deepEqual(await frame.locator('#installed caption').allTextContents(),Object.values(installed.arms));
      assert.deepEqual(await frame.locator('#installed tbody tr').evaluateAll(rows =>
        rows.map(r => [...r.cells].map(c => c.textContent))),nativeExpected);
      await frame.locator('a[href="#installed"]').click();
      await frame.locator('#installed:target').waitFor();
      assert(await frame.locator('#installed h2:first-child').evaluate(el =>
        el.getBoundingClientRect().top >= -1 && el.getBoundingClientRect().top < 100));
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
