#!/usr/bin/env python3
"""Monthly sea temperature at each city's sea swim spot (display only, never scored).

Every city whose swim.body is "sea" carries a hand-placed swim.spot {lat, lng, note}:
the beach named in swim.name, just offshore, not the city centre. This script finds
the nearest valid sea cell to each spot and writes swim.water

    {"c": [12 monthly means, Jan..Dec, deg C, 1 decimal], "src": <source key>,
     "cell": [cell-centre lat, lng], "km": <spot-to-cell distance>}

into the inputs (data/swim-inputs.json for the original cities, data/cities/<slug>.json
for add_city.py cities). scripts/add_swim.py and scripts/add_city.py carry it into
data/travel-data.json. The audit trail (both sources, cells, distances, policy notes)
goes to data/sea-temp.json, which scripts/check_sea_temp.py reads.

Sources, in order of preference:
  sst-cci-clim3  ESA SST_cci Climatology v3.0 (1991-2020, 0.05 deg, daily, 20 cm depth),
                 CC BY 4.0, read point by point over CEDA OPeNDAP. Monthly value = mean
                 of the daily climatology on days 8, 15 and 22. Nearest valid cell within
                 10 km. OFF unless --allow-ceda is given: on 2026-12-31 the robots.txt of
                 dap.ceda.ac.uk and data.ceda.ac.uk was "User-agent: * / Disallow: /",
                 while CEDA's help pages invite scripted OPeNDAP and wget use. The repo
                 rule is not to automate against robots.txt, so this needs an explicit
                 decision. See docs/data-changes/2026-12-31-sea-temperature.md.
  oisst-ltm      NOAA OISST v2.1 long-term monthly means 1991-2020 (0.25 deg) from NOAA
                 PSL: one file, downloaded once into the archive folder and read with
                 scripts/hdf5_min.py (stdlib). Nearest valid cell within 25 km.
  Further than that: no number (water null), and the check fails until a spot is fixed.

Usage:
    python3 scripts/sea_temp.py spots                  # spot table (cells + distances), writes nothing
    python3 scripts/sea_temp.py fetch                  # compute + write inputs and data/sea-temp.json
    python3 scripts/sea_temp.py fetch --allow-ceda     # also read CCI from CEDA (cached, polite)
Then bake: python3 scripts/add_swim.py && python3 scripts/add_city.py --all --offline --no-build
(and revert the side-effect files it rewrites; see docs/adding-a-city.md).

Raw downloads and the request cache live outside the repo in
~/monsoon-evidence-archive/sea-temp/ (override with MONSOON_SEA_ARCHIVE).
"""
import datetime, hashlib, json, math, os, re, sys, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
import city_inputs as CI          # noqa: E402
from hdf5_min import H5File       # noqa: E402

SWIM_INPUTS = os.path.join(ROOT, "data", "swim-inputs.json")
OUT = os.path.join(ROOT, "data", "sea-temp.json")
ARCHIVE = os.environ.get("MONSOON_SEA_ARCHIVE", os.path.expanduser("~/monsoon-evidence-archive/sea-temp"))
UA = "monsoon.fyi sea-temperature build (one request at a time; https://github.com/malignantz/monsoon)"

CCI_MAX_KM, OISST_MAX_KM = 10.0, 25.0
CCI_DAYS = (8, 15, 22)
CCI_BASE = ("https://dap.ceda.ac.uk/thredds/dodsC/neodc/eocis/data/global_and_regional/sea_surface_temperature/"
            "CDR_v3/Climatology/L4/v3.0.1/D{doy:03d}-ESACCI-L4_GHRSST-SSTdepth-Climatology-GLOB_CDR3.0-v02.0-fv01.0.nc")
CCI_WINDOW = 12  # cells either side (0.6 deg) searched on the first request for a spot
OISST_URL = "https://downloads.psl.noaa.gov/Datasets/noaa.oisst.v2.highres/sst.mon.ltm.1991-2020.nc"
OISST_FILE = os.path.join(ARCHIVE, "oisst", "sst.mon.ltm.1991-2020.nc")
OISST_VALID = (-3.0, 45.0)  # the file's valid_range; its missing_value is -9.96921e36

SOURCES = {
    "sst-cci-clim3": {
        "name": "ESA Climate Change Initiative SST_cci Climatology v3.0 (1991–2020)",
        "url": "https://doi.org/10.5285/62800d3d2227449085b430b503d36b01",
        "licence": "CC BY 4.0",
        "window": "1991-01-01..2020-12-31",
        "retrieved": None,
        "method": "Satellite sea surface temperature climatology at 20 cm depth on a 0.05° grid. Monthly mean "
                  "of the daily climatology on days 8, 15 and 22, at the nearest sea cell within 10 km of the beach.",
        "citation": "Sea temperature: ESA Climate Change Initiative SST_cci Climatology v3.0 (1991–2020), "
                    "doi:10.5285/62800d3d2227449085b430b503d36b01, CC BY 4.0; monthly means at the nearest sea "
                    "cell to each beach, derived by Monsoon.",
        "metric": "water",
        "role": "primary",
    },
    "oisst-ltm": {
        "name": "NOAA OISST v2.1 long-term monthly means (1991–2020), NOAA PSL",
        "url": "https://psl.noaa.gov/data/gridded/data.noaa.oisst.v2.highres.html",
        "licence": "No restrictions on use (NOAA CDR Program open data policy); PSL asks for the acknowledgement in the citation",
        "window": "1991-01-01..2020-12-31",
        "retrieved": None,
        "method": "Satellite and in-situ blended sea surface temperature analysis on a 0.25° grid (about 25 km). "
                  "Monthly long-term mean at the nearest sea cell within 25 km of the beach.",
        "citation": "NOAA OISST V2 High Resolution Dataset data provided by the NOAA PSL, Boulder, Colorado, USA, "
                    "from their website at https://psl.noaa.gov. Dataset: Huang, B. et al. (2020), NOAA 0.25-degree Daily "
                    "Optimum Interpolation Sea Surface Temperature (OISST), Version 2.1, doi:10.25921/RE9P-PT57 "
                    "(1991-2020 monthly long-term means). Monthly means at the nearest sea cell to each beach, "
                    "derived by Monsoon.",
        "metric": "water",
        "role": "fallback",
    },
}


# ---------------------------------------------------------------- geometry

def km(la1, lo1, la2, lo2):
    p1, p2 = math.radians(la1), math.radians(la2)
    a = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lo2 - lo1) / 2) ** 2)
    return 2 * 6371.0 * math.asin(math.sqrt(a))


# ---------------------------------------------------------------- inputs

def one_line(o):
    """swim-inputs.json style: one city per line, `{ "k": v, ... }`."""
    return "{ " + ", ".join(f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}"
                            for k, v in o.items()) + " }"


def write_swim_inputs(j):
    out = ('{\n "_meta": ' + json.dumps(j["_meta"], indent=1, ensure_ascii=False).replace("\n", "\n ")
           + ',\n "cities": {\n'
           + ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {one_line(v)}" for k, v in j["cities"].items())
           + "\n }\n}\n")
    open(SWIM_INPUTS, "w", encoding="utf-8").write(out)


def write_city_input(slug, rec):
    open(CI.input_path(slug), "w", encoding="utf-8").write(json.dumps(rec, indent=2, ensure_ascii=False) + "\n")


def with_key_after(d, key, value, after):
    """Copy of dict d with d[key] = value placed right after `after` (or at the end)."""
    out = {}
    for k, v in d.items():
        if k == key:
            continue
        out[k] = v
        if k == after:
            out[key] = value
    if key not in out:
        out[key] = value
    return out


def load_spots():
    """[(slug, city name, kind, swim)] for every sea swim city; kind = legacy | managed."""
    rows = []
    legacy = json.load(open(SWIM_INPUTS, encoding="utf-8"))["cities"]
    managed = CI.load_inputs()
    managed_names = {v["name"] for v in managed.values()}
    for name, s in legacy.items():
        if s["body"] == "sea" and name not in managed_names:
            rows.append((CI.slug(name), name, "legacy", s))
    for slug, rec in managed.items():
        s = rec.get("swim")
        if s and s["body"] == "sea":
            rows.append((slug, rec["name"], "managed", s))
    rows.sort(key=lambda r: r[0])
    missing = [r[1] for r in rows if not r[3].get("spot")]
    if missing:
        raise SystemExit(f"sea swim cities without swim.spot: {missing}")
    return rows


def write_water(results):
    """Put swim.water into the input files (only the sea cities' swim blocks change)."""
    legacy = json.load(open(SWIM_INPUTS, encoding="utf-8"))
    managed = CI.load_inputs()
    by_name = {v["name"]: s for s, v in managed.items()}
    touched = set()
    for r in results:
        water = r["water"]
        if r["kind"] == "legacy":
            s = legacy["cities"][r["name"]]
            legacy["cities"][r["name"]] = with_key_after(s, "water", water, "spot")
        else:
            slug = by_name[r["name"]]
            rec = managed[slug]
            rec["swim"] = with_key_after(rec["swim"], "water", water, "spot")
            touched.add(slug)
    write_swim_inputs(legacy)
    for slug in sorted(touched):
        write_city_input(slug, managed[slug])


# ---------------------------------------------------------------- OISST (local file)

class Oisst:
    def __init__(self):
        if not os.path.exists(OISST_FILE):
            fetch_once(OISST_URL, OISST_FILE)
        self.sha256 = hashlib.sha256(open(OISST_FILE, "rb").read()).hexdigest()
        self.retrieved = datetime.date.fromtimestamp(os.path.getmtime(OISST_FILE)).isoformat()
        f = H5File(OISST_FILE)
        self.lat, self.lon = f.read("lat"), f.read("lon")  # lat -89.875..89.875, lon 0.125..359.875
        self.months = [f.read_chunk("sst", (m, 0, 0)) for m in range(12)]
        self.nlon = len(self.lon)

    def valid(self, i, j):
        lo, hi = OISST_VALID
        return all(lo <= self.months[m][i * self.nlon + j] <= hi for m in range(12))

    def point(self, la, lo, pick=None):
        """Nearest valid cell to (la, lo). pick = [lat, lng] of a hand-reviewed cell, for the few
        spots where the nearest 0.25 deg cell is centred over the wrong coast (e.g. Cape Town)."""
        i0 = round((la - self.lat[0]) / 0.25)
        j0 = round(((lo % 360) - self.lon[0]) / 0.25)
        if pick:
            i0, j0 = round((pick[0] - self.lat[0]) / 0.25), round(((pick[1] % 360) - self.lon[0]) / 0.25)
        best = None
        offsets = [(0, 0)] if pick else [(a, b) for a in range(-3, 4) for b in range(-3, 4)]
        for di, dj in offsets:
            i, j = i0 + di, (j0 + dj) % self.nlon
            if not 0 <= i < len(self.lat) or not self.valid(i, j):
                continue
            clo = self.lon[j] - 360 if self.lon[j] > 180 else self.lon[j]
            d = km(la, lo, self.lat[i], clo)
            if best is None or d < best[0]:
                best = (d, i, j, self.lat[i], clo)
        if best is None:
            return None
        d, i, j, cla, clo = best
        return {"cell": [round(cla, 3), round(clo, 3)], "km": round(d, 1),
                "c": [round(self.months[m][i * self.nlon + j], 1) for m in range(12)]}


# ---------------------------------------------------------------- CCI (CEDA OPeNDAP, opt-in)

class Polite:
    """One request at a time, >= 1.1 s apart, cached on disk by URL; stops at the first error."""

    def __init__(self, cache_dir, offline=False):
        self.dir, self.offline, self.last, self.n = cache_dir, offline, 0.0, 0
        os.makedirs(cache_dir, exist_ok=True)

    def get(self, url):
        path = os.path.join(self.dir, hashlib.sha256(url.encode()).hexdigest() + ".txt")
        if os.path.exists(path):
            return open(path, encoding="utf-8").read()
        if self.offline:
            raise SystemExit(f"--offline and not cached: {url}")
        wait = 1.1 - (time.time() - self.last)
        if wait > 0:
            time.sleep(wait)
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                body = r.read().decode("utf-8")
        except (urllib.error.URLError, TimeoutError) as e:
            raise SystemExit(f"stopped after {self.n} new requests: {url} -> {e}. "
                             "Not retrying; the cache keeps what was fetched, rerun later.")
        finally:
            self.last = time.time()
        self.n += 1
        tmp = path + ".part"
        open(tmp, "w", encoding="utf-8").write(body)
        os.replace(tmp, path)
        return body


def leap_doy(month, day):
    return (datetime.date(2000, month, day) - datetime.date(2000, 1, 1)).days + 1


def enc(url):
    return url.replace("[", "%5B").replace("]", "%5D")


def parse_grid(txt):
    rows = {}
    for line in txt.splitlines():
        m = re.match(r"^\[0\]\[(\d+)\], (.*)$", line)
        if m:
            rows[int(m.group(1))] = [int(v) for v in m.group(2).split(", ")]
    return rows


class Cci:
    def __init__(self, net):
        self.net = net
        das = net.get(CCI_BASE.format(doy=1) + ".das")
        block = das[das.index("analysed_sst"):]
        block = block[:block.index("}")]
        num = lambda k: float(re.search(rf"{k}\s+(-?[\d.eE+-]+);", block).group(1))
        self.scale, self.offset, self.fill = num("scale_factor"), num("add_offset"), int(num("_FillValue"))
        units = re.search(r'units\s+"([^"]+)"', block).group(1).lower()
        self.kelvin = units.startswith("k")

    def to_c(self, v):
        t = v * self.scale + self.offset
        return t - 273.15 if self.kelvin else t

    def point(self, la, lo):
        i0, j0 = round((la + 89.975) / 0.05), round((lo + 179.975) / 0.05)
        w = CCI_WINDOW
        first = leap_doy(1, CCI_DAYS[0])
        url = CCI_BASE.format(doy=first) + f".ascii?analysed_sst[0][{i0 - w}:1:{i0 + w}][{j0 - w}:1:{j0 + w}]"
        grid = parse_grid(self.net.get(enc(url)))
        best = None
        for di, row in grid.items():
            for dj, v in enumerate(row):
                if v == self.fill:
                    continue
                cla, clo = -89.975 + 0.05 * (i0 - w + di), -179.975 + 0.05 * (j0 - w + dj)
                d = km(la, lo, cla, clo)
                if best is None or d < best[0]:
                    best = (d, i0 - w + di, j0 - w + dj, cla, clo, v)
        if best is None or best[0] > CCI_MAX_KM:
            return None, f"no valid CCI cell within {CCI_MAX_KM:g} km"
        d, i, j, cla, clo, v0 = best
        monthly = []
        for m in range(1, 13):
            vals = []
            for day in CCI_DAYS:
                doy = leap_doy(m, day)
                if doy == first:
                    v = v0
                else:
                    g = parse_grid(self.net.get(enc(CCI_BASE.format(doy=doy) + f".ascii?analysed_sst[0][{i}][{j}]")))
                    v = g[0][0]
                if v == self.fill:
                    return None, f"cell {cla:.3f},{clo:.3f} is missing on day {doy}"
                vals.append(self.to_c(v))
            monthly.append(round(sum(vals) / len(vals), 1))
        return {"cell": [round(cla, 3), round(clo, 3)], "km": round(d, 1), "c": monthly}, None


# ---------------------------------------------------------------- downloads

def fetch_once(url, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    print(f"downloading {url} -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=600) as r, open(dest + ".part", "wb") as f:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
    except (urllib.error.URLError, TimeoutError) as e:
        raise SystemExit(f"could not download {url}: {e}. Place the file at {dest} by hand and rerun.")
    os.replace(dest + ".part", dest)


# ---------------------------------------------------------------- main

def compute(allow_ceda, offline):
    spots = load_spots()
    oisst = Oisst()
    cci = Cci(Polite(os.path.join(ARCHIVE, "cache"), offline)) if allow_ceda else None
    results = []
    for slug, name, kind, s in spots:
        sp = s["spot"]
        o = oisst.point(sp["lat"], sp["lng"], sp.get("oisstCell"))
        if o and o["km"] > OISST_MAX_KM:
            o_far, o = o, None
        else:
            o_far = None
        c, why = (cci.point(sp["lat"], sp["lng"]) if cci else (None, "not fetched (CEDA robots.txt; needs --allow-ceda)"))
        if c:
            water = {"c": c["c"], "src": "sst-cci-clim3", "cell": c["cell"], "km": c["km"]}
        elif o:
            water = {"c": o["c"], "src": "oisst-ltm", "cell": o["cell"], "km": o["km"]}
        else:
            water = None
        results.append({"slug": slug, "name": name, "kind": kind, "spot": sp, "cci": c, "cciNote": why,
                        "oisst": o, "oisstNearest": o_far, "water": water})
    return results, oisst, cci


def print_table(results):
    print(f"{'city':26} {'spot':34} {'src':14} {'cell':>18} {'km':>5}  OISST km")
    for r in results:
        w = r["water"] or {}
        o = r["oisst"] or r["oisstNearest"] or {}
        cell = ",".join(f"{x:.3f}" for x in w["cell"]) if w else "—"
        print(f"{r['name'][:26]:26} {r['spot']['note'][:34]:34} {w.get('src', 'NONE'):14} {cell:>18} "
              f"{w.get('km', float('nan')):5.1f}  {o.get('km', '—')}")


def main():
    args = sys.argv[1:]
    cmd = args[0] if args else "spots"
    allow, offline = "--allow-ceda" in args, "--offline" in args
    results, oisst, cci = compute(allow, offline)
    print_table(results)
    bad = [r["name"] for r in results if not r["water"]]
    if cmd == "spots":
        if bad:
            print(f"\nno cell in range for: {bad}")
        return
    if cmd != "fetch":
        raise SystemExit(__doc__)
    today = datetime.date.today().isoformat()
    sources = json.loads(json.dumps(SOURCES))
    sources["oisst-ltm"]["retrieved"] = oisst.retrieved
    if cci:
        sources["sst-cci-clim3"]["retrieved"] = today
    used = sorted({r["water"]["src"] for r in results if r["water"]})
    doc = {
        "_meta": {
            "doc": "Derived by scripts/sea_temp.py; do not edit by hand. Sea temperature at each sea swim spot: "
                   "both sources where read, the chosen one in the inputs' swim.water. Display only, never scored.",
            "generated": today,
            "used": used,
            "sources": {k: sources[k] for k in used},
            "oisstFile": {"url": OISST_URL, "sha256": oisst.sha256, "retrieved": oisst.retrieved},
            "ceda": ("read with --allow-ceda" if cci else
                     "not read: dap.ceda.ac.uk/robots.txt and data.ceda.ac.uk/robots.txt were "
                     "'User-agent: * Disallow: /' on 2026-12-31"),
            "limits": {"cciKm": CCI_MAX_KM, "oisstKm": OISST_MAX_KM, "cciDays": list(CCI_DAYS)},
        },
        "spots": {r["slug"]: {"name": r["name"], "spot": r["spot"], "cci": r["cci"], "cciNote": r["cciNote"],
                              "oisst": r["oisst"], "chosen": r["water"]["src"] if r["water"] else None}
                  for r in results},
    }
    open(OUT, "w", encoding="utf-8").write(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    write_water(results)
    print(f"\nwrote {os.path.relpath(OUT, ROOT)} and swim.water for {len(results) - len(bad)} of {len(results)} "
          f"sea cities ({', '.join(used)})" + (f"; NO cell in range for {bad}" if bad else ""))
    if cci:
        print(f"CEDA: {cci.net.n} new requests (the rest from cache)")


if __name__ == "__main__":
    main()
