const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({reducedMotion:'reduce'});
  p.setDefaultNavigationTimeout(90000);
  await p.goto(base);
  await p.waitForSelector('#initial-loader',{state:'hidden'});
  const verify=async(sheet,selector,nav,title)=>{
   await p.waitForURL(url=>url.hash==='#research'&&url.searchParams.get('lab')===sheet);
   await p.locator(selector).waitFor({timeout:5000});
   // Hash navigation completes after popstate, including the shell's active marker.
   await p.waitForFunction(()=>document.querySelectorAll('header nav [aria-current=page]').length===1,null,{timeout:3000});
   assert.equal(await p.locator('header nav [aria-current=page]').innerText(),nav);
   assert((await p.locator('#research h1').innerText()).startsWith(title));
   assert.equal(await p.title(),'Level Up — '+title);
  };
  const tips=()=>verify('tips','#prompt-comparison','Prompt tips','Compare prompts');
  const skills=()=>verify('catalog','#catSearch','Skills','Find a skill for your task');
  await p.click('#open-tips');await tips();
  await p.click('header a[href="#results"]');await p.waitForSelector('#results h1');
  await p.click('header [data-goto=catalog]');await skills();
  const count=await p.evaluate(()=>history.length);
  await p.goBack();await p.waitForSelector('#results h1');
  await p.goBack();await tips();
  await p.goForward();await p.waitForSelector('#results h1');
  await p.goForward();await skills();
  assert.equal(await p.evaluate(()=>history.length),count);
  await p.goBack();await p.goBack();await tips();
  await p.reload();
  await p.waitForSelector('#initial-loader',{state:'hidden'});
  await p.waitForSelector('#home h1');
  assert.equal(new URL(p.url()).hash,'#home');
  assert.equal(new URL(p.url()).searchParams.has('lab'),false);
  assert.equal(await p.evaluate(()=>scrollY),0);
  console.log('History navigation, active tab, title and reload passed');
 }finally{await b.close()}
})();
