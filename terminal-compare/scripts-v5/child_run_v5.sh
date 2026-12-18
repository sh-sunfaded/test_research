#!/bin/sh
# 端末の -e 内で実行される子スクリプト (v5 プロトコル 1)。v3 の child_run_v3.sh と同一。
# usage: child_run_v5.sh <size-log> <payload|- >
# 1. CSI 18t で実セル数を取り、ログに残す (応答なしは stty size で代用し、src=stty と記録)
# 2. 120x40 になるまで最大 5 秒待つ (v5 では起動時設定のため通常 0 tries。待ち時間は生 wall に含む)
# 3. payload を cat する (payload が - なら何もしない = 起動のみ計測)
LOG=$1; PAYLOAD=$2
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
  case "$line" in *"rows=40 cols=120"*) break ;; esac
  sleep 0.3; i=$((i+1))
done
if [ -z "$line" ]; then
  set -- $(stty size); line="src=stty rows=$1 cols=$2"
fi
printf '%s tries=%s\n' "$line" "$i" > "$LOG"
[ "$PAYLOAD" = "-" ] || cat "$PAYLOAD"
