const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

async function check(page,width){
  await page.setViewportSize({width,height:605});
  await page.waitForTimeout(180);
  const samples=await page.evaluate(async duration=>{
    const track=document.querySelector('#traveller');
    const canvas=track.querySelector('piix-pal').actor.cv;
    const header=document.querySelector('body>header');
    const start=performance.now();
    const samples=[];
    while(performance.now()-start<duration){
      await new Promise(requestAnimationFrame);
      const r=canvas.getBoundingClientRect();
      const lane=track.getBoundingClientRect();
      const bar=header.getBoundingClientRect();
      if(!r.width || !r.height || r.left<lane.left-1 || r.right>lane.right+1 ||
         r.top<0 || r.bottom>bar.bottom+1 || bar.top!==0 ||
         document.documentElement.scrollWidth>innerWidth){
        throw Error(JSON.stringify({width:innerWidth,scrollY,r,lane,bar}));
      }
      samples.push([r.left,r.top]);
    }
    return samples;
  },width===320?4300:900);
  const x=samples.map(([left])=>left);
  const y=samples.map(([,top])=>top);
  assert(Math.max(...x)-Math.min(...x)>5,'Expected horizontal movement');
  if(width===320){
    assert(x.some((v,i)=>v>x[i-1]) && x.some((v,i)=>v<x[i-1]),'Expected both directions');
    assert(Math.max(...y)-Math.min(...y)>4,'Expected a hop');
  }
  console.log(width, samples.length, 'frames inside header');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:320,height:605},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
    const track=page.locator('#traveller');
    await track.waitFor();
    await check(page,320);
    await page.locator('.starts .play').click();
    await page.waitForURL('**/index.html#results');
    for(const width of [390,1024,1440,320]){
      await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      await check(page,width);
    }
    const toggle=page.locator('#pet-choice');
    await toggle.click();
    await track.waitFor({state:'detached'});
    await toggle.click();
    await track.waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    await track.waitFor({state:'detached'});
    assert(await toggle.isHidden());
    await page.emulateMedia({reducedMotion:'no-preference'});
    await track.waitFor();
    assert.deepEqual(errors,[]);
    console.log('Visibility controls passed');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
