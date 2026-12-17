#!/bin/bash
# T2 (v4): strace の代わりに ptrace_trace_v4.py で fluorite default / GC0 を各 3 回トレース。
# 起動時のみ (payload なし)。bench_startup_v4.sh の strace 節と同じ引数。
R=/home/user/hikaku_terminal/terminal-compare/results-v4
LAUNCH=/home/user/hikaku_terminal/terminal-compare/scripts-v4/launch_v4.sh
TR=/home/user/hikaku_terminal/terminal-compare/scripts-v4/ptrace_trace_v4.py
mkdir -p $R/strace $R/sizelogs
for tag in def gc0; do
  for rd in 1 2 3; do
    rm -f $R/sizelogs/t2-$tag-$rd.txt
    if [ "$tag" = gc0 ]; then E="env GC_INITIAL_HEAP_SIZE=0"; else E="env -u GC_INITIAL_HEAP_SIZE"; fi
    timeout 120 python3 $TR $R/strace/fluorite-$tag-$rd.log -- $E bash $LAUNCH fluorite 120x40 $R/sizelogs/t2-$tag-$rd.txt - >/dev/null 2>&1
    echo "t2 $tag $rd rc=$? size=$(cat $R/sizelogs/t2-$tag-$rd.txt 2>/dev/null)"
  done
done
