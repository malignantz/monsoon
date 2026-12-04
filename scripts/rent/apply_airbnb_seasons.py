#!/usr/bin/env python3
"""Set each city's 12-month rent index (accomSeasonality.values) from the four Airbnb passes.
See docs/data-changes/2026-12-04-airbnb-seasons.md.

  python3 scripts/rent/apply_airbnb_seasons.py            # dry run: one line per city
  python3 scripts/rent/apply_airbnb_seasons.py --write    # rewrite data/cost-evidence/*.json

Passes (data/rent-samples/airbnb-monthly/): 2026-12-flex (Feb-Mar, the base), -may (May-Jun),
-aug (Aug-Sep), -oct (Oct-Nov). A window counts as measured only when both it and Feb-Mar have
state "ok". The index is relative to Feb-Mar = 1.0:
  Feb, Mar = 1.0; May, Jun = r_may; Aug, Sep = r_aug; Oct, Nov = r_oct   (r = window p40 / Feb-Mar p40)
  Apr = mean(1, r_may); Jul = mean(r_may, r_aug)
  Dec, Jan: not measured. Straight line from r_oct back to 1.0 (Dec = 2/3 r_oct + 1/3, Jan = 1/3 r_oct + 2/3)
    times the hand curve's own holiday bump (hand value / the same line drawn on the hand curve), bump clamped 0.9-1.4.
  A window that is not measured uses the hand curve's own ratio (hand window mean / hand Feb-Mar mean), clamped 0.8-1.5.
  Every value is clamped 0.7-2.5 and rounded to 2 decimals.

Safe to re-run when the summaries are refreshed: the hand curve is taken from accomSeasonality.previous.values
once it exists (never overwritten), otherwise from the current values. Cities with no measured Feb-Mar rent
(hand estimate such as Ipoh, or not in the pass) keep their curve untouched.
Then: python3 scripts/build_costs.py build && python3 scripts/rebake_scores.py --write"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from city_inputs import slug  # noqa: E402

BASE = "2026-12-flex"
WINDOWS = {"may": ("2026-12-flex-may", [5, 6]), "aug": ("2026-12-flex-aug", [8, 9]), "oct": ("2026-12-flex-oct", [10, 11])}
DOC = ("Rent-only index, Jan..Dec, February and March = 1.0. May-Jun, Aug-Sep and Oct-Nov come from Airbnb searches for "
       "those months; Apr and Jul are the midpoint of their neighbours; Dec and Jan are estimated (not measured). "
       "A window that could not be measured uses the earlier hand curve's own ratio (see windows).")


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


def load(pid):
    return json.load(open(os.path.join(ROOT, "data", "rent-samples", "airbnb-monthly", pid + ".json")))["cities"]


def compute(hand, base, wins):
    """hand: 12 hand values; base: Feb-Mar summary; wins: {name: summary or None}. Returns (values, windows record)."""
    hfm = (hand[1] + hand[2]) / 2
    rec, r = {}, {}
    for name, (pid, months) in WINDOWS.items():
        w = wins.get(name)
        hand_ratio = sum(hand[m - 1] for m in months) / len(months) / hfm
        ok = bool(w) and w.get("state") == "ok" and base.get("state") == "ok"
        if ok:
            r[name] = w["p40Usd"] / base["p40Usd"]
            rec[name] = {"months": months, "ratio": round(r[name], 3), "measured": True, "p40Usd": w["p40Usd"], "kept": w["kept"]}
        else:
            r[name] = clamp(hand_ratio, 0.8, 1.5)
            rec[name] = {"months": months, "ratio": round(r[name], 3), "measured": False, "source": "hand curve",
                         "state": (w or {}).get("state", "not in pass"), "kept": (w or {}).get("kept", 0)}
    # holiday bump from the hand curve
    h_on = (hand[9] + hand[10]) / 2
    dec_line = (2 * h_on + hfm) / 3
    jan_line = (h_on + 2 * hfm) / 3
    bump_dec = clamp(hand[11] / dec_line, 0.9, 1.4)
    bump_jan = clamp(hand[0] / jan_line, 0.9, 1.4)
    v = [0] * 12
    v[1] = v[2] = 1.0
    v[4] = v[5] = r["may"]
    v[7] = v[8] = r["aug"]
    v[9] = v[10] = r["oct"]
    v[3] = (1.0 + r["may"]) / 2
    v[6] = (r["may"] + r["aug"]) / 2
    v[11] = (2 * r["oct"] + 1) / 3 * bump_dec
    v[0] = (r["oct"] + 2) / 3 * bump_jan
    vals = [round(clamp(x, 0.7, 2.5), 2) for x in v]
    vals[1] = vals[2] = 1.0
    rec["decJan"] = {"measured": False, "method": "straight line from the Oct-Nov index to 1.0 times the hand curve's holiday bump",
                     "bumpDec": round(bump_dec, 3), "bumpJan": round(bump_jan, 3)}
    return vals, rec


def block(indent, values, extra, previous):
    """Render the accomSeasonality object in the store's hand-aligned style."""
    i1, i2 = indent + "  ", indent + "    "
    lines = [f'{indent}"accomSeasonality": {{', f'{i1}"_doc": {json.dumps(DOC, ensure_ascii=False)},',
             f'{i1}"values": {json.dumps(values)},',
             f'{i1}"method": "airbnb-windows",',
             f'{i1}"passes": {json.dumps(extra["passes"])},',
             f'{i1}"base": {json.dumps(extra["base"])},',
             f'{i1}"windows": {{']
    ws = list(extra["windows"].items())
    for k, (name, w) in enumerate(ws):
        lines.append(f'{i2}{json.dumps(name)}: {json.dumps(w, ensure_ascii=False)}{"," if k < len(ws) - 1 else ""}')
    lines.append(f'{i1}}},')
    lines.append(f'{i1}"previous": {json.dumps(previous)}')
    lines.append(f"{indent}}},")
    return "\n".join(lines)


def main():
    write = "--write" in sys.argv
    base_c = load(BASE)
    win_c = {n: load(pid) for n, (pid, _) in WINDOWS.items()}
    store = os.path.join(ROOT, "data", "cost-evidence")
    changed = fell = 0
    rows = []
    for f in sorted(os.listdir(store)):
        if not f.endswith(".json") or f.startswith("_"):
            continue
        path = os.path.join(store, f)
        text = open(path).read()
        ev = json.load(open(path))
        s = slug(ev["city"])
        rent = ev["components"]["rent"]
        b = base_c.get(s)
        if rent.get("estimate") or not b or b.get("state") != "ok" or (rent.get("pass") or {}).get("id") != BASE:
            print(f"  keep {s:28} (no measured Feb-Mar rent; curve untouched)")
            continue
        acc = ev["accomSeasonality"]
        hand = (acc.get("previous") or {}).get("values") or acc["values"]
        wins = {n: win_c[n].get(s) for n in WINDOWS}
        vals, rec = compute(hand, b, wins)
        extra = {"passes": [BASE] + [WINDOWS[n][0] for n in WINDOWS],
                 "base": {"months": [2, 3], "p40Usd": b["p40Usd"], "kept": b["kept"]}, "windows": rec}
        previous = acc.get("previous") or {"values": hand}
        new_acc = {"_doc": DOC, "values": vals, "method": "airbnb-windows", "passes": extra["passes"],
                   "base": extra["base"], "windows": rec, "previous": previous}
        n_fb = sum(1 for n in WINDOWS if not rec[n]["measured"])
        fell += n_fb
        rows.append((s, n_fb, vals, hand))
        if acc == new_acc:
            continue
        changed += 1
        print(f"  set  {s:28} fallback {n_fb}  {vals}")
        if not write:
            continue
        ev["accomSeasonality"] = new_acc
        indent1 = json.dumps(json.loads(text), indent=1, ensure_ascii=False)
        if indent1 + ("\n" if text.endswith("\n") else "") == text:
            out = json.dumps(ev, indent=1, ensure_ascii=False) + ("\n" if text.endswith("\n") else "")
        else:
            m = re.search(r'^( *)"accomSeasonality": \{\n.*?\n\1\},\n', text, re.S | re.M)
            if not m:
                raise SystemExit(f"{f}: accomSeasonality block not found in the expected layout; edit by hand")
            out = text[:m.start()] + block(m.group(1), vals, extra, previous) + "\n" + text[m.end():]
        if json.loads(out) != ev:
            raise SystemExit(f"{f}: rewrite check failed")
        with open(path, "w") as fh:
            fh.write(out)
    print(f"{changed} cities updated, {len(rows)} measured-base cities, {fell} city-windows on the hand curve" + ("" if write else " (dry run)"))
    if write and changed:
        print("next: python3 scripts/build_costs.py build && python3 scripts/rebake_scores.py --write")


if __name__ == "__main__":
    main()
