#!/bin/sh
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare; R=$B/results; mkdir -p $R
FL=$(find $B/fluorite/target -name fluorite-out -type f | head -1)
P=$B/scripts/probe_features.py
alacritty -e python3 $P $R/probe-alacritty.json alacritty
timeout 60 kitty --config /tmp/term-bench/config/kitty/kitty.conf python3 $P $R/probe-kitty.json kitty
timeout 60 "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e python3 $P $R/probe-fluorite.json fluorite
timeout 60 $B/kuraokami/kuraokami -e python3 $P $R/probe-kuraokami.json kuraokami
