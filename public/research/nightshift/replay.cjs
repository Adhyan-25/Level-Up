// Run with Node 22+ from an extracted copy of this directory. Writes JSON to stdout.
'use strict';
const http = require('node:http');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { cases, grade, reference } = require('./grade.cjs');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const path = require('node:path');
const arms = ['plain', 'coach'];
const plans = arms.map(arm => require('./' + arm + '/engine.js'));
const file = name => readFileSync(path.join(__dirname, name));
const results = arms.map((arm, i) => {
  assert.deepEqual(file(arm + '/lineup.js'), file('lineup.js'));
  const passed = grade(plans[i]);
  return {
    arm, sha256: createHash('sha256').update(file(arm + '/engine.js')).digest('hex'),
    passed: passed.filter(Boolean).length, failedIndices: passed.flatMap((ok,j) => ok ? [] : [j]),
    samplesUs: []
  };
});

// Single client and one reused loopback connection. No filesystem work in the hot path.
const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const plan = plans[Number(req.url.slice(1))];
  const result = plan(JSON.parse(body));
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
});
const client = new http.Agent({keepAlive: true, maxSockets: 1});
function post(index, body) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const req = http.request({
      host:'127.0.0.1', port:server.address().port, method:'POST', path:'/' + index,
      agent:client, headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}
    }, res => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => resolve({us:Math.round((performance.now()-start)*1000), raw}));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end(body);
  });
}
async function run() {
  const bodies = cases.map(x => JSON.stringify(x));
  const expected = cases.map(x => reference(x));
  server.listen(0, '127.0.0.1');
  await once(server,'listening');
  for(let round=-2; round<7; round++){
    for(let j=0; j<cases.length; j++){
      for(const i of ((round+j)%2 ? [1,0] : [0,1])){
        const {us,raw} = await post(i,bodies[j]);
        if (!results[i].failedIndices.includes(j)) assert.deepEqual(JSON.parse(raw), expected[j]);
        if (round>=0) results[i].samplesUs.push(us);
      }
    }
  }
  for (const result of results) {
    const sorted = [...result.samplesUs].sort((a,b)=>a-b);
    result.medianUs = (sorted[sorted.length/2-1] + sorted[sorted.length/2])/2;
    result.p95Us = sorted[Math.ceil(sorted.length*.95)-1];
  }
  console.log(JSON.stringify({node:process.version, platform:process.platform, cases:cases.length,
    warmupPasses:2, timedPasses:7, results}));
}
run().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>{client.destroy();server.close()});
