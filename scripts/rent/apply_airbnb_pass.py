#!/usr/bin/env python3
"""Put a month-long Airbnb pass into the cost-evidence store as each city's rent.
See docs/plans/2026-12-02-airbnb-full-pass.md for the method and the owner's decisions.

  python3 scripts/rent/apply_airbnb_pass.py <pass-id>           # dry run: one line per city
  python3 scripts/rent/apply_airbnb_pass.py <pass-id> --write   # rewrite data/cost-evidence/*.json

Reads data/rent-samples/airbnb-monthly/<pass-id>.json. For every city whose state is "ok",
components.rent becomes the pass's 40th percentile (p40Usd), with the pass summary under
rent.pass and the component it replaced under rent.previous (kept for audit and revert;
a rerun of the same unchanged summary changes nothing; a re-summarised pass with the same id updates the figure and keeps the original previous). Cities that are not "ok" keep their rent as it
is; the site labels any rent not from the newest pass as an older estimate. A rent set
by hand (rent.estimate, e.g. Ipoh 2026-12) is never overwritten: edit or remove it by hand.

rent.pass.stayMonths are the months the search covered. build_costs.py scales the city's
accomSeasonality curve so those months average 1.0, so the searched months show the
measured price and the other months move by the curve's relative swing.

Then: python3 scripts/build_costs.py build && python3 scripts/rebake_scores.py --write"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from city_inputs import slug  # noqa: E402

MONTHS = ["january", "february", "march", "april", "may", "june", "july",
          "august", "september", "october", "november", "december"]
NOTE = "Month-long Airbnb, entire studio or one-bedroom within {km} km of the centre, 40th percentile of {n} listings, price before taxes"


def stay_months(p):
    """1-based months the pass searched: flexible months, or the check-in month."""
    flex = (p.get("extraParams") or {}).get("flexible_trip_dates[]")
    if flex:
        return [MONTHS.index(m) + 1 for m in ([flex] if isinstance(flex, str) else flex)]
    return [int(p["checkin"][5:7])]


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
        raise SystemExit(__doc__)
    pid, write = sys.argv[1], "--write" in sys.argv
    p = json.load(open(os.path.join(ROOT, "data", "rent-samples", "airbnb-monthly", pid + ".json")))
    months = stay_months(p)
    store = os.path.join(ROOT, "data", "cost-evidence")
    applied = same = kept = 0
    for f in sorted(os.listdir(store)):
        if not f.endswith(".json") or f.startswith("_"):
            continue
        path = os.path.join(store, f)
        ev = json.load(open(path))
        s = slug(ev["city"])
        old = ev["components"]["rent"]
        e = p["cities"].get(s)
        if old.get("estimate"):
            kept += 1
            print(f"  hand {s:28} {old['usd']:>6}  (set by hand {old['estimate'].get('date')}; not overwritten)")
            continue
        if not e or e.get("state") != "ok":
            kept += 1
            print(f"  keep {s:28} {old['usd']:>6}  ({e.get('state') if e else 'not in pass'}, {e.get('kept', 0) if e else 0} listings)")
            continue
        op = old.get("pass") or {}
        if op.get("id") == pid and op.get("p40Usd") == e["p40Usd"] and op.get("kept") == e["kept"]:
            same += 1
            continue
        # A pass re-summarised with more pages keeps its id: the first previous (the pre-pass rent) stays.
        prev = old["previous"] if op.get("id") == pid and old.get("previous") else {k: v for k, v in old.items() if k != "previous"}
        ev["components"]["rent"] = {
            "usd": e["p40Usd"],
            "party": old.get("party", "shared"),
            "source": "airbnb.com",
            "asOf": e["fetched"][:7],
            "confidence": "med",
            "note": NOTE.format(km=p["radiusKm"], n=e["kept"]),
            "pass": {"id": pid, "fetched": e["fetched"], "stayMonths": months, "kept": e["kept"],
                     "p25Usd": e["p25Usd"], "p40Usd": e["p40Usd"], "medianUsd": e["medianUsd"], "p75Usd": e["p75Usd"],
                     "summary": f"data/rent-samples/airbnb-monthly/{pid}.json"},
            "previous": prev,
        }
        applied += 1
        print(f"  set  {s:28} {old['usd']:>6} -> {e['p40Usd']:>6}  x{e['p40Usd'] / old['usd']:.2f}")
        if write:
            # Most store files are hand-aligned with one line per component: replace only the rent line.
            # Files re-serialised by a cost audit (indent 1) are rewritten whole, but only if that
            # serialisation reproduces the file exactly.
            text = open(path).read()
            line = re.compile(r'^(    "rent":\s*)(\{.*\})(,?)$', re.M)
            m = line.search(text)
            if m and json.loads(m.group(2)) == old:
                text = text[:m.start(2)] + json.dumps(ev["components"]["rent"], ensure_ascii=False) + text[m.end(2):]
            else:
                orig = json.loads(text)
                trail = "\n" if text.endswith("\n") else ""
                if json.dumps(orig, indent=1, ensure_ascii=False) + trail != text:
                    raise SystemExit(f"{f}: rent is not on one line and the file is not indent-1 JSON; edit by hand")
                orig["components"]["rent"] = ev["components"]["rent"]
                text = json.dumps(orig, indent=1, ensure_ascii=False) + trail
            if json.loads(text) != ev:
                raise SystemExit(f"{f}: rewrite check failed")
            with open(path, "w") as fh:
                fh.write(text)
    print(f"{pid}: {applied} set, {same} already from this pass, {kept} kept" + ("" if write else " (dry run)"))
    if write and applied:
        print("next: python3 scripts/build_costs.py build && python3 scripts/rebake_scores.py --write")


if __name__ == "__main__":
    main()
