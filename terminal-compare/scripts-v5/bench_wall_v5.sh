#!/bin/bash
# v5 Phase 2: 生 wall (起動込み)。2端末 (fluorite, kuraokami) x 各20ラウンド、順序はラウンドごとに回転。
# 単一書き込み: 各計測行を tmp-rows/ の個別ファイルに書き、最後に 1 プロセスで cat して連結する。
# v3 の scripts-v3/bench_wall_v3.sh と同一で、出力先のみ results-v5 に変更。
B=/home/user/term-compare
SD=/home/user/hikaku_terminal/terminal-compare
R=$SD/results-v5; P=$B/payloads
LAUNCH=$SD/scripts-v5/launch_v5.sh
mkdir -p $R/sizelogs $R/tmp-rows
rm -f $R/tmp-rows/*
OUT=$R/phase2-raw-v5.csv
TERMS=(fluorite kuraokami)

{
  echo "date=$(date -Iseconds)"
  echo "governor=$(cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_governor 2>/dev/null)"
  echo "fluorite_commit=$(git -C $B/fluorite rev-parse HEAD 2>/dev/null)"
  echo "kuraokami_commit=$(git -C $B/kuraokami rev-parse HEAD 2>/dev/null)"
  echo "kuraokami_sha256=$(sha256sum $B/kuraokami/kuraokami 2>/dev/null | cut -d' ' -f1)"
  echo "fluorite_sha256=$(sha256sum $B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out 2>/dev/null | cut -d' ' -f1)"
  echo "payload_md5:"; md5sum $P/*.bin 2>/dev/null
} > $R/meta-v5.txt

run_one() {  # $1=payload-name $2=round $3=pos $4=terminal $5=kind(payload|startup) $6=payload-file|-
  local name=$1 rd=$2 pos=$3 t=$4 kind=$5 pf=$6
  local log=$R/sizelogs/${name}-r${rd}-p${pos}-${t}.txt
  rm -f "$log"
  local s e rc w src cols rows tries
  s=$(date +%s.%N)
  timeout 300 $LAUNCH $t "$log" "$pf" >/dev/null 2>&1; rc=$?
  e=$(date +%s.%N)
  w=$(echo "$e - $s" | bc)
  if [ -f "$log" ]; then
    src=$(sed -n 's/.*src=\([a-z0-9]*\).*/\1/p' "$log")
    rows=$(sed -n 's/.*rows=\([0-9]*\).*/\1/p' "$log")
    cols=$(sed -n 's/.*cols=\([0-9]*\).*/\1/p' "$log")
    tries=$(sed -n 's/.*tries=\([0-9]*\).*/\1/p' "$log")
  else src=none; rows=""; cols=""; tries=""; fi
  printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' \
    "$name" "$rd" "$pos" "$t" "$kind" "$w" "$rc" "$cols" "$rows" "$src" "$tries" \
    > "$R/tmp-rows/$(printf '%03d-%d-%s-%s' "$rd" "$pos" "$name" "$t").row"
}

for rd in $(seq 1 20); do
  for pos in 0 1; do
    t=${TERMS[$(( (pos + rd - 1) % 2 ))]}
    run_one startup "$rd" "$pos" "$t" startup -
  done
done

for pl in 01-ascii-lf 02-sgr-jp 03-fullscreen-scroll 04-sgr-dense-sync; do
  for rd in $(seq 1 20); do
    for pos in 0 1; do
      t=${TERMS[$(( (pos + rd - 1) % 2 ))]}
      run_one "$pl" "$rd" "$pos" "$t" payload "$P/$pl.bin"
    done
  done
done

{ echo "payload,round,position,terminal,kind,wall_s,rc,window_cols,window_rows,size_src,size_tries"
  cat $(ls $R/tmp-rows/*.row | sort)
  echo DONE
} > $OUT
echo WALLV5_DONE >> $OUT
