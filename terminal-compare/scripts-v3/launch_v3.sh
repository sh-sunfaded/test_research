#!/bin/bash
# v3 の起動方法。usage: launch_v3.sh <fluorite|kuraokami> <child-args...>
# 子は child_run_v3.sh。窓は起動時の設定で 120x40 に統一 (KWin リサイズなし)。
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
CHILD=${CHILD_SCRIPT:-/home/user/hikaku_terminal/terminal-compare/scripts-v3/child_run_v3.sh}
T=$1; shift
case $T in
  fluorite)  exec "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh $CHILD "$@" ;;
  kuraokami) exec $B/kuraokami/kuraokami -e sh $CHILD "$@" ;;
  *) echo "unknown terminal: $T" >&2; exit 2 ;;
esac
