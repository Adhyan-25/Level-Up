const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
// Browsers isolate file: frames from each other, so reports need a real origin here.
const server=http.createServer((request,response)=>{
 const name=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
 const file=path.join(root,name.endsWith('/')?name+'index.html':name);
 if(!file.startsWith(root)||!fs.existsSync(file)){response.writeHead(404).end();return}
 response.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(fs.readFileSync(file));
});
(async()=>{
 if(!process.argv[2])await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const base=process.argv[2]||`http://127.0.0.1:${server.address().port}/`;
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [width,height] of [[500,844],[844,600],[1366,768]]){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   p.setDefaultTimeout(12000);
   const ready=()=>p.locator('#initial-loader').waitFor({state:'hidden'});
   await p.goto(new URL('#studies',base).href);await ready();
   const clear=await p.evaluate(()=>document.querySelector('#study-menu').getBoundingClientRect().top-document.querySelector('body>header').getBoundingClientRect().bottom);
   assert(clear>=0,'A deep link hides the section tabs at '+width);
   // A report's back link returns to its card without reloading the site.
   await p.evaluate(()=>window.sameDocument=true);
   const card=p.locator('#studies a[href*="runtime-local"]').first(),href=await card.getAttribute('href');
   await card.click();
   const back=p.frameLocator('#viewer iframe').locator('a',{hasText:'← Level Up'});
   await back.waitFor();
   assert(!/Level Up — Level Up/.test(await p.title()));
   assert(await p.evaluate(()=>document.documentElement.scrollHeight-document.documentElement.clientHeight)<=1,'The report has a second scrollbar at '+width);
   await back.click();
   await p.waitForFunction(h=>location.hash==='#studies'&&document.activeElement.getAttribute('href')===h,href);
   assert.equal(await p.evaluate(()=>window.sameDocument&&!new URLSearchParams(location.search).has('demo')),true);
   // Keyboard focus stays clear of the phone tab bar.
   await p.evaluate(()=>{location.hash='home'});await p.locator('#home').waitFor({state:'visible'});
   for(let i=0;i<30;i++){
    await p.keyboard.press('Tab');
    const hit=await p.evaluate(()=>{
     const a=document.activeElement,nav=document.querySelector('body>header nav');
     if(a===document.body||a.closest('header')||getComputedStyle(nav).position!=='fixed')return null;
     const r=a.getBoundingClientRect(),top=nav.getBoundingClientRect().top;
     return r.height<400&&r.bottom>top?a.textContent.trim().slice(0,40):null;
    });
    assert.equal(hit,null,'Focus is under the tab bar at '+width);
   }
   // Long skill names never cover the run's time and tokens.
   await p.evaluate(()=>{location.hash='results'});await p.locator('#results select').nth(1).waitFor({state:'visible'});
   const overlap=await p.locator('#results .design-head').evaluateAll(heads=>heads.some(h=>h.querySelector('select').getBoundingClientRect().top<h.getBoundingClientRect().top-1));
   assert.equal(overlap,false,'A menu leaves its card header at '+width);
   await p.close();console.log('Return path, focus and headers passed',width);
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
