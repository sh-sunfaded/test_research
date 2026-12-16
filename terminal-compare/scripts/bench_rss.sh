#!/bin/bash
# Phase 3c 再計測: 16MiB cat 中・直後の VmHWM / VmRSS を 1 秒刻みで取る (子は cat の後 12 秒生存)
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare; R=$B/results/phase3; P=$B/payloads
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
cmdpat() { case $1 in alacritty) echo "^alacritty";; kitty) echo "^kitty";; fluorite) echo "fluorite-out";; kuraokami) echo "^.*kuraokami( |$)";; esac; }
launch() {
  case $1 in
    alacritty) alacritty -e sh -c "$2" & ;;
    kitty)     kitty --config /tmp/term-bench/config/kitty/kitty.conf sh -c "$2" & ;;
    fluorite)  "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh -c "$2" & ;;
    kuraokami) $B/kuraokami/kuraokami -e sh -c "$2" & ;;
  esac
}
for t in alacritty kitty fluorite kuraokami; do
  launch $t "cat $P/01-ascii-lf.bin; sleep 12"; sleep 2
  pid=$(pgrep -n -f "$(cmdpat $t)")
  echo "t,vmhwm_kb,vmrss_kb" > $R/rss-$t.csv
  for s in $(seq 1 30); do
    [ -d /proc/$pid ] || break
    hwm=$(awk '/VmHWM/{print $2}' /proc/$pid/status); rss=$(awk '/VmRSS/{print $2}' /proc/$pid/status)
    echo "$s,$hwm,$rss" >> $R/rss-$t.csv; sleep 1
  done
  pkill -f "$(cmdpat $t)" 2>/dev/null; sleep 1
done
echo RSS_DONE
