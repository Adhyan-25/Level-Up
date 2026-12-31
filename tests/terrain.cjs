const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const url=process.argv[2]||pathToFileURL(resolve(__dirname,'../dist/index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [width,height] of [[320,568],[1366,768]]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(url);
      const samples=await page.evaluate(()=>{
        document.querySelector('#loader-skip').click();
        document.querySelector('header .brand').click();
        const art=document.querySelector('.splash-art');
        const actor=art.querySelector('#level-up-climber');
        const steps=[...art.querySelectorAll('.step')];
        const effects=art.getAnimations({subtree:true});
        for(const effect of effects)effect.pause();
        const seek=t=>{for(const effect of effects)effect.currentTime=t};
        const y=()=>actor.getBoundingClientRect().bottom;
        const readings=steps.map((step,i)=>{
          const floor=step.querySelector('.turf');
          const top=()=>floor.firstElementChild.getBoundingClientRect().top;
          seek(i*340);
          const ground=top();
          const arrival=Math.abs(y()-ground);
          seek(i*340+30);
          const press=Math.abs(y()-top());
          const sank=top()>ground;
          const impact=Number(getComputedStyle(floor.querySelector('.footprint')).opacity);
          seek(i*340+215);
          const clears=i===steps.length-1||y()<steps[i+1].querySelector('.turf').firstElementChild.getBoundingClientRect().top;
          return {arrival,press,sank,impact,clears};
        });
        document.querySelector('#loader-skip').click();
        return readings;
      });
      assert.equal(samples.length,5);
      for(const [index,sample] of samples.entries()){
        assert(sample.arrival<.5&&sample.press<.5,JSON.stringify({index,sample}));
        assert.equal(sample.sank,index!==0);
        assert(sample.impact>.9&&sample.clears);
      }
      await page.emulateMedia({reducedMotion:'reduce'});
      const still=await page.evaluate(()=>{
        document.querySelector('header .brand').click();
        const art=document.querySelector('.splash-art');
        const feet=art.querySelector('#level-up-climber').getBoundingClientRect().bottom;
        const ground=art.querySelectorAll('.step .turf')[4].firstElementChild.getBoundingClientRect().top;
        return {feet,ground,effects:art.getAnimations({subtree:true}).map(a=>a.animationName||a.transitionProperty||'WAAPI')};
      });
      assert(!still.effects.length&&Math.abs(still.feet-still.ground)<.5,JSON.stringify(still));
      await page.locator('#initial-loader').waitFor({state:'hidden'});
      assert.deepEqual(errors,[]);
      console.log('Five landings, four trajectories and static summit passed',width);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
