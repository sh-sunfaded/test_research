'use strict';
// 実験6（設計側）: 追加パターン群A を v8 で評価（N=1000/5000/20000、シード1〜10）。
// 群B と旧EXTRA はホールドアウトなので、ここでは評価しない（exp8_holdout.js で一度だけ）。
const L = require('./lib'), fs = require('fs');
const names = Object.keys(L.SETS.A), seeds = L.range(1, 10), out = {};
for (const N of [1000, 5000, 20000]) {
  const rows = L.evaluate({ names, seeds, Ns: [N] }, { costMethod: 'shared', lazyWinv: true });
  const s = L.summarize(rows);
  const per = {};
  for (const nm of names) { const r = rows.filter(x => x.name === nm); per[nm] = { hits: r.filter(x => x.hit).length, picks: [...new Set(r.map(x => x.pick))], winners: [...new Set(r.map(x => x.winners.join('/')))], loss: r.reduce((p, x) => p + x.chosen / x.best, 0) / r.length }; }
  out[N] = { summary: s, perName: per };
  console.log(`N=${N} hit ${(s.hitRate*100).toFixed(1)}% chosen ${s.ratioChosen.toFixed(3)} +J ${s.ratioWithJudge.toFixed(3)} merge ${s.ratioMerge.toFixed(3)} tim ${s.ratioTim.toFixed(3)}`);
  for (const [k, v] of Object.entries(per)) console.log('  ', k.padEnd(14), `${v.hits}/10`, 'pick', v.picks.join(','), 'best', v.winners.join(','), 'loss', v.loss.toFixed(3));
}
L.saveCache();
fs.writeFileSync(__dirname + '/results/exp6_groupA.json', JSON.stringify(out));
