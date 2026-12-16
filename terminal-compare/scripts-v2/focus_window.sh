#!/bin/bash
# KWin で resourceClass (と任意の caption の部分一致) が一致する窓を前面にする。
# 一致しなければ何もせず失敗する (キー入力の誤送を防ぐため、入力前に必ず使う)。
# usage: focus_window.sh <resourceClass-substring> [caption-substring]
CLS=$1; CAP=${2:-}
PLUG="bench-focus-$$"
JS=/tmp/term-bench/focus-$$.js
cat > $JS <<JSEOF
var done = false;
workspace.windowList().forEach(function (w) {
  var c = String(w.resourceClass).toLowerCase();
  var t = String(w.caption);
  if (!done && c.indexOf("$CLS") >= 0 && (t.indexOf("$CAP") >= 0)) {
    workspace.activeWindow = w;
    done = true;
    console.info("BENCHFOCUS ok class=" + c + " caption=" + t);
  }
});
if (!done) console.info("BENCHFOCUS nomatch $CLS");
JSEOF
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.unloadScript "$PLUG" >/dev/null 2>&1
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.loadScript "$JS" "$PLUG" >/dev/null
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.start >/dev/null
sleep 0.6
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.unloadScript "$PLUG" >/dev/null 2>&1
journalctl --user --since "10 sec ago" --no-pager | grep BENCHFOCUS | tail -1 | sed 's/.*BENCHFOCUS/BENCHFOCUS/'
journalctl --user --since "10 sec ago" --no-pager | grep -q 'BENCHFOCUS ok' && exit 0 || exit 1
