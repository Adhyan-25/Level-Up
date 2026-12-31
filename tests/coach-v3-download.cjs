'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const skill = 'downloads/level-up-coach/SKILL.md';
const preview = '#playbook pre[data-sha256]';
const coachLink = '[data-sheet="coach"] a[download="SKILL.md"]';
const playbookLink = '#playbook a[download="SKILL.md"]';
const coachRoute = '?lab=coach#research';
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json',
  '.woff2':'font/woff2', '.webp':'image/webp', '.mp4':'video/mp4', '.md':'text/plain'};

async function serve() {
  const server = http.createServer(async (req, res) => {
    try {
      const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '');
      const file = path.resolve(dist, relative || 'index.html');
      if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
      const body = await fs.readFile(file);
      res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'}).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return server;
}

async function verifyCoach(page) {
  await page.waitForURL(url => url.hash === '#research' && url.searchParams.get('lab') === 'coach');
  await page.locator(coachLink).waitFor();
  await page.waitForFunction(() => {
    const current = document.querySelectorAll('header nav [aria-current="page"]');
    return current.length === 1 && current[0].id === 'open-coach';
  });
  assert.deepEqual(await page.locator('main > .page:visible').evaluateAll(nodes => nodes.map(n => n.id)), ['research']);
}

async function exercise(browser, base, canonical, digest, width) {
  const page = await browser.newPage({viewport:{width,height:800}, reducedMotion:'reduce', acceptDownloads:true});
  page.setDefaultTimeout(10000);
  const ready = () => page.locator('#initial-loader').waitFor({state:'hidden'});
  let downloadCount = 0;
  page.on('download', () => downloadCount++);
  const download = async selector => {
    const before = downloadCount;
    const link = page.locator(selector);
    assert.equal(await link.getAttribute('href'), skill);
    const icon = link.locator('svg');
    assert.equal(await icon.count(), 1);
    assert.equal(await icon.getAttribute('aria-hidden'), 'true');
    assert.ok(await icon.isVisible());
    assert.doesNotMatch(await link.innerText(), /[↓↧⤓⬇→↗]/);
    const [file] = await Promise.all([page.waitForEvent('download'), icon.click()]);
    assert.equal(file.suggestedFilename(), 'SKILL.md');
    assert.deepEqual(await fs.readFile(await file.path()), canonical);
    assert.equal(downloadCount, before + 1, 'one click should download exactly one file');
  };
  try {
    await page.goto(base + coachRoute);
    await ready();
    await verifyCoach(page);
    await download(coachLink);

    const verifyResults = async () => {
      await page.waitForURL(url => url.hash === '#results');
      await page.locator('#results h1').waitFor();
      await page.waitForFunction(() => {
        const current = document.querySelectorAll('header nav [aria-current="page"]');
        return current.length === 1 && current[0].getAttribute('href') === '#results';
      });
    };
    await page.locator('header nav a[href="#results"]').click();
    await verifyResults();
    await page.locator('#open-coach').click();
    await verifyCoach(page);
    const size = await page.evaluate(() => history.length);
    await page.goBack(); await verifyResults();
    await page.goBack(); await verifyCoach(page);
    await page.goForward(); await verifyResults();
    await page.goForward(); await verifyCoach(page);
    assert.equal(await page.evaluate(() => history.length), size);

    await page.locator('[data-sheet="coach"] a[href="#playbook"]:visible').click();
    await page.locator(playbookLink).waitFor();
    const embedded = page.locator(preview);
    assert.equal(await embedded.getAttribute('data-sha256'), digest);
    assert.deepEqual(Buffer.from(await embedded.textContent(), 'utf8'), canonical);
    assert.ok((await page.locator('#playbook .hash').textContent()).includes(digest));
    const label = await page.locator('#playbook .downloadline code').textContent();
    assert.equal(Number(label.match(/([\d,]+)\s+bytes\b/i)?.[1].replace(/,/g, '')), canonical.length);
    await download(playbookLink);

    if (!await embedded.isVisible()) await page.locator('#playbook details.proof summary').click();
    await embedded.waitFor({state:'visible'});
    assert.equal(downloadCount, 2, 'one download from each Coach link');
    console.log('Coach v3 bytes, checksum, preview and history passed:', new URL(base).protocol, width);
  } finally {
    await page.close();
  }
}

async function rejectTampered(browser) {
  // Keep built files untouched. Only the isolated temporary HTML's embedded payload is changed.
  const tempRoot = await fs.realpath(os.tmpdir());
  const temp = await fs.mkdtemp(path.join(tempRoot, 'level-up-coach-'));
  const testFile = path.join(temp, 'index.html');
  const page = await browser.newPage({reducedMotion:'reduce', acceptDownloads:true});
  try {
    const source = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
    const tampered = source.replace(/(<pre\b[^>]*\bdata-sha256=["'][a-f0-9]{64}["'][^>]*>)/, '$1tamper-test\n');
    assert.notEqual(tampered, source);
    // Copy the entrypoint's scripts and styles; do not weaken its Content Security Policy.
    for (const file of await fs.readdir(dist)) {
      if (/\.(js|css|svg)$/.test(file)) await fs.copyFile(path.join(dist, file), path.join(temp, file));
    }
    await fs.mkdir(path.dirname(path.join(temp, skill)), {recursive:true});
    await fs.copyFile(path.join(dist, skill), path.join(temp, skill));
    await fs.writeFile(testFile, tampered);
    const downloads = [];
    page.on('download', download => downloads.push(download));
    await page.goto(pathToFileURL(testFile).href + coachRoute);
    await page.locator('#initial-loader').waitFor({state:'hidden'});
    await page.locator(coachLink).click();
    await page.waitForFunction(() => document.querySelector('#error')?.textContent.includes('The Coach download failed its integrity check.'));
    await page.locator('#error').waitFor({state:'visible'});
    const recovery = 'From the project folder, run python build.py. Keep the entire dist folder and open dist/index.html, or run python build.py --serve and open http://127.0.0.1:4173/.';
    const alert = page.locator('#error');
    assert.equal(await alert.getAttribute('role'), 'alert');
    assert.match(await alert.innerText(), /The Coach download failed its integrity check\./);
    assert.ok((await alert.innerText()).includes(recovery), 'integrity notice should offer correct offline recovery');
    assert.doesNotMatch(await alert.innerText(), /viewer\/index\.html|full ZIP/i);
    assert.ok(await alert.getByRole('button', {name:'Reload', exact:true}).isVisible());
    assert.ok(await alert.getByRole('button', {name:'Dismiss notice', exact:true}).isVisible());
    assert.equal(downloads.length, 0, 'tampered embedded bytes must not download');

    // Cause a real missing local image in the isolated page, not in the build.
    const missing = 'missing-capture-regression.png';
    await assert.rejects(fs.access(path.join(temp, missing)), {code:'ENOENT'});
    await page.locator('dialog[aria-labelledby="full-title"]').evaluate(dialog => dialog.showModal());
    const image = page.locator('#full-image');
    await image.evaluate((img, filename) => { img.src = filename; }, missing);
    const notice = page.locator('#full-image + .capture-notice');
    await notice.waitFor({state:'visible'});
    assert.equal(await notice.innerText(), 'Screenshot unavailable. ' + recovery);
    assert.equal(await image.evaluate(img => img.complete && img.naturalWidth === 0 && img.hidden), true);
    console.log('Coach tamper rejection and offline screenshot recovery guidance passed');
  } finally {
    await page.close();
    assert.equal(path.dirname(await fs.realpath(temp)), tempRoot);
    await fs.rm(temp, {recursive:true});
  }
}

(async () => {
  const canonical = await fs.readFile(path.join(root, 'public', skill));
  const digest = createHash('sha256').update(canonical).digest('hex');
  assert.deepEqual(await fs.readFile(path.join(dist, skill)), canonical);
  const markdown = canonical.toString('utf8');
  const frontmatter = markdown.match(/^---\n([\s\S]+?)\n---\n/);
  assert.ok(frontmatter, 'native skill must have frontmatter');
  assert.match(frontmatter[1], /^name: level-up-coach$/m);
  assert.match(frontmatter[1], /^description:\s*\S.+$/m);
  const server = await serve();
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    await exercise(browser, `http://127.0.0.1:${server.address().port}/index.html`, canonical, digest, 1280);
    await exercise(browser, pathToFileURL(path.join(dist, 'index.html')).href, canonical, digest, 320);
    await rejectTampered(browser);
    await require('./holdledger-report.cjs')(browser, dist, 'http://127.0.0.1:' + server.address().port + '/');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1});
