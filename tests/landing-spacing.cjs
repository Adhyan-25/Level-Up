const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({reducedMotion:'reduce'});
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForSelector('#initial-loader',{state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  for(const font of ['Space','fallback']){
   if(font==='fallback')await p.evaluate(()=>document.querySelector('#home h1').style.fontFamily='Arial, sans-serif');
   const rows=[];
   for(const width of [320,360,375,390,420,421,540,640,744,745,746,768,800,820,850,851,900,950,951,960,1024,1152,1280,1366,1440,1536,1600,1920,2560]){
    await p.setViewportSize({width,height:850});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    rows.push(await p.evaluate(()=>{
      const box=s=>document.querySelector('#home '+s).getBoundingClientRect();
      const pitch=box('.pitch'),art=box('.lab-art'),h=box('h1');
      const range=document.createRange();range.selectNodeContents(document.querySelector('#home h1'));
      const end=Math.max(...Array.from(range.getClientRects(),r=>r.right));
      const stacked=art.top>=pitch.bottom;
      const gap=stacked?art.top-pitch.bottom:Math.min(
        pitch.left-box('.lab-monitor').right,box('.lab-with-guidance').left-Math.max(end,pitch.right));
      const center=stacked?(pitch.top+art.bottom)/2:(h.top+h.bottom)/2;
      const target=(innerHeight+document.querySelector('header').getBoundingClientRect().bottom)/2;
      if(Math.abs(center-target)>2||Math.abs(h.left+h.right-innerWidth)>2)throw Error('Off center at '+innerWidth);
      return {width:innerWidth,gap:Math.round(gap),spill:Math.round(end-pitch.right),overflow:document.documentElement.scrollWidth-innerWidth,lines:Math.round(h.height/parseFloat(getComputedStyle(document.querySelector('#home h1')).lineHeight))};
    }));
   }
   console.log(font,rows.length,'widths, minimum gap',Math.min(...rows.map(r=>r.gap)));
   const failures=rows.filter(r=>r.gap<16||r.spill>1||r.overflow>1||r.lines!==2);
   if(failures.length)console.log(failures.slice(0,8));
   if(!process.env.MEASURE_ONLY)assert.equal(failures.length,0);
  }
 }finally{await browser.close()}
})();
