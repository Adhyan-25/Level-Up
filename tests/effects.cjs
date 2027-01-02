'use strict';
// The effects respond, sleep when idle, stay out of the way, and stop for reduced motion.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
const open=async(browser,options)=>{
  const page=await browser.newPage(options),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(url);
  await page.waitForSelector('#initial-loader',{state:'hidden'});
  return {page,errors};
};
const running=page=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getComputedTiming().iterations===Infinity&&a.effect.target.closest('#home')).length);
const asleep=page=>page.waitForFunction(()=>document.getElementById('sparks').hidden,null,{timeout:6000});
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    await Promise.all([[1366,768],[390,844],[320,568],[844,390]].map(async([width,height])=>{
      const {page,errors}=await open(browser,{viewport:{width,height},hasTouch:width<900,reducedMotion:'no-preference'});
      await page.waitForSelector('html[data-effects] .plant');
      assert.equal(await page.getByRole('heading',{level:1,name:'Vibecode better'}).count(),1);
      // Planting: a pointer picks the place, the keyboard works too, and a visit keeps its plants.
      const plant=page.getByRole('button',{name:'Plant something on the hills'});
      // Short screens have a fixed bottom nav over part of the landscape.
      await plant.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const box=await plant.boundingBox();
      if(width<900)await page.touchscreen.tap(width*.3,box.y+box.height/2);else await page.mouse.click(width*.3,box.y+box.height/2);
      await page.locator('.grove svg').waitFor({state:'attached'});
      assert.equal(await page.locator('.grove svg').count(),1);
      const at=await page.locator('.grove svg').evaluate(el=>parseFloat(el.style.left));
      assert(Math.abs(at-30)<1,'planted under the pointer: '+at);
      await plant.focus();await page.keyboard.press('Enter');
      assert.equal(await page.locator('.grove svg').count(),2);
      await page.waitForTimeout(1700);await asleep(page);
      assert.equal(await page.locator('.still-toggle').count(),0);
      // A page change is usable immediately, and the canvas never takes a click.
      await page.evaluate(()=>{location.hash='studies'});
      await page.waitForTimeout(40);
      assert.equal(await page.locator('#sparks').isVisible(),true);
      const hit=await page.evaluate(()=>{const r=document.querySelector('#studies .landing-card').getBoundingClientRect();return Boolean(document.elementFromPoint(r.x+r.width/2,Math.max(r.y+20,120)).closest('#studies'))});
      assert(hit,'dissolve blocks the page');
      await asleep(page);
      // Returning from a study restores the card that opened it.
      const card=page.locator('#studies a.landing-card[href$=".html"]').last();
      await card.scrollIntoViewIfNeeded();
      const y=await page.evaluate(()=>scrollY);
      await card.click();await page.waitForSelector('#viewer iframe');
      await page.waitForFunction(()=>document.querySelector('#viewer iframe').title!=='Test preview');
      assert.equal(await page.title(),'Level Up — '+await page.locator('#viewer iframe').getAttribute('title'));
      await page.goBack();
      await page.waitForFunction(y=>location.hash==='#studies'&&Math.abs(scrollY-y)<3,y);
      assert(await card.evaluate(el=>el===document.activeElement));
      // A live change to the device preference stops motion and hides the mascot.
      await page.evaluate(()=>{location.hash='home'});
      await page.waitForTimeout(500);
      assert(await running(page)>0,'scenery moves');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForSelector('html:not([data-effects])');
      assert.equal(await running(page),0);
      assert.equal(await page.locator('#traveller').count(),0);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForSelector('html[data-effects] .plant');
      await page.reload();await page.waitForSelector('#initial-loader',{state:'hidden'});
      await page.waitForSelector('html[data-effects] .plant');
      assert.equal(await page.locator('.grove svg').count(),2);
      assert(await running(page)>0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      await page.close();
    }));
    const {page,errors}=await open(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});
    assert.equal(await page.locator('#sparks,.plant,.still-toggle').count(),0);
    assert.equal(await running(page),0);
    // Choosing an evidence level keeps the search and reports which level is on.
    await page.locator('header [data-goto=catalog]').click();
    await page.locator('#catSearch').fill('tdd');
    const row=page.locator('.proof-board button',{hasText:'Measured'});
    await row.click();
    assert.equal(await page.locator('#catSearch').inputValue(),'tdd');
    assert.equal(await row.getAttribute('aria-pressed'),'true');
    await page.locator('#catReset').click();
    assert.equal(await row.getAttribute('aria-pressed'),'false');
    assert.deepEqual(errors,[]);
    console.log('Effects, planting, page dissolve, reduced motion and study return passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
