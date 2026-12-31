const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.argv[2]||require('url').pathToFileURL(require('path').resolve(__dirname,'../dist/index.html')).href;
// The heading holds still under the pointer, the main button responds in place, and Home clears the section marker.
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.locator('#initial-loader').waitFor({state:'hidden'});
 await p.evaluate(()=>document.fonts.ready);
 assert(await p.evaluate(()=>document.fonts.check('60px Pixel')),'pixel type loaded');
 const title=p.locator('#home h1'),cta=p.locator('#home .starts .play');
 const rect=await title.boundingBox(),start=await cta.boundingBox();
 await title.hover();await p.waitForTimeout(350);
 assert.deepEqual(await title.boundingBox(),rect);
 assert(start.height>=44&&start.y+start.height<768);
 const rest=await cta.evaluate(e=>getComputedStyle(e).backgroundColor);
 await cta.hover();await p.waitForTimeout(150);
 assert.notEqual(await cta.evaluate(e=>getComputedStyle(e).backgroundColor),rest);
 assert.deepEqual(await cta.boundingBox(),start);
 await p.locator('#open-tips').click();await p.waitForURL(/#research$/);
 await p.locator('.brand').click();await p.waitForURL(/#home$/);
 await p.waitForTimeout(350);
 assert.equal(await p.locator('header nav [aria-current]').count(),0);
 console.log('Steady hero, responsive main button and cleared section marker passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
