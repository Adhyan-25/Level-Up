const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

async function check(page,width){
  await page.setViewportSize({width,height:605});
  if(width===1024){
    const reachable=await page.evaluate(async()=>{
      for(let i=0;i<7;i++){
        await new Promise(requestAnimationFrame);
        if(i<2)continue;
        const grip=document.querySelector('#mascot-grip');
        const actor=document.querySelector('#traveller piix-pal').actor;
        if(grip.hidden||actor.y>document.querySelector('header').offsetHeight+1)return false;
      }
      return true;
    });
    assert(reachable,'Mascot drag handle disappeared when the header shrank');
  }
  await page.waitForFunction(()=>{const t=document.querySelector('#traveller'),a=t?.querySelector('piix-pal')?.actor;if(!a?.cv)return false;const r=a.cv.getBoundingClientRect(),l=t.getBoundingClientRect(),h=document.querySelector('body>header').getBoundingClientRect();return Number(getComputedStyle(a.node).opacity)>.8&&r.left>=l.left-1&&r.right<=l.right+1&&r.top>=0&&r.bottom<=h.bottom+1},undefined,{timeout:7000});
  const samples=await page.evaluate(async duration=>{
    const track=document.querySelector('#traveller');
    const actor=track.querySelector('piix-pal').actor;
    const canvas=actor.cv;
    const header=document.querySelector('body>header');
    const start=performance.now();
    const samples=[];
    if(duration===5500){const r=canvas.getBoundingClientRect();document.dispatchEvent(new PointerEvent('pointerdown',{clientX:(r.left+r.right)/2,clientY:(r.top+r.bottom)/2,pointerType:'mouse'}));}
    while(performance.now()-start<duration){
      await new Promise(requestAnimationFrame);
      const r=canvas.getBoundingClientRect();
      const lane=track.getBoundingClientRect();
      const bar=header.getBoundingClientRect();
      if(duration===5500&&samples.length===8)document.dispatchEvent(new PointerEvent('pointerup',{clientX:(r.left+r.right)/2,clientY:(r.top+r.bottom)/2,pointerType:'mouse'}));
      if(!r.width || !r.height || r.left<lane.left-1 || r.right>lane.right+1 ||
         r.top<0 || r.bottom>bar.bottom+1 || bar.top!==0 ||
         document.documentElement.scrollWidth>innerWidth){
        throw Error(JSON.stringify({width:innerWidth,scrollY,r,lane,bar}));
      }
      samples.push([r.left,r.top,actor.clip,r.width]);
    }
    return samples;
  },width===320?5500:3300);
  const x=samples.map(([left])=>left);
  assert(Math.max(...x)-Math.min(...x)>5,'Expected horizontal movement');
  if(width===320){
    const restingWidth=samples.at(-1)[3];
    assert(samples.some(sample=>sample[3]>restingWidth*1.06),'Expected a brief size increase on press');
    assert(samples.some(([, ,pose])=>pose==='hop'||pose==='eep'),'Expected a hop reaction');
  }
  console.log(width, samples.length, 'frames inside header');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:320,height:605},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{Math.random=()=>.4});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href+'#results');
    const track=page.locator('#traveller');
    await track.waitFor();
    await check(page,320);
    for(const width of [390,1024,1440,320]){
      await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      await check(page,width);
    }
    assert.equal(await page.locator("#pet-choice").count(),0);
    await page.emulateMedia({reducedMotion:"reduce"});
    await track.waitFor({state:'detached'});
    assert.equal(await page.locator("#pet-choice").count(),0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await track.waitFor();
    assert.deepEqual(errors,[]);
    console.log('Visibility controls passed');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
