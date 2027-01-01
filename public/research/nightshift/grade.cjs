const data=require('./lineup.js'), assert=require('node:assert/strict');
const ids=data.sets.map(s=>s.id);
const cases=[];
function add(want,must='',stepFree=false,live=false){
 cases.push({want:[...want],must:[...must],stepFree,live});
}
add('');add('CD');add('CD','CD',true);add('HB','H',false,true);add('AAAA','AA');add('KONP','K',true,true);add('DHEK');add('AC','AC');
let seed=314159;
const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
for(const step of [false,true])for(const live of [false,true]){
 add(ids,'',step,live);add(ids,'K',step,live);
 for(let j=0;j<60;j++)add(ids.filter(()=>rand()<.58),ids.filter(()=>rand()<.09),step,live);
}
function reference({want,must,live,stepFree}){
 const available=data.sets.filter(s=>(want.includes(s.id)||must.includes(s.id))&&!(live&&s.id==='H'))
 .map(s=>({...s,start:s.start+(live&&s.id==='K'?25:0),end:s.end+(live&&s.id==='K'?25:0)})).sort((a,b)=>a.start-b.start);
 let best=null;
 function visit(i,last,route,score,cost){
  if(i===available.length){
   if(must.every(k=>route.includes(k))&&(!best||score>best.score||score===best.score&&(cost<best.cost||cost===best.cost&&route<best.route)))best={score,cost,route};
   return;
  }
  const s=available[i],walk=last?data.walk[last.stage][s.stage]*(stepFree?2:1):0;
  visit(i+1,last,route,score,cost);
  if(!last||last.end+walk<=s.start)visit(i+1,s,route+s.id,score+s.points,cost+walk);
 }
 visit(0,null,'',0,0);
 return best?[...best.route]:null;
}
function grade(plan){
 return cases.map(input=>{
  const copy=structuredClone(input);
  try{assert.deepEqual(plan(copy),reference(input));assert.deepEqual(copy,input);return true}catch{return false}
 });
}
if(require.main===module){
 assert.equal(cases.length,256);
 assert.deepEqual(cases.slice(0,5).map(reference),[[],['C','D'],null,null,['A']]);
 assert(grade(reference).every(Boolean));
 for(const poor of [()=>undefined,()=>[],()=>null,x=>[...x.want,...x.want],x=>reference(x)?.reverse()??null,x=>reference({...x,live:false})])assert(grade(poor).includes(false));
 console.log('Controls passed');
}
module.exports={cases,grade,reference};
