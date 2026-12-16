'use strict';
// 実験0: N=5000, シード1, 19パターンで v8 を再現（判定コストは全ペア／マージ法／共有マージ法の3通り）
const L = require('./lib'), fs = require('fs');
const names = Object.keys(L.P19), out = {};
for (const cm of ['pairs', 'merge', 'shared']) {
  const rows = L.evaluate({ names, seeds: [1], Ns: [5000] }, { costMethod: cm });
  out[cm] = { summary: L.summarize(rows), rows };
}
const r = out.merge.rows;
for (const x of r) console.log(x.name.padEnd(14), x.pick.padEnd(10), x.winners.join('/').padEnd(18), x.hit ? 'hit' : 'MISS', 'chosen', x.chosen, 'best', x.best, 'judge', x.judgeCost);
for (const cm of Object.keys(out)) console.log(cm, JSON.stringify(out[cm].summary));
L.saveCache(); fs.writeFileSync(__dirname + '/results/exp0_repro.json', JSON.stringify(out, null, 1));
