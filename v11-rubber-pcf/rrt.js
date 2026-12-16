'use strict';
// rrt.js — 仕様 A: Rubber Ruler Test（Tanaka, Tanaka & Hatanaka 2026）を v10_1（と v11）の選択器に当てる。
// 2つの版を行う。
//  (A-lit) 仕様書 2.1 の字義どおり: 候補ごとの比較回数（コスト）に、ケースごとの乱数で作った狭義単調増加関数 f をかける。
//          hitO4 の判定 cost(選択) <= O4 は f(cost(選択)) <= f(O4) と同値で、選択器の入力（配列）は変わらないので、低下は0になるはず。実際に計算して確かめる。
//  (A-key) 論文の手順に沿った版: 入力配列のキーを [0,1] に最小・最大で正規化し、ランダムな狭義単調増加の区分線形スプライン g をかけてから、
//          選択器を走らせ直す。比較ソートのコスト（O4, T*, 挿入）は変わらない（同順位も保たれる）が、値を使う PCF のコストと、
//          値を使う指標（v11 の dup, vmax8）は変わりうる。v10_1 の指標はすべて比較で決まるので、選択も変わらないはず。
// 変換 g: x 方向に等間隔の K=8 個の区間、y の増分は Dirichlet(α)（+ 下限 1e-3 で狭義単調を保証）。α が小さいほど強く歪む。
// 使い方: node rrt.js <set> <part> → results/rrt_<set>_<part>.json
const fs = require('fs'), path = require('path'), CL = require('./candlib'), B = require('./boost'), P = require('./patterns');
const V10_1 = require('./v10_1'), V11 = require('./v11'), PC = require('./pcf');
const STRENGTHS = { mild: 5, medium: 1, strong: 0.2 }, K = 8;
function gamma(rng, a) { // Marsaglia–Tsang（a < 1 は a+1 から引いて U^(1/a) をかける）
  if (a < 1) return gamma(rng, a + 1) * Math.pow(rng(), 1 / a);
  const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { const u1 = rng(), u2 = rng(); x = Math.sqrt(-2 * Math.log(u1 || 1e-300)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = rng(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}
function makeTransform(rng, alpha) {
  const inc = Array.from({ length: K }, () => gamma(rng, alpha) + 1e-3), tot = inc.reduce((s, x) => s + x, 0), ys = [0];
  for (const x of inc) ys.push(ys[ys.length - 1] + x / tot);
  return u => { let i = Math.floor(u * K); if (i >= K) i = K - 1; const t = u * K - i; return ys[i] + t * (ys[i + 1] - ys[i]); };
}
function transformKeys(a, rng, alpha) {
  let mn = Infinity, mx = -Infinity; for (const x of a) { if (x < mn) mn = x; if (x > mx) mx = x; }
  if (!(mn < mx)) return a.slice();
  const g = makeTransform(rng, alpha); return a.map(x => g((x - mn) / (mx - mn)));
}
const sameOrder = (a, b) => { for (let i = 1; i < a.length; i++) if (Math.sign(a[i] - a[i - 1]) !== Math.sign(b[i] - b[i - 1])) return false; return true; };
function runCase(r, alpha, tseed, checkCands) {
  const base = CL.makeArray(r.name, r.N, r.seed), rng = P.mulberry32(tseed), t = transformKeys(base, rng, alpha);
  if (!sameOrder(base, t)) throw new Error('transform broke order ' + r.name);
  const a1 = t.slice(), c1 = B.newCounter(); const p10 = V10_1.v10_1Sort(a1, c1, 4241 + r.seed);
  const a2 = t.slice(), c2 = B.newCounter(); c2.ops = 0; const p11 = V11.v11Sort(a2, c2, 4241 + r.seed);
  const a3 = t.slice(), c3 = B.newCounter(); c3.ops = 0; PC.pcfSort(a3, c3);
  const o = { name: r.name, N: r.N, seed: r.seed, v10_1t: c1.c - (c1.judge || 0), v10_1jt: c1.judge || 0, v10_1pickT: p10,
    v11t: c2.c + c2.ops - (c2.judge || 0), v11jt: c2.judge || 0, v11pickT: p11, pcfT: c3.c + c3.ops };
  if (checkCands) { const c = B.newCounter(), x = t.slice(); B.CANDS.tim_ada_gal_trim(x, c); o.Tt = c.c; const cq = B.newCounter(), y = t.slice(); B.CANDS.quick(y, cq); o.quickT = cq.c; }
  return o;
}
module.exports = { makeTransform, transformKeys, runCase, STRENGTHS };
if (require.main === module) {
  const [set, part] = [process.argv[2], +(process.argv[3] || 0)], t0 = Date.now();
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'results', `eval11_${set}_${part}.json`)));
  const out = rows.map((r, i) => {
    const o = { name: r.name, N: r.N, seed: r.seed };
    for (const [nm, al] of Object.entries(STRENGTHS)) {
      const tseed = 900001 * (Object.keys(STRENGTHS).indexOf(nm) + 1) + r.N * 31 + r.seed * 7 + (r.name.length * 131);
      o[nm] = runCase(r, al, tseed, i % 10 === 0); // 10 ケースに1つは T* とクイックも変換後に数え直し、不変性を確かめる
    }
    return o;
  });
  fs.writeFileSync(path.join(__dirname, 'results', `rrt_${set}_${part}.json`), JSON.stringify(out));
  console.log(set, part, out.length, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
