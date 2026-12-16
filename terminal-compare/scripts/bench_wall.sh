#!/bin/bash
# Phase 2: 端末を -e sh -c 'cat <payload>' で起動し、起動からプロセス終了までの wall time を外側から計る。
# 5 回 / 端末 / ペイロード。端末の順序はラウンドごとにローテーションする。
# 起動成分分離用に -e true の wall time も同じ方法で別に計る (Phase 2 の「起動」行)。
export XDG_CONFIG_HOME=/tmp/term-bench/config
B=/home/user/term-compare; R=$B/results; P=$B/payloads
FL=$(find $B/fluorite/target -name fluorite-out -type f | head -1)
OUT=$R/phase2-raw.csv; echo "payload,round,terminal,kind,wall_s,rc" > $OUT
TERMS=(alacritty kitty fluorite kuraokami)

launch() {  # $1=terminal $2=child command string
  case $1 in
    alacritty) timeout 300 alacritty -e sh -c "$2" ;;
    kitty)     timeout 300 kitty --config /tmp/term-bench/config/kitty/kitty.conf sh -c "$2" ;;
    fluorite)  timeout 300 "$FL" --config-file /tmp/term-bench/config/fluorite/alacritty.toml -e sh -c "$2" ;;
    kuraokami) timeout 300 $B/kuraokami/kuraokami -e sh -c "$2" ;;
  esac
}

timed() {  # 戻り値: 秒, rc は別に出力
  local s e rc
  s=$(date +%s.%N); launch "$1" "$2" >/dev/null 2>&1; rc=$?; e=$(date +%s.%N)
  echo "$(echo "$e - $s" | bc) $rc"
}

# 起動成分 (-e true) : 5 回
for t in "${TERMS[@]}"; do
  for r in 1 2 3 4 5; do
    read w rc < <(timed $t "true"); echo "startup,$r,$t,startup,$w,$rc" >> $OUT
  done
done

# 本計測
for pl in 01-ascii-lf 02-sgr-jp 03-fullscreen-scroll 04-sgr-dense-sync; do
  for r in 1 2 3 4 5; do
    for i in 0 1 2 3; do
      t=${TERMS[$(( (i + r - 1) % 4 ))]}   # ラウンドごとに先頭をずらす (交互ローテーション)
      read w rc < <(timed $t "cat $P/$pl.bin"); echo "$pl,$r,$t,payload,$w,$rc" >> $OUT
    done
  done
done
echo DONE >> $OUT
