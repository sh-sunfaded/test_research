#!/bin/sh
# v4 用の子: child_run_v3.sh と同じだが、期待寸法を環境変数 EXPECT_ROWS / EXPECT_COLS で指定できる。
# 期待寸法の応答が来た時点で即抜ける (80x24 で 5 秒待たされる v3 の挙動による汚染を防ぐ)。
# usage: child_run_v4.sh <size-log> <payload|- >
LOG=$1; PAYLOAD=$2
ER=${EXPECT_ROWS:-40}; EC=${EXPECT_COLS:-120}
get_win_size() {
  local _head rows cols old
  old=$(stty -g)
  stty -echo -icanon min 0
  printf '\033[18t' > /dev/tty
  IFS=';' read -r -t 1 -d 't' _head rows cols < /dev/tty
  stty "$old"
  case "$rows" in ''|*[!0-9]*) return 1 ;; esac
  printf 'src=csi18t rows=%s cols=%s' "$rows" "$cols"
}
i=0; line=""
while [ $i -lt 17 ]; do
  line=$(get_win_size 2>/dev/null) || line=""
  case "$line" in *"rows=$ER cols=$EC"*) break ;; esac
  sleep 0.3; i=$((i+1))
done
if [ -z "$line" ]; then
  set -- $(stty size); line="src=stty rows=$1 cols=$2"
fi
printf '%s tries=%s\n' "$line" "$i" > "$LOG"
[ "$PAYLOAD" = "-" ] || cat "$PAYLOAD"
