const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const url=process.argv[2]||require('url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href
const records=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../dist/research/skill-checks.json'))).runs
const keys=Object.keys(records)
const total=r=>r.tests.filter(a=>a[1]).length
const passing=r=>r.tests.filter((a,i)=>[0,1,2,3,4,5,9,10,11,12,13,14].includes(i)&&a[1]).length
const sum=(rank,fn)=>keys.filter(k=>k.startsWith('run'+rank+'-')&&records[k].receipt.status==='ready').reduce((s,k)=>s+fn(records[k]),0)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
 try{
 for(const width of [1366,390,320]){
 const p=await browser.newPage({viewport:{width,height:860},reducedMotion:'no-preference',offline:url.startsWith('file:')})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url+'#results',{waitUntil:'domcontentloaded',timeout:80000})
 await p.waitForSelector('#initial-loader',{state:'hidden'})
 await p.waitForSelector('#results iframe')
 const menus=p.locator('#results select')
 assert.equal(await menus.last().locator('option').count(),20)
 let n=0
 for(const rank of ['12','15','23','47','97','100','127','151']){
 await p.locator('#to-scores').click()
 const line=p.locator('#score-list>div').nth(++n)
 const expected=sum(rank,total)>sum('default',total)&&sum(rank,passing)>=sum('default',passing)?'Yes':sum(rank,total)===sum('default',total)&&sum(rank,passing)>=sum('default',passing)?'Tie':'No'
 assert.equal(await line.locator('strong').innerText(),expected)
 assert.equal(await line.locator('span').evaluate(e=>e.firstChild.textContent),sum(rank,total)+'/60')
 await line.locator('button').click()
 await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Result B')
 const key=await menus.last().inputValue()
 assert(key.startsWith('run'+rank+'-')&&records[key].receipt.status==='ready')
 assert((await p.innerText('#pair-note')).includes(expected))
 }
 for(const key of keys){
 await menus.last().selectOption(key)
 await p.waitForFunction(()=>Array.from(document.querySelectorAll('#results iframe')).every(f=>f.contentDocument?.querySelector('#query')))
 const right=p.locator('#results iframe').last()
 const css=await right.evaluate(e=>e.contentDocument.querySelector('style').textContent)
 const sha=require('crypto').createHash('sha256').update(css).digest('hex')
 assert.equal(sha,records[key].receipt.filesAfter['style.css'],key)
 assert((await p.locator('#results .points').last().textContent()).startsWith(String(total(records[key]))))
 }
 await p.evaluate(()=>window.scrollTo({top:970,behavior:'instant'}))
 await p.waitForTimeout(225)
 const metrics=await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('body>header').getBoundingClientRect().top,!!document.querySelector('header piix-pal')?.actor])
 assert.deepEqual(metrics,[width,0,true])
 assert.deepEqual(errors,[])
 console.log('All 8 verdicts, 20 original styles and navbar verified',width)
 await p.close()
 }
 }finally{await browser.close()}
})()
