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
  if (mobile) await page.evaluate(() => {
    document.addEventListener('touchstart', ({target}) => {
      window.lastSwipeTarget = [target.tagName,target.id,target.className];
    },{capture:true,passive:true});
  });
  const client = await page.context().newCDPSession(page);
  async function swipe(direction) {
    // A swipe on the roaming mascot is a drag (covered by home-mascot.cjs).
    const start = height*(direction>0?.76:.38);
    const x = width <= height ? width/2 : await page.evaluate(y => {
      for (const fraction of [.5,.35,.65,.2,.8]) {
        const x = innerWidth*fraction;
        const target = document.elementFromPoint(x,y);
        if (target?.closest('#home .home-stop') &&
            !target.closest('a,button,input,select,textarea,summary,[role="button"]')) return x;
      }
      throw Error('No noninteractive chapter target for swipe at y='+y);
    },start);
    const send = (type,y) => client.send('Input.dispatchTouchEvent',{
      type,touchPoints:y == null ? [] : [{x,y}]
    });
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
        target:window.lastSwipeTarget,scrollY,header:document.querySelector('header').offsetHeight,
        paged:document.querySelector('#home').hasAttribute('data-paged'),
        sizes:[...document.querySelectorAll('.home-stop')].map(el=>el.offsetHeight)
      })));
      throw error;
    });
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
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
  console.log(width,height,mobile?'swipe':'wheel','all five chapters forward/reverse, keyboard and route exit passed');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const [width,height,touch] of [[1366,768,false],[390,844,true],[320,568,true],[844,390,true]]) {
      await verify(browser,width,height,touch);
    }
  } finally {await browser.close()}
})();
