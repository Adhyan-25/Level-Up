const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const width of [1366,390]){
      const mobile=width===390;
      const p=await browser.newPage({viewport:{width,height:mobile?844:768},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(7000);
      p.setDefaultNavigationTimeout(60000);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      const ready=()=>p.locator('#initial-loader').waitFor({state:'hidden'});
      const activate=selector=>mobile?p.locator(selector).tap():p.locator(selector).click();
      const home=async()=>{
        await ready();
        await p.locator('#home h1').waitFor();
        await p.waitForFunction(()=>scrollY===0);
        assert.equal(await p.evaluate(()=>Math.round(document.querySelector('#home > .intro').getBoundingClientRect().top-
          document.querySelector('body>header').getBoundingClientRect().bottom)),0);
        assert.equal(await p.locator('main > .page:visible').count(),1);
      };
      await p.goto(url+'#backend');
      await ready();
      await p.locator('#backend h1').waitFor();
      await activate('header .brand');
      await home();
      const lower=()=>p.locator('#back-heading').evaluate(el=>el.parentElement.parentElement.scrollIntoView({behavior:'instant'}));
      await lower();
      await activate('header .brand');
      await home();
      await lower();
      await activate('header nav a[href="#results"]');
      await p.locator('#results h1').waitFor();
      await p.goBack();
      await home();
      await lower();
      await p.reload();
      await home();
      await activate('#open-coach');
      await p.locator('#coachTasks').waitFor();
      await p.reload();
      await home();
      assert.equal(new URL(p.url()).searchParams.has('lab'),false);
      await p.goto(url+'?a=rundefault-1&b=run23-1&view=mobile#results',{waitUntil:'commit'});
      await activate('#loader-title');
      await home();
      assert.equal(new URL(p.url()).searchParams.has('view'),false);
      assert.deepEqual(errors,[]);
      console.log(width,'fresh link, both logos, lower chapters, Back and reload passed');
      await p.close();
    }
  } finally {await browser.close()}
})();
