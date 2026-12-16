#!/bin/sh
# Phase 0: 4 端末が設定付きで起動し、子コマンドを実行できるかを確認する (マーカーファイルで判定)
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare
FL=$(find $B/fluorite/target -name fluorite-out -type f | head -1)
M=/tmp/term-bench/markers; rm -rf $M; mkdir -p $M
run() { name=$1; shift; rm -f $M/$name; timeout 20 "$@" >/tmp/term-bench/check-$name.out 2>&1; rc=$?; if [ -f $M/$name ]; then s=PASS; else s=FAIL; fi; echo "$name launch_exit=$rc child=$s"; }
run alacritty alacritty -e sh -c "echo ok > $M/alacritty; sleep 1"
run kitty kitty --config /tmp/term-bench/config/kitty/kitty.conf sh -c "echo ok > $M/kitty; sleep 1"
run fluorite "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh -c "echo ok > $M/fluorite; sleep 1"
run kuraokami $B/kuraokami/kuraokami -e sh -c "echo ok > $M/kuraokami; sleep 1"
