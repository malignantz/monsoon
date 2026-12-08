#!/usr/bin/env python3
"""One-off: v3 safety inputs -> v4 shape (run once on 2026-12-07; kept for the record).

  propertySub (0-100 hand value)  -> crimeAdj  = clamp(propertySub - country survey baseline, +/-15)
  touristMod  (x0.60-1.40)        -> visitorAdj points (table below)
  homicideOverride*               -> dropped; replaced only where homicide-overrides.json
                                     holds a figure that met the sourcing rule
Reads the v3 values from git (HEAD) so it can be rerun safely.
"""
import json, os, re, subprocess, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import safety_v4 as S

def head(path):
    return json.loads(subprocess.check_output(["git", "show", "HEAD:" + path], cwd=ROOT))

def visitor_adj(mod):
    for lim, pts in [(0.90, -8), (0.94, -5), (0.96, -3), (0.99, -1), (1.0, 0), (1.05, 2), (1.08, 3), (1.15, 4), (9, 5)]:
        if mod <= lim:
            return pts

wrp = json.load(open(S.WRP))["countries"]
research = json.load(open(os.path.join(ROOT, "data/research/safety-v4/homicide-overrides.json")))
found = {**research.get("overrides", {}), **research.get("newOverrides", {})}

def override_for(name):
    o = found.get(name)
    if not o or o.get("verdict") != "keep" or o.get("rate") is None:
        return None
    return {"rate": o["rate"], "scope": o["scope"], "geography": o["geography"], "year": o["year"],
            "source": o["source"], "url": o["url"]}

def convert(name, country, m):
    w = wrp[S.WRP_NAME.get(country, country)]
    base = S.crime_baseline(w["harmed"], w["veryWorried"])
    raw = round(m["propertySub"] - base)
    adj = max(-S.CRIME_ADJ_MAX, min(S.CRIME_ADJ_MAX, raw))
    return adj, {"v3PropertySub": m["propertySub"], "v3TouristMod": m.get("touristMod", 1.0),
                 "crimeAdjUnclamped": raw,
                 "note": "crimeAdj back-solved 2026-12-07 from the v3 hand value against the World Risk Poll "
                         "country baseline, then clamped to +/-15. Not yet re-researched per city."}

data = json.load(open(S.DATA))
country = {c["name"]: c["country"] for c in data["cities"]}
old = head("data/safety-inputs-v3.json")
new = {}
for name, m in old.items():
    adj, audit = convert(name, country[name], m)
    n = {"crimeAdj": adj, "propertyNote": m["propertyNote"]}
    if "womensAdj" in m: n["womensAdj"] = m["womensAdj"]
    n["womensSafetyNote"] = m["womensSafetyNote"]
    n["visitorAdj"] = visitor_adj(m.get("touristMod", 1.0))
    n["touristRationale"] = m["touristRationale"]; n["touristTags"] = m["touristTags"]
    ho = override_for(name)
    if ho: n["homicideOverride"] = ho
    for k in ("localLevel", "localArea", "_audit"):
        if k in m: n[k] = m[k]
    n["_auditV4"] = audit
    new[name] = n
open(S.INPUTS, "w").write(json.dumps(new, indent=1, ensure_ascii=False) + "\n")

for f in sorted(glob.glob(os.path.join(ROOT, "data/cities/*.json"))):
    rel = os.path.relpath(f, ROOT)
    if os.path.basename(f).startswith("_"): continue
    j = head(rel); sf = j["safety"]
    adj, audit = convert(j["name"], j["country"], sf)
    out = {}
    for k, v in sf.items():
        if k == "propertySub": out["crimeAdj"] = adj
        elif k == "touristMod": out["visitorAdj"] = visitor_adj(v)
        elif k == "homicideOverride": out[k] = override_for(j["name"])
        else: out[k] = v
    out["rationale"] = dict(sf["rationale"])
    out["rationale"]["property"] += (f" [v4, 2026-12-07: crimeAdj {adj:+d} back-solved from the v3 value "
                                     f"{sf['propertySub']} against the country survey baseline, clamped to +/-15.]")
    j["safety"] = out
    # Edit the text in place where possible so hand formatting survives.
    raw = subprocess.check_output(["git", "show", "HEAD:" + rel], cwd=ROOT).decode()
    text = raw
    if sf.get("homicideOverride") is None and out.get("homicideOverride") is None:
        text = re.sub(r'"propertySub":\s*[-\d.]+', f'"crimeAdj": {adj}', text, count=1)
        text = re.sub(r'"touristMod":\s*[-\d.]+', f'"visitorAdj": {out["visitorAdj"]}', text, count=1)
        old_p = json.dumps(sf["rationale"]["property"], ensure_ascii=False)
        assert old_p in text, rel
        text = text.replace(old_p, json.dumps(out["rationale"]["property"], ensure_ascii=False), 1)
        assert json.loads(text) == j, rel
    else:
        text = json.dumps(j, indent=2, ensure_ascii=False) + ("\n" if raw.endswith("\n") else "")
    open(f, "w").write(text)
print("migrated", len(new), "legacy cities and the managed city files")
