#!/usr/bin/env python3
# 生データ (Phase 1 プローブ / Phase 2 wall time / Phase 3 リソース) を 1 つの JSON にまとめる
import csv, json, statistics as st, collections, os, glob
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "results")
out = {}
out["env"] = open(os.path.join(R, "env.txt")).read().splitlines()
out["phase1_probes"] = {os.path.basename(p)[6:-5]: json.load(open(p)) for p in sorted(glob.glob(f"{R}/probe-*.json"))}
out["phase1_osc52_write_retest"] = {os.path.basename(p)[7:-5]: json.load(open(p)) for p in sorted(glob.glob(f"{R}/osc52w-*nopreset.json"))}
rows = [r for r in csv.DictReader(open(f"{R}/phase2-raw.csv")) if r.get("terminal")]
out["phase2_rows"] = rows
out["phase2_summary"] = {}
d = collections.defaultdict(list)
for r in rows: d[(r["payload"], r["terminal"])].append(float(r["wall_s"]))
for (pl, t), v in sorted(d.items()):
    out["phase2_summary"].setdefault(pl, {})[t] = {"n": len(v), "median_s": round(st.median(v), 3), "min_s": round(min(v), 3), "max_s": round(max(v), 3)}
v3 = collections.defaultdict(list)
for t, v in csv.reader(open(f"{R}/phase3/version-times.csv")): v3[t].append(float(v) * 1000)
out["phase3_startup_version_ms"] = {}
for t, v in v3.items():
    v = sorted(v)
    out["phase3_startup_version_ms"][t] = {"n": len(v), "p50": round(st.median(v), 2), "p90": round(v[int(0.9 * (len(v) - 1))], 2), "max": round(v[-1], 2)}
out["phase3_idle"] = {}
for p in sorted(glob.glob(f"{R}/phase3/idle-*.csv")):
    t = os.path.basename(p)[5:-4]
    ticks = [int(r[1]) for r in list(csv.reader(open(p)))[1:]]
    out["phase3_idle"][t] = {"seconds": len(ticks), "cpu_ticks_total_60s": sum(ticks), "cpu_ms_total_60s": sum(ticks) * 10, "ticks_per_second": ticks}
out["phase3_rss"] = {}
for p in sorted(glob.glob(f"{R}/phase3/rss-*.csv")):
    t = os.path.basename(p)[4:-4]
    rs = [(int(r[1]), int(r[2])) for r in list(csv.reader(open(p)))[1:]]
    out["phase3_rss"][t] = {"samples": len(rs), "peak_vmhwm_mb": round(max(a for a, _ in rs) / 1024, 1), "samples_kb": rs}
json.dump(out, open(f"{R}/raw-data.json", "w"), ensure_ascii=False, indent=1)
print("wrote", f"{R}/raw-data.json")
print(json.dumps({"startup_ms": out["phase3_startup_version_ms"], "idle": {k: v["cpu_ms_total_60s"] for k, v in out["phase3_idle"].items()}, "rss_peak_mb": {k: v["peak_vmhwm_mb"] for k, v in out["phase3_rss"].items()}}, ensure_ascii=False, indent=1))
