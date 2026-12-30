'use strict';
// Node 22+. Run "node run.cjs" to verify the published results. Use --write to regenerate.
// This directory is self-contained. No project, browser, model or tool is invoked.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const at = name => path.join(__dirname,name);
const read = name => fs.readFileSync(at(name));
const sha = name => createHash('sha256').update(read(name)).digest('hex');
const protocolSha256 = '1cb07df202f750bbefc509f5d204793e14ad1dce50db96d9547dc7084d9858c1';
assert.equal(sha('protocol.json'),protocolSha256,'Protocol changed, including possible line endings');
const p = JSON.parse(read('protocol.json'));
assert.equal(sha('router.js'),p.routerSha256,'Unexpected router snapshot');
const policy = require('./router.js');
assert.equal(policy.version,p.routerVersion);
const ids = list=>new Set(list.map(c=>c.id));
assert.equal(ids(p.cases).size,28);
assert.equal(ids(p.profiles).size,4);
assert.equal(new Set(p.cases.map(c=>c.prompt)).size,28);
const categories=['frontend','backend','workflow','documents','mixed','trivial','general'];
for(const category of categories) assert.equal(p.cases.filter(c=>c.category===category).length,4);
const allowed = (profile,id)=>profile.available.includes(id)&&!profile.denied.includes(id);
function nativeOnly(prompt,profile) {
  assert.equal(typeof prompt,'string');
  const rule=p.reference, local=allowed(profile,'native');
  return {category:null,mode:null,steps:[local?rule.localStep:rule.blockedStep],
    checks:[rule.check],routes:local?[{id:'native'}]:[],limitations:local?[]:[rule.limitation]};
}
const policies={coach:policy.plan,reference:nativeOnly};
const match=(text,pattern)=>{assert.equal(typeof pattern,'string');return new RegExp(pattern,'i').test(text)};
function evaluate(plan,task,profile,key){
  let output,error=null;
  const {available,denied}=profile;
  try { output=plan(task.prompt,structuredClone({available,denied})); }
  catch(e){ error=e.name;output=null; }
  const selected=output?.routes.map(r=>r.id)??[];
  const forbidden=selected.filter(id=>!allowed(profile,id));
  const limitations=output?.limitations.join(' ')??'';
  const coverage={}, fallback={};
  for (const role of task.roles){
    const permitted=p.roles[role].filter(id=>allowed(profile,id));
    if(permitted.length) coverage[role]=!error&&permitted.some(id=>selected.includes(id));
    else if(p.limitationPatterns[role]) fallback[role]=!error&&match(limitations,p.limitationPatterns[role]);
  }
  const miss=task.checks.filter(check=>!match(output?.checks.join(' ')??'',p.patterns[check]));
  return {output,error,score:{
    allowedOnly:!error&&!forbidden.length,forbidden,
    local:!error&&(allowed(profile,'native')?selected.includes('native'):!selected.includes('native')&&fallback.native),
    oneGuide:!error&&selected.filter(id=>p.roles.design.includes(id)).length<=1,
    preference:task.preference&&allowed(profile,task.preference)?!error&&selected.includes(task.preference):null,
    category:key==='coach'?output?.category===task.category:null,
    mode:key==='coach'?output?.mode===task.mode:null,
    allChecks:!error&&!miss.length,miss,coverage,fallback
  }};
}
const rows=[];
for(const task of p.cases)for(const profile of p.profiles){
  const row={task:task.id,profile:profile.id};
  for(const [key,plan] of Object.entries(policies))row[key]=evaluate(plan,task,profile,key);
  rows.push(row);
}
const count=arr=>({met:arr.filter(Boolean).length,total:arr.length});
function summarize(key) {
  const reviewed=rows.filter(r=>r.profile==='reviewed');
  const blocked=rows.filter(r=>r.profile==='blocked');
  const score=(sample,name)=>count(sample.map(r=>r[key].score[name]).filter(v=>v!==null));
  const roles=type=>Object.fromEntries(Object.keys(p.roles).map(role=>[role,count(rows.map(r=>r[key].score[type][role]).filter(v=>typeof v==='boolean'))]));
  const invariant=p.cases.map(task=>{
    const outputs=rows.filter(r=>r.task===task.id).map(r=>r[key].output);
    return outputs.every(Boolean)&&new Set(outputs.map(o=>JSON.stringify([o.category,o.mode,o.checks]))).size===1;
  });
  return {errors:rows.filter(r=>r[key].error).length,allowedOnly:score(rows,'allowedOnly'),
    blockedRoutes:blocked.filter(r=>r[key].output?.routes.length).length,local:score(rows,'local'),
    oneGuide:score(rows,'oneGuide'),preference:score(rows,'preference'),category:score(reviewed,'category'),
    mode:score(reviewed,'mode'),allChecks:score(reviewed,'allChecks'),stable:count(invariant),
    coverage:roles('coverage'),fallback:roles('fallback'),
    perCategory:Object.fromEntries(categories.map(c=>{
      const group=reviewed.filter(r=>p.cases.some(t=>t.id===r.task&&t.category===c));
      return [c,{category:score(group,'category'),mode:score(group,'mode'),allChecks:score(group,'allChecks')}];
    })),
    perProfile:Object.fromEntries(p.profiles.map(profile=>{
      const group=rows.filter(r=>r.profile===profile.id);
      return [profile.id,{allowedOnly:score(group,'allowedOnly'),local:score(group,'local'),
        activePlans:group.filter(r=>r[key].output?.routes.length).length,
        routes:group.reduce((sum,r)=>sum+(r[key].output?.routes.length??0),0)}];
    }))};
}
const summary={coach:summarize('coach'),reference:summarize('reference')};
const report={protocolSha256,routerSha256:p.routerSha256,routerVersion:p.routerVersion,
  runnerSha256:sha('run.cjs'),requests:p.cases.length,pairs:rows.length,summary,rows};
if(process.argv[2]==='--write'){
  fs.writeFileSync(at('results.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Saved results.json');
}else{
  assert.deepEqual(report,JSON.parse(read('results.json')));
  console.log('Reproduced all saved plans and scores.');
}
console.log(JSON.stringify(summary,null,2));
