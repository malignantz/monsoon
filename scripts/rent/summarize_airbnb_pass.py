#!/usr/bin/env python3
"""Summarise a month-long Airbnb pass from the raw archive (see docs/plans/2026-12-02-airbnb-full-pass.md).
Usage: python3 scripts/rent/summarize_airbnb_pass.py <pass-id> [--write]
Prints one line per city; --write saves data/rent-samples/airbnb-monthly/<pass-id>.json (summaries only, no listings)."""
import glob, json, math, os, re, statistics as st, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
pid = sys.argv[1]
cfg = json.load(open(os.path.join(ROOT, "data", "airbnb-search.json")))
arch = os.path.expanduser(f"~/monsoon-evidence-archive/airbnb-monthly/{pid}")
R, MIN = cfg["radiusKm"], cfg["minListings"]

def km(a, b, c, d):
    return 111.2 * math.hypot(a - c, (b - d) * math.cos(math.radians(a)))

def kind(line):
    m = re.match(r"(\d+) bedrooms?", line or "")
    if m:
        return "1br" if m.group(1) == "1" else "big"
    if re.search(r"apartments? (available|left)", line or ""):
        return "block"
    return "studio" if re.search(r"\bbeds?\b", line or "") else "unknown"

def price(r):
    d = (r.get("structuredDisplayPrice") or {}).get("explanationData") or {}
    m = re.search(r"Price after discount: \$([\d,]+\.?\d*)", d.get("priceDetails") or "")
    return float(m.group(1).replace(",", "")) if m else None

out = {}
for slug, city in cfg["cities"].items():
    seen, pages, fetched = {}, 0, None
    for f in sorted(glob.glob(os.path.join(arch, f"{slug}-p*.json"))):
        d = json.load(open(f)); pages += 1; fetched = d["fetchedAt"][:10]
        for r in d["result"]["searchResults"]:
            seen.setdefault(r["id"], r)
    rows = []
    for r in seen.values():
        co = r["demandStayListing"]["location"]["coordinate"]
        rows.append((km(city["lat"], city["lng"], co["latitude"], co["longitude"]), kind(r["structuredContent"].get("primaryLine")), price(r)))
    rk = city.get("radiusKm", R)
    near = [x for x in rows if x[0] <= rk]
    kept = sorted(x[2] for x in near if x[1] in ("1br", "studio") and x[2])
    e = {"search": city["search"], "pages": pages, "fetched": fetched, "seen": len(rows), "withinRadius": len(near),
         "kept": len(kept), "kinds": {k: sum(1 for x in near if x[1] == k) for k in ("1br", "studio", "big", "block", "unknown")}}
    if rows:
        e["medianKm"] = round(st.median(x[0] for x in rows), 1)
    if kept:
        q = st.quantiles(kept, n=4) if len(kept) >= 4 else [kept[0], st.median(kept), kept[-1]]
        e.update(medianUsd=round(st.median(kept)), p25Usd=round(q[0]), p75Usd=round(q[2]))
        ks = sorted(kept); i = (len(ks) - 1) * 0.4; lo = int(i); hi = min(lo + 1, len(ks) - 1)
        e["p40Usd"] = round(ks[lo] + (ks[hi] - ks[lo]) * (i - lo))
    e["state"] = "not-fetched" if not pages else "wrong-place" if rows and len(near) < len(rows) / 2 else "ok" if len(kept) >= MIN else "too-few"
    out[slug] = e
    print(f"{slug:28} {e['state']:11} seen {e['seen']:3} near {e['withinRadius']:3} kept {e['kept']:3} median {e.get('medianUsd','-'):>6} km {e.get('medianKm','-')}")
print({s: sum(1 for e in out.values() if e["state"] == s) for s in ("ok", "too-few", "wrong-place", "not-fetched")})
if "--write" in sys.argv:
    p = os.path.join(ROOT, "data", "rent-samples", "airbnb-monthly"); os.makedirs(p, exist_ok=True)
    json.dump({"pass": pid, **cfg["passes"][pid], "radiusKm": R, "minListings": MIN, "priceBasis": "Price after discount, before taxes, USD as shown by Airbnb", "cities": out}, open(os.path.join(p, pid + ".json"), "w"), indent=1, ensure_ascii=False)
