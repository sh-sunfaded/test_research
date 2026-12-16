'use strict';
// crossfam_sel.js — 仕様 B の cross-family 評価（その2: 選択器の閾値の持ち回し）。凍結・ホールドアウト評価の「後」に行う事後分析。
// 全ケース（設計用 + H1/H2/H3a/H3b）を、パターンの族（P19, A, B, OLDX, C）で分ける。
// 族 X のケースだけで v11 と同じ形の規則の閾値（design11.js と同じグリッド）を選び、それを全族に当てたときの vsO4J を表にする。
// 対角（X で選んで X で測る）は学習データでの成績なので楽観的。非対角が「族が変わったとき」の成績。
// 使い方: node crossfam_sel.js → results/crossfam_sel.json
const fs = require('fs'), path = require('path'), L = require('./lib'), C = require('./patternsC'), CL = require('./candlib'), E = require('./eval11'), F = require('./v11feat'), D = require('./design11');
const famOf = {}; for (const [f, s] of [['P19', L.SETS.P19], ['A', L.SETS.A], ['B', L.SETS.B], ['OLDX', L.SETS.OLDX], ['C', C.GROUP_C]]) for (const k of Object.keys(s)) famOf[k] = f;
const cacheF = path.join(__dirname, 'results', 'v11feat_all.json');
let rows;
if (fs.existsSync(cacheF)) rows = JSON.parse(fs.readFileSync(cacheF));
else {
  rows = E.loadRows(['design19', 'designA', 'H1', 'H2', 'H3a', 'H3b']).map(r => ({ fam: famOf[r.name], name: r.name, N: r.N, seed: r.seed, O4: r.O4, T: r.T, pcf: r.pcf, v10_1: r.v10_1, v10_1j: r.v10_1j, ...F.featOf(CL.makeArray(r.name, r.N, r.seed), 4241 + r.seed) }));
  fs.writeFileSync(cacheF, JSON.stringify(rows));
}
const fams = ['P19', 'A', 'B', 'OLDX', 'C'], by = {}; for (const f of fams) by[f] = rows.filter(r => r.fam === f);
const grid = []; for (const invHi of [0.7, 0.8, 0.9]) for (const turn of [0.3, 0.4, 0.5, 9]) for (const dup of [0.2, 0.3, 0.5, 9]) grid.push({ N0: 2000, invHi, turn, dup, vmax: 0.9 });
const out = { note: '事後分析（ホールドアウト評価の後）', chosen: {}, vsO4J: {}, v10_1: {}, v11frozen: {} };
const frozen = { N0: 2000, invHi: 0.8, turn: 0.4, dup: 0.3, vmax: 0.9 };
for (const Y of fams) { const s = f => by[Y].reduce((p, r) => p + f(r), 0); out.v10_1[Y] = s(r => r.v10_1 + r.v10_1j) / s(r => r.O4); out.v11frozen[Y] = D.ev(frozen, by[Y]).vsO4J; }
for (const X of fams) {
  let best = null; for (const p of grid) { const e = D.ev(p, by[X]); if (!best || e.vsO4J < best.e.vsO4J) best = { p, e }; }
  out.chosen[X] = best.p; out.vsO4J[X] = Object.fromEntries(fams.map(Y => [Y, D.ev(best.p, by[Y]).vsO4J]));
}
fs.writeFileSync(path.join(__dirname, 'results', 'crossfam_sel.json'), JSON.stringify(out, null, 1));
console.log('cases', Object.fromEntries(fams.map(f => [f, by[f].length])));
console.log('train\\test', fams.join('   '));
for (const X of fams) console.log(X.padEnd(5), JSON.stringify(out.chosen[X]), fams.map(Y => out.vsO4J[X][Y].toFixed(4)).join(' '));
console.log('v10_1 ', fams.map(Y => out.v10_1[Y].toFixed(4)).join(' '));
console.log('v11凍結', fams.map(Y => out.v11frozen[Y].toFixed(4)).join(' '));
