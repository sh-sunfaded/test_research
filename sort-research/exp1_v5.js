'use strict';
// 実験1: N=5000, 18パターン, v5 のヒット率（シード1〜10）
const P = require('./patterns'), Sel = require('./selector'), M = require('./measure');
const fs = require('fs');
const N = +(process.argv[2] || 5000), SEEDS = (process.argv[3] || '1-10').split('-').map(Number);
const rows = [];
for (let seed = SEEDS[0]; seed <= SEEDS[1]; seed++) {
  for (const name of P.NAMES) {
    const base = P.PATTERNS[name](N, P.mulberry32(seed * 1000003 + N));
    const res = M.runAll(base, { variants: true, seed });
    const b = M.best(res);
    const met = Sel.metrics(Sel.sampleStrided(base, 3, 80));
    const pick = Sel.chooseV5(met);
    const ratio = res[pick].cmp / b.min;
    rows.push({ N, seed, name, res, min: b.min, winners: b.winners, met, pick, hit: b.winners.includes(pick), ratio });
  }
}
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync(`results/exp1_v5_N${N}_s${SEEDS[0]}-${SEEDS[1]}.json`, JSON.stringify(rows));
// 要約
const bySeed = {};
for (const r of rows) { bySeed[r.seed] = (bySeed[r.seed] || 0) + (r.hit ? 1 : 0); }
console.log('hits per seed:', JSON.stringify(bySeed));
const s1 = rows.filter(r => r.seed === SEEDS[0]);
console.log('pattern'.padEnd(14), 'ins'.padStart(9), 'merge'.padStart(7), 'quick'.padStart(7), 'tim'.padStart(7), '|', 'm_skip', 'q_rand', 'tim_bin', 'tim_g', '| best', 'v5', 'hit', 'ratio', '| inv avgRun maxRun desc cross');
for (const r of s1) {
  const f = k => String(r.res[k].cmp).padStart(7);
  console.log(r.name.padEnd(14), String(r.res.insertion.cmp).padStart(9), f('merge'), f('quick'), f('timsort'), '|', f('merge_skip'), f('quick_random'), f('timsort_binary'), f('timsort_gallop'), '|', r.winners.join('/'), r.pick, r.hit ? 'HIT' : 'miss', r.ratio.toFixed(3),
    '|', r.met.invRatio.toFixed(4), r.met.avgRun.toFixed(1), r.met.maxRun, r.met.descRatio.toFixed(2), r.met.crossInvRatio.toFixed(3));
}
