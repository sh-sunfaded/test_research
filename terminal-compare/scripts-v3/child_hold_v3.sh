#!/bin/sh
# RSS 伸び率用の子: child_run_v3.sh で payload を流した後、終了時刻を MARK に書いて HOLD 秒生存する
# usage: child_hold_v3.sh <size-log> <payload> <mark-file> <hold-seconds>
D=$(dirname "$0")
sh "$D/child_run_v3.sh" "$1" "$2"
date +%s.%N > "$3"
sleep "$4"
