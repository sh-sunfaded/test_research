#!/bin/bash
# v4: 起動ボトルネック識別。単一書き込み (tmp rows → 最後に cat)。
B=/home/user/term-compare
SD=/home/user/hikaku_terminal/terminal-compare
R=$SD/results-v4
LAUNCH=$SD/scripts-v4/launch_v4.sh
CHILD_V4=$SD/scripts-v4/child_run_v4.sh
FL=$B/fluorite/target/out/native0.5/scala-3.9.0/fluorite/fluorite-out
mkdir -p $R/tmp-rows $R/strace $R/sizelogs; rm -f $R/tmp-rows/*
OUT=$R/startup-raw-v4.csv

{
  echo "date=$(date -Iseconds)"
  echo "governor=$(cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_governor 2>/dev/null)"
  echo "fluorite_commit=$(git -C $B/fluorite rev-parse HEAD 2>/dev/null)"
  echo "fluorite_sha256=$(sha256sum $FL 2>/dev/null | cut -d' ' -f1)"
  echo "kuraokami_commit=$(git -C $B/kuraokami rev-parse HEAD 2>/dev/null)"
  echo "fc_cache_files=$(ls ~/.cache/fontconfig 2>/dev/null | wc -l)"
} > $R/meta-v4.txt

# size別 config を生成
for sz in 120x40 80x24; do
  cols=${sz%x*}; rows=${sz#*x}
  sed "s/columns = 120, lines = 40/columns = $cols, lines = $rows/" \
    /tmp/term-bench/config/fluorite/alacritty.toml > /tmp/term-bench/config/fluorite/alacritty-$sz.toml
done

run_one() { # tag terminal size env_str round log payload
  local tag=$1 t=$2 size=$3 envs=$4 rd=$5 log=$6 pf=$7
  rm -f "$log"
  local s e rc w src cols rows tries
  s=$(date +%s.%N)
  if [ -n "$envs" ]; then
    env $envs timeout 120 $LAUNCH $t $size "$log" "$pf" >/dev/null 2>&1; rc=$?
  else
    timeout 120 $LAUNCH $t $size "$log" "$pf" >/dev/null 2>&1; rc=$?
  fi
  e=$(date +%s.%N)
  w=$(echo "$e - $s" | bc)
  if [ -f "$log" ]; then
    src=$(sed -n 's/.*src=\([a-z0-9]*\).*/\1/p' "$log")
    rows=$(sed -n 's/.*rows=\([0-9]*\).*/\1/p' "$log")
    cols=$(sed -n 's/.*cols=\([0-9]*\).*/\1/p' "$log")
    tries=$(sed -n 's/.*tries=\([0-9]*\).*/\1/p' "$log")
  else src=none; rows=""; cols=""; tries=""; fi
  printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' "$tag" "$t" "$size" "$envs" "$rd" "$w" "$rc" "$cols" "$rows" "$src" "$tries" \
    > "$R/tmp-rows/$(printf '%s-%03d' "$tag" "$rd").row"
}

# 主マトリクス (各20回)
for rd in $(seq 1 20); do
  run_one fluorite-default   fluorite  120x40 ""                        $rd $R/sizelogs/f-def-r$rd.txt   -
  run_one fluorite-gc0       fluorite  120x40 "GC_INITIAL_HEAP_SIZE=0"   $rd $R/sizelogs/f-gc0-r$rd.txt   -
  run_one fluorite-gc32m     fluorite  120x40 "GC_INITIAL_HEAP_SIZE=33554432" $rd $R/sizelogs/f-gc32-r$rd.txt -
  run_one fluorite-80x24    fluorite  80x24  ""                        $rd $R/sizelogs/f-80-r$rd.txt    -
  run_one kuraokami-ref      kuraokami 120x40 ""                        $rd $R/sizelogs/k-ref-r$rd.txt   -
done

# T3: fc-cache コールド/ウォーム
if [ -d ~/.cache/fontconfig ]; then mv ~/.cache/fontconfig /tmp/fc-cache-backup-v4; fi
run_one fluorite-fc-cold fluorite 120x40 "" 1 $R/sizelogs/f-cold.txt -
fc-cache -f >/dev/null 2>&1
for rd in $(seq 1 20); do
  run_one fluorite-fc-warm fluorite 120x40 "" $rd $R/sizelogs/f-warm-r$rd.txt -
done
if [ -d /tmp/fc-cache-backup-v4 ]; then rm -rf ~/.cache/fontconfig; mv /tmp/fc-cache-backup-v4 ~/.cache/fontconfig; fi

# T2: strace (default と gc0 を各3回)
for tag in def gc0; do
  for rd in 1 2 3; do
    rm -f $R/sizelogs/st-$tag-$rd.txt
    if [ "$tag" = gc0 ]; then
      env GC_INITIAL_HEAP_SIZE=0 strace -f -tt -T -o $R/strace/fluorite-$tag-$rd.log \
        timeout 120 $LAUNCH fluorite 120x40 $R/sizelogs/st-$tag-$rd.txt - >/dev/null 2>&1
    else
      strace -f -tt -T -o $R/strace/fluorite-$tag-$rd.log \
        timeout 120 $LAUNCH fluorite 120x40 $R/sizelogs/st-$tag-$rd.txt - >/dev/null 2>&1
    fi
  done
done

# --version (H5 確認): default / gc0 各20回
echo "variant,wall_s,rc" > $R/version-v4.csv
for v in default gc0; do
  for rd in $(seq 1 20); do
    s=$(date +%s.%N)
    if [ "$v" = gc0 ]; then GC_INITIAL_HEAP_SIZE=0 $FL --version >/dev/null 2>&1; else $FL --version >/dev/null 2>&1; fi
    rc=$?
    e=$(date +%s.%N)
    echo "$v,$(echo "$e - $s" | bc),$rc" >> $R/version-v4.csv
  done
done

# parser bench (窓不要): default / gc0 各5回
P=$B/payloads
# 出力は "bench:" / "micro:" 行 (実機確認済み)。行をそのまま CSV の 1 フィールドに入れ、数値抽出は集計側で行う。
echo "variant,round,line" > $R/bench-v4.csv
for v in default gc0; do
  for rd in 1 2 3 4 5; do
    if [ "$v" = gc0 ]; then out=$(GC_INITIAL_HEAP_SIZE=0 $FL --bench 2>/dev/null); else out=$($FL --bench 2>/dev/null); fi
    echo "$out" | grep -E '^(bench|micro):' | while IFS= read -r line; do
      printf '%s,%s,"%s"\n' "$v" "$rd" "$line" >> $R/bench-v4.csv
    done
  done
done

# 16MiB e2e: default / gc0 各10回
for v in default gc0; do
  for rd in $(seq 1 10); do
    run_one "e2e-$v" fluorite 120x40 "$( [ "$v" = gc0 ] && echo GC_INITIAL_HEAP_SIZE=0 )" $rd $R/sizelogs/e2e-$v-r$rd.txt $P/01-ascii-lf.bin
done; done

{ echo "tag,terminal,size,env,round,wall_s,rc,window_cols,window_rows,size_src,size_tries"
  cat $(ls $R/tmp-rows/*.row | sort)
} > $OUT
echo STARTUPV4_DONE >> $OUT
