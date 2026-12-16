#!/bin/bash
# v2 の起動方法 (プロトコル 1.1)。usage: launch_v2.sh <terminal> <child-args...>
# 子は child_run.sh。窓寸法は各端末の起動オプション / KWin スクリプトで 120x40 にそろえる。
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
CHILD=${CHILD_SCRIPT:-/home/user/hikaku_terminal/terminal-compare/scripts-v2/child_run.sh}
T=$1; shift
case $T in
  alacritty) exec alacritty -o window.dimensions.columns=120 -o window.dimensions.lines=40 -e sh $CHILD "$@" ;;
  kitty)     exec kitty --override initial_window_width=120c --override initial_window_height=40c sh $CHILD "$@" ;;
  fluorite)  exec "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh $CHILD "$@" ;;
  kuraokami) exec $B/kuraokami/kuraokami -e sh $CHILD "$@" ;;
esac
