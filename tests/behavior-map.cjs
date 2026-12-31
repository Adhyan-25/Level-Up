const assert = require('node:assert/strict');
const {pairs} = require('../public/research/native-skills.json');
const trials = pairs.filter(row => row.name === 'principle-test-behavior-not-implementation');
assert.equal(trials.length, 3);

function compare(tier, baseline, assertions, edits) {
  const {mutationMap} = trials[tier];
  const failures = state => Object.keys(assertions).filter(id => !assertions[id](state)).join('');
  assert.equal(failures(baseline), '');
  assert.deepEqual(Object.keys(edits).sort(), Object.keys(mutationMap).sort());
  for (const [change, patch] of Object.entries(edits)) {
    const caught = failures({...baseline, ...patch});
    const frozen = mutationMap[change].replace(/^!/, '');
    if (change === 'late receipt') {
      assert.equal(frozen, 'J');
      assert.equal(caught, 'BJ');
      continue;
    }
    assert.equal(caught, frozen, change);
  }
}

compare(0, {five:0, six:4, repeatedSix:4, helper:true}, {
  A:s=>s.five===0, B:s=>s.six>=0, C:s=>s.six===4, D:s=>s.helper, E:s=>s.six===s.repeatedSix
}, {
  'child charged':{five:4}, 'six free':{six:0, repeatedSix:0}, 'inline helper':{helper:false}
});

compare(1, {queued:1, optedOut:[], mail:['a'], log:'skip', input:'a'}, {
  A:s=>s.queued===1, B:s=>s.optedOut.length===0, C:s=>s.mail.length>0,
  D:s=>s.mail.length===1, E:s=>s.mail[0]==='a', F:s=>s.log==='skip', G:s=>s.input==='a'
}, {
  missing:{mail:[]}, double:{mail:['a','a']}, 'wrong address':{mail:['b']},
  'opt-out ignored':{optedOut:['a']}, 'direct send':{queued:0}, 'new logging':{log:'ignored'}
});

compare(2, {
  stock:[1,1], receipts:[1,1], quantity:2, error:'SoldOut', lookup:1,
  failedStock:3, failedMail:0, message:'full', success:[true,true], input:2
}, {
  A:s=>s.stock[1]===1, B:s=>s.receipts[0]>0 && s.quantity===2,
  C:s=>Boolean(s.error), D:s=>s.error==='SoldOut', E:s=>s.lookup===1,
  F:s=>s.failedStock===3 && s.failedMail===0, G:s=>s.message==='full',
  H:s=>s.success.every(Boolean), I:s=>s.receipts[1]===1,
  J:s=>s.receipts.every(n=>n===1), K:s=>s.input===2, L:s=>s.stock.every(n=>n===1)
}, {
  'late debit':{stock:[3,1]}, 'double debit':{stock:[1,0]}, 'wrong quantity':{quantity:1},
  'wrong exception':{error:'Other'}, 'partial failure':{failedMail:1},
  'retry reports failure':{success:[true,false]}, 'late receipt':{receipts:[0,1]},
  'duplicate receipt':{receipts:[1,2]}, 'new wording':{message:'no space'}, 'replace lookup':{lookup:0}
});
