#!/usr/bin/env python3
"""Check each sea swim spot (swim.spot) against the Natural Earth 1:10m coastline.

Manual review tool, not part of `npm run check` (it needs two files downloaded once
from https://www.naturalearthdata.com/, public domain, into the archive folder):

    ~/monsoon-evidence-archive/sea-temp/naturalearth/ne_10m_land.zip
    ~/monsoon-evidence-archive/sea-temp/naturalearth/ne_10m_coastline.zip

For every spot it prints whether the point falls on land or water in ne_10m_land and
its distance to the nearest ne_10m_coastline line. A spot should be in the water and
within about 1.5 km of the coast. At 1:10m scale, harbours, lidos and narrow bays can
read as land, so a "land" result within a few hundred metres of the line is a scale
artefact to judge by eye, not an error by itself.

    python3 scripts/verify_spots.py
"""
import io, math, os, struct, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sea_temp as ST  # noqa: E402

NE = os.path.join(ST.ARCHIVE, "naturalearth")


def shapes(zip_path, stem):
    """Yield (bbox, parts) for each record of a polygon/polyline .shp inside a zip."""
    b = zipfile.ZipFile(zip_path).read(stem + ".shp")
    p = 100
    while p < len(b):
        clen = struct.unpack_from(">i", b, p + 4)[0] * 2
        rec = p + 8
        st = struct.unpack_from("<i", b, rec)[0]
        if st in (3, 5):
            bbox = struct.unpack_from("<4d", b, rec + 4)
            nparts, npts = struct.unpack_from("<2i", b, rec + 36)
            starts = list(struct.unpack_from(f"<{nparts}i", b, rec + 44)) + [npts]
            pts0 = rec + 44 + 4 * nparts
            xy = struct.unpack_from(f"<{2 * npts}d", b, pts0)
            parts = [[(xy[2 * k], xy[2 * k + 1]) for k in range(starts[i], starts[i + 1])] for i in range(nparts)]
            yield bbox, parts
        p = rec + clen


def inside(x, y, ring):
    c = False
    n = len(ring)
    for k in range(n):
        x1, y1 = ring[k]
        x2, y2 = ring[(k + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def seg_km(lat, lng, a, b):
    """Distance from (lat, lng) to segment a-b, in a local equirectangular frame."""
    kx = 111.32 * math.cos(math.radians(lat))
    ax, ay = (a[0] - lng) * kx, (a[1] - lat) * 110.57
    bx, by = (b[0] - lng) * kx, (b[1] - lat) * 110.57
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
    return math.hypot(ax + t * dx, ay + t * dy)


def main():
    spots = ST.load_spots()
    land = list(shapes(os.path.join(NE, "ne_10m_land.zip"), "ne_10m_land"))
    coast = list(shapes(os.path.join(NE, "ne_10m_coastline.zip"), "ne_10m_coastline"))
    print(f"{'city':26} {'spot':34} {'lat':>8} {'lng':>9}  {'NE 10m':6} {'coast km':>8}")
    flags = []
    for slug, name, kind, s in spots:
        la, lo = s["spot"]["lat"], s["spot"]["lng"]
        on_land = any(bb[0] <= lo <= bb[2] and bb[1] <= la <= bb[3] and
                      sum(inside(lo, la, r) for r in parts) % 2 == 1 for bb, parts in land)
        best = math.inf
        for bb, parts in coast:
            if bb[0] - 0.5 <= lo <= bb[2] + 0.5 and bb[1] - 0.5 <= la <= bb[3] + 0.5:
                for line in parts:
                    for a, b in zip(line, line[1:]):
                        if abs(a[1] - la) < 0.3 and abs(a[0] - lo) < 0.4:
                            best = min(best, seg_km(la, lo, a, b))
        where = "land" if on_land else "water"
        print(f"{name[:26]:26} {s['spot']['note'][:34]:34} {la:8.3f} {lo:9.3f}  {where:6} {best:8.2f}")
        if on_land or best > 1.5:
            flags.append(name)
    print(f"\n{len(spots)} spots; to review by eye: {flags or 'none'}")


if __name__ == "__main__":
    main()
