const assert=require('node:assert/strict'),{chromium}=require('playwright'), path=require('node:path')
const url=require('node:url').pathToFileURL(path.resolve('dist/index.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const width of [1280,390,320]){
  const p=await b.newPage({viewport:{width,height:844}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url+'#home',{waitUntil:'domcontentloaded'})
  const splash=p.locator('#initial-loader'),brand=p.locator('header .brand')
  const key=k=>p.keyboard.press(k)
  async function focused(selector){
   const state=await p.evaluate(sel=>[document.activeElement.matches(sel),document.activeElement.tagName,document.activeElement.id,document.activeElement.className],selector)
   assert(state[0],selector+' expected, got '+JSON.stringify(state))
  }
  await key('Escape');await splash.waitFor({state:'hidden'})
  await focused('body')
  async function open(){
   await brand.focus()
   await key('Enter')
   await splash.waitFor({state:'visible'})
   await p.locator('#loader-skip:focus').waitFor({timeout:1800})
   await focused('#loader-skip')
  }
  await open()
  for(const tab of ['Tab','Shift+Tab']){
   if(tab==='Tab'){await key(tab);await focused('#loader-title')}
   await key(tab);await focused('#loader-hop')
   if(tab==='Shift+Tab'){await key(tab);await focused('#loader-title')}
   await key(tab);await focused('#loader-skip')
  }
  await key('Escape');await focused('header .brand')
  await key('Tab');await focused('header nav a')
  await open();await key('Enter');await focused('header .brand')
  await open();await p.locator('header nav a').first().focus();await key('Escape')
  await focused('header nav a')
  // Finish the media change before replaying. A change during replay closes it.
  await p.evaluate(()=>{
   window.motionChanged=new Promise(resolve=>{
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>resolve(true),{once:true})
   })
  })
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.evaluate(()=>window.motionChanged)
  await open()
  await splash.waitFor({state:'hidden'});await focused('header .brand')
  assert.deepEqual(errors,[])
  console.log('PASS',width)
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
