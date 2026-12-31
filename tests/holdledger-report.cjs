'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const report = 'research/agent-delegation/page/index.html';
const hashes = {
  'results.json': '42cb9aa71eee0c1a0f270c225e650ad8cd9444b7c62ecdc66cbbd6bf4a734215',
  'proof.zip': 'f799a65285ad5ad854393f8f49e0c940680656bcfa12cf14582066737ddc61ea'
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

async function verifyReport(view, url) {
  await view.locator('#observed').waitFor();
  assert.match(await view.locator('#snapshot').innerText(), /Archived run record loaded/);
  assert.match(await view.locator('#conclusion-title').innerText(), /25 \/ 25 each/);
  assert(await view.locator('#native').isVisible());
  const encoded = await view.locator('#embedded-results').textContent();
  assert.equal(sha(Buffer.from(encoded, 'base64')), hashes['results.json']);
  assert.deepEqual(await view.locator('#links a').evaluateAll(nodes => nodes.map(a => a.href)),
    ['results.json', 'proof.zip', 'HANDOFF.md'].map(name => new URL('../' + name, url).href));
  assert.equal(await view.locator('html').evaluate(el => el.scrollWidth - el.clientWidth), 0);
}

async function openFromTips(page, entry, expected) {
  await page.goto(entry);
  await page.locator('#initial-loader').waitFor({state:'hidden'});
  await page.locator('#open-tips').press('Enter');
  await page.getByText('Other prompt experiments',{exact:true}).press('Enter');
  await page.locator('#research a[href="research/benchmarks/index.html"]').press('Enter');
  const viewer = page.frameLocator('#viewer iframe');
  const row = viewer.locator('a[href="../agent-delegation/page/index.html"]');
  await row.waitFor();
  assert.equal(await viewer.locator('html').evaluate(el => el.scrollWidth - el.clientWidth), 0);
  if (entry.startsWith('file:')) {
    const readable = await page.locator('#viewer iframe').evaluate(frame => {
      try { return Boolean(frame.contentDocument?.documentElement); }
      catch (error) { return error.name; }
    });
    console.log('Offline benchmark shell', page.url(), 'parent DOM access', readable);
  }
  await row.press('Enter');
  await verifyReport(viewer, expected);
  if (entry.startsWith('file:')) console.log('Offline report shell', page.url());
  return {viewer, row};
}

// Share the download suite's browser and temporary loopback server.
module.exports = async function holdLedger(browser, dist, origin) {
  const url = new URL(report, origin).href;
  const page = await browser.newPage({viewport:{width:320,height:568}, reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  try {
    await page.goto(url);
    await verifyReport(page, url);
    const {viewer, row} = await openFromTips(page, new URL('index.html', origin).href, url);
    const json = await page.request.get(await viewer.locator('a[href="../results.json"]').evaluate(a => a.href));
    assert.equal(json.status(), 200);
    assert.equal(sha(await json.body()), hashes['results.json']);
    const [zip] = await Promise.all([
      page.waitForEvent('download'), viewer.locator('a[href="../proof.zip"]').click()
    ]);
    assert.equal(sha(await fs.readFile(await zip.path())), hashes['proof.zip']);
    await viewer.locator('#source summary').press('Enter');
    await viewer.locator('#file').waitFor();
    const reportURL = page.url();
    const length = await page.evaluate(() => history.length);
    await page.evaluate(() => history.back());
    await row.waitFor();
    await page.evaluate(() => history.forward());
    await verifyReport(viewer, url);
    // Crossing Tips destroys the iframe. Forward must restore both viewer entries.
    for (let cycle = 0; cycle < 2; cycle++) {
      await page.evaluate(() => history.back());
      await row.waitFor();
      await page.evaluate(() => history.back());
      await page.locator('#research[data-current=tips]').waitFor();
      await page.locator('#open-tips[aria-current=page]').waitFor();
      assert.equal(await page.title(), 'Level Up — Compare prompts');
      await page.evaluate(() => history.forward());
      await row.waitFor();
      await page.evaluate(() => history.forward());
      await verifyReport(viewer, url);
      assert.equal(page.url(), reportURL);
      assert.equal(await page.evaluate(() => history.length), length);
    }
    assert.equal(new URL(reportURL).searchParams.get('demo'), report);
    const shared = await browser.newPage({reducedMotion:'reduce'});
    try {
      await shared.goto(reportURL);
      await verifyReport(shared.frameLocator('#viewer iframe'), url);
    } finally { await shared.close(); }
    console.log('HoldLedger HTTP, study viewer, embedded JSON and proof download passed');

    const file = pathToFileURL(path.join(dist, report)).href;
    await page.goto(file);
    await verifyReport(page, file);
    const plain = await browser.newPage({javaScriptEnabled:false});
    try {
      await plain.goto(file);
      for (const name of ['results.json', 'HANDOFF.md']) {
        const link = plain.locator('#links a[href="../' + name + '"]');
        assert(await link.isVisible());
        const resolved = new URL(await link.getAttribute('href'), plain.url());
        assert.equal(resolved.href, new URL('../' + name, file).href);
        await fs.access(resolved);
      }
    } finally { await plain.close(); }
    console.log('HoldLedger direct file and script-free evidence links passed');

    // Observe native frame history without requiring the shell to read a file-origin document.
    const offline = await openFromTips(page, pathToFileURL(path.join(dist, 'index.html')).href, file);
    await page.evaluate(() => history.back());
    await offline.row.waitFor();
    await page.evaluate(() => history.forward());
    await verifyReport(offline.viewer, file);
    await page.evaluate(() => history.back());
    await offline.row.waitFor();
    await page.evaluate(() => history.back());
    await page.locator('#research[data-current=tips]').waitFor();
    await page.evaluate(() => history.forward());
    await offline.row.waitFor();
    console.log('Offline restored benchmark shell', page.url());
    // Probe restoration after Tips tears down the frame, without clicking the row again.
    await page.evaluate(() => history.forward());
    await verifyReport(offline.viewer, file);
    console.log('HoldLedger offline viewer Back/Forward across Tips passed');
  } finally { await page.close(); }
};
