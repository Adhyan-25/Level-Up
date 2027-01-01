'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const base = process.argv[2] || pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
const source=fs.readFileSync(path.resolve(__dirname,'../src/coach/task-guide.md'),'utf8');
const rows=source.split(/\r?\n/).filter(line=>line.startsWith('|')).slice(2);
const download=fs.readFileSync(path.resolve(__dirname,'../public/downloads/level-up-coach-current/SKILL.md'),'utf8');
if(download.includes('## Task guide')) assert(download.replaceAll('\r\n','\n').includes(source.trim().replaceAll('\r\n','\n')), 'Published task table differs from the site');
assert.equal(rows.length,9);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const width of [1366,390,320,844]){
      const page=await browser.newPage({viewport:{width,height:width===844?390:844},reducedMotion:'reduce',hasTouch:width<900,isMobile:width<900});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.goto(base+'?lab=coach#research');
      await page.locator('#initial-loader').waitFor({state:'hidden'});
      const guide=page.locator('#coachTasks');
      await guide.waitFor();
      assert.equal(await page.locator('#planTask,#planForm,#planResult,#scratch,#tryEdit,[data-sheet=coach] textarea').count(),0);
      assert.equal(await page.locator('#research h1').first().innerText(),'What Coach uses');
      assert.equal(await guide.locator('details').count(),rows.length);
      if(process.env.COACH_CAPTURE)await page.screenshot({path:path.join(process.env.COACH_CAPTURE,'plan'+width+'.png')});
      for(const [index,row] of rows.entries()){
        const details=guide.locator('details').nth(index);
        const [task,...values]=row.slice(1,-1).split('|').map(cell=>cell.trim());
        const summary=details.locator('summary');
        assert.equal(await summary.textContent(),task);
        if(!await details.evaluate(el=>el.open)){
          await summary.focus();
          await page.keyboard.press('Enter');
        }
        assert(await details.locator('dl').isVisible());
        assert.deepEqual(await details.locator('dt').allTextContents(),['Skill','MCP','Rule']);
        assert.deepEqual(await details.locator('dd').allTextContents(),values);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await summary.click();
        assert(await details.locator('dl').isHidden());
      }
      await page.locator('.coachLinks [href="#playbook"]').click();
      await page.locator('#playbook h1').waitFor();
      await page.locator('#playbook [data-goto=coach]').click();
      await guide.waitFor();
      await page.locator('header nav a[href="#research"]').click();
      await page.locator('#catSearch').waitFor();
      await page.locator('#open-coach').click();
      await guide.waitFor();
      assert.deepEqual(errors,[]);
      console.log('Coach guidance, keyboard, navigation and layout passed',width);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
