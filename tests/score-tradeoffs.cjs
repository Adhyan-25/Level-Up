"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const records=JSON.parse(read("public/research/skill-checks.json")).runs;
const data=JSON.parse(read("src/data/scores.json"));
const usage=Object.fromEntries(Object.entries(records).map(([id,r])=>[id,{ms:r.receipt.durationMs,tokens:r.receipt.usage.totalTokens}]));
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.className="";this.textContent="";}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(k,v){this.attrs[k]=v;}
}
const context={data,usage,document:{createElement:tag=>new Element(tag)}};
const js=["scoring","comparison","score-list"].map(n=>read("src/results/"+n+".js")).join("\n");
vm.runInNewContext(js+"\n;globalThis.api={verdict,readyEntries,pairNote,renderScoreList,individualResourceText};",context);
const {verdict,readyEntries,pairNote,renderScoreList,individualResourceText}=context.api;
const ranks=["default","12","15","23","47","97","100","127","151"];
function actual(rank,round=null){
  const matched=Object.entries(records).filter(([id,r])=>id.startsWith("run"+rank+"-") && r.receipt.status==="ready");
  assert.equal(matched.length,2);
  assert.ok(matched.every(([,r])=>r.receipt.turnStatus==="completed" && r.receipt.cost==null));
  matched.sort(([x],[y])=>+x.split("-").at(-1)-Number(y.split("-").at(-1)));
  if(round!==null)matched.splice(0,matched.length,matched[round-1]);
  return {
    keys:matched.map(([id])=>id),
    score:matched.reduce((n,[,r])=>n+r.tests.filter(a=>a[1]).length,0),
    functional:matched.reduce((n,[,r])=>n+r.tests.slice(0,18).filter((a,i)=>i%9<6&&a[1]).length,0),
    ms:matched.reduce((n,[,r])=>n+r.receipt.durationMs,0),
    tokens:matched.reduce((n,[,r])=>n+r.receipt.usage.totalTokens,0)
  };
}
const baseline=actual("default");
const expectedLabel=(rank,a,base=baseline)=>rank==="default"?"Baseline":a.functional<base.functional?"Functional loss":a.score>base.score?"Quality gain":a.score===base.score?"Quality tie":"Quality loss";
const seconds=n=>(n/1000).toFixed(2);
const number=n=>n.toLocaleString("en-US");
const signed=(n,format)=>[n>0?"+":n<0?"−":"",format(Math.abs(n))].join("");
const totals=a=>seconds(a.ms)+" s · "+number(a.tokens)+" tokens";
const delta=a=>"vs baseline: "+signed(a.ms-baseline.ms,seconds)+" s · "+signed(a.tokens-baseline.tokens,number)+" tokens";
const list=new Element("div");
renderScoreList(list,()=>{});
function byClass(n,c){return [n,...n.children.flatMap(x=>byClass(x,c))].filter(x=>x.className.split(" ").includes(c));}
assert.equal(list.children.length,ranks.length);
for(const [index,rank] of ranks.entries()){
  const a=actual(rank),v=verdict(rank);
  assert.deepEqual(Array.from(readyEntries(rank),x=>x[0]).sort(),a.keys.sort());
  assert.equal(v.score,a.score);
  assert.equal(v.qualityLabel,expectedLabel(rank,a),"qualify the quality verdict");
  assert.equal(v.good,rank!=="default"&&a.score>baseline.score&&a.functional>=baseline.functional);
  assert.equal(v.resources.ms,a.ms);
  assert.equal(v.resources.tokens,a.tokens);
  assert.equal(v.resourceText,totals(a));
  assert.equal(v.resourceDelta,rank==="default"?null:delta(a));
  const row=list.children[index];
  assert.equal(byClass(row,"score-resources")[0].textContent,totals(a));
  assert.equal(byClass(row,"score-quality")[0].textContent,expectedLabel(rank,a));
  assert.equal(byClass(row,"score-tradeoff").length,rank==="default"?0:1);
  if(rank!=="default"){
    assert.equal(byClass(row,"score-tradeoff")[0].textContent,delta(a));
  }
}
assert.equal(individualResourceText(undefined),"Duration unknown · Tokens unknown");
assert.equal(individualResourceText({ms:null,tokens:123}),"Duration unknown · 123 tokens");
assert.equal(individualResourceText({ms:1000,tokens:undefined}),"1.00 s · Tokens unknown");
assert.equal(baseline.score,54);assert.equal(baseline.ms,76237);assert.equal(baseline.tokens,14251);
assert.equal(actual("127").ms,143987);assert.equal(actual("127").tokens,22120);
assert.ok(ranks.filter(k=>verdict(k).good).length===5);
assert.ok(ranks.filter(k=>verdict(k).good).every(k=>actual(k).ms>baseline.ms&&actual(k).tokens>baseline.tokens));
assert.match(read("src/results/page.html"),/All five quality gains took more model time and tokens/);
// Interrupted output remains visible as an observation but is excluded exactly.
for(const [key,row] of Object.entries(data).filter(([,r])=>r.partial)){
  usage[key]={ms:999999999,tokens:999999999};
  assert.ok(!readyEntries(row.rank).map(x=>x[0]).includes(key));
  assert.match(pairNote([data["rundefault-1"],row]),/excluded from the verdict/i);
}
for(const rank of ranks)assert.equal(verdict(rank).resources.ms,actual(rank).ms);
// Missing telemetry must not turn into zero or suppress known independent fields.
const original=usage["run127-1"];usage["run127-1"]={ms:null,tokens:original.tokens};
let v=verdict("127");
assert.equal(v.resources.ms,null);assert.equal(v.resources.tokens,22120);
assert.match(v.resourceText,/Duration unknown/);assert.match(v.resourceDelta,/Duration unknown/);
assert.equal(v.qualityLabel,"Quality gain"); usage["run127-1"]=original;
// A higher total cannot win if it loses functional checks.
data["run-gate-1"]={rank:"gate",name:"Synthetic",score:30,functional:0,partial:false};
data["run-gate-2"]={rank:"gate",name:"Synthetic",score:30,functional:0,partial:false};
usage["run-gate-1"]={ms:1,tokens:1};usage["run-gate-2"]={ms:1,tokens:1};
v=verdict("gate");assert.equal(v.score,60);assert.equal(v.good,false);assert.equal(v.qualityLabel,"Functional loss");
assert.match(read("src/results/page.html"),/actual price unknown/i);
assert.match(read("src/results/page.html"),/not a price-to-performance verdict/i);
assert.match(read("src/results/page.html"),/class="pair-scope">One run per side[^<]*price unknown/i);
for(const round of [1,2]){
  const b=actual("default",round),table=new Element("div"),selected=[];
  renderScoreList(table,(...args)=>selected.push(args),round);
  assert.equal(table.children.length,9);
  for(const [index,rank] of ranks.entries()){
    const a=actual(rank,round),v=verdict(rank,round),expected=expectedLabel(rank,a,b);
    const key=a.keys[0],item=data[key],row=table.children[index];
    assert.equal(Number(item.num),round,key);
    assert.equal(item.score,a.score);
    assert.equal(item.functional,a.functional);
    assert.equal(item.failed.length,30-a.score);
    assert.equal(v.points,a.score+"/30");
    assert.equal(v.qualityLabel,expected);
    assert.equal(v.resourceText,totals(a));
    assert.equal(byClass(row,"score-resources")[0].textContent,totals(a));
    assert.equal(byClass(row,"score-quality")[0].textContent,expected);
    assert.equal(row.children[1].textContent,v.points);
    if(rank==="default"){
      assert.equal(row.children[0].children[0].textContent,"Just prompt");
      continue;
    }
    assert.equal(v.resourceDelta,"vs baseline: "+signed(a.ms-b.ms,seconds)+" s · "+signed(a.tokens-b.tokens,number)+" tokens");
    const opposite=data[b.keys[0]];
    for(const pair of [[opposite,item],[item,opposite]])
      assert.equal(pairNote(pair),pair[0].score+"/30 vs "+pair[1].score+"/30 · "+expected);
    row.children[0].children[0].onclick();
    assert.deepEqual(selected.at(-1),[rank,round]);
  }
}
assert.match(pairNote([data["rundefault-2"],data["run127-1"]]),/Different rounds · no matched verdict/);
assert.match(pairNote([data["run127-2"],data["run127-1"]]),/same instructions/);
assert.match(pairNote([data["run97-2"],data["run127-1"]]),/no baseline selected/);
assert.throws(()=>verdict("127",3),/Missing matched run/);
console.log("Receipt-derived quality gates, aggregate model duration/tokens, signed deltas, archived exclusions and unknown-data rendering passed for all eight guides plus baseline.");
