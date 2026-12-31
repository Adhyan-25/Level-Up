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
    await page.goto(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
    await page.waitForSelector('#initial-loader',{state:'hidden'});
    await page.locator('header .brand').click();
    await page.locator('#loader-hop').tap();
    await page.waitForSelector('#initial-loader',{state:'hidden'});
    await page.waitForSelector('#mascot-grip');
    assert.equal(await page.locator('.pixel-stairs').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.pulses),[45]);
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
      const {x,y,width:rest}=await size();
      const title=page.locator('.pitch h1');
      const h=await title.boundingBox();
      assert.equal(await page.getByRole('heading',{level:1,name:'Vibecode better',exact:true}).count(),1);
      const lines=await title.evaluate(el=>Math.round(el.offsetHeight/parseFloat(getComputedStyle(el).lineHeight)));
      assert.equal(lines,2);
      await dispatch('touchStart',{x,y});
      await page.waitForTimeout(140);
      const big=await size();
      assert(big.width>rest*1.4,JSON.stringify({width,rest,big}));
      const destination={x:width*.5,y:h.y+h.height/2};
      await dispatch('touchMove',destination);
      await page.waitForTimeout(100);
      const over=await size();
      const word=await title.evaluate(el=>{
        const r=document.createRange();r.selectNodeContents(el.firstChild);return r.getBoundingClientRect().toJSON();
      });
      assert(over.x+over.width/2<=word.left||over.x-over.width/2>=word.right||
        over.y+over.width*7/16<=h.y||over.y-over.width*7/16>=h.y+h.height,
        JSON.stringify({width,h,over}));
      const edge={x:x>width/2?28:width-28,y:y>height*.55?h.y+30:height-26};
      await dispatch('touchMove',edge);
      await page.waitForTimeout(100);
      const moved=await size();
      assert(Math.hypot(moved.x-x,moved.y-y)>50,JSON.stringify({width,moved,x,y}));
      assert(moved.x>=moved.width/2&&moved.x+moved.width/2<=width);
      await dispatch('touchEnd');
      await page.waitForTimeout(440);
      assert.equal((await size()).width,rest);
      assert.deepEqual(await page.evaluate(()=>window.pulses.splice(1)),[45]);
      assert.equal(await page.evaluate(()=>scrollY),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      console.log('Drag, text exclusion and vibration passed',width);
    }
    const origin=await size();
    await page.mouse.move(origin.x,origin.y);
    await page.mouse.down();
    await page.mouse.move(240,165,{steps:8});
    await page.waitForTimeout(120);
    const moved=await size();
    assert(Math.abs(moved.x-240)<4&&Math.abs(moved.y-165)<15,JSON.stringify(moved));
    await page.mouse.up();
    await page.waitForTimeout(500);
    const dropped=await size();
    await page.waitForFunction(({x,y})=>{
      const a=document.querySelector('#traveller piix-pal').actor;
      return Math.hypot(a.x-x,a.y-a.h/2-y)>35;
    },dropped,{timeout:8000});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('#mascot-grip').waitFor({state:'detached',timeout:2000});
    assert.equal(await page.locator('.pitch h1').textContent(),'Vibecode better');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
