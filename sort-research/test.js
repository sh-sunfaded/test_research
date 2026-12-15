'use strict';
const S = require('./sorts'), P = require('./patterns');
let ok = true;
const sizes = [0,1,2,3,10,63,64,65,100,1000,5000];
for (const n of sizes) for (const [name, gen] of Object.entries({...P.PATTERNS, ...P.EXTRA})) for (let seed=1; seed<=3; seed++) {
  const base = gen(n, P.mulberry32(seed));
  const ref = base.slice().sort((x,y)=>x-y);
  const variants = {
    ins: a=>S.insertionSort(a,S.newCounter()), merge: a=>S.mergeSort(a,S.newCounter()), mergeSkip: a=>S.mergeSort(a,S.newCounter(),{skipSorted:true}),
    quick: a=>S.quickSort(a,S.newCounter()), quickR: a=>S.quickSort(a,S.newCounter(),{pivot:'random',rng:P.mulberry32(9)}),
    tim: a=>S.timSort(a,S.newCounter()), timL: a=>S.timSort(a,S.newCounter(),{linearInsertion:true}), timG: a=>S.timSort(a,S.newCounter(),{gallop:true}) };
  for (const [vn, f] of Object.entries(variants)) {
    if (vn==='ins' && n>1000) continue;
    const a = base.slice(); f(a);
    if (a.length!==ref.length || a.some((v,i)=>v!==ref[i])) { ok=false; console.log('FAIL', vn, name, n, seed); }
  }
  if (n>=2) { const c=S.newCounter(); const a=base.slice(); S.insertionSort(a,c); const ex=S.insertionComparisonsExact(base); if (c.c!==ex){ok=false;console.log('INSFORMULA',name,n,c.c,ex);} }
}
console.log(ok ? 'ALL OK' : 'FAILURES');
