// Observe the real Home loop twice. No synthetic clicks or timer shortcuts during autoplay.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2] || require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;

async function check(browser,width){
  const phone=width<600;
  const page=await browser.newPage({viewport:{width,height:phone?844:768},isMobile:phone,hasTouch:phone,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.addInitScript(()=>localStorage.setItem('level-up-still','1'));
  await page.goto(url);
  await page.locator('#initial-loader').waitFor({state:'hidden'});
  const slider=page.locator('.lab-wipe'), scores=page.locator('#home-scores'), button=page.locator('.lab-switch');
  const right=()=>page.waitForFunction(()=>document.querySelector('.lab-wipe').valueAsNumber>76);
  const position=()=>slider.evaluate(el=>[el.valueAsNumber,parseFloat(el.parentElement.style.getPropertyValue('--cut')),el.getAttribute('aria-valuetext')]);
  const initial=await page.locator('.lab-bezel').boundingBox();
  for(let i=1;i<=2;i++){
    await slider.waitFor();
    // Require four consecutive alternating extremes before the scores appear.
    // Watching either edge catches an incorrect starting direction too.
    const expected=i===1?['right','left','right','left']:['left','right','left','right'];
    for(const edge of expected){
      await page.waitForFunction(()=>{
        const el=document.querySelector('.lab-wipe');
        return el.parentElement.hidden || Math.abs(el.valueAsNumber-50)>27;
      });
      assert(await slider.isVisible(),'backend appeared before the sweep finished');
      const [value,cut,spoken]=await position();
      assert.equal(value>50?'right':'left',edge,'direction for room turn '+i);
      assert(Math.abs(value-cut)<=.51 && spoken.startsWith(value+'% JustPrompt'));
      await page.waitForFunction(()=>Math.abs(document.querySelector('.lab-wipe').valueAsNumber-50)<15);
    }
    await scores.waitFor();
    assert(await slider.isHidden());
    assert.equal(await button.innerText(),'3D rooms ↔');
    assert.equal(await page.locator('.lab-report a').getAttribute('href'),'research/render-queue/index.html');
    assert.equal(await page.locator('.still-toggle, [aria-label="Pause motion"], [aria-label="Play motion"]').count(),0);
    const backend=await page.locator('.lab-bezel').boundingBox();
    for(const key of ['x','y','width','height'])assert(Math.abs(initial[key]-backend[key])<=1,JSON.stringify({initial,backend}));
    await slider.waitFor();
    assert(await scores.isHidden());
    assert.equal(await button.innerText(),'Backend test ↔');
    console.log(width,'automatic round trip',i,expected.join(' → '),'→ backend → frontend');
  }

  // A real manual drag/tap must take over, then allow motion to resume.
  const box=await slider.boundingBox();
  const x=box.x+box.width*.25,y=box.y+box.height*.5;
  if(phone)await page.touchscreen.tap(x,y);
  else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    const held=await position();
    await page.waitForTimeout(950);
    assert.deepEqual(await position(),held);
    await page.mouse.up();
  }
  assert(Number(await slider.inputValue())<35);
  await right();
  await slider.press('Home');
  await page.waitForTimeout(1200);
  assert.equal(await slider.inputValue(),'0');
  await page.keyboard.press('Tab');
  await page.locator('.pitch .play').focus();
  await right();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(100);
  const still=await position();
  await page.waitForTimeout(900);
  assert.deepEqual(await position(),still);
  await button.click();
  await scores.waitFor();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await slider.waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,'manual control, reduced motion and resumption passed');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{await Promise.all([1366,390].map(width=>check(browser,width)))}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
