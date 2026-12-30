const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [1280,390]){
   const mobile=width===390;
   const p=await browser.newPage({viewport:{width,height:820},hasTouch:mobile});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   const title=p.locator('#loader-title');
   const rect=await title.boundingBox();
   const x=rect.x+rect.width*.2,y=rect.y+rect.height*.5;
   const client=await p.context().newCDPSession(p);
   if(mobile)await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   else await p.mouse.move(x,y);
   await p.waitForFunction(()=>document.querySelector('#loader-title path').getAttribute('d')!==document.querySelector('header .brand path').getAttribute('d'),null,{timeout:1500});
   if(!mobile)await p.mouse.down();
   const state=await title.evaluate(el=>{
     const css=getComputedStyle(el);
     return [css.backgroundColor,css.boxShadow,css.outlineStyle,css.userSelect,document.getSelection().toString()];
   });
   assert.deepEqual(state,['rgba(0, 0, 0, 0)','none','none','none','']);
   if(mobile)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   else await p.mouse.up();
   await p.locator('#initial-loader').waitFor({state:'hidden',timeout:1400});
   await p.locator('#traveller').waitFor({state:'attached'});
   await p.locator('#home a[href="#studies"]').click();
   const card=p.locator('.landing-card').first();
   assert.equal(await card.evaluate(e=>getComputedStyle(e).animationName),'editorial-reveal');
   await card.scrollIntoViewIfNeeded();
   await card.focus();
   assert.equal(await card.evaluate(e=>getComputedStyle(e).opacity),'1');
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.locator('#traveller').waitFor({state:'detached'});
   assert.equal(await card.evaluate(e=>getComputedStyle(e).animationName),'none');
   assert.deepEqual(errors,[]);
   console.log('Pixel interaction, scroll and reduced motion passed',width);
   await p.close();
  }
 }finally{await browser.close()}
})();
