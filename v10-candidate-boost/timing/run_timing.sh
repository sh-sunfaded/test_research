#!/bin/sh
# 実時間計測（他の計算と重ならないよう順番に実行）。C は2回、Node は1回。目標時間 50ms/（ケース×候補）
cd "$(dirname "$0")"
node make_data10.js /tmp/td10.bin 200,1000,5000,20000,100000 1,2,3
gcc -O2 -o /tmp/sorts_c10 sorts_c10.c
/tmp/sorts_c10 /tmp/td10.bin 50 > ../results/time_c_run1.csv
node node_time10.js /tmp/td10.bin 50 > ../results/time_node_run1.csv
/tmp/sorts_c10 /tmp/td10.bin 50 > ../results/time_c_run2.csv
echo done
