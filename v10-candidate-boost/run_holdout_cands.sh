#!/bin/sh
# 評価用データ（H1/H2/H3a/H3b）の全候補の比較回数を計算してキャッシュする（4並列）。集計はしない。
cd "$(dirname "$0")"
for set in H1 H2 H3a H3b; do
  for p in 0 1 2 3; do node candlib.js $set $p 4 & done; wait
done
