#!/usr/bin/env python3
"""Check data/rent-coverage.json: shape, every shipped city slug exactly once, and that the
Inside Airbnb summaries under data/rent-samples/inside-airbnb/ match it.  Stdlib only.

  python3 scripts/check_rent_coverage.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from city_inputs import slug

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATES = {"not-started", "sampled", "small-sample", "no-source"}
COVERS = {"city", "region", "none"}


def main():
    errs = []
    cov = json.load(open(os.path.join(ROOT, "data", "rent-coverage.json")))
    shipped = [slug(c["name"]) for c in json.load(open(os.path.join(ROOT, "data", "travel-data.json")))["cities"]]
    seen = {}
    for e in cov.get("cities", []):
        s = e.get("slug")
        seen[s] = seen.get(s, 0) + 1
        a, l = e.get("airbnbMonthly", {}), e.get("localLease", {})
        if a.get("state") not in STATES:
            errs.append(f"{s}: airbnbMonthly.state {a.get('state')!r} not in {sorted(STATES)}")
        if l.get("state") not in STATES:
            errs.append(f"{s}: localLease.state {l.get('state')!r} not in {sorted(STATES)}")
        ia = a.get("insideAirbnb", {})
        if ia.get("covers") not in COVERS:
            errs.append(f"{s}: insideAirbnb.covers {ia.get('covers')!r} not in {sorted(COVERS)}")
        if ia.get("covers") in ("city", "region") and not (ia.get("dataset") and ia.get("scrapeDate")):
            errs.append(f"{s}: covered but dataset or scrapeDate missing")
        if ia.get("covers") == "none" and a.get("state") in ("sampled", "small-sample"):
            errs.append(f"{s}: sampled without Inside Airbnb coverage")
        if a.get("state") == "no-source" and not a.get("reason"):
            errs.append(f"{s}: no-source needs a reason")
        if a.get("state") in ("sampled", "small-sample"):
            p = os.path.join(ROOT, a.get("file", "-"))
            if not os.path.isfile(p):
                errs.append(f"{s}: sample file {a.get('file')} missing")
            else:
                d = json.load(open(p))
                if d.get("mode") != "airbnbMonthly" or d.get("slug") != s or not d.get("all", {}).get("n"):
                    errs.append(f"{s}: {a['file']} has wrong mode/slug or no summary")
                if d.get("scrapeDate") != ia.get("scrapeDate"):
                    errs.append(f"{s}: scrapeDate differs between coverage and {a['file']}")
                cur = d.get("currency")
                m = d["all"]["nightlyLocal"]["median"] / d["fx"][cur]["perUSD"]
                if abs(m - d["all"]["nightlyUsd"]["median"]) > 0.02:
                    errs.append(f"{s}: median USD does not equal local / fx")
                if round(d["all"]["nightlyUsd"]["median"] * 30) not in (d["all"]["monthlyUsdNightlyX30"]["median"], d["all"]["monthlyUsdNightlyX30"]["median"] + 1, d["all"]["monthlyUsdNightlyX30"]["median"] - 1):
                    errs.append(f"{s}: monthly is not nightly x 30")
    for s in shipped:
        if seen.get(s, 0) != 1:
            errs.append(f"slug {s} appears {seen.get(s, 0)} times in data/rent-coverage.json (need exactly 1)")
    for s in seen:
        if s not in shipped:
            errs.append(f"slug {s} in coverage file is not a shipped city")
    for e in errs:
        print("  " + e)
    print(f"rent coverage: {len(cov.get('cities', []))} cities, {len(errs)} problems")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
