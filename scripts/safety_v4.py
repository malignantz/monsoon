#!/usr/bin/env python3
"""Safety v4 — full-catalog recompute.

Reads:
  data/travel-data.json           (cities + settings; advisory fields reused)
  data/safety-inputs.json         (per-city inputs for legacy cities)
  data/worldbank-homicide.json    (country homicide baseline, cached)
  data/wrp-violent-crime.json     (country crime-survey baseline, cached;
                                   Lloyd's Register Foundation World Risk Poll)
  data/worldbank-road-deaths.json (country road deaths, cached)
  data/wps-community-safety.json  (country women's feel-safe baseline, cached;
                                   Gallup World Poll via Georgetown WPS Index)

Writes the v4 safety object for every LEGACY city and refreshes each month's
qolBase/qol/value with the same formulas as scripts/rebake_scores.py.

Cities added through scripts/add_city.py ("managed": they have a
data/cities/<slug>.json) are skipped here: add_city.py bakes their safety with
compute_safety() below from the per-city file, so this script can never clobber
them. Rerunning this script on unchanged inputs is byte-identical.

    Violent = curve(homicides /100k; a sourced city or state figure, else the
              country baseline)
    Crime   = mean(curve(% harmed by violent crime, self or someone known),
                   curve(% very worried about it))          [country survey]
              + crimeAdj   (hand-set city adjustment, at most +/-15)
    Road    = curve(road deaths /100k, country)
    Safety  = round(clamp(0.45*Violent + 0.40*Crime + 0.15*Road + visitorAdj))

visitorAdj is a hand-set number of points from -8 to +5 for the gap between
what residents and visitors face. A positive visitorAdj is dropped when the
homicide figure is already a local one below the national rate: the calm is in
the figure, and counting it again was the v3 double count (Mérida scored 99).

womensSafety is displayed only (not in the score), unchanged from v3:
clamp(womens_curve(country CS%) + womensAdj, 0, 100).

The advisory never changes a score; localLevel >= 3 yields a badge.
History of the v3 formula and why it was replaced:
docs/data-changes/2026-12-07-safety-v4.md.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "travel-data.json")
INPUTS = os.path.join(ROOT, "data", "safety-inputs.json")
WB = os.path.join(ROOT, "data", "worldbank-homicide.json")
WRP = os.path.join(ROOT, "data", "wrp-violent-crime.json")
ROAD = os.path.join(ROOT, "data", "worldbank-road-deaths.json")
WPS = os.path.join(ROOT, "data", "wps-community-safety.json")

METHOD_DATE = "2026-12"
W_VIOLENT, W_CRIME, W_ROAD = 0.45, 0.40, 0.15
CRIME_ADJ_MAX = 15
# The survey asks about violent crime only. Theft, which it does not see, pulls every
# city down a little: this shift centres the hand adjustments on zero (measured 2026-12-07
# across the 111 cities that had a hand-set property value).
CRIME_LEVEL_SHIFT = -5
VISITOR_MIN, VISITOR_MAX = -8, 5
CURVE = [(1, 100), (5, 80), (10, 65), (30, 35), (60, 10)]
HARMED_CURVE = [(5, 95), (15, 80), (25, 62), (35, 45), (50, 25)]
WORRIED_CURVE = [(10, 95), (30, 78), (50, 60), (70, 42), (80, 35)]
ROAD_CURVE = [(2, 100), (5, 90), (10, 72), (15, 55), (20, 42), (30, 20)]
WOMENS_CURVE = [(20, 35), (40, 52), (60, 63), (75, 74), (90, 88)]
# One definition of the bands: the label, the Min safety filter and the trip
# planner all read settings.safety_bands, which main() writes from this list.
BANDS = [(88, "Very safe"), (80, "Safe"), (68, "Fairly safe"), (55, "Take care"), (0, "Use caution")]
WPS_URL = "https://giwps.georgetown.edu/the-index/"
WB_HOMICIDE_URL = "https://data.worldbank.org/indicator/VC.IHR.PSRC.P5"
HOMICIDE_SCOPES = ("city", "state")

# our country label -> WPS Index country name, where they differ
WPS_NAME = {
    'Bosnia & Herzegovina': 'Bosnia and Herzegovina',
    'Czech Republic': 'Czechia',
    'Sicily': 'Italy',
    'Turkey': 'Türkiye',
    'Vietnam': 'Viet Nam',
}
# our country label -> World Risk Poll country name, where they differ
WRP_NAME = {
    'Bosnia & Herzegovina': 'Bosnia and Herzegovina',
    'Czech Republic': 'Czechia',
    'Sicily': 'Italy',
    'Turkey': 'Türkiye',
}

COUNTRY_ISO = {
 'Albania':'ALB','Argentina':'ARG','Armenia':'ARM','Australia':'AUS','Austria':'AUT',
 'Bosnia & Herzegovina':'BIH','Brazil':'BRA','Bulgaria':'BGR','Cambodia':'KHM','Chile':'CHL',
 'Colombia':'COL','Costa Rica':'CRI','Croatia':'HRV','Cyprus':'CYP','Czech Republic':'CZE',
 'Denmark':'DNK','Ecuador':'ECU','Estonia':'EST','Finland':'FIN','France':'FRA','Georgia':'GEO',
 'Germany':'DEU','Greece':'GRC','Guatemala':'GTM','Hungary':'HUN','Indonesia':'IDN','Ireland':'IRL',
 'Italy':'ITA','Latvia':'LVA','Lithuania':'LTU','Malaysia':'MYS','Malta':'MLT','Mexico':'MEX',
 'Montenegro':'MNE','Morocco':'MAR','Netherlands':'NLD','New Zealand':'NZL','North Macedonia':'MKD',
 'Norway':'NOR','Panama':'PAN','Peru':'PER','Philippines':'PHL','Poland':'POL','Portugal':'PRT',
 'Romania':'ROU','Serbia':'SRB','Sicily':'ITA','Slovakia':'SVK','Slovenia':'SVN','South Africa':'ZAF',
 'Spain':'ESP','Sweden':'SWE','Switzerland':'CHE','Taiwan':'TWN','Thailand':'THA','Turkey':'TUR',
 'United Kingdom':'GBR','Uruguay':'URY','Vietnam':'VNM',
 'Canada':'CAN','Japan':'JPN','Kazakhstan':'KAZ','South Korea':'KOR',
}


def piecewise(curve, x):
    """Linear between the curve's points, flat beyond its ends."""
    if x <= curve[0][0]:
        return float(curve[0][1])
    for (x0, y0), (x1, y1) in zip(curve, curve[1:]):
        if x <= x1:
            return y0 + (x - x0) / (x1 - x0) * (y1 - y0)
    return float(curve[-1][1])


def violent_sub(rate):
    if rate <= CURVE[-1][0]:
        return piecewise(CURVE, rate)
    r_last, s_last = CURVE[-1]
    return max(s_last - (rate - r_last) * 0.1, 2.0)


def womens_baseline(cs):
    return piecewise(WOMENS_CURVE, cs)


def crime_baseline(harmed, very_worried):
    return (piecewise(HARMED_CURVE, harmed) + piecewise(WORRIED_CURVE, very_worried)) / 2 + CRIME_LEVEL_SHIFT


def label_for(score):
    for floor, label in BANDS:
        if score >= floor:
            return label
    return BANDS[-1][1]


def qol_floor(score, th, lo):
    return 1.0 if score >= th else round(lo + (1 - lo) * (score / th), 4)


def load_refs():
    """The cached country tables compute_safety() reads."""
    j = lambda p: json.load(open(p))
    return {"homicide": j(WB), "wrp": j(WRP), "road": j(ROAD), "wps": j(WPS)["countries"]}


def country_homicide(country, wb, iso3=None):
    iso = COUNTRY_ISO.get(country) or iso3
    rec = wb.get(iso, {})
    if rec.get("rate") is None:
        raise SystemExit(f"no homicide baseline for {country}/{iso} — add it to data/worldbank-homicide.json "
                         "(World Bank VC.IHR.PSRC.P5)")
    return rec


def homicide_for(country, m, wb, iso3=None):
    """The homicide figure used and the national one beside it.

    A local override must name its geography, year and a URL that shows the number;
    scope is "city" (municipality or metro) or "state" (state, province, department).
    """
    nat = country_homicide(country, wb, iso3)
    ho = m.get("homicideOverride")
    if ho:
        if ho.get("scope") not in HOMICIDE_SCOPES or not ho.get("url") or not ho.get("geography"):
            raise SystemExit(f"homicideOverride for a city in {country} needs scope city|state, geography and url: {ho}")
        return {"homicideRate": ho["rate"], "scope": ho["scope"], "geography": ho["geography"],
                "year": str(ho["year"]), "source": ho["source"], "url": ho["url"],
                "countryRate": nat["rate"]}
    return {"homicideRate": nat["rate"], "scope": "country", "geography": country, "year": str(nat["year"]),
            "source": nat.get("source") or f"World Bank / UNODC intentional homicides {nat['year']} ({country})",
            "url": nat.get("url") or WB_HOMICIDE_URL, "countryRate": nat["rate"]}


def compute_safety(name, country, m, adv, settings, refs, prev=None, iso3=None, as_of=METHOD_DATE, consulted=None):
    """The v4 safety object for one city.

    m    = per-city inputs in the safety-inputs.json shape (crimeAdj, visitorAdj, womensAdj, ...)
    adv  = advisory fields: advisory, advisoryLevel, regionalLevel, risks, source, url, date
    refs = load_refs()
    prev = the city's current safety object (its narrative is preserved), or None.
    consulted = [{title, url}] read for the hand-set adjustments, shown as links.
    """
    th, lo = settings["safety_floor_threshold"], settings["safety_floor_min"]
    iso = COUNTRY_ISO.get(country) or iso3

    violent = homicide_for(country, m, refs["homicide"], iso3)
    vsub = round(violent_sub(violent["homicideRate"]), 1)

    wrp = refs["wrp"]["countries"].get(WRP_NAME.get(country, country))
    if not wrp:
        raise SystemExit(f"no World Risk Poll baseline for {name} ({country})")
    cbase = round(crime_baseline(wrp["harmed"], wrp["veryWorried"]), 1)
    cadj = m.get("crimeAdj", 0)
    if abs(cadj) > CRIME_ADJ_MAX:
        raise SystemExit(f"{name}: crimeAdj {cadj} is outside +/-{CRIME_ADJ_MAX}")
    csub = round(max(0, min(100, cbase + cadj)), 1)

    road = refs["road"]["countries"].get(iso)
    if not road:
        raise SystemExit(f"no road-death figure for {name} ({country}/{iso})")
    rsub = round(piecewise(ROAD_CURVE, road["rate"]), 1)

    wps_rec = refs["wps"].get(WPS_NAME.get(country, country), {})
    cs = wps_rec.get("communitySafety")
    if cs is None:
        raise SystemExit(f"no WPS community-safety baseline for {name} ({country})")
    wbase = round(womens_baseline(cs), 1)
    wadj = m.get("womensAdj", 0)
    wsub = int(round(max(0, min(100, wbase + wadj))))

    vadj = m.get("visitorAdj", 0)
    if not VISITOR_MIN <= vadj <= VISITOR_MAX:
        raise SystemExit(f"{name}: visitorAdj {vadj} is outside {VISITOR_MIN}..{VISITOR_MAX}")
    # No bonus on top of a local homicide figure that is already below the national one.
    already_local = violent["scope"] != "country" and violent["homicideRate"] < violent["countryRate"]
    applied = 0 if (vadj > 0 and already_local) else vadj

    base = W_VIOLENT * vsub + W_CRIME * csub + W_ROAD * rsub
    score = int(round(max(0, min(100, base + applied))))
    floor = qol_floor(score, th, lo)
    local_level = m.get("localLevel", adv.get("regionalLevel", adv.get("advisoryLevel", 1)))
    local_area = m.get("localArea")
    wrp_meta, road_meta = refs["wrp"]["_meta"], refs["road"]["_meta"]

    new = {
        "score": score, "base": round(base, 1), "label": label_for(score),
        "method": "v4", "asOf": max(as_of, METHOD_DATE), "qolFloor": floor,
        "violent": {"sub": vsub, **violent},
        "crime": {"sub": csub, "baseline": cbase, "adj": cadj, "harmed": wrp["harmed"],
                  "veryWorried": wrp["veryWorried"], "scope": "country", "note": m.get("propertyNote", ""),
                  "dataSource": "Lloyd's Register Foundation World Risk Poll 2025", "url": wrp_meta["url"]},
        "road": {"sub": rsub, "deathsPer100k": road["rate"], "year": str(road["year"]), "scope": "country",
                 "source": road.get("source") or "WHO estimate via World Bank (SH.STA.TRAF.P5)",
                 "url": road.get("url") or road_meta["url"]},
        "womensSafety": {"sub": wsub, "baseline": wbase, "cs": cs, "adj": wadj, "scope": "country",
                         "source": m.get("womensSafetyNote", ""),
                         "dataSource": "Gallup World Poll women's feel-safe %, via Georgetown WPS Index 2025/26",
                         "url": WPS_URL},
        "visitor": {"adj": vadj, "applied": applied, "rationale": m.get("touristRationale", ""),
                    "tags": m.get("touristTags", [])},
        "consulted": [{"title": c["title"], "url": c["url"]} for c in (consulted or []) if c.get("url")],
        "advisory": adv.get("advisory"), "advisoryLevel": adv.get("advisoryLevel"),
        "regionalLevel": adv.get("regionalLevel"),
        "advisoryLocal": {"level": local_level, "area": local_area},
        "badge": ({"level": local_level,
                   "text": f"Level {local_level} — {'Do not travel' if local_level >= 4 else 'Reconsider travel'}",
                   "area": local_area} if local_level >= 3 else None),
        "risks": adv.get("risks", []), "source": adv.get("source"), "url": adv.get("url"), "date": adv.get("date"),
        "note": (f"v4: violent {vsub} (homicide {violent['homicideRate']}/100k, {violent['scope']}) x{W_VIOLENT} "
                 f"+ crime {csub} (country {cbase}, city {cadj:+d}) x{W_CRIME} + road {rsub} x{W_ROAD} "
                 f"-> base {round(base, 1)}, visitor {applied:+d} -> {score}."),
    }
    if prev and prev.get("narrative"):
        new["narrative"] = prev["narrative"]
    return new


def refresh_month_scores(c, settings):
    """qolBase/qol/value for every month from stored components (same formulas as rebake_scores.py)."""
    s = settings
    qw = (s["q_weather"], s["q_safety"], s["q_air"], s["q_season"], s["q_event"])
    score, floor = c["safety"]["score"], c["safety"]["qolFloor"]
    for mo in c["months"]:
        qb = (qw[0] * mo["weather"] + qw[1] * score + qw[2] * mo["air"]
              + qw[3] * mo["seasonScore"] + qw[4] * mo["eventScore"])
        mo["qolBase"] = round(qb, 1)
        mo["qol"] = round(floor * qb, 1)
        mo["value"] = round(mo["qol"] / (mo["cost2"] / 1000) ** s["value_cost_exponent"], 2)


def write_settings(s):
    """The method block and the bands every reader (label, filter, planner) shares."""
    for old in ("safety_v3",):
        s.pop(old, None)
    s["safety_bands"] = [{"min": lo, "label": label} for lo, label in BANDS]
    s["safety_v4"] = {
        "w_violent": W_VIOLENT, "w_crime": W_CRIME, "w_road": W_ROAD,
        "crime_adj_max": CRIME_ADJ_MAX, "visitor_adj_min": VISITOR_MIN, "visitor_adj_max": VISITOR_MAX,
        "homicide_curve": CURVE, "harmed_curve": HARMED_CURVE, "worried_curve": WORRIED_CURVE,
        "road_curve": ROAD_CURVE, "womens_cs_curve": WOMENS_CURVE,
        "method": ("Safety = round(clamp(w_violent*Violent + w_crime*Crime + w_road*Road + visitorAdj, 0, 100)). "
                   "Violent: intentional homicides /100k through a curve (a sourced city or state figure where one "
                   "exists, else the World Bank country figure). Crime: the country's World Risk Poll answers on "
                   "violent crime (harmed, self or someone known; very worried) through two curves, averaged, plus a "
                   "hand-set city adjustment of at most 15 points. Road: country road deaths /100k through a curve. "
                   "visitorAdj: hand-set, -8 to +5 points; a positive value is dropped when the homicide figure is a "
                   "local one already below the national rate. womensSafety is shown beside the score, not in it. "
                   "The State Department advisory never changes a score; localLevel>=3 yields a badge."),
        "status": "full-catalog",
    }
    s["safety_source"] = ("Safety v4: World Bank/UNODC homicide rates (sourced city or state figures where they exist), "
                          "Lloyd's Register Foundation World Risk Poll 2025 crime survey, WHO road-death estimates via "
                          "the World Bank, and two bounded hand-set city adjustments. Reviewed 2026-12.")
    s["safety_score_method"] = ("0-100, higher is safer. 0.45*Violent(homicide curve) + 0.40*Crime(country survey + city "
                                "adjustment of at most 15) + 0.15*Road(road-death curve), plus a visitor adjustment of "
                                "-8 to +5 points. Advisory Level 3/4 is a badge, not a cap. Women's safety is a "
                                "separate signal.")


def main():
    d = json.load(open(DATA))
    inputs = json.load(open(INPUTS))
    refs = load_refs()
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from city_inputs import managed_names
    managed = managed_names()

    s = d["settings"]
    write_settings(s)

    rows, skipped = [], []
    for c in d["cities"]:
        name = c["name"]
        if name in managed:
            skipped.append(name)
            continue
        sf = c["safety"]
        old = sf.get("score")
        c["safety"] = compute_safety(name, c["country"], inputs[name], sf, s, refs, prev=sf)
        refresh_month_scores(c, s)
        n = c["safety"]
        rows.append((name, c["country"], old, n["score"], n["violent"]["sub"], n["crime"]["sub"],
                     n["road"]["sub"], n["visitor"]["applied"], n["violent"]["scope"]))

    json.dump(d, open(DATA, "w"), indent=2, ensure_ascii=False)
    rows.sort(key=lambda r: -r[3])
    print(f"\n{'City':28}{'Country':22}{'old':>4}{'new':>5}{'V':>7}{'C':>6}{'R':>6}{'vis':>5}  scope")
    for name, ctry, old, new, v, cr, r, vis, scope in rows:
        print(f"{name:28}{ctry:22}{str(old):>4}{new:>5}{v:>7}{cr:>6}{r:>6}{vis:>+5}  {scope}")
    print(f"\nwrote {os.path.relpath(DATA, ROOT)} — {len(rows)} cities"
          + (f"; skipped {len(skipped)} managed by add_city.py" if skipped else ""))


if __name__ == "__main__":
    main()
