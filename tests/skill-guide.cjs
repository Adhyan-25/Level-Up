const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [width,height] of [[320,568],[390,844],[844,390],[1366,768]]){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   p.setDefaultTimeout(12000);
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator('#initial-loader').waitFor({state:'hidden'});
   if(width!==844){
    await p.locator('[data-home-coach]').click();
    await p.waitForFunction(()=>document.activeElement.id==='coach-heading');
    await p.locator('.coach-stop a[href="#playbook"]').click();
    await p.locator('#playbook .guide-link').click();
   }else await p.goto(new URL('research/skill-guide.html',base).href);
   const guide=width===844?p:p.frameLocator('#viewer iframe');
   const entries=guide.locator('main details');
   await entries.first().waitFor();
   assert.equal(await guide.locator('body > p a[href="native-skills.html"]').count(),1);
   const library=require('../public/research/catalog.json').items.filter(i=>!i.stack).length;
   assert.equal(await entries.count(),389+library);
   for(const [name,count] of Object.entries({Pstack:63,Gstack:72,Astack:26,Mstack:228,Library:library})){
    await guide.locator('#stack').selectOption(name);assert.equal(await entries.count(),count)
   }
   await guide.locator('#stack').selectOption('Pstack');
   await guide.locator('#search').fill('in-your-own-words');
   assert.equal(await entries.count(),1);
   await entries.locator('summary').click();
   await entries.locator('article a[href^="https://github.com/"]').waitFor();
   assert.match(await entries.locator('article a[href^="https://github.com/"]').getAttribute('href'),/in-your-own-words\/SKILL.md$/);
   assert.equal(await entries.locator('a[href="native-skills.html#in-your-own-words"]').count(),1);
   assert(await guide.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await guide.locator('#search').fill('no-match-000');assert.equal(await entries.count(),0);
   await guide.locator('[type=reset]').click();await entries.nth(388+library).waitFor({state:'attached'});
   await guide.locator('body > p a[href="native-skills.html"]').click();
   await guide.locator('article').first().waitFor();
   const {pairs}=require('../dist/research/native-skills.json');
   assert.equal(pairs.length,39);
   const differences=pairs.map(row=>row.skill.score-row.plain.score);
   const wins=differences.filter(n=>n>0).length;
   const ties=differences.filter(n=>n===0).length;
   const losses=pairs.length-wins-ties;
   const summary=await guide.locator('h1 + p').innerText();
   assert(summary.includes('across '+pairs.length+' matched tasks'));
   assert(summary.includes('higher on '+wins+', tied on '+ties+' and scored lower on '+losses));
   assert.equal(await guide.locator('article').count(),pairs.length);
   const scores=pairs.flatMap(pair=>[pair.plain,pair.skill].map(a=>a.score+'/'+a.maximum));
   assert.deepEqual(await guide.locator('article b').allTextContents(),scores);
   assert(await guide.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.equal(await guide.locator('#comments .sample').count(),3);
   assert.equal(await guide.locator('#comments .sample b').allTextContents().then(a=>a.join(',')),'24/24,24/24,28/28,28/28,63/64,63/64');
   await p.close();console.log('Coach navigation, skill filters and reset passed',width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
