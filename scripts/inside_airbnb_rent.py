#!/usr/bin/env python3
"""Mode 1 rent ("month-long Airbnb"): nightly-price summary from Inside Airbnb's published listings.csv.gz.

  python3 scripts/inside_airbnb_rent.py lisbon bangkok mexico-city   # download (cached) + summarise
  python3 scripts/inside_airbnb_rent.py --spotcheck lisbon bangkok mexico-city   # print spot-check tables (markdown)

Writes data/rent-samples/inside-airbnb/<slug>.json (summary only, never listing rows, except a
handful of public listing ids picked for a hand check). Raw files are cached OUTSIDE git in
~/monsoon-evidence-archive/inside-airbnb/ (override MONSOON_EVIDENCE_ARCHIVE). Stdlib only.

Source and terms: https://insideairbnb.com/get-the-data/ , data under CC BY 4.0, credit Inside Airbnb,
city and scrape date. Download each file once; this script reuses the cached copy.
Filters (mode 1): room_type Entire home/apt; bedrooms 0 or 1; price present; minimum_nights <= 31;
has_availability = t and availability_365 > 0; last_review within 365 days before the scrape.
Then the lowest and highest 1% of nightly prices are dropped as outliers.
The price is the nightly price BEFORE Airbnb's monthly discount, cleaning fee and service fee.
"""
import csv, gzip, hashlib, json, os, re, sys, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "rent-samples", "inside-airbnb")
ARCH = os.path.join(os.environ.get("MONSOON_EVIDENCE_ARCHIVE", os.path.expanduser("~/monsoon-evidence-archive")), "inside-airbnb")
BASE = "https://data.insideairbnb.com/"
# slug -> (path on data.insideairbnb.com as listed on /get-the-data/ on 2026-11-29, ISO currency of `price`, dataset label)
CITIES = {
    "lisbon": ("portugal/lisbon/lisbon/2026-09-19", "EUR", "Lisbon, Portugal"),
    "bangkok": ("thailand/central-thailand/bangkok/2026-09-22", "THB", "Bangkok, Central Thailand, Thailand"),
    "mexico-city": ("mexico/df/mexico-city/2026-09-23", "MXN", "Mexico City, Mexico"),
}
FX_URL = "https://open.er-api.com/v6/latest/USD"  # the feed the cost-evidence store and the rent trial cite
MIN_NIGHTS_MAX, MONTHLY_MIN = 31, 28


def pct(xs, p):
    xs = sorted(xs)
    k = (len(xs) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(xs) - 1)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def fetch_cached(slug):
    path, _, _ = CITIES[slug]
    os.makedirs(ARCH, exist_ok=True)
    name = f"{slug}-{path.rsplit('/', 1)[1]}-listings.csv.gz"
    dest = os.path.join(ARCH, name)
    url = BASE + path + "/data/listings.csv.gz"
    if not os.path.exists(dest):
        req = urllib.request.Request(url, headers={"User-Agent": "monsoon-research/1.0 (download once)"})
        with urllib.request.urlopen(req, timeout=300) as r, open(dest + ".part", "wb") as f:
            f.write(r.read())
        os.replace(dest + ".part", dest)
    sha = hashlib.sha256(open(dest, "rb").read()).hexdigest()
    return dest, url, sha


def get_fx():
    d = json.load(urllib.request.urlopen(urllib.request.Request(FX_URL, headers={"User-Agent": "monsoon-research/1.0"}), timeout=30))
    day = datetime.datetime.strptime(d["time_last_update_utc"], "%a, %d %b %Y %H:%M:%S %z").date().isoformat()
    return d["rates"], day


def money(s):
    s = re.sub(r"[^0-9.]", "", s or "")
    return float(s) if s else None


def summarise(slug, fx_rates, fx_day):
    path, cur, label = CITIES[slug]
    dest, url, sha = fetch_cached(slug)
    scrape = path.rsplit("/", 1)[1]
    scrape_d = datetime.date.fromisoformat(scrape)
    rows = list(csv.DictReader(gzip.open(dest, "rt", encoding="utf-8")))
    funnel = {"total": len(rows)}
    r = [x for x in rows if x["room_type"] == "Entire home/apt"]; funnel["entireHomeApt"] = len(r)
    r = [x for x in r if x["bedrooms"] in ("0", "1")]; funnel["studioOrOneBedroom"] = len(r)
    r = [x for x in r if money(x["price"])]; funnel["hasPrice"] = len(r)
    r = [x for x in r if x["minimum_nights"].isdigit() and int(x["minimum_nights"]) <= MIN_NIGHTS_MAX]; funnel["minNightsLe31"] = len(r)
    r = [x for x in r if x["has_availability"] == "t" and x["availability_365"].isdigit() and int(x["availability_365"]) > 0]; funnel["hasAvailability"] = len(r)
    cutoff = scrape_d - datetime.timedelta(days=365)
    r = [x for x in r if x["last_review"] and datetime.date.fromisoformat(x["last_review"]) >= cutoff]; funnel["reviewedLast12Months"] = len(r)
    prices = [money(x["price"]) for x in r]
    lo, hi = pct(prices, .01), pct(prices, .99)
    kept = [x for x in r if lo <= money(x["price"]) <= hi]; funnel["keptAfterTrim1pct"] = len(kept)
    per = fx_rates[cur]

    def block(rs):
        ps = [money(x["price"]) for x in rs]
        q = {k: pct(ps, p) for k, p in (("p25", .25), ("median", .5), ("p75", .75))}
        return {"n": len(rs),
                "nightlyLocal": {k: round(v, 2) for k, v in q.items()},
                "nightlyUsd": {k: round(v / per, 2) for k, v in q.items()},
                "monthlyUsdNightlyX30": {k: round(v / per * 30) for k, v in q.items()}}

    out = {
        "slug": slug, "mode": "airbnbMonthly", "source": "Inside Airbnb listings.csv.gz",
        "dataset": label, "sourceUrl": url, "sourcePage": "https://insideairbnb.com/get-the-data/",
        "licence": "CC BY 4.0, credit Inside Airbnb (https://insideairbnb.com/), city and scrape date",
        "scrapeDate": scrape, "downloadedOn": datetime.date.today().isoformat(), "sha256": sha,
        "currency": cur, "fx": {cur: {"perUSD": per, "source": "open.er-api.com/v6/latest/USD", "date": fx_day}},
        "priceMeaning": "nightly price in local currency as of the scrape, BEFORE Airbnb's monthly discount, cleaning fee and service fee; monthly = nightly x 30 is NOT a true month-long price",
        "filters": {"room_type": "Entire home/apt", "bedrooms": "0 or 1", "price": "present", "minimum_nights": "<= 31",
                    "availability": "has_availability = t and availability_365 > 0",
                    "signOfLife": f"last_review on or after {cutoff.isoformat()} (365 days before scrape)",
                    "outliers": "lowest and highest 1% of nightly prices dropped (kept range inclusive)"},
        "trimBoundsLocal": {"p1": round(lo, 2), "p99": round(hi, 2)},
        "funnel": funnel,
        "all": block(kept),
        "minNights28plus": None,
        "storedRentUsd": None,
    }
    m28 = [x for x in kept if int(x["minimum_nights"]) >= MONTHLY_MIN]
    out["minNights28plusCount"] = len(m28)
    if len(m28) >= 20:
        out["minNights28plus"] = block(m28)
    else:
        out["minNights28plusNote"] = f"only {len(m28)} kept listings have minimum_nights >= 28 (need 20), not summarised"
    try:
        out["storedRentUsd"] = json.load(open(os.path.join(ROOT, "data", "cost-evidence", slug + ".json")))["components"]["rent"]["usd"]
    except Exception:
        pass
    # spot check: 2 listings nearest each of p25, median, p75 (kept set); public ids only, no host fields
    spot = []
    for tag in ("p25", "median", "p75"):
        target = out["all"]["nightlyLocal"][tag]
        used = {s["id"] for s in spot}
        near = sorted((x for x in kept if x["id"] not in used), key=lambda x: (abs(money(x["price"]) - target), x["id"]))[:2]
        for x in near:
            spot.append({"near": tag, "id": x["id"], "url": f"https://www.airbnb.com/rooms/{x['id']}",
                         "neighbourhood": x["neighbourhood_cleansed"], "bedrooms": int(x["bedrooms"]),
                         "minimumNights": int(x["minimum_nights"]),
                         "nightlyLocal": money(x["price"]), "nightlyUsd": round(money(x["price"]) / per, 2),
                         "scrapeDate": x["last_scraped"]})
    out["spotCheck"] = spot
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, slug + ".json"), "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False); f.write("\n")
    return out


def main():
    slugs = [a for a in sys.argv[1:] if not a.startswith("--")] or list(CITIES)
    rates, day = get_fx()
    for s in slugs:
        o = summarise(s, rates, day)
        a = o["all"]
        print(f"{s:12} kept {a['n']}/{o['funnel']['total']}  median nightly {a['nightlyLocal']['median']} {o['currency']} "
              f"= ${a['nightlyUsd']['median']}  x30 ${a['monthlyUsdNightlyX30']['median']}  stored ${o['storedRentUsd']}  "
              f"min28+: {o['minNights28plusCount']}")


if __name__ == "__main__":
    main()
