#!/usr/bin/env python3
"""Consistency checks for sea temperature (swim.water). Part of `npm run check`; offline.

Fails (exit 1) when:
  - a sea swim city (catalog or data/cities/, live or not) has no swim.water key,
    or a water block that is not 12 numbers in -2..33 deg C from a known source,
    within that source's distance limit;
  - the catalog's swim.spot/swim.water differ from the inputs (bake not run);
  - data/sea-temp.json and the inputs disagree on the chosen source or values;
  - a lake, river or cenotes entry carries water numbers.

Warns (listed, exit 0) for an editor to review; nothing here is changed automatically:
  - a sea city with water null (no sea cell close enough);
  - months where CCI and OISST differ by more than 1.5 deg C (when both were read);
  - swim months (editorial) with water under 18 deg C, and untagged months at 22 or more;
  - free-text swim notes that quote a water temperature more than 1.5 deg C away
    from the new monthly values for the months the note talks about.

    python3 scripts/check_sea_temp.py            # checks + warnings
    python3 scripts/check_sea_temp.py --quiet    # checks + a one-line warning count
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
import city_inputs as CI  # noqa: E402

MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
LONG = ["january", "february", "march", "april", "may", "june", "july", "august", "september",
        "october", "november", "december"]
RANGE_C = (-2.0, 33.0)
DIFF_C = 1.5


def month_no(tok):
    t = tok.lower().rstrip(".")
    for i, (s, l) in enumerate(zip(MON, LONG)):
        if t == s.lower() or t == l:
            return i + 1
    return None


MONTH_RE = r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
TEMP_RE = re.compile(r"(\d{1,2}(?:\.\d)?)(?:\s*[–-]\s*(\d{1,2}(?:\.\d)?))?\s*°\s*C")


def months_in(text):
    ms = []
    for a, b in re.findall(rf"\b({MONTH_RE})\b(?:\s*[–-]\s*\b({MONTH_RE})\b)?", text):
        x, y = month_no(a), month_no(b) if b else None
        if y:
            k = x
            while True:
                ms.append(k)
                if k == y:
                    break
                k = k % 12 + 1
        else:
            ms.append(x)
    return sorted(set(ms))


def season_months(text, lat, water, swim_months):
    """Months named by a season word, or None. 'Summer' means the swim months that fall in
    summer when there are any (a note's "even in summer" is about the swim season)."""
    low = text.lower()
    north = lat >= 0
    summer = [6, 7, 8] if north else [12, 1, 2]
    if "year-round" in low or "all year" in low or "year round" in low:
        return list(range(1, 13))
    if "mid-year" in low:
        return [6, 7, 8]
    if "peak" in low or "warmest" in low:
        return [max(range(12), key=lambda i: water[i]) + 1]
    if "winter" in low:
        return [12, 1, 2] if north else [6, 7, 8]
    if "summer" in low:
        return [m for m in summer if m in swim_months] or summer
    return None


def note_warnings(name, lat, swim):
    """Each quoted temperature is compared with the months (or season word) right after it,
    up to the next temperature; else the months right before it; else a season word in its
    sentence; else the swim months. "under 18 °C" is read as an upper bound."""
    note, water = swim.get("note"), (swim.get("water") or {}).get("c")
    if not note or not water:
        return []
    out = []
    for clause in re.split(r"(?<=[.;])\s+|\s+[—–]\s+", note):
        hits = list(TEMP_RE.finditer(clause))
        for k, m in enumerate(hits):
            before = clause[hits[k - 1].end() if k else 0:m.start()]
            after = clause[m.end():hits[k + 1].start() if k + 1 < len(hits) else len(clause)]
            lo = float(m.group(1))
            hi = float(m.group(2)) if m.group(2) else lo
            if re.search(r"(under|below|less than)\s*$", before):
                lo = -99.0
            months = (months_in(after) or season_months(after, lat, water, swim["months"])
                      or months_in(before) or season_months(clause, lat, water, swim["months"])
                      or swim["months"])
            bad = [(mo, water[mo - 1]) for mo in months if water[mo - 1] < lo - DIFF_C or water[mo - 1] > hi + DIFF_C]
            if bad:
                got = ", ".join(f"{MON[mo - 1]} {v:.1f}" for mo, v in bad)
                out.append(f"{name}: note says \"{m.group(0)}\" ({', '.join(MON[x - 1] for x in months)}); "
                           f"data: {got}. Note: \"{note}\"")
    return out


def sea_entries():
    """[(name, lat, swim, where, in_catalog)] for every swim entry, sea or not."""
    d = json.load(open(os.path.join(ROOT, "data", "travel-data.json"), encoding="utf-8"))
    catalog = {c["name"]: c for c in d["cities"]}
    legacy = json.load(open(os.path.join(ROOT, "data", "swim-inputs.json"), encoding="utf-8"))["cities"]
    managed = CI.load_inputs()
    rows = []
    mnames = {v["name"] for v in managed.values()}
    for name, s in legacy.items():
        if name not in mnames:
            rows.append((name, catalog[name]["lat"], s, "data/swim-inputs.json", catalog.get(name)))
    for slug, rec in managed.items():
        if rec.get("swim"):
            rows.append((rec["name"], rec["lat"], rec["swim"], f"data/cities/{slug}.json", catalog.get(rec["name"])))
    return rows, catalog


def main():
    quiet = "--quiet" in sys.argv
    errs, warns = [], {"null": [], "sources": [], "months": [], "notes": []}
    rows, catalog = sea_entries()
    audit = json.load(open(os.path.join(ROOT, "data", "sea-temp.json"), encoding="utf-8"))
    spots = audit["spots"]
    nsea = 0
    for name, lat, s, where, cat in rows:
        if s["body"] != "sea":
            if "water" in s or "spot" in s:
                errs.append(f"{name} ({where}): {s['body']} entry carries spot/water")
            if cat and cat.get("swim") and ("water" in cat["swim"] or "spot" in cat["swim"]):
                errs.append(f"{name}: catalog {s['body']} entry carries spot/water")
            continue
        nsea += 1
        if "water" not in s or "spot" not in s:
            errs.append(f"{name} ({where}): sea entry without spot/water; run scripts/sea_temp.py fetch")
            continue
        w = s["water"]
        if cat is not None and (cat["swim"].get("water") != w or cat["swim"].get("spot") != s["spot"]):
            errs.append(f"{name}: catalog swim.spot/water differ from {where}; rebake (docs/adding-a-city.md)")
        a = spots.get(CI.slug(name))
        if a is None:
            errs.append(f"{name}: not in data/sea-temp.json; run scripts/sea_temp.py fetch")
        elif a["spot"] != s["spot"] or a["chosen"] != (w or {}).get("src") or (
                w and (a.get({"sst-cci-clim3": "cci", "oisst-ltm": "oisst"}.get(w.get("src"))) or {}).get("c") != w.get("c")):
            errs.append(f"{name}: data/sea-temp.json is out of date for this spot; run scripts/sea_temp.py fetch")
        if w is None:
            warns["null"].append(f"{name}: no sea cell within the distance limits of {s['spot']['note']}; "
                                 "no water numbers shown")
            continue
        c = w.get("c")
        if not (isinstance(c, list) and len(c) == 12 and all(isinstance(x, (int, float)) for x in c)):
            errs.append(f"{name}: water.c is not 12 numbers")
            continue
        if not all(RANGE_C[0] <= x <= RANGE_C[1] for x in c):
            errs.append(f"{name}: water.c outside {RANGE_C[0]}..{RANGE_C[1]} °C: {c}")
        if w.get("src") not in CI.WATER_SRC:
            errs.append(f"{name}: unknown water.src {w.get('src')!r}")
        elif not 0 <= w.get("km", -1) <= CI.WATER_SRC[w["src"]]:
            errs.append(f"{name}: water cell {w.get('km')} km away, limit {CI.WATER_SRC[w['src']]} km")
        if a and a.get("cci") and a.get("oisst"):
            d = [(MON[i], a["cci"]["c"][i], a["oisst"]["c"][i]) for i in range(12)
                 if abs(a["cci"]["c"][i] - a["oisst"]["c"][i]) > DIFF_C]
            if d:
                warns["sources"].append(f"{name}: CCI vs OISST differ by more than {DIFF_C} °C in "
                                        + ", ".join(f"{m} ({x:.1f} vs {y:.1f})" for m, x, y in d))
        cold = [f"{MON[m - 1]} {c[m - 1]:.1f}" for m in s["months"] if c[m - 1] < 18]
        warm = [f"{MON[i]} {c[i]:.1f}" for i in range(12) if i + 1 not in s["months"] and c[i] >= 22]
        if cold:
            warns["months"].append(f"{name}: swim month(s) under 18 °C: {', '.join(cold)}")
        if warm:
            warns["months"].append(f"{name}: untagged month(s) at 22 °C or more: {', '.join(warm)}")
        warns["notes"].extend(note_warnings(name, lat, s))
    if set(spots) - {CI.slug(r[0]) for r in rows if r[2]["body"] == "sea"}:
        errs.append(f"data/sea-temp.json has spots for non-sea cities: "
                    f"{sorted(set(spots) - {CI.slug(r[0]) for r in rows if r[2]['body'] == 'sea'})}")

    total = sum(len(v) for v in warns.values())
    if not quiet:
        titles = {"null": "No sea temperature", "sources": "CCI and OISST disagree",
                  "months": "Swim months vs water temperature (editorial months, not changed)",
                  "notes": "Notes that quote a different water temperature"}
        for k, t in titles.items():
            if warns[k]:
                print(f"\n{t} ({len(warns[k])}):")
                for x in warns[k]:
                    print("  - " + x)
    if errs:
        print("\nsea temperature: FAILED\n  " + "\n  ".join(errs))
        sys.exit(1)
    print(f"\nsea temperature: OK, {nsea} sea swim cities checked; {total} warning(s) for editorial review"
          + (" (run scripts/check_sea_temp.py to list them)" if quiet else ""))


if __name__ == "__main__":
    main()
