#!/bin/bash
# IME 手動検証用: 4 端末を同じ寸法 (120x40) のシェルで開く。usage: ime_open.sh <terminal>
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
case $1 in
  alacritty) alacritty -o window.dimensions.columns=120 -o window.dimensions.lines=40 & ;;
  kitty)     kitty --override initial_window_width=120c --override initial_window_height=40c & ;;
  fluorite)  "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml & ;;
  kuraokami) $B/kuraokami/kuraokami & ;;
esac
