#!/bin/bash
# v5 Phase 3 (2端末を順次実行): v3 の bench_resources_v3.sh と同一で、出力先のみ results-v5/phase3 に変更。
#  (a) idle: 窓の準備完了後 60 秒の CPU tick 差 (1 秒刻み)
#  (b) load: 16MiB cat 中のピーク (VmHWM) と、cat 終了 (MARK) から 60 秒・300 秒後の RSS 伸び
# 注: Fluorite の RSS には Boehm 初期ヒープ 128MiB (build.sbt) を含む
B=/home/user/term-compare
SD=/home/user/hikaku_terminal/terminal-compare
R=$SD/results-v5/phase3; P=$B/payloads
LAUNCH=$SD/scripts-v5/launch_v5.sh
HOLD=$SD/scripts-v5/child_hold_v5.sh
W=/tmp/term-bench/v5; mkdir -p $R $W
TERMS=(fluorite kuraokami)
cmdpat() { case $1 in fluorite) echo "fluorite-out";; kuraokami) echo "^.*kuraokami( |$)";; esac; }
ticks()  { awk '{print $14+$15}' /proc/$1/stat 2>/dev/null; }
vm()     { awk -v k="$2" '$1==k":"{print $2}' /proc/$1/status 2>/dev/null; }

wait_ready() { for i in $(seq 1 150); do [ -s "$1" ] && break; sleep 0.2; done; sleep 2; }

for t in "${TERMS[@]}"; do
  pat=$(cmdpat $t)
  # ---- (a) idle 60 秒
  rm -f $W/idle-$t.*
  CHILD_SCRIPT=$HOLD $LAUNCH $t $W/idle-$t.size - $W/idle-$t.mark 75 >/dev/null 2>&1 &
  wait_ready $W/idle-$t.size
  pid=$(pgrep -n -f "$pat")
  echo "t,cpu_ticks" > $R/idle-$t.csv
  prev=$(ticks $pid)
  for s in $(seq 1 60); do sleep 1; cur=$(ticks $pid); [ -z "$cur" ] && break; echo "$s,$((cur-prev))" >> $R/idle-$t.csv; prev=$cur; done
  pkill -f "$pat" 2>/dev/null; sleep 2

  # ---- (b) 16MiB 負荷 → RSS 伸び
  rm -f $W/load-$t.*
  CHILD_SCRIPT=$HOLD $LAUNCH $t $W/load-$t.size $P/01-ascii-lf.bin $W/load-$t.mark 330 >/dev/null 2>&1 &
  for i in $(seq 1 100); do pgrep -f "$pat" >/dev/null && break; sleep 0.1; done
  pid=$(pgrep -n -f "$pat")
  echo "t_sec_from_start,phase,vmhwm_kb,vmrss_kb" > $R/rss-$t.csv
  start=$(date +%s.%N); mark_t=""
  while true; do
    [ -d /proc/$pid ] || break
    now=$(date +%s.%N)
    if [ -z "$mark_t" ] && [ -s $W/load-$t.mark ]; then mark_t=$(cat $W/load-$t.mark); fi
    phase=pre
    if [ -n "$mark_t" ]; then
      rel=$(echo "$now - $mark_t" | bc); phase=post
      (( $(echo "$rel > 305" | bc) )) && break
    fi
    echo "$(echo "$now - $start" | bc),$phase,$(vm $pid VmHWM),$(vm $pid VmRSS)" >> $R/rss-$t.csv
    sleep 1
  done
  pkill -f "$pat" 2>/dev/null; sleep 2
  echo "$t done"
done
echo PHASE3V5_DONE > $R/DONE
