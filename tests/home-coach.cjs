const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const {readFile} = require('node:fs/promises');
const {createHash} = require('node:crypto');
const base = process.argv[2] || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;
const file = 'downloads/level-up-coach-current/SKILL.md';

async function check(browser, width, height, canonical) {
  const page = await browser.newPage({viewport:{width,height}, isMobile:width<900, hasTouch:width<900, reducedMotion:'reduce'});
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text=>{window.copied = text}}});
  });
  await page.goto(base);
  await page.locator('#initial-loader').waitFor({state:'hidden'});
  const chapter = page.locator('.coach-stop');
  assert.equal(await page.locator('#home .home-stop').count(), 5);
  await chapter.evaluate(el=>el.scrollIntoView({block:'start'}));
  const link = chapter.locator('a[download]');
  assert.equal(await link.getAttribute('href'),file);
  const [download] = await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.equal(download.suggestedFilename(),'SKILL.md');
  assert.deepEqual(await readFile(await download.path()),canonical);
  const summary = chapter.locator('summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  const code = chapter.locator('#coach-install-command');
  await code.waitFor({state:'visible'});
  await page.waitForTimeout(300);
  assert(await summary.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return document.activeElement===el && rect.top>=document.querySelector('body > header').getBoundingClientRect().bottom && rect.bottom<=innerHeight;
  }), 'Expanded Coach disclosure must retain visible focus at '+width);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const text = await code.textContent();
  assert(text.includes('https://level-up-lab-red.vercel.app/'+file));
  assert(text.includes(createHash('sha256').update(canonical).digest('hex')));
  const copy = chapter.locator('[data-copy-coach]');
  await copy.click();
  assert.equal(await page.evaluate(()=>window.copied),text);
  const host = chapter.getByRole('combobox',{name:'Install for'});
  const folder = chapter.locator('#coach-folder');
  const rule = chapter.locator('#coach-rule-path');
  const hooks = chapter.locator('#coach-hooks-path');
  assert.equal(await hooks.textContent(),'.codex/hooks.json');
  assert(text.includes('HANDOFF.md') && text.includes('SessionStart'));
  assert.equal(await rule.textContent(),'AGENTS.md');
  const invoke = chapter.locator('#coach-invoke');
  assert.equal(await host.inputValue(),'codex');
  assert(text.includes("'.agents/skills/level-up-coach'"));
  await host.selectOption('claude');
  assert.equal(await chapter.getByRole('status').textContent(),'');
  const claude = text.replace('.agents/','.claude/');
  assert.equal(await folder.textContent(),'.claude/skills/level-up-coach/');
  assert.equal(await invoke.textContent(),'/level-up-coach');
  assert.equal(await code.textContent(),claude);
  assert.equal(await rule.textContent(),'.claude/rules/level-up-coach.md');
  assert.equal(await hooks.textContent(),'.claude/settings.local.json');
  assert(claude.includes("$path = '.claude/skills/level-up-coach'") && claude.includes("if ($claude) { '.claude/rules/level-up-coach.md' }"));
  await copy.click();
  assert.equal(await page.evaluate(()=>window.copied),claude);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}});
  await copy.click();
  assert.equal(await page.evaluate(()=>window.getSelection().toString()),claude);
  assert(await page.evaluate(()=>document.activeElement.dispatchEvent(new Event('copy',{bubbles:true,cancelable:true}))), 'Manual command copy must stay available');
  await host.selectOption('codex');
  assert.equal(await hooks.textContent(),'.codex/hooks.json');
  assert.equal(await rule.textContent(),'AGENTS.md');
  assert.equal(await code.textContent(),text);
  assert.equal(await folder.textContent(),'.agents/skills/level-up-coach/');
  assert.equal(await invoke.textContent(),'$level-up-coach');
  await chapter.locator('a[href="#playbook"]').click();
  await page.locator('#playbook h1').waitFor({state:'visible'});
  for (const path of ['.agents/', '.claude/']) {
    assert((await page.locator('#playbook .coach-start').innerText()).includes(path+'skills/level-up-coach/'));
  }
  await page.close();
  console.log('Home Coach download, disclosure focus, copy, fallback and setup passed',width);
}
(async()=>{
  const canonical = await readFile(resolve(__dirname,'../public',file));
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const [width,height] of [[844,390],[320,568],[390,844],[1366,768]]) await check(browser,width,height,canonical);
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
