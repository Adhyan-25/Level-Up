const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.argv[2]||require('url').pathToFileURL(require('path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.locator('#initial-loader').waitFor({state:'hidden'});
 await p.evaluate(()=>document.fonts.ready);
 const title=p.locator('#home h1'),cta=p.locator('#home .starts');
 const rect=await title.boundingBox(),start=await cta.boundingBox();
 await title.hover();await p.waitForTimeout(350);
 const large=await title.boundingBox(),scale=large.width/rect.width;
 assert(scale>1.04&&scale<1.06);
 assert(Math.abs(large.x+large.width/2-683)<1);
 assert(Math.abs(large.y+large.height/2-(768+(await p.locator('body>header').boundingBox()).height)/2)<1);
 assert.deepEqual(await cta.boundingBox(),start);
 assert(large.x>(await p.locator('.lab-monitor').first().boundingBox()).width+88);
 await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(350);
 assert.deepEqual(await title.boundingBox(),rect);
 console.log('Centered hero and hover scale',scale,'no CTA movement, reduced motion passed');
 await p.locator('#open-tips').click();await p.waitForURL(/#research$/);
 await p.locator('.brand').click();await p.waitForURL(/#home$/);
 await p.waitForTimeout(350);
 assert.equal(await p.locator('header nav [aria-current]').count(),0);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
