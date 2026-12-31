const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const url = process.argv[2] || pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;

(async () => {
  // The Windows harness pins the decoded source. Verify the browser copies those same bytes.
  const installer = readFileSync(path.join(__dirname, 'coach-installer.ps1'), 'utf8');
  const [, commandHash] = installer.match(/\$digest -ne '([a-f0-9]{64})'/);
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(10000);
    async function route(id) {
      await page.locator('#' + id).waitFor({state:'visible'});
      assert.deepEqual(await page.locator('main > .page:visible').evaluateAll(nodes => nodes.map(n => n.id)), [id]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.equal(await page.locator('body > header').evaluate(el => el.getBoundingClientRect().top), 0);
    }
    // Exercise the exact clipboard payload without reading the host clipboard.
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: {writeText: async value => { window.copiedCoachCommand = value; }}
    }));
    await page.goto(url);
    const ready = () => page.locator('#initial-loader').waitFor({state:'hidden'});
    await ready();
    for (const [width,height] of [[320,568],[390,844],[1366,768]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => location.hash = 'home');
      await route('home');
      await page.waitForFunction(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) === document.querySelector('body > header').offsetHeight &&
        window.scrollY === 0);
      await page.waitForFunction(() => Math.abs(document.querySelector('#home > .intro').getBoundingClientRect().bottom - innerHeight) < 2);
      const stops = page.locator('#home > .home-stop');
      assert.deepEqual(await stops.evaluateAll(nodes => nodes.map(n=>n.querySelector('h1,h2').id)),
        ['', 'skills-heading', 'front-heading', 'back-heading', 'coach-heading']);
      for (const index of [1,2,3,4,3,2,1,0]) {
        const stop = stops.nth(index);
        await stop.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
        const gap = await stop.evaluate(el=>el.getBoundingClientRect().top-document.querySelector('body > header').offsetHeight);
        assert(Math.abs(gap)<2, 'Header obscures chapter ' + index + ' at ' + width + ' gap ' + gap);
        if(index===4) {
          const evidenceFits = await stop.locator('.coach-proof-link').evaluate(el => {
            const rect=el.getBoundingClientRect();
            return rect.top>=document.querySelector('body > header').getBoundingClientRect().bottom-1 &&
              rect.bottom<=innerHeight+1 && rect.left>=-1 && rect.right<=innerWidth+1;
          });
          assert(evidenceFits, 'Coach evidence clipped at '+width);
        }
        if(index===2) {
          await stop.locator('.preview-choices button').first().click();
          assert.match(await stop.locator('.sample-label').innerText(), /17\/18/);
          await stop.locator('.preview-choices button').last().click();
          assert.match(await stop.locator('.sample-label').innerText(), /18\/18/);
        }
      }
      const coach = stops.last();
      const proof = coach.locator('a[href="research/coach-local/index.html"]');
      assert(await proof.isVisible());
      assert.match(await proof.innerText(), /8\/8\s+Prompt alone.*1 run/);
      assert.match(await proof.innerText(), /8\/8\s+Coach v2.*2 runs/);
      assert.match(await proof.innerText(), /did not test v3/i);
      const copy = coach.locator('[data-copy-coach]');
      const command = coach.locator('#coach-install-command');
      const script = await command.textContent();
      assert.equal(createHash('sha256').update(script).digest('hex'), commandHash);
      assert.match(script, /\.agents\/skills\/level-up-coach/);
      assert.match(script, /\bcd -LiteralPath\b/);
      assert.match(script, /Invoke-WebRequest[\s\S]+Get-FileHash -LiteralPath \$tmp\.FullName -Algorithm SHA256\)\.Hash -ne '7da3bbf2bb9e45cf97108ca656b0977b79fe7e40d6355d10695a191fd62a73e2'[\s\S]+throw 'Coach checksum mismatch\.'[\s\S]+\[IO\.File\]::Copy/);
      assert.match(script, /https:\/\/raw\.githubusercontent\.com\/Adhyan-25\/Level-Up\/[a-f0-9]{40}\/public\/downloads\/level-up-coach\/SKILL\.md/);
      await page.evaluate(() => { window.copiedCoachCommand = undefined; });
      await copy.focus();
      await copy.press('Enter');
      assert.equal(await page.evaluate(() => window.copiedCoachCommand), script);
      const disclosure = coach.locator('details');
      await disclosure.locator('summary').click();
      assert(await command.isVisible());
      await page.waitForFunction(() => !document.querySelector('#home').hasAttribute('data-paged')); // Read the full script with native scroll.
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth), 0, 'Open command overflows page');
      assert.equal(await command.evaluate(el => getComputedStyle(el).userSelect), 'text');
      await disclosure.locator('summary').click();
      if (width === 320) {
        const original = await page.evaluateHandle(() => navigator.clipboard.writeText);
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('Clipboard denied'); }; });
        await copy.click();
        await command.waitFor({state:'visible'});
        assert.equal(await command.evaluate(el => el === document.activeElement && getSelection().toString()), script);
        assert.equal(await page.evaluate(() => document.body.dispatchEvent(new Event('copy',{bubbles:true,cancelable:true}))), true);
        await page.evaluate(fn => { navigator.clipboard.writeText = fn; getSelection().removeAllRanges(); }, original);
        await original.dispose();
        await disclosure.locator('summary').click();
      }
      if (width === 1366) {
        await stops.nth(3).locator('.next-stop').click();
        assert.equal(await page.evaluate(() => document.activeElement.id), 'coach-heading');
        await coach.locator('.next-stop').click();
        assert(await stops.first().locator('h1').evaluate(el => document.activeElement === el));
        await proof.click();
        await route('viewer');
        await page.frameLocator('#viewer iframe').getByRole('heading',{name:'Can Coach help at the ticket desk?'}).waitFor();
        await page.locator('header .brand').click();
        await ready();
        await route('home');
      }
      await coach.locator('a[href="#playbook"]').click();
      await route('playbook');
      for (const id of ['results','scores','backend','workflow','studies','research','design','frontend','playbook']) {
        await page.evaluate(id => location.hash = id, id);
        await route(id);
        assert.equal(await page.locator('[data-view=workshops]:visible,[data-mode=workshops]:visible').count(),0);
        await page.evaluate(() => scrollTo(0,document.body.scrollHeight));
        await route(id);
      }
    }
    await page.evaluate(() => location.hash = 'home');
    await page.locator('.lab-actions a').click();
    await route('viewer');
    const back = page.frameLocator('#viewer iframe').locator('a[href="../index.html#home"]');
    await back.waitFor();
    const demo = page.frameLocator('#viewer iframe');
    const slider = demo.locator('input[type=range]');
    await slider.press('End');
    assert.equal(await slider.inputValue(),'100');
    await demo.getByText('50 / 50').click();
    assert.equal(await slider.inputValue(),'50');
    await demo.getByText('Try both').click();
    assert.equal(await demo.locator('#live iframe[src]').count(),2);
    await demo.getByText('Compare',{exact:true}).click();
    assert.equal(await demo.locator('#live iframe[src]').count(),0);
    await page.locator('header .brand').click();
    await ready();
    await route('home');
    assert.equal(await page.locator('#viewer iframe').count(),0);
    await page.goBack();
    await route('viewer');
    await back.waitFor();
    await page.goForward();
    await route('home');
    assert.equal(await page.locator('#viewer iframe').count(),0);
    await page.goBack();
    await back.click();
    await route('home');
    await ready();
    assert.deepEqual(errors,[]);
    console.log('Five Home chapters, Coach install/copy/proof, single page, header, viewport, demo return and history passed');
  } finally {
    await browser.close();
  }
})();
