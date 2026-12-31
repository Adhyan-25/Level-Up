const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#initial-loader').waitFor({state:'hidden'});
 const positions=[[2,2],[1363,2],[2,766],[1363,766],[683,766],[1363,384],[2,384],[683,384]];
 for(const [x,y] of positions){
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(200);
  await p.mouse.move(x,y);await p.mouse.wheel(0,110);
  await p.waitForTimeout(700);
  const pos=await p.evaluate(([x,y])=>[scrollY,document.elementFromPoint(x,y)?.tagName],[x,y]);
  console.log(x,y,...pos);assert(pos[0]>0,'blocked at '+x+','+y);
 }
 await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(250);
 await p.mouse.move(1363,766);
 for(let i=0;i<24;i++){await p.mouse.wheel(0,96);await p.waitForTimeout(67)}
 await p.waitForTimeout(800);
 const distance=await p.evaluate(()=>scrollY);
 console.log('sustained edge wheel',distance);
 assert(distance>900,'sustained wheel trapped after first chapter');
 await p.mouse.move(2,766);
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
 console.log('nested command scroll and return to page passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
