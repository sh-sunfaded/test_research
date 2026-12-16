#!/bin/sh
# v11 の実時間計測（他の計算と重ならないよう順番に実行）。C は2回、Node は2回。目標時間 50ms/（ケース×候補）。v10 と同じ入力（P19 + 群A、N=200〜100000、シード1〜3）。
# 配列データは /tmp に作る（リポジトリには置かない）。このスクリプトが書くのは ../results/time_*.csv だけ。
cd "$(dirname "$0")"
node make_plain11.js
node make_data10.js /tmp/td11.bin 200,1000,5000,20000,100000 1,2,3
gcc -O2 -o /tmp/sorts_c11 sorts_c11.c -lm
/tmp/sorts_c11 /tmp/td11.bin 50 > ../results/time_c_run1.csv
node node_time11.js /tmp/td11.bin 50 > ../results/time_node_run1.csv
/tmp/sorts_c11 /tmp/td11.bin 50 > ../results/time_c_run2.csv
node node_time11.js /tmp/td11.bin 50 > ../results/time_node_run2.csv
echo done
