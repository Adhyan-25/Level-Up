const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'});
  await page.goto(base+'#results');
  await page.locator('#initial-loader').waitFor({state:'hidden'});
  await page.locator('#mascot-grip').waitFor();
  const cursor=()=>page.locator('#mascot-grip').evaluate(el=>getComputedStyle(el).cursor);
  assert.match(await cursor(),/hand-open.svg/);
  await page.locator('#mascot-grip').hover();
  await page.mouse.down();
  assert.match(await cursor(),/hand-held.svg/);
  await page.mouse.move(300,160);
  assert.match(await page.locator('body').evaluate(el=>getComputedStyle(el).cursor),/hand-held.svg/);
  await page.mouse.up();
  assert.match(await cursor(),/hand-open.svg/);
  for(const [width,selector] of [[1366,'#open-coach'],[1024,'#open-tips'],[851,'header nav a[href="#research"]'],[844,'#open-coach'],[390,'header nav a[href="#results"]'],[320,'#open-tips']]){
    await page.setViewportSize({width,height:768});
    await page.locator(selector).click();
    await page.waitForFunction(()=>{
      const grip=document.querySelector('#mascot-grip');
      return grip&&!grip.hidden&&document.querySelector('#traveller piix-pal').actor.y<=document.querySelector('header').offsetHeight;
    });
    const data=await page.evaluate(()=>{
      const rect=sel=>document.querySelector(sel).getBoundingClientRect();
      const center=r=>r.y+r.height/2;
      const brand=rect('header .brand img'),star=rect('header .repo-star');
      const nav=[...document.querySelectorAll('header nav a,header nav button')].map(e=>center(e.getBoundingClientRect()));
      const lane=rect('#traveller'),canvas=document.querySelector('#traveller piix-pal').actor.cv.getBoundingClientRect();
      return {header:rect('header').height,delta:Math.abs(center(brand)-center(star)),nav,logo:center(brand),
        inside:canvas.left>=lane.left-1&&canvas.right<=lane.right+1&&canvas.left>brand.right&&canvas.right<star.left,
        above:Number(getComputedStyle(document.querySelector('[data-piixpal]')).zIndex)>Number(getComputedStyle(document.querySelector('header')).zIndex),
        width:document.documentElement.scrollWidth};
    });
    assert(data.above&&data.inside&&data.delta<=1&&data.width===width,JSON.stringify(data));
    assert(Math.max(...data.nav)-Math.min(...data.nav)<=1);
    if(width>850)assert(Math.abs(data.nav[0]-data.logo)<=1);
    else assert(data.header<=100);
    console.log(width,'visible mascot, aligned controls');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
