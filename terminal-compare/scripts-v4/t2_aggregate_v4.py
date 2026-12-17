#!/usr/bin/env python3
# T2 集計: ptrace トレース (results-v4/strace/*.log) から、openat のパス分類と syscall 別の所要時間を集計する。
# 注: ptrace 自体のオーバーヘッドが各 syscall に乗るため、絶対値ではなく相対比較に使う。
import re, glob, os, collections, csv
R = "/home/user/hikaku_terminal/terminal-compare/results-v4"
LINE = re.compile(r'^(\d+) ([\d.]+) (\w+)\((.*)\) = (-?\d+) <([\d.]+)>$')
CATS = [
  ("fontconfig", r"fontconfig|/etc/fonts|/usr/share/fonts|\.uuid|fonts\.conf|\.cache/fontconfig"),
  ("xcursor",    r"Xcursor|/icons/|cursor|/share/icons"),
  ("gl_egl_dri", r"dri|mesa|libEGL|libGL|glvnd|/dev/dri|libgbm|vulkan|egl"),
  ("wayland_xkb",r"wayland|xkb|libxkbcommon|/dev/shm"),
  ("libs_so",    r"\.so"),
]
rows = []
for f in sorted(glob.glob(f"{R}/strace/fluorite-*.log")):
    name = os.path.basename(f)[:-4]          # fluorite-def-1
    tag = name.split("-")[1]
    per_cat = collections.defaultdict(float); cnt_cat = collections.Counter()
    per_sys = collections.defaultdict(float); cnt_sys = collections.Counter()
    big = []
    t_first = None; t_last = None
    for ln in open(f, errors="replace"):
        m = LINE.match(ln.strip())
        if not m: continue
        pid, t0, sysc, args, ret, dur = m.groups(); t0 = float(t0); dur = float(dur)
        t_first = t0 if t_first is None else t_first
        t_last = t0 + dur
        per_sys[sysc] += dur; cnt_sys[sysc] += 1
        if sysc == "openat":
            path = args.split(", ", 1)[1] if ", " in args else args
            cat = "other"
            for c, pat in CATS:
                if re.search(pat, path, re.I): cat = c; break
            per_cat[cat] += dur; cnt_cat[cat] += 1
            if dur > 0.002: big.append((dur, path))
    total = (t_last - t_first) if t_first else 0
    rows.append(dict(run=name, variant=tag, span_s=round(total,4),
        futex_s=round(per_sys["futex"],4), ioctl_s=round(per_sys["ioctl"],4), read_s=round(per_sys["read"],4),
        mmap_s=round(per_sys["mmap"],4), openat_s=round(per_sys["openat"],4),
        **{f"open_{c}_s": round(per_cat[c],4) for c,_ in CATS},
        **{f"open_{c}_n": cnt_cat[c] for c,_ in CATS},
        slow_opens=";".join(f"{d*1000:.1f}ms {p}" for d,p in sorted(big, reverse=True)[:5])))
out = f"{R}/t2-summary.csv"
with open(out, "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
for r in rows: print({k: r[k] for k in list(r)[:12]})
print("slow opens (first run):", rows[0]["slow_opens"])
