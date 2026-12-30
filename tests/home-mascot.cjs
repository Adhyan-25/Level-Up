'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.pulses=[];
      navigator.vibrate=ms=>window.pulses.push(ms);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
    await page.locator('#loader-hop').tap({timeout:1500});
    await page.waitForSelector('.pixel-stairs .occupied');
    assert.deepEqual(await page.evaluate(()=>window.pulses),[20]);
    const size=()=>page.evaluate(()=>{
      const a=document.querySelector('#traveller piix-pal').actor;
      const r=a.cv.getBoundingClientRect(),h=document.querySelector('.pitch h1');
      return {x:r.left+r.width/2,y:r.top+r.height/2,width:r.width,font:getComputedStyle(h).fontSize,height:h.offsetHeight};
    });
    const touch=await page.context().newCDPSession(page);
    const dispatch=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
    for(const [width,height] of [[390,844],[320,568],[844,390],[1366,768]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(240);
      const {x,y,width:rest,font,height:heading}=await size();
      await dispatch('touchStart',{x,y});
      await page.waitForTimeout(125);
      assert((await size()).width>rest*1.16,'touch should enlarge the actor');
      await dispatch('touchEnd');
      await page.waitForTimeout(400);
      assert.equal((await size()).width,rest);
      assert.deepEqual(await page.evaluate(()=>window.pulses.splice(1)),[20]);
      await dispatch('touchStart',{x,y});
      await dispatch('touchMove',{x:x+22,y});
      await dispatch('touchEnd');
      assert.deepEqual(await page.evaluate(()=>window.pulses.slice(1)),[]);
      for(const n of [0,2,1]){
        const step=page.locator('.pixel-stairs button').nth(n);
        await step.tap();
        await page.waitForFunction(n=>document.querySelectorAll('.pixel-stairs button')[n].classList.contains('occupied'),n,{timeout:1700});
        const r=await step.boundingBox();
        assert(Math.abs((await size()).x-r.x-r.width/2)<2);
      }
      for(const n of [4,12]){
        const letters=page.locator('.pitch h1 i');
        await letters.nth(n).tap();
        await page.waitForTimeout(500);
        const a=await letters.nth(n).boundingBox(),b=await letters.nth(n+1).boundingBox();
        const s=await size();
        assert.equal(s.font,font);assert.equal(s.height,heading);assert.equal(s.width,rest);
        assert(s.x-rest/2>=a.x+a.width-1&&s.x+rest/2<=b.x+1,JSON.stringify({width,n,a,b,s}));
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      console.log('Touch, steps and full-size letter gaps passed',width);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('.pixel-stairs').waitFor({state:'detached',timeout:2000});
    assert.equal(await page.locator('.pitch h1').textContent(),'Do AI skills actually help?');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
