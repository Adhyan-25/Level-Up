const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#initial-loader').waitFor({state:'hidden'});
 await p.mouse.move(1363,384);
 for(let i=0;i<3;i++){await p.mouse.wheel(0,8);await p.waitForTimeout(160)}
 assert.equal(await p.evaluate(()=>scrollY),24,'sparse precision wheel lost');
 const stops=p.locator('#home .home-stop');
 for(const stop of await stops.all()){
  await stop.evaluate(el=>scrollTo({top:Math.min(document.documentElement.scrollHeight-innerHeight-40,Math.max(40,el.offsetTop-75)),behavior:'instant'}));
  const points=[[2,2],[1363,2],[2,766],[1363,766],[683,766],[1363,384],[2,384],[683,384],[380,370],[990,390]];
  const nav=await p.locator('header nav a[href="#results"]').boundingBox();
  points.push([nav.x+nav.width/2,nav.y+nav.height/2]);
  for(const control of await stop.locator('a, button, summary').all()){
   const box=await control.boundingBox();
   if(box && box.y>75 && box.y+box.height<768)points.push([box.x+box.width/2,box.y+box.height/2]);
  }
  for(const [x,y] of points){
   await p.mouse.move(x,y);
   const [before,target]=await p.evaluate(([x,y])=>[scrollY,document.elementFromPoint(x,y)?.tagName],[x,y]);
   for(const dy of [8,-8]){
    await p.mouse.wheel(0,dy);
    const expected=before+(dy>0?8:0);
    await p.waitForFunction(y=>scrollY===y,expected,{timeout:1800}).catch(()=>assert.fail('blocked '+[x,y,target,dy,expected]));
   }
  }
  console.log('wheel both directions',points.length,await stop.locator('h1,h2').first().innerText());
 }
 await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 await p.mouse.move(1363,766);
 for(let i=0;i<24;i++){await p.mouse.wheel(0,96);await p.waitForTimeout(67)}
 await p.waitForTimeout(800);
 const distance=await p.evaluate(()=>scrollY);
 console.log('sustained edge wheel',distance);
 assert(distance>900,'sustained wheel trapped after first chapter');

 for(let i=0;i<24;i++){await p.mouse.wheel(0,-110);await p.waitForTimeout(67)}
 await p.waitForTimeout(800);assert((await p.evaluate(()=>scrollY))<distance);
 await p.locator('.coach-stop').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
 await p.locator('.coach-command summary').click();
 const code=p.locator('#coach-install-command');
 await code.hover();
 await code.evaluate(el=>el.scrollTop=0);
 await p.mouse.wheel(0,90);
 await p.waitForFunction(()=>document.querySelector('#coach-install-command').scrollTop>0);
 await code.evaluate(el=>el.scrollTop=0);
 const y=await p.evaluate(()=>scrollY);
 await p.waitForTimeout(350);
 await p.mouse.wheel(0,-120);
 await p.waitForFunction(old=>scrollY<old,y,{timeout:4000});
 await code.hover();
 await code.evaluate(el=>el.scrollTop=el.scrollHeight);
 const bottom=await p.evaluate(()=>scrollY);
 await p.mouse.wheel(0,90);
 await p.waitForFunction(old=>scrollY>old,bottom,{timeout:4000});
 console.log('nested command scroll and return to page passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
