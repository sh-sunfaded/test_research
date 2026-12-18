#!/usr/bin/env python3
# 端末内で CSI 14t(ピクセル) / 16t(セル px) / 18t(セル数) を問い合わせて JSON に書く。(v3 と同一)
import os, sys, tty, termios, select, time, json
out, name = sys.argv[1], sys.argv[2]
fd = sys.stdin.fileno(); old = termios.tcgetattr(fd)
def q(seq, end):
    termios.tcflush(fd, termios.TCIFLUSH); os.write(1, seq.encode()); b=b""; t0=time.time()
    while time.time()-t0 < 1.5:
        r,_,_ = select.select([fd],[],[],0.05)
        if r:
            b += os.read(fd, 1024)
            if end(b): break
    return b.decode("latin1","replace")
res = {"terminal": name}
try:
    tty.setraw(fd)
    res["csi14t"] = q("\x1b[14t", lambda b: b.endswith(b"t"))
    res["csi16t"] = q("\x1b[16t", lambda b: b.endswith(b"t"))
    res["csi18t"] = q("\x1b[18t", lambda b: b.endswith(b"t"))
finally:
    termios.tcsetattr(fd, termios.TCSADRAIN, old)
json.dump(res, open(out,"w"), ensure_ascii=False, indent=1)
