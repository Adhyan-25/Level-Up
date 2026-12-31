'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const base = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;

async function exercise(browser, width) {
  const page = await browser.newPage({viewport: {width, height: 860}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(8500);
  await page.goto(base + '?lab=coach#research');
  const draft = page.locator('#editText');
  const task = page.locator('#planTask');
  const undo = page.locator('#editUndo');
  const download = page.locator('#editDownload');
  const apply = page.locator('#editApply');
  const correct = async () => {
    await page.click('#editPreview');
    await apply.click();
    assert.ok(await undo.isEnabled() && await download.isEnabled());
  };
  const reset = async (text) => {
    assert.ok(await undo.isDisabled(), 'previous correction must not be undoable');
    assert.ok(await download.isDisabled(), 'previous correction must not be downloadable');
    assert.ok(await apply.isDisabled());
    assert.ok(await page.locator('#editDiff').isHidden());
    assert.equal(await draft.inputValue(), text);
  };

  const plan=page.locator('#planResult');
  assert.equal(await plan.locator('details[open]').count(),0);
  await plan.locator('summary').first().click();
  assert(await plan.locator('ol').isVisible());
  await page.selectOption('#toolSet','denied');
  assert.match(await plan.textContent(),/require a browser/);
  await page.selectOption('#toolSet','ready');
  await page.click('#planForm [type=submit]');
  assert(await plan.locator('ol').isVisible());
  assert(await plan.evaluate(el=>document.activeElement===el));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('#tryEdit');
  await draft.fill('Recieve teh package.');
  await correct();
  const first = 'Receive teh package.';
  assert.equal(await draft.inputValue(), first);
  await task.fill("Fix the typo 'teh' to 'the' in introduction.txt");
  await page.click('#planForm [type=submit]');
  await page.locator('#scratch').waitFor();
  await reset(first);

  await correct();
  const second = 'Receive the package.';
  assert.equal(await draft.inputValue(), second);
  await page.selectOption('#toolSet', 'native');
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  assert.equal(await fs.readFile(await file.path(), 'utf8'), second);
  await undo.click();
  await reset(first);

  await correct();
  await page.click('#tryEdit');
  await reset(second);
  await page.close();
  console.log('Coach prompt transition passed at', width);
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome', chromiumSandbox: true});
  try {
    for (const width of [1280, 320]) await exercise(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
