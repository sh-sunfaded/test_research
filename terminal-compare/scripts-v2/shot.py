#!/usr/bin/env python3
# KWin ScreenShot2 で アクティブ窓 (または指定 CaptureWindow の handle) を PNG に保存する。
# usage: shot.py <out.png> [window-handle]
import sys, os, dbus, struct
from dbus.types import UnixFd
out = sys.argv[1]
bus = dbus.SessionBus()
obj = bus.get_object("org.kde.KWin", "/org/kde/KWin/ScreenShot2")
iface = dbus.Interface(obj, "org.kde.KWin.ScreenShot2")
r, w = os.pipe()
opts = dbus.Dictionary({"include-decoration": True, "native-resolution": True}, signature="sv")
if len(sys.argv) > 2:
    res = iface.CaptureWindow(sys.argv[2], opts, UnixFd(w))
else:
    res = iface.CaptureActiveWindow(opts, UnixFd(w))
os.close(w)
chunks = []
while True:
    b = os.read(r, 1 << 20)
    if not b: break
    chunks.append(b)
os.close(r)
data = b"".join(chunks)
W, H, stride = int(res["width"]), int(res["height"]), int(res["stride"])
fmt = int(res.get("format", 5))
from PIL import Image
# QImage::Format_ARGB32 (5) / RGB32 (4) は BGRA のリトルエンディアン
rawmode = {4: "BGRX", 5: "BGRA", 6: "BGRA", 16: "RGBX", 17: "RGBA", 18: "RGBA"}.get(fmt, "BGRA")  # Qt::Format
img = Image.frombuffer("RGBA", (W, H), data, "raw", rawmode, stride, 1)
img.convert("RGB").save(out)
print(out, W, H, "fmt", fmt)
