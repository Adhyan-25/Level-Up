const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path')
const url=process.argv[2]||require('url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href
;(async()=>{
const b=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{for(const width of [1280,390,320]){
 const p=await b.newPage({viewport:{width,height:830},offline:url.startsWith('file:')})
 p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(45000)
 p.on('pageerror',e=>console.log('ERROR',e.message))
 p.on('console',m=>{if(m.type()==='error')console.log('error',m.text().slice(0,145))})
 await p.goto(url)
 const snap=async n=>{if(process.env.CAPTURE_STUDIO)await p.screenshot({path:path.join(__dirname,n+width+'.png')})}
 await p.waitForTimeout(830);await snap('splash')
 await p.waitForSelector('#initial-loader',{state:'hidden'})
 await p.waitForTimeout(500);await snap('landing')
 console.log(width,await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('piix-pal')?.actor?.clip,document.querySelector('#home').offsetWidth,document.querySelector('#error').hidden]))
 await p.click('header nav a[href="#results"]');await p.waitForTimeout(660);await snap('arena')
 console.log(await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('#score-list').innerText.slice(0,380)]))
 const f=p.frameLocator('#results iframe').first()
 assert.equal(await p.locator('#results [data-view=workshops]').isVisible(),false)
 await f.locator('#query').scrollIntoViewIfNeeded()
 await f.locator('#query').fill('prompt')
 await p.frameLocator('#results iframe').last().getByText('1 workshop',{exact:true}).waitFor()
 await p.click('#results [data-view=mobile]')
 await p.click('#results .live-open >> nth=1')
 await p.click('.live-close:visible')
 const sel=p.locator('#results select').last()
 for(const k of await sel.locator('option').evaluateAll(ns=>ns.map(n=>n.value))){
 await sel.selectOption(k)
 await p.waitForFunction(()=>Array.from(document.querySelectorAll('#results iframe')).every(f=>f.contentDocument?.querySelector('#query')?.value==='prompt'))
 }
 await p.click('.brand');await p.waitForSelector('#home h1')
 await p.close()
}}finally{await b.close()}
})()
