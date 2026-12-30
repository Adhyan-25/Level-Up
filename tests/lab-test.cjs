'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
const local=require('url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const base=process.argv[2]||local;
const online=['http:','https:'].includes(new URL(base).protocol);
const calls=[],issues=[];
(async()=>{
 const b=await chromium.launch({channel:'chrome',chromiumSandbox:true});
 try{
 for(const width of [1366,390,320,768,950,1024,1100]){
 const c=await b.newContext({viewport:{width,height:width>=768?880:844},offline:!online,reducedMotion:'reduce',hasTouch:width<768,isMobile:width<768});
 const p=await c.newPage();p.setDefaultTimeout(8500);
 p.on('pageerror',e=>{issues.push(e.message);console.log('Page error',e.message.slice(0,100))});
 p.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.log('Console',m.text().slice(0,160))}});
 p.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin || r.method()!=='GET')issues.push('remote');calls.push(r.url())});
 await p.goto(base+'?lab=shipping#research');
 await p.waitForSelector('#shippingRows tr');
 const verify=async(name)=>{
   const met=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('#error').hidden,document.querySelector('nav').scrollWidth,document.querySelector('nav').clientWidth]);
   assert(met[1]<=met[0]+1 && met[0]===width && met[2] && met[3]<=met[4]+1,JSON.stringify([name,width,met]));
   if(process.env.CAPTURE_STUDIO && [1366,390,320].includes(width))await p.screenshot({path:path.join(__dirname,'lab-'+width+'-'+name+'.png')});
 };
 await verify('shipping');
 assert.equal(await p.locator('#shippingRows tr').count(),4);
 if(width>390&&width<1366){await c.close();continue}
 assert.equal(await p.locator('#fees .free').count(),4);
 await p.selectOption('#shipHour','14');assert.equal(await p.locator('#fees .free').count(),0);
 await p.locator('#shipRush').uncheck();await p.fill('#shipAmount','5001');assert.equal(await p.locator('#fees .free').count(),1);
 await p.selectOption('#shipRound','2');await p.selectOption('#shipHour','13');assert.equal(await p.locator('#fees .free').count(),5);
 await p.fill('#shipAmount','-1');assert.match(await p.textContent('#fees'),/whole number/);
 await p.click('header [data-goto=catalog]');await verify('catalog');
 assert.equal(await p.locator('#catalogList details').count(),76);
 await p.click('.extra-filters summary');await p.selectOption('#catCategory','Frontend');await p.selectOption('#catKind','Skill');await p.selectOption('#catEvidence','Measured');
 assert.equal(await p.locator('#catalogList details').count(),5);
 await p.selectOption('#catSort','stars');await p.fill('#catSearch','ui ux pro');
 assert.equal(await p.locator('#catalogList details').count(),1);await p.click('#catalogList summary');
 await verify('catalog-open');await p.click('#catalogList .labLinks a:first-child');
 await p.waitForSelector('#design iframe');assert.equal(await p.locator('.design-slot select').last().inputValue(),'uiux');
 await p.click('nav [href="#research"]');await p.click('#catReset');await p.fill('#catSearch','<img src=x>');
 assert.equal(await p.locator('#catalogList details').count(),0);assert.equal(await p.locator('#catalogList img').count(),0);
 await p.click('#open-coach');await verify('coach');
 assert.match(await p.textContent('#planResult'),/Impeccable/);
 const count=calls.length;
 await p.selectOption('#toolSet','denied');assert.match(await p.textContent('#planResult'),/require a browser/);
 await p.click('[data-example*="typo"]');assert.match(await p.textContent('#planStatus'),/trivial/);
 await p.fill('#planTask','Fix the website and API for my booking page');await p.click('#planForm [type=submit]');assert.match(await p.textContent('#planStatus'),/mixed/);
 assert.equal(count,calls.length);
 if(online){
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('a[download][href$="coach-kit.zip"]')]);
 assert(fs.readFileSync(await d.path()).equals(fs.readFileSync(path.join(__dirname,'../dist/downloads/coach-kit.zip'))));
 }
 await p.goto(base+'#studies');await p.click('[data-open=reading]');await verify('sources');assert.equal(await p.locator('#readingList a').count(),13);
 await p.goto(base+'#studies');await p.click('[data-open=pdf]');await verify('pdf');
 await p.click('a[href="research/context.html"]');await p.waitForSelector('a[href$="#research"]');await p.locator('a[href$="#research"]').first().click();
 await p.waitForSelector('#research:visible');
 await p.click('#open-coach');await p.waitForSelector('#planTask:visible');
 console.log('Lab passed',width);
 await c.close();
 }
 assert.deepEqual(issues,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,350),e.stack?.split('\n').slice(-1));process.exitCode=1});
