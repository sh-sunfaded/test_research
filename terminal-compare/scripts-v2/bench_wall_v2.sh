#!/bin/bash
# v2 Phase 2: 生 wall (起動込み)。各 (端末, ペイロード) を 20 回 = 20 ラウンド (4 回転 x 5 周)。
# 端末順序はラウンドごとに回転。起動のみ (-e true) も同じ回転で 20 回。
# 出力: results-v2/phase2-raw-v2.csv (window_cols / window_rows 列を含む)
B=/home/user/term-compare
SD=/home/user/hikaku_terminal/terminal-compare
R=$SD/results-v2; P=$B/payloads
LAUNCH=$SD/scripts-v2/launch_v2.sh
mkdir -p $R/sizelogs
OUT=$R/phase2-raw-v2.csv
echo "payload,round,position,terminal,kind,wall_s,rc,window_cols,window_rows,size_src,size_tries" > $OUT
TERMS=(alacritty kitty fluorite kuraokami)

run_one() {  # $1=payload-name $2=round $3=pos $4=terminal $5=kind(payload|startup) $6=payload-file|-
  local name=$1 rd=$2 pos=$3 t=$4 kind=$5 pf=$6
  local log=$R/sizelogs/${name}-r${rd}-p${pos}-${t}.txt
  rm -f "$log"
  local s e rc
  s=$(date +%s.%N)
  timeout 300 $LAUNCH $t "$log" "$pf" >/dev/null 2>&1; rc=$?
  e=$(date +%s.%N)
  local w src cols rows tries
  w=$(echo "$e - $s" | bc)
  if [ -f "$log" ]; then
    src=$(sed -n 's/.*src=\([a-z0-9]*\).*/\1/p' "$log")
    rows=$(sed -n 's/.*rows=\([0-9]*\).*/\1/p' "$log")
    cols=$(sed -n 's/.*cols=\([0-9]*\).*/\1/p' "$log")
    tries=$(sed -n 's/.*tries=\([0-9]*\).*/\1/p' "$log")
  else src=none; rows=""; cols=""; tries=""; fi
  echo "$name,$rd,$pos,$t,$kind,$w,$rc,$cols,$rows,$src,$tries" >> $OUT
}

for rd in $(seq 1 20); do
  for pos in 0 1 2 3; do
    t=${TERMS[$(( (pos + rd - 1) % 4 ))]}
    run_one startup "$rd" "$pos" "$t" startup -
  done
done

for pl in 01-ascii-lf 02-sgr-jp 03-fullscreen-scroll 04-sgr-dense-sync; do
  for rd in $(seq 1 20); do
    for pos in 0 1 2 3; do
      t=${TERMS[$(( (pos + rd - 1) % 4 ))]}
      run_one "$pl" "$rd" "$pos" "$t" payload "$P/$pl.bin"
    done
  done
done
echo DONE >> $OUT
