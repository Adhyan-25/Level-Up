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
    await page.waitForSelector('#initial-loader',{state:'hidden'});
    await page.locator('header .brand').click();
    await page.locator('#loader-hop').tap();
    await page.waitForSelector('#initial-loader',{state:'hidden'});
    await page.waitForSelector('.pitch h1 i');
    assert.equal(await page.locator('.pixel-stairs').count(),0);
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
      // A resize can leave the previous frame's idle pose on screen until
      // the next tick. Aim only after the new canvas position is stable.
      await page.evaluate(async()=>{
        const start=performance.now();
        let last,stable=0;
        while(performance.now()-start<10000){
          await new Promise(requestAnimationFrame);
          const a=document.querySelector('#traveller piix-pal')?.actor;
          if(!a)continue;
          const r=a.cv.getBoundingClientRect();
          const idle=['idle','look','sniff'].includes(a.clip);
          const same=last&&r.left===last.left&&r.top===last.top&&r.width===a.w;
          stable=idle&&same&&Number(getComputedStyle(a.node).opacity)>.9?stable+1:0;
          if(stable>=6)return;
          last=r;
        }
        throw Error('No stable touch target after resize');
      });
      const {x,y,width:rest,font,height:heading}=await size();
      await dispatch('touchStart',{x,y});
      await page.waitForFunction(w=>document.querySelector('#traveller piix-pal').actor.cv
        .getBoundingClientRect().width>w*1.16,rest,{timeout:1000});
      assert((await size()).width>rest*1.16,'touch should enlarge the actor');
      await dispatch('touchEnd');
      await page.waitForTimeout(400);
      assert.equal((await size()).width,rest);
      assert.deepEqual(await page.evaluate(()=>window.pulses.splice(1)),[20]);
      const point=await size();
      await dispatch('touchStart',{x:point.x,y:point.y});
      await dispatch('touchMove',{x:point.x+22,y:point.y});
      await dispatch('touchEnd');
      assert.deepEqual(await page.evaluate(()=>window.pulses.slice(1)),[]);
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
      console.log('Touch, free movement and full-size letter gaps passed',width);
    }
    await page.waitForFunction(()=>![...document.querySelectorAll('.pitch h1 i')].some(el=>el.style.left));
    const origin=await size();
    await page.waitForFunction(({x,y})=>{
      const a=document.querySelector('#traveller piix-pal').actor;
      return Math.hypot(a.x-x,a.y-a.h/2-y)>35;
    },origin,{timeout:8000});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('.pitch h1 i').first().waitFor({state:'detached',timeout:2000});
    assert.equal(await page.locator('.pitch h1').textContent(),'Vibecode better');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
