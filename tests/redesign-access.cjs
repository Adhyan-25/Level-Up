'use strict';
// Contrast, target size, focus order and overlap across every main page, on phone and desktop.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
const routes=['home','results','scores','backend','workflow','studies','design','frontend','playbook','catalog','tips','coach'];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  const problems=[];
  try{
    await Promise.all([[1366,768],[390,844],[320,568]].map(async([width,height])=>{
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      page.setDefaultTimeout(10000);
      page.on('pageerror',e=>problems.push(width+' '+e.message));
      await page.goto(url);
      await page.waitForSelector('#initial-loader',{state:'hidden'});
      for(const route of routes){
        await page.evaluate(id=>{
          if(id==='coach'||id==='tips')document.getElementById('open-'+id).click();
          else if(id==='catalog')document.querySelector('header [data-goto=catalog]').click();
          else location.hash=id;
        },route);
        await page.waitForTimeout(150);
        const found=await page.evaluate(()=>{
          const out=[],ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
          const rgba=c=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);const d=ctx.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
          const lum=c=>{const f=c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*f[0]+.7152*f[1]+.0722*f[2]};
          const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
          function backdrop(el){
            const stack=[];
            for(let n=el;n;n=n.parentElement){
              // Home bands paint their full-width colour on a positioned ::before.
              const band=getComputedStyle(n,'::before');
              if(n.matches('.home-stop')&&band.content!=='none'&&band.position==='absolute'){
                if(band.backgroundImage!=='none')return null;
                const c=rgba(band.backgroundColor);if(c[3]===1){stack.push(c);break}
              }
              const s=getComputedStyle(n);
              if(s.backgroundImage!=='none')return null;
              const c=rgba(s.backgroundColor);stack.push(c);if(c[3]===1)break;
            }
            return stack.reverse().reduce((b,c)=>over(c,b),[248,249,239,1]);
          }
          const scope=document.querySelectorAll('body>header *,main>.page:not([hidden]) *,footer *');
          for(const el of scope){
            if(!el.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
            const own=[...el.childNodes].some(n=>n.nodeType===3&&n.data.trim());
            if(own&&!el.closest('svg,.store-preview,[aria-hidden=true],:disabled')){
              const s=getComputedStyle(el),bg=backdrop(el);
              if(bg){
                const a=lum(over(rgba(s.color),bg)),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
                const big=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6&&Number(s.fontWeight)>=700);
                if(ratio<(big?3:4.5))out.push('contrast '+ratio.toFixed(2)+' '+el.tagName+'.'+el.className+' '+el.textContent.trim().slice(0,30));
                if(parseFloat(s.fontSize)<11)out.push('small text '+s.fontSize+' '+el.textContent.trim().slice(0,30));
              }
            }
            // Links inside sentences are exempt; standalone controls need a comfortable target.
            if(el.matches('a[href],button,summary,select,input:not([type=checkbox])')&&!el.closest('p,li,td,dd,blockquote,footer')){
              const r=el.getBoundingClientRect();
              if(r.width&&(r.height<24||r.width<24))out.push('target '+Math.round(r.width)+'x'+Math.round(r.height)+' '+el.textContent.trim().slice(0,30));
              if(!el.textContent.trim()&&!el.getAttribute('aria-label')&&!el.labels?.length&&!el.title&&!el.querySelector('img[alt]:not([alt=""])'))out.push('unnamed '+el.outerHTML.slice(0,80));
            }
          }
          if(document.documentElement.scrollWidth>innerWidth)out.push('sideways scroll '+document.documentElement.scrollWidth);
          const h=[...document.querySelectorAll('main h1')].filter(n=>n.checkVisibility());
          if(h.length!==1)out.push(h.length+' visible h1');
          return [...new Set(out)];
        });
        problems.push(...found.map(f=>width+' '+route+': '+f));
        // The first tab stops are the header, and every focused control shows an outline in view.
        if(route==='results'||route==='home'){
          await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0)});
          for(let i=0;i<14;i++){
            await page.keyboard.press('Tab');
            const f=await page.evaluate(()=>{
              const e=document.activeElement;if(!e||e===document.body||e.tagName==='IFRAME')return null;
              const s=getComputedStyle(e),r=e.getBoundingClientRect(),nav=document.querySelector('header nav').getBoundingClientRect();
              const covered=!e.closest('header')&&getComputedStyle(document.querySelector('header nav')).position==='fixed'&&r.top>=nav.top;
              return {name:(e.textContent.trim()||e.getAttribute('aria-label')||e.id).slice(0,30),outline:s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2,covered,inView:r.bottom>0&&r.top<innerHeight};
            });
            if(f&&(!f.outline||f.covered||!f.inView))problems.push(width+' '+route+' focus '+JSON.stringify(f));
          }
        }
      }
      await page.close();
    }));
  }finally{await browser.close()}
  if(problems.length)console.log(problems.join('\n'));
  assert.equal(problems.length,0,problems.length+' accessibility problems');
  console.log('Contrast, targets, names, headings and focus passed on '+routes.length+' pages at 3 sizes');
})().catch(e=>{console.error(e.message);process.exitCode=1});
