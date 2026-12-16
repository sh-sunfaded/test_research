#!/usr/bin/env python3
# Phase 1 の自動プローブ: 端末の内側で実行し、応答の有無を JSON に書く。
# usage: probe_features.py <out.json> <terminal-name>
import os, sys, tty, termios, select, json, base64, subprocess, time, termios

out, name = sys.argv[1], sys.argv[2]
fd = sys.stdin.fileno()
old = termios.tcgetattr(fd)
res = {"terminal": name}

def query(seq, timeout=1.0, end=None):
    """seq を送り、応答を読む。end(bytes) が真になれば早めに打ち切る。"""
    termios.tcflush(fd, termios.TCIFLUSH)
    os.write(1, seq.encode() if isinstance(seq, str) else seq)
    buf = b""; t0 = time.time()
    while time.time() - t0 < timeout:
        r, _, _ = select.select([fd], [], [], 0.05)
        if r:
            buf += os.read(fd, 4096)
            if end and end(buf):
                break
    return buf

try:
    tty.setraw(fd)
    # DA1: 応答が来たことの基準にもなる。末尾 'c' で終わる
    da1 = query("\x1b[c", end=lambda b: b.endswith(b"c"))
    res["da1_reply"] = da1.decode("latin1", "replace")
    res["sixel_advertised"] = b";4" in da1 or b";4c" in da1
    # XTVERSION: 端末の名前とバージョン (DCS > | name ST)
    xv = query("\x1b[>0q", end=lambda b: b"\x1b\\" in b)
    res["xtversion"] = xv.decode("latin1", "replace")
    # DECRQM 2026 (同期出力): 応答 CSI ? 2026 ; Ps $ y  (Ps=0 は未対応, 1/2 は設定可, 3 常時on, 4 常時off)
    dec = query("\x1b[?2026$p", end=lambda b: b"$y" in b)
    res["sync_2026_decrqm"] = dec.decode("latin1", "replace")
    # kitty keyboard protocol: 応答 CSI ? flags u
    ku = query("\x1b[?u", end=lambda b: b"u" in b)
    res["kitty_kbd_reply"] = ku.decode("latin1", "replace")
    # kitty graphics: 1x1 の a=q (query)。OK 応答があれば対応
    kg = query("\x1b_Gi=31,s=1,v=1,a=q,t=d,f=24;AAAAAA==\x1b\\\x1b[c", end=lambda b: b.endswith(b"c"))
    res["kitty_graphics_reply"] = kg.decode("latin1", "replace")
    res["kitty_graphics_ok"] = b"_Gi=31;OK" in kg
    # OSC 52 読み取り: 応答 OSC 52 ; c ; <base64> ST があれば対応
    r52 = query("\x1b]52;c;?\x07", end=lambda b: b"\x07" in b or b"\x1b\\" in b)
    res["osc52_read_reply_len"] = len(r52)
    res["osc52_read_ok"] = b"]52;" in r52
finally:
    termios.tcsetattr(fd, termios.TCSADRAIN, old)

# OSC 52 書き込み: 端末がクリップボードに書くかを wl-paste で確認
marker = "bench-osc52-" + str(os.getpid())
os.write(1, ("\x1b]52;c;" + base64.b64encode(marker.encode()).decode() + "\x07").encode())
time.sleep(0.5)
try:
    got = subprocess.run(["wl-paste", "-n"], capture_output=True, text=True, timeout=3).stdout.strip()
except Exception as e:
    got = f"ERR:{e}"
res["osc52_write_clipboard_match"] = (got == marker)
res["osc52_write_clipboard_value"] = got[:80]

with open(out, "w") as f:
    json.dump(res, f, ensure_ascii=False, indent=2)
