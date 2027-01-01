const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../dist/index.html')).href;
const {claude_code:code,claude_duet:duet}=require('../public/research/claude-trials.json');
const shown=(row,maximum)=>[`${row.score}/${maximum}`,...(row.guard_maximum?[`Prevention ${row.guard}/${row.guard_maximum}`]:[]),`${row.seconds.toFixed(1)} s`,`${row.tokens.toLocaleString('en-US')} tokens`];
(async()=>{
 // Claude Code receipts: the skill text loads only when called, and every token part adds up.
 for(const trial of code.trials)for(const task of [...trial.tasks,...trial.repeats.runs]){
  assert.equal(task.plain.skill_text_in_transcript,false);
  assert.equal(task.skill.skill_text_in_transcript,true);
  for(const r of [task.plain,task.skill]){
   assert.equal(r.input+r.cache_write+r.cache_read+r.output,r.tokens);
   assert.equal(r.maximum-r.score,r.failed.length);
   if(r.guard_maximum)assert.equal(r.guard_maximum-r.guard,r.guard_failed.length);
  }
 }
 for(const trial of [...code.trials,...duet.trials])assert.deepEqual(trial.tasks.map(t=>t.tier),['low','mid','high']);
 const expected=[
  ...code.trials.flatMap(t=>t.tasks.map(k=>[...shown(k.plain,k.plain.maximum),...shown(k.skill,k.skill.maximum)])),
  ...duet.trials.flatMap(t=>t.tasks.map(k=>[...shown(k.plain,k.maximum),...shown(k.guided,k.maximum)]))
 ];
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [320,390,1366]){
   const p=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
   await p.goto(new URL('research/claude-trials.html',base).href);
   assert.equal(await p.locator('#advice ~ ul a').count(),3);
   assert.equal(await p.locator('#published + p + ul a[href*="hooks-guide"]').count(),1);
   const cards=await p.locator('article').evaluateAll(nodes=>nodes.map(n=>[...n.querySelectorAll('b,small')].map(x=>x.textContent)));
   assert.deepEqual(cards,expected);
   const tally=r=>`${r.score}/${r.maximum}`+(r.guard_maximum?`, prevention ${r.guard}/${r.guard_maximum}`:'');
   assert.deepEqual(await p.locator('.repeats li').allTextContents(),code.trials.flatMap(t=>t.repeats.runs.map(r=>
    `${r.tier[0].toUpperCase()+r.tier.slice(1)}, run ${r.run}: plain ${tally(r.plain)}. Guided ${tally(r.skill)}.`)));
   const plain=duet.token_saving.arms[0].total_tokens;
   for(const arm of duet.token_saving.arms)assert.equal(Object.values(arm.tokens).reduce((a,b)=>a+b),arm.total_tokens);
   assert.deepEqual(await p.locator('tbody tr').evaluateAll(rows=>rows.map(r=>[...r.cells].map(c=>c.textContent))),
    duet.token_saving.arms.map((a,i)=>[a.name,`${a.score}/${a.maximum}`,a.total_tokens.toLocaleString('en-US'),i?`${((plain-a.total_tokens)/plain*100).toFixed(1)}% fewer`:'–',`${a.seconds} s`]));
   assert.match(await p.locator('#claude-code').innerText(),/Claude Code with Sonnet 5\.6/);
   assert.match(await p.locator('#duet').innerText(),/Claude Duet with Opus 5\.5/);
   const {laziness_repeat: repeat}=require('../public/research/duet-rough.json');
   const note=p.locator('#laziness-repeat + p');
   const text=await note.innerText();
   const a=repeat.plain,b=repeat.guided;
   assert(text.includes(`Just prompt passed ${a.score}/${repeat.maximum} checks and the supplied skill ${b.score}/${repeat.maximum}`));
   assert(text.includes(`${a.tokens.toLocaleString('en-US')} and ${b.tokens.toLocaleString('en-US')} tokens and ${a.seconds} and ${b.seconds} seconds`));
   assert.equal(await note.locator('a[download][href="duet-rough.json"]').count(),1);
   assert.equal(code.model,'claude-sonnet-5-6');assert.equal(duet.model,'claude-opus-5-5');
   assert(await p.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await p.goto(new URL('research/skill-guide.html',base).href);
   for(const [stack,name,anchor] of [['Pstack','principle-fix-root-causes','claude-code'],['Gstack','careful','duet']]){
    await p.locator('#stack').selectOption(stack);await p.locator('#search').fill(name);
    const entry=p.locator('main details').filter({has:p.locator('summary b',{hasText:new RegExp('^'+name+'$')})});
    await entry.locator('summary').click();
    await entry.locator(`a[href="claude-trials.html#${anchor}"]`).waitFor();
   }
   await p.close();console.log('Claude trials match their records',width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
