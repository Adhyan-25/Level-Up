const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const base = process.argv[2] || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
const scripts = ['pals.js', 'vendor/piixpal.min.js'];

async function check(browser, reducedMotion) {
  // browser.newPage creates an isolated context, including a fresh HTTP cache.
  const page = await browser.newPage({viewport: {width: 390, height: 844}, reducedMotion});
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    const script = scripts.find(name => path.endsWith('/' + name));
    if (script) requests.push(script);
  });

  // Observe insertion order rather than racing the automatic splash timer.
  // Keyboard dismissal and replay focus are covered by arrival-focus.cjs.
  await page.addInitScript(names => {
    window.mascotInsertions = [];
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeName !== 'SCRIPT' || !node.src) continue;
          const name = names.find(item => new URL(node.src).pathname.endsWith('/' + item));
          if (name) window.mascotInsertions.push({
            name, afterSplash: document.querySelector('#initial-loader')?.hidden === true
          });
        }
      }
    }).observe(document, {childList: true, subtree: true});
  }, scripts);
  await page.goto(base + '#backend', {waitUntil: 'commit', timeout: 60000});
  await page.locator('#initial-loader[hidden]').waitFor({state: 'attached'});
  await page.waitForLoadState('load');
  await page.locator('#backend h1').waitFor();
  assert.equal(new URL(page.url()).hash, '#backend');
  await page.waitForFunction(() => document.activeElement === document.body);

  if (reducedMotion === 'reduce') {
    assert.equal(await page.locator('#traveller').count(), 0);
    assert.deepEqual(requests, [], 'Reduced motion downloaded a mascot script');
  } else {
    await page.waitForFunction(() => document.querySelector('#traveller piix-pal')?.actor != null);
    assert.deepEqual(requests.sort(), scripts);
  }
  const insertions = await page.evaluate(() => window.mascotInsertions);
  assert.deepEqual(insertions.map(({name}) => name).sort(), reducedMotion === 'reduce' ? [] : scripts);
  assert(insertions.every(({afterSplash}) => afterSplash), 'Mascot inserted before splash dismissal');
  assert.deepEqual(errors, []);
  console.log(reducedMotion, '390px #backend, mascot requests:', requests);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await check(browser, 'reduce');
    await check(browser, 'no-preference');
  } finally {
    await browser.close();
  }
})();
