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
  // Every results page keeps the same tabs, and exactly one tab marks where you are.
  const menu=p.locator('#study-menu'),current=menu.locator('[aria-current=page]');
  await menu.waitFor();
  assert.equal(await current.getAttribute('href'),'#results');
  for(const [tab,page] of [['#backend','#backend'],['#workflow','#workflow'],['#scores','#scores'],['#studies','#studies']]){
    await menu.locator('[href="'+tab+'"]').click();
    await p.waitForSelector(page+' h1');
    assert(await menu.isVisible());
    assert.equal(await current.count(),1);
    assert.equal(await current.getAttribute('href'),tab);
  }
  await p.evaluate(()=>location.hash='design');
  await p.waitForSelector('#design h1');
  assert.equal(await current.getAttribute('href'),'#studies');
  await menu.locator('[href="#results"]').focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('#results h1');
  const boxes=await menu.locator('a').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.left,r.right,r.height]}));
  assert(boxes.every(([l,r,h])=>l>=0&&r<=width&&h>=44),'tabs fit and stay tappable '+JSON.stringify(boxes));
  await p.click('#open-tips');
  await p.waitForSelector('#research[data-current=tips]');
  assert(await menu.isHidden());
  assert.equal(await p.locator('.labTabs,#prompt-task,#send-plan,#stack-list').count(),0);
  assert.deepEqual(await p.locator('#prompt-comparison h2 strong').allTextContents(),['5/10','10/10']);
  await p.click('#prompt-comparison summary');
  assert.equal(await p.locator('.booking-checks tbody tr').count(),10);
  assert.equal(await p.locator('.booking-checks td').filter({hasText:'Miss'}).count(),5);
  assert(await p.locator('#prompt-comparison summary').evaluate(el=>el.offsetWidth>=el.parentElement.clientWidth-2));
  await p.click('header [data-goto=catalog]');
  await p.locator('.proof-row').filter({hasText:'Measured'}).click();
  assert.equal(await p.locator('#catalogList details').count(),require('../public/research/catalog.json').items.filter(i=>i.evidence==='Measured').length);
  await p.click('#open-coach');
  await p.waitForSelector('#research[data-current=coach]');
  const coach=await p.evaluate(()=>{
    const header=document.querySelector('header').getBoundingClientRect().bottom,nav=document.querySelector('header nav');
    const floor=getComputedStyle(nav).position==='fixed'?nav.getBoundingClientRect().top:innerHeight;
    const h=document.querySelector('#research h1').getBoundingClientRect(),a=document.querySelector('.coachLinks a').getBoundingClientRect();
    return {header,floor,h:h.top,a:a.bottom};
  });
  assert(coach.h>=coach.header&&coach.a<=coach.floor,'heading and download on the first screen '+JSON.stringify(coach));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errors,[]);
  console.log('Study menu and evidence controls passed',width);
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
