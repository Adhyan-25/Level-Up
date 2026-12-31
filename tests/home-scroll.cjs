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
  async function swipe(direction,x) {
    const send = (type,y) => client.send('Input.dispatchTouchEvent',{
      type,touchPoints:y == null ? [] : [{x,y}]
    });
    const start = height*(direction>0?.76:.38);
    await send('touchStart',start);
    for (let i=1;i<=8;i++) await send('touchMove',start-direction*i*height*.04);
    await send('touchEnd');
  }
  const state = () => page.evaluate(() => ({
    paged:document.querySelector('#home').hasAttribute('data-paged'),
    snap:getComputedStyle(document.documentElement).scrollSnapType,
    y:scrollY
  }));
  await page.evaluate(()=>scrollTo({top:93,behavior:'instant'}));
  await page.waitForTimeout(250);
  assert.deepEqual(await state(),{paged:false,snap:'none',y:93});
  if (mobile) {
    assert(await page.locator('#home .story-copy,#home .story-visual').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).animationName==='none')));
    for (const x of [width*.12,width*.5,width*.9]) {
      for(const dir of [1,-1]){
        await page.evaluate(()=>scrollTo({top:innerHeight,behavior:'instant'}));
        const start=await page.evaluate(()=>scrollY);
        await swipe(dir,x);
        await page.waitForFunction(([start,dir])=>(scrollY-start)*dir>25,[start,dir],{timeout:3000});
      }
    }
  } else {
    await page.mouse.wheel(0,47);
    await page.waitForFunction(()=>scrollY===140);
    await page.keyboard.press('PageDown');
    await page.waitForFunction(()=>scrollY>160);
    await page.keyboard.press('Home');
    await page.waitForFunction(()=>scrollY===0);
  }
  assert.equal((await state()).snap,'none');
  await page.locator('header nav a[href="#results"]').click();
  await page.waitForSelector('#results h1');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollSnapType),'none');
  assert.deepEqual(errors,[]);
  console.log(width,height,'native scroll and route exit passed');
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
