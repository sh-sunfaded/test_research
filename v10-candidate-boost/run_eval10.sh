#!/bin/sh
# v10 凍結後の評価（設計データも同じ評価器で再計算）。4並列
cd "$(dirname "$0")"
for set in design19 designA H1 H2 H3a H3b; do
  for p in 0 1 2 3; do node eval10.js $set $p 4 & done; wait
done
