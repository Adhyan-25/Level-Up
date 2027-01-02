const names=[
  'Open a furnished 3D room',
  'Change the viewing angle in 3D',
  'Customize the room’s appearance',
  'Change a furnishing or piece of equipment',
  'Move an object to a chosen position',
  'Enter a first-person view',
  'Walk and look around independently',
  'See edits from inside the room',
  'Return to editing without losing changes',
  'Reopen the saved design after a reload',
  'Make an edit by touch with no page overflow at 320 px',
  'Walk and look around by touch'
];
function score(rows){
  if(!Array.isArray(rows)||rows.length!==names.length)throw Error("Missing or extra checks");
  const map=new Map(rows);
  if(map.size!==names.length||names.some(k=>typeof map.get(k)!=="boolean"))throw Error("Invalid checks");
  return names.filter(k=>map.get(k)).length;
}
if(require.main===module){
  const assert=require("node:assert/strict");
  const all=names.map(n=>[n,true]);
  assert.equal(score(all.slice().reverse()),12);
  assert.equal(score(names.map(n=>[n,false])),0);
  assert.equal(score(names.map((n,i)=>[n,i<5])),5);
  assert.throws(()=>score(all.slice(1)));
  assert.throws(()=>score([all[1],...all.slice(1)]));
  console.log("Positive, negative, mixed, order, missing and duplicate controls passed.");
}
module.exports={names,score};
