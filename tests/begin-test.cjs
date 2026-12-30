const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.argv[2]||require('url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true});
  try{
    for(const width of [1366,390,320,820]){
      const errors=[],p=await browser.newPage({viewport:{width,height:850},isMobile:width<600,hasTouch:width<600,offline:base.startsWith('file:'),reducedMotion:'no-preference'});
      p.setDefaultNavigationTimeout(30000);p.setDefaultTimeout(8500);
      p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,175))});
      p.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin)errors.push('external request')});
      const shot=async n=>{
        await p.waitForTimeout(330);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert(overflow<=1,n+' overflow '+overflow);
        if(process.env.CAPTURE_STUDIO) await p.screenshot({path:path.resolve(process.env.CAPTURE_STUDIO,'guide-'+width+'-'+n+'.png')});
      };
      await p.goto(base);
      await p.waitForSelector('#initial-loader',{state:'hidden'});
      assert.equal(await p.locator('#walk-next').count(),1,'Guided first visit missing');
      await p.waitForTimeout(1300);await shot('first');
      await p.waitForSelector('#home h1');assert(!await p.isVisible('#design'));assert(!await p.isVisible('#results'));await p.click('#walk-next');
      await p.waitForSelector('#catSearch:visible');await shot('library');
      const entries=await p.locator('#catalogList details').count();assert(entries>=51);
      assert(await p.locator('#catalogList summary strong').first().isVisible(),'Catalog names must be visible');
      assert(await p.locator('#catalogList summary .status').first().isVisible(),'Catalog status must be visible');
      await p.selectOption('#catSort','installs');await p.locator('#catalogList summary').first().click();
      assert(await p.locator('#catalogList details[open] .practice').count());
      await p.click('#walk-next');await p.waitForSelector('#prompt-task:visible');await shot('tips');
      await p.fill('#prompt-task','My local test. <script>');await p.selectOption('#technique','loop');
      assert.match(await p.inputValue('#prompt-output'),/My local test.*<script>/s);
      assert.match(await p.inputValue('#prompt-output'),/two review/);
      assert.equal(await p.locator('#prompt-scores tbody tr').count()>=5,true);
      await p.click('#walk-next');await p.waitForSelector('#planTask:visible');await shot('coach');
      await p.click('#walk-next');await p.waitForSelector('#walk-next',{state:'hidden'});
      await p.waitForSelector('#results iframe');await p.goto(base);await p.waitForSelector('#initial-loader',{state:'hidden'});
      assert(!(await p.isVisible('#walk-next')));await shot('return');
      await p.click('#quick-tour');await p.waitForSelector('#walk-next:visible');await p.keyboard.press('Escape');
      assert(!(await p.isVisible('#walk-next')));
      await p.click('#open-tips');await p.waitForSelector('#prompt-output:visible');
      await p.fill('#prompt-task','My local test.');await p.click('#send-plan');await p.waitForSelector('#planTask:visible');
      assert.match(await p.inputValue('#planTask'),/My local test/);
      await p.goto(base+'?lab=tips#research');await p.waitForSelector('#technique:visible');
      assert(!await p.isVisible('#walk-next'));assert.deepEqual(errors,[]);
      console.log('Walkthrough, catalog and prompt builder passed',width,entries);await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
