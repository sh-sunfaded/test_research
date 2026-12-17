#!/bin/bash
# v4 の起動方法。usage: launch_v4.sh <fluorite|kuraokami> <120x40|80x24> <size-log> <payload|->
# fluorite は /tmp/term-bench/config/fluorite/alacritty-<size>.toml を読む (bench script が生成)。
# kuraokami は size を無視 (自身の config で 120x40)。子は child_run_v4.sh (期待寸法を EXPECT_* で渡す)。
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
CHILD=/home/user/hikaku_terminal/terminal-compare/scripts-v4/child_run_v4.sh
T=$1; SIZE=$2; shift 2
export EXPECT_COLS=${SIZE%x*} EXPECT_ROWS=${SIZE#*x}
case $T in
  fluorite)  exec "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty-$SIZE.toml -e sh $CHILD "$@" ;;
  kuraokami) EXPECT_COLS=120 EXPECT_ROWS=40 exec $B/kuraokami/kuraokami -e sh $CHILD "$@" ;;
  *) echo "unknown terminal: $T" >&2; exit 2 ;;
esac
