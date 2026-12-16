#!/bin/bash
# Phase 3: リソース計測。Phase 2 の完了後に単独で実行すること。
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare; R=$B/results; P=$B/payloads
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
mkdir -p $R/phase3
TICK=$(getconf CLK_TCK)
cmdpat() { case $1 in alacritty) echo "^alacritty";; kitty) echo "^kitty";; fluorite) echo "fluorite-out";; kuraokami) echo "^.*kuraokami( |$)";; esac; }
launch() {
  case $1 in
    alacritty) alacritty -e sh -c "$2" & ;;
    kitty)     kitty --config /tmp/term-bench/config/kitty/kitty.conf sh -c "$2" & ;;
    fluorite)  "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh -c "$2" & ;;
    kuraokami) $B/kuraokami/kuraokami -e sh -c "$2" & ;;
  esac
}
# 端末の GUI プロセス pid を探す (最後に起動したもの)
findpid() { pgrep -n -f "$(cmdpat $1)" ; }

echo "== 3a 起動 --version を 20 回 (p50/p90/max)"
: > $R/phase3/version-times.csv
for t in alacritty kitty fluorite kuraokami; do
  for i in $(seq 1 20); do
    s=$(date +%s.%N)
    case $t in alacritty) alacritty --version >/dev/null 2>&1;; kitty) kitty --version >/dev/null 2>&1;; fluorite) "$FL" --version >/dev/null 2>&1;; kuraokami) $B/kuraokami/kuraokami --version >/dev/null 2>&1;; esac
    e=$(date +%s.%N); echo "$t,$(echo "$e - $s" | bc)" >> $R/phase3/version-times.csv
  done
done

echo "== 3b アイドル CPU (60 秒、1 秒刻み tick 差) と 3c ピーク RSS (16MiB cat 中の VmHWM)"
for t in alacritty kitty fluorite kuraokami; do
  # 3b: 子は sleep 70 (画面は静止)
  launch $t "sleep 70"; sleep 4
  pid=$(findpid $t)
  if [ -z "$pid" ]; then echo "$t: pid not found" ; continue; fi
  echo "t,utime_stime_ticks" > $R/phase3/idle-$t.csv
  prev=$(awk '{print $14+$15}' /proc/$pid/stat 2>/dev/null)
  for s in $(seq 1 60); do
    sleep 1
    cur=$(awk '{print $14+$15}' /proc/$pid/stat 2>/dev/null || echo "")
    [ -z "$cur" ] && break
    echo "$s,$((cur-prev))" >> $R/phase3/idle-$t.csv; prev=$cur
  done
  # 終了させる
  pkill -f "$(cmdpat $t)" 2>/dev/null; sleep 1

  # 3c: ピーク RSS 監視
  launch $t "cat $P/01-ascii-lf.bin; sleep 4"; sleep 2
  pid=$(findpid $t)
  echo "t,vmhwm_kb,vmrss_kb" > $R/phase3/rss-$t.csv
  for s in $(seq 1 30); do
    [ -d /proc/$pid ] || break
    hwm=$(awk '/VmHWM/{print $2}' /proc/$pid/status 2>/dev/null); rss=$(awk '/VmRSS/{print $2}' /proc/$pid/status 2>/dev/null)
    echo "$s,$hwm,$rss" >> $R/phase3/rss-$t.csv; sleep 1
  done
  pkill -f "$(cmdpat $t)" 2>/dev/null; sleep 1
done

echo "== 3d バイナリサイズ"
{ ls -l $(command -v alacritty) ; ls -l $(readlink -f $(command -v kitty)); ls -l $FL; ls -l $B/kuraokami/kuraokami; } > $R/phase3/binary-sizes.txt
cat $R/phase3/binary-sizes.txt
echo PHASE3_DONE
