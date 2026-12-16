#!/bin/bash
# KWin スクリプトで resourceClass が <CLASS> の窓だけを W x H (frame) にそろえる。
# usage: kwin_size.sh load <CLASS> <W> <H> | unload <CLASS>
# 読み込みは D-Bus の org.kde.kwin.Scripting。解除で元に戻る (窓の既定寸法は KWin の既定に従う)。
set -e
ACTION=$1; CLASS=$2; PLUG="bench-size-$CLASS"
if [ "$ACTION" = unload ]; then
  gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.unloadScript "$PLUG" >/dev/null
  echo "unloaded $PLUG"; exit 0
fi
W=$3; H=$4
JS=/tmp/term-bench/kwin-size-$CLASS.js; mkdir -p /tmp/term-bench
cat > $JS <<JSEOF
function fit(w) {
  if (String(w.resourceClass).toLowerCase().indexOf("$CLASS") >= 0) {
    w.frameGeometry = {x: w.x, y: w.y, width: $W, height: $H};
  }
}
workspace.windowAdded.connect(fit);
workspace.windowList().forEach(fit);
JSEOF
# 既に読み込まれていれば解除してから読み直す (サイズ変更のため)
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.unloadScript "$PLUG" >/dev/null 2>&1 || true
ID=$(gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.loadScript "$JS" "$PLUG" | grep -oE '[0-9]+' | head -1)
gdbus call --session -d org.kde.KWin -o /Scripting -m org.kde.kwin.Scripting.start >/dev/null
echo "loaded $PLUG id=$ID size=${W}x${H}"
