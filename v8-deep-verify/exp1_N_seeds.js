'use strict';
// 実験1・2: N を変え、シード1〜30で v8 のヒット率とコスト比（判定込み）を測る。
// 判定コストは costMethod='merge'（judge-cost-optimization の方式）と 'pairs'（元の全ペア）の両方。
const L = require('./lib'), fs = require('fs');
const names = Object.keys(L.P19), seeds = L.range(1, 30);
const Ns = (process.argv[2] || '200,500,1000,2000,5000,20000,100000').split(',').map(Number);
const out = { byN: {}, rows: {} };
for (const N of Ns) {
  const t0 = Date.now();
  const rows = L.evaluate({ names, seeds, Ns: [N] }, { costMethod: 'merge' });
  const rowsPairs = L.evaluate({ names, seeds, Ns: [N] }, { costMethod: 'pairs' });
  const s = L.summarize(rows), sp = L.summarize(rowsPairs);
  // シードごとのヒット数（19中）
  const perSeed = seeds.map(sd => rows.filter(r => r.seed === sd && r.hit).length);
  const mean = perSeed.reduce((p, c) => p + c, 0) / perSeed.length;
  const sd = Math.sqrt(perSeed.reduce((p, c) => p + (c - mean) ** 2, 0) / (perSeed.length - 1));
  // パターンごとのヒット率と、外れたときの選択・最良
  const perName = {};
  for (const nm of names) {
    const r = rows.filter(x => x.name === nm), h = r.filter(x => x.hit).length;
    const miss = r.filter(x => !x.hit);
    perName[nm] = { hits: h, n: r.length, missPicks: [...new Set(miss.map(x => x.pick + '->' + x.winners.join('/')))], missLoss: miss.length ? miss.reduce((p, x) => p + x.chosen / x.best, 0) / miss.length : null, hitSeeds: r.filter(x => x.hit).map(x => x.seed) };
  }
  out.byN[N] = { merge: s, pairs: { ratioWithJudge: sp.ratioWithJudge, judgePerCase: sp.judgePerCase }, perSeedHits: perSeed, meanHits: mean, sdHits: sd, perName };
  out.rows[N] = rows.map(r => [r.seed, r.name, r.pick, r.winners.join('/'), r.chosen, r.best, r.merge, r.timsort, r.judgeCost]);
  console.log(`N=${N} (${((Date.now() - t0) / 1000).toFixed(1)}s) hit ${(s.hitRate * 100).toFixed(1)}% mean ${mean.toFixed(2)}/19 sd ${sd.toFixed(2)} | chosen/best ${s.ratioChosen.toFixed(3)} +judge(merge) ${s.ratioWithJudge.toFixed(3)} +judge(pairs) ${sp.ratioWithJudge.toFixed(3)} | always merge ${s.ratioMerge.toFixed(3)} always tim ${s.ratioTim.toFixed(3)} | judge/case ${s.judgePerCase.toFixed(0)} best/case ${s.sortPerCaseBest.toFixed(0)}`);
  console.log('   misses:', Object.entries(perName).filter(([, v]) => v.hits < v.n).map(([k, v]) => `${k} ${v.n - v.hits}/30 [${v.missPicks.join(',')}] loss×${v.missLoss.toFixed(3)}`).join(' | '));
  L.saveCache();
}
fs.writeFileSync(__dirname + `/results/exp1_N_seeds_${Ns.join('-')}.json`, JSON.stringify(out));
