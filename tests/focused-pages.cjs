const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const url = process.argv[2] || pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;

(async () => {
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
        ['', 'skills-heading', 'front-heading', 'back-heading','coach-heading']);
      for (const index of [1,2,3,4,3,2,1,0]) {
        const stop = stops.nth(index);
        await stop.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
        const gap = await stop.evaluate(el=>el.getBoundingClientRect().top-document.querySelector('body > header').offsetHeight);
        assert(Math.abs(gap)<2, 'Header obscures chapter ' + index + ' at ' + width + ' gap ' + gap);
        if(index===2) {
          await stop.locator('.preview-choices button').first().click();
          assert.match(await stop.locator('.sample-label').innerText(), /17\/18/);
          await stop.locator('.preview-choices button').last().click();
          assert.match(await stop.locator('.sample-label').innerText(), /18\/18/);
        }
      }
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
    console.log('Single page, header, viewport, demo return and history passed');
  } finally {
    await browser.close();
  }
})();
