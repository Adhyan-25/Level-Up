const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
 try{
 for(const [width,height] of [[1280,760],[390,844],[568,320]]){
 const page=await browser.newPage({viewport:{width,height}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   window.trace=[]
   function tick(){
    let l=document.getElementById('initial-loader')
    if(l?.hidden)return
    if(l?.classList.contains('landing')){const a=l.querySelector('img').getBoundingClientRect(),b=document.querySelector('.brand img').getBoundingClientRect();window.trace.push(Math.hypot(a.x-b.x,a.y-b.y,a.width-b.width))}
    requestAnimationFrame(tick)
   }requestAnimationFrame(tick)
 })
 await page.goto(process.argv[2]||require('url').pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href,{waitUntil:'commit'})
 await page.waitForSelector('.slogan')
 await page.waitForTimeout(650)
 if(!process.argv[2])await page.screenshot({path:path.join(__dirname,'arrive-'+width+'.png')})
 await page.waitForSelector('#initial-loader',{state:'hidden'})
 const t=await page.evaluate(()=>trace)
 console.log(width,t.length,t[0],t.at(-1),errors)
 assert(t.length>4&&t.at(-1)<6&&!errors.length)
 await page.close()
 }
 }finally{await browser.close()}
})()
