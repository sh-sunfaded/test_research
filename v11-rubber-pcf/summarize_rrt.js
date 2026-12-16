'use strict';
// summarize_rrt.js — 仕様 A の集計 → results/rrt_summary.json
const fs = require('fs'), path = require('path'), E = require('./eval11'), R = require('./rrt'), P = require('./patterns');
const groups = { design: ['design19', 'designA'], H1: ['H1'], H2: ['H2'], H3a: ['H3a'], H3b: ['H3b'] };
const out = {};
for (const [g, sets] of Object.entries(groups)) {
  const base = E.loadRows(sets), tr = E.loadRows(sets, 'rrt'), key = r => `${r.name}|${r.N}|${r.seed}`, m = new Map(tr.map(r => [key(r), r]));
  const n = base.length, s = f => base.reduce((p, r) => p + f(r), 0);
  const hit = f => base.filter(f).length / n;
  // (A-lit) コストに単調変換（ケースごと、[0, 2·max] を [0,1] に正規化してから g）。v10_1 と v11 の選択はそのまま
  const rng = P.mulberry32(777 + n); let lit10 = 0, lit11 = 0;
  for (const r of base) { const M = 2 * Math.max(r.O4, r.v10_1, r.v11, r.T, r.pcf), f = R.makeTransform(rng, 0.2), F = x => f(x / M); if (F(r.v10_1) <= F(r.O4)) lit10++; if (F(r.v11) <= F(r.O4)) lit11++; }
  const o = { cases: n, before: { v10_1: { hitO4: hit(r => r.v10_1 <= r.O4), vsO4J: s(r => r.v10_1 + r.v10_1j) / s(r => r.O4) }, v11: { hitO4: hit(r => r.v11 <= r.O4), vsO4J: s(r => r.v11 + r.v11j) / s(r => r.O4) } },
    literal: { v10_1: { hitO4: lit10 / n }, v11: { hitO4: lit11 / n } }, key: {} };
  for (const st of Object.keys(R.STRENGTHS)) {
    let chk = 0, chkBad = 0;
    for (const r of base) { const t = m.get(key(r))[st]; if (t.Tt !== undefined) { chk++; if (t.Tt !== r.T) chkBad++; } }
    const T = r => m.get(key(r))[st];
    o.key[st] = {
      v10_1: { hitO4: hit(r => T(r).v10_1t <= r.O4), vsO4J: s(r => T(r).v10_1t + T(r).v10_1jt) / s(r => r.O4), pickChanged: hit(r => T(r).v10_1pickT !== r.v10_1pick), costChanged: hit(r => T(r).v10_1t !== r.v10_1) },
      v11: { hitO4: hit(r => T(r).v11t <= r.O4), vsO4J: s(r => T(r).v11t + T(r).v11jt) / s(r => r.O4), pickChanged: hit(r => T(r).v11pickT !== r.v11pick),
        pcfBefore: base.filter(r => r.v11pick === 'pcf').length, pcfAfter: base.filter(r => T(r).v11pickT === 'pcf').length },
      pcfAlone: { vsO4Before: s(r => r.pcf) / s(r => r.O4), vsO4After: s(r => T(r).pcfT) / s(r => r.O4) },
      invarianceCheck: { checkedCases: chk, TstarChanged: chkBad },
    };
    for (const k of ['v10_1', 'v11']) o.key[st][k].hitO4DropPts = 100 * (o.before[k].hitO4 - o.key[st][k].hitO4);
  }
  out[g] = o;
}
fs.writeFileSync(path.join(__dirname, 'results', 'rrt_summary.json'), JSON.stringify(out, null, 1));
for (const [g, o] of Object.entries(out)) {
  console.log('==', g, 'before v10_1 hit', o.before.v10_1.hitO4.toFixed(4), 'v11 hit', o.before.v11.hitO4.toFixed(4), '| literal', o.literal.v10_1.hitO4.toFixed(4), o.literal.v11.hitO4.toFixed(4));
  for (const [st, k] of Object.entries(o.key)) console.log(' ', st.padEnd(7), 'v10_1 hit', k.v10_1.hitO4.toFixed(4), 'drop', k.v10_1.hitO4DropPts.toFixed(2), 'pickChg', k.v10_1.pickChanged.toFixed(4), 'costChg', k.v10_1.costChanged.toFixed(4), '| v11 hit', k.v11.hitO4.toFixed(4), 'drop', k.v11.hitO4DropPts.toFixed(2), 'vsO4J', o.before.v11.vsO4J.toFixed(4), '->', k.v11.vsO4J.toFixed(4), 'pickChg', k.v11.pickChanged.toFixed(4), 'pcf', k.v11.pcfBefore, '->', k.v11.pcfAfter, '| PCF alone', k.pcfAlone.vsO4Before.toFixed(3), '->', k.pcfAlone.vsO4After.toFixed(3), '| T* chk', k.invarianceCheck.checkedCases, k.invarianceCheck.TstarChanged);
}
