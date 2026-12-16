'use strict';
const S = require('./sorts'), P = require('./patterns');
let ok = true;
const sizes = [0,1,2,3,10,63,64,65,100,1000,5000];
for (const n of sizes) for (const [name, gen] of Object.entries({...P.PATTERNS, ...P.EXTRA})) for (let seed=1; seed<=3; seed++) {
  const base = gen(n, P.mulberry32(seed));
  const ref = base.slice().sort((x,y)=>x-y);
  const variants = {
    ins: a=>S.insertionSort(a,S.newCounter()), merge: a=>S.mergeSort(a,S.newCounter()), mergeSkip: a=>S.mergeSort(a,S.newCounter(),{skipSorted:true}), mergeHalf: a=>S.mergeSort(a,S.newCounter(),{buffer:'half'}), mergePer: a=>S.mergeSort(a,S.newCounter(),{buffer:'per'}),
    quick: a=>S.quickSort(a,S.newCounter()), quickR: a=>S.quickSort(a,S.newCounter(),{pivot:'random',rng:P.mulberry32(9)}),
    tim: a=>S.timSort(a,S.newCounter()), timL: a=>S.timSort(a,S.newCounter(),{linearInsertion:true}), timG: a=>S.timSort(a,S.newCounter(),{gallop:true}) };
  for (const [vn, f] of Object.entries(variants)) {
    if (vn==='ins' && n>1000) continue;
    const a = base.slice(); f(a);
    if (a.length!==ref.length || a.some((v,i)=>v!==ref[i])) { ok=false; console.log('FAIL', vn, name, n, seed); }
  }
  if (n>=2) { const c=S.newCounter(); const a=base.slice(); S.insertionSort(a,c); const ex=S.insertionComparisonsExact(base); if (c.c!==ex){ok=false;console.log('INSFORMULA',name,n,c.c,ex);} }
}
// 予算つき挿入（v9）: どの予算でも結果が整列済みの同じ並びになること、予算が十分なら比較回数が挿入ソートと同じこと
for (const n of sizes) for (const [name, gen] of Object.entries({...P.PATTERNS, ...P.EXTRA})) for (const [g,h] of [[1,0],[4,64],[1e12,0]]) {
  const base = gen(n, P.mulberry32(7)), ref = base.slice().sort((x,y)=>x-y), a = base.slice(), c = S.newCounter();
  const r = S.guardedInsertionSort(a, c, g, h);
  if (a.some((v,i)=>v!==ref[i])) { ok=false; console.log('GUARD FAIL', name, n, g); }
  if (g === 1e12) { const c2 = S.newCounter(); S.insertionSort(base.slice(), c2); if (c2.c !== c.c || r.aborted) { ok=false; console.log('GUARD CMP', name, n); } }
}
console.log(ok ? 'ALL OK' : 'FAILURES');
