const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const width of [1366,390]){
      const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
      await page.goto(url);
      await page.waitForSelector('#initial-loader',{state:'hidden'});
      await page.waitForSelector('#home .lab-display[data-playing]');
      const images=page.locator('#home .store-preview');
      const inspect=()=>images.evaluateAll(nodes=>nodes.map(img=>{
        const preview=img.getBoundingClientRect();
        const screen=img.parentElement;
        const distance=preview.height-screen.clientHeight;
        const shift=screen.getBoundingClientRect().top+screen.clientTop-preview.top;
        return {distance,shift,progress:shift/distance,state:getComputedStyle(img).animationPlayState};
      }));
      const start=await inspect();
      await page.waitForTimeout(1850);
      const moving=await inspect();
      assert.equal(moving.length,2);
      for(const [i,item] of moving.entries()){
        assert(item.distance>50 && item.shift>start[i].shift+2);
        assert.equal(item.state,'running');
      }
      assert(Math.abs(moving[0].progress-moving[1].progress)<.01);
      for(const [ms,progress] of [[8000,1],[16000,0],[20000,.5]]){
        await images.evaluateAll((nodes,ms)=>nodes.forEach(img=>{
          img.getAnimations()[0].currentTime=ms;
        }),ms);
        for(const item of await inspect())assert(Math.abs(item.progress-progress)<.05);
      }
      await page.locator('#home .story').first().evaluate(el=>el.scrollIntoView({behavior:'instant'}));
      await page.waitForFunction(()=>!document.querySelector('.lab-display').hasAttribute('data-playing'));
      for(const item of await inspect())assert.equal(item.state,'paused');
      await page.keyboard.press('Home');
      await page.waitForSelector('#home .lab-display[data-playing]');
      for(const item of await inspect())assert.equal(item.state,'running');
      await page.emulateMedia({reducedMotion:'reduce'});
      for(const item of await inspect())assert(Math.abs(item.shift)<1);
      console.log(width,'both previews move, reverse, loop, pause, resume and respect reduced motion');
      await page.close();
    }
  } finally {await browser.close()}
})();
