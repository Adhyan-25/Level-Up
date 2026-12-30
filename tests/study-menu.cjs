const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height] of [[320,568],[390,844],[1366,768]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);
  await p.waitForSelector('#initial-loader',{state:'hidden'});
  const results=p.locator('header nav a[href="#results"]');
  await results.click();
  await p.waitForSelector('#results h1');
  const menu=p.locator('#study-menu');
  assert(await menu.isHidden());
  await results.click();
  await menu.waitFor();
  await menu.locator('[href="#backend"]').click();
  await p.waitForSelector('#backend h1');
  assert(await menu.isHidden());
  await results.press('Enter');
  await menu.waitFor();
  await p.keyboard.press('Escape');
  assert(await menu.isHidden());
  await p.click('#open-tips');
  await p.waitForSelector('#research[data-current=tips]');
  assert.equal(await p.locator('.labTabs,#prompt-task,#send-plan,#stack-list').count(),0);
  assert.deepEqual(await p.locator('#prompt-comparison h2 strong').allTextContents(),['5/10','10/10']);
  await p.click('#prompt-comparison summary');
  assert.equal(await p.locator('.booking-checks tbody tr').count(),10);
  assert.equal(await p.locator('.booking-checks td').filter({hasText:'Miss'}).count(),5);
  assert(await p.locator('#prompt-comparison summary').evaluate(el=>el.offsetWidth>=el.parentElement.clientWidth-2));
  await p.click('header [data-goto=catalog]');
  await p.locator('.proof-row').filter({hasText:'Measured'}).click();
  assert.equal(await p.locator('#catalogList details').count(),8);
  await p.click('#open-coach');
  await p.waitForSelector('#research[data-current=coach]');
  const gap=await p.evaluate(()=>{
    const r=document.querySelector('#research .intro>div').getBoundingClientRect();
    return r.bottom+r.top-innerHeight-document.querySelector('header').getBoundingClientRect().bottom;
  });
  assert(Math.abs(gap)<5,'vertical centering '+gap);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errors,[]);
  console.log('Study menu and evidence controls passed',width);
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
