const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;

// Check the manual seam at its exact starting point. monitor-cycle.cjs covers autoplay.
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    await Promise.all([1366,390].map(async width=>{
      const touch=width===390;
      const page=await browser.newPage({viewport:{width,height:844},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
      page.setDefaultTimeout(8000);
      await page.goto(url);
      await page.waitForSelector('#initial-loader',{state:'hidden'});
      const wipe=page.getByRole('slider',{name:'Wipe between JustPrompt and Coach'});
      const box=await wipe.boundingBox();
      const seam=()=>page.evaluate(()=>{
        const screens=[...document.querySelectorAll('#home .lab-screen')],d=document.querySelector('.lab-display').getBoundingClientRect();
        const at=x=>document.elementsFromPoint(d.left+d.width*x,d.top+d.height/2).map(e=>e.closest('.lab-screen')).find(Boolean);
        return {left:screens.indexOf(at(.1)),right:screens.indexOf(at(.9)),handle:(document.querySelector('.lab-handle').getBoundingClientRect().left+document.querySelector('.lab-handle').getBoundingClientRect().right)/2-d.left,width:d.width};
      });
      let s=await seam();
      assert.equal(await wipe.inputValue(),'50');
      assert.deepEqual([s.left,s.right],[0,1],'JustPrompt sits left of the seam, Coach right');
      assert(Math.abs(s.handle-s.width/2)<4,JSON.stringify(s));
      await wipe.focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await wipe.inputValue(),'51');
      await page.keyboard.press('End');
      s=await seam();assert.deepEqual([s.left,s.right],[0,0]);
      assert.equal(await wipe.getAttribute('aria-valuetext'),'100% JustPrompt, 0% Coach');
      await page.keyboard.press('Home');
      s=await seam();assert.deepEqual([s.left,s.right],[1,1]);
      if(touch){
        await page.touchscreen.tap(box.x+box.width*.7,box.y+box.height/2);
      }else{
        await page.mouse.move(box.x+4,box.y+box.height/2);await page.mouse.down();
        await page.mouse.move(box.x+box.width*.7,box.y+box.height/2,{steps:5});await page.mouse.up();
      }
      const value=Number(await wipe.inputValue());
      assert(value>63&&value<77,'pointer moved the seam to '+value);
      s=await seam();assert.deepEqual([s.left,s.right],[0,1]);
      assert.equal(await wipe.evaluate(el=>getComputedStyle(el).touchAction),'pan-y','vertical swipes keep scrolling the page');
      assert.equal(await page.locator('#home .store-preview').evaluateAll(n=>n.flatMap(i=>i.getAnimations()).length),0,'previews hold still');
      const sides=await page.locator('.lab-screen-link').evaluateAll(nodes=>nodes.map((link,i)=>[
        link.textContent.trim(),link.getAttribute('href'),document.querySelectorAll('.lab-screen img')[i].getAttribute('src')
      ]));
      assert.deepEqual(sides,[['JustPrompt','research/rooms/plain/index.html','research/rooms/plain.webp'],
        ['Coach','research/rooms/coach/index.html','research/rooms/coach.webp']]);
      const links=page.locator('#home .lab-stores a');
      assert.equal(await links.count(),2);
      assert.equal(await page.locator('.lab-view').textContent(),'Walk view');
      console.log(width,'wipe works by keyboard and '+(touch?'touch':'mouse')+', labels match sides');
      await page.close();
    }));
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
