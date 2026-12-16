#!/usr/bin/env python3
# OSC 52 書き込みだけを再試験: 事前にクリップボードを既知の値にし、2 秒待って確認する
import os, sys, time, base64, subprocess, json
out, name = sys.argv[1], sys.argv[2]
before = "BEFORE-" + name
subprocess.run(["wl-copy", before], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(3.0)
marker = "OSC52-" + name + "-" + str(os.getpid())
os.write(1, ("\x1b]52;c;" + base64.b64encode(marker.encode()).decode() + "\x07").encode())
time.sleep(2.0)
got = subprocess.run(["wl-paste", "-n"], capture_output=True, text=True).stdout.strip()
json.dump({"terminal": name, "wrote": marker, "clipboard_after": got, "write_ok": got == marker}, open(out, "w"), ensure_ascii=False, indent=2)
