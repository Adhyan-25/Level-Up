const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const url = process.argv[2] || pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;

async function verify(browser,width,height,mobile) {
  const page = await browser.newPage({
    viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForSelector('#initial-loader',{state:'hidden'});
  const client = await page.context().newCDPSession(page);
  async function swipe(direction) {
    const send = (type,y) => client.send('Input.dispatchTouchEvent',{
      type,touchPoints:y == null ? [] : [{x:width*.68,y}]
    });
    const start = height*(direction>0?.76:.38);
    await send('touchStart',start);
    for (let i=1;i<=8;i++) await send('touchMove',start-direction*i*height*.04);
    await send('touchEnd');
  }
  async function settled(index) {
    await page.waitForFunction(expected => {
      const top = document.querySelector('body > header').getBoundingClientRect().bottom;
      const stops = [...document.querySelectorAll('#home .home-stop')];
      return stops.length === 5 && stops.every((stop,i) => {
        const r = stop.getBoundingClientRect();
        const visible = Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,top));
        return i === expected ? Math.abs(visible-(innerHeight-top))<1 &&
          Number(getComputedStyle(stop).opacity)>.99 : visible<1;
      });
    },index,{timeout:4500}).catch(async error=>{
      console.error({width,height,index},await page.evaluate(()=>({
        scrollY,header:document.querySelector('header').offsetHeight,
        paged:document.querySelector('#home').hasAttribute('data-paged'),
        sizes:[...document.querySelectorAll('.home-stop')].map(el=>el.offsetHeight)
      })));
      throw error;
    });
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  }
  if (mobile || width<=900) {
    const state = () => page.evaluate(() => ({
      paged:document.querySelector('#home').hasAttribute('data-paged'),
      snap:getComputedStyle(document.documentElement).scrollSnapType,
      y:scrollY
    }));
    await page.evaluate(()=>scrollTo({top:93,behavior:'instant'}));
    await page.waitForTimeout(250);
    assert.deepEqual(await state(),{paged:false,snap:'none',y:93});
    if (mobile) await swipe(1); else await page.mouse.wheel(0,Math.round(height*.5));
    await page.waitForFunction(()=>scrollY>93);
    const after=await state();
    assert.equal(after.paged,false);
    assert.equal(after.snap,'none');
    await page.locator('header nav a[href="#results"]').click();
    await page.waitForSelector('#results h1');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollSnapType),'none');
    assert.deepEqual(errors,[]);
    console.log(width,height,'native scroll and route exit passed');
    await page.close();
    return;
  }
  await settled(0);
  let previous=0;
  for(const i of [1,2,3,4,3,2,1,0]){
    const direction = i-previous;
    previous=i;
    if (mobile) await swipe(direction);
    else {
      await page.mouse.wheel(0,direction*115);
      // A single trackpad gesture continues with smaller deltas.
      for(const delta of [65,36,18,7]) await page.mouse.wheel(0,direction*delta);
    }
    await settled(i);
    await page.waitForTimeout(250);
    await settled(i);
  }
  await page.keyboard.press('PageDown');
  await settled(1);
  await page.keyboard.press('Home');
  await settled(0);
  await page.locator('header nav a[href="#results"]').click();
  await page.waitForSelector('#results h1');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollSnapType),'none');
  assert.deepEqual(errors,[]);
  console.log(width,height,mobile?'swipe':'wheel','forward, reverse, keyboard and route exit passed');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const [width,height,touch] of [[1366,768,false],[390,844,true],[320,568,true],[844,390,true],[1024,768,true],[800,600,false]]) {
      await verify(browser,width,height,touch);
    }
  } finally {await browser.close()}
})();
