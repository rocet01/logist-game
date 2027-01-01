"""Build the offline city layer from OpenFreeMap. See MAP_SOURCES.md."""

import sys, subprocess, math, time, gzip, json
from pathlib import Path
from collections import defaultdict
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import linemerge, unary_union
import mercantile as mt
import mapbox_vector_tile as vt

# OSM place node, latitude, longitude, game radius
CENTERS = {
    "msk": [1686293227, 55.7505412, 37.6174782, 360],
    "kln": [82452220, 56.3353282, 36.7346463, 120],
    "tvr": [27000366, 56.858675, 35.9208284, 190],
    "dmt": [93384125, 56.3450695, 37.5200723, 120],
    "sps": [191892583, 56.3153284, 38.1359898, 150],
    "psl": [92441557, 56.7367178, 38.8462714, 115],
    "ngn": [156167485, 55.8553511, 38.4411898, 145],
    "pkr": [256361854, 55.919601, 39.1772776, 110],
    "vld": [191698855, 56.1288899, 40.4075203, 190],
    "klm": [191867420, 55.0938743, 38.7670121, 150],
    "rzn": [27505582, 54.6295687, 39.7425039, 190],
    "srp": [191880180, 54.9155247, 37.4195533, 145],
    "tul": [34389350, 54.1930321, 37.61754, 195],
    "obn": [90495941, 55.0951738, 36.611913, 140],
    "klg": [246459003, 54.5101087, 36.2598115, 185],
    "mzh": [253338946, 55.506478, 36.0213092, 115],
    "yar": [27505266, 57.6263877, 39.8933705, 200],
    "rst": [27464486, 57.1860076, 39.4249825, 115],
    "ugl": [92383389, 57.526783, 38.316689, 110],
    "ivn": [148901125, 56.9956855, 40.9812104, 150],
    "vzm": [262522404, 55.2103563, 34.2995187, 115],
    "rzv": [814620639, 56.2565207, 34.328649, 115],
    "ksm": [603272915, 54.939693, 41.39518, 110],
}
folder = Path(sys.argv[1])
folder.mkdir(exist_ok=True, parents=True)
url = "https://tiles.openfreemap.org/planet/20261227_080001_pt/{z}/{x}/{y}.pbf"


def load(t):
    f = folder / f"{t.z}-{t.x}-{t.y}.pbf"
    if not f.exists():
        time.sleep(0.35)
        data = subprocess.check_output(
            [
                "curl",
                "--retry",
                "2",
                "--max-time",
                "20",
                "-fsSL",
                url.format(**t._asdict()),
            ]
        )
        if data[:2] == b"\x1f\x8b":
            data = gzip.decompress(data)
        f.write_bytes(data)
    return vt.decode(
        f.read_bytes(), default_options={"geojson": True, "y_coord_down": True}
    )


def tiles(c, z=14):
    t = mt.tile(c["lon"], c["lat"], z)
    for i in range(-2, 3):
        for j in range(-2, 3):
            a = mt.Tile(t.x + i, t.y + j, z)
            b = mt.bounds(a)
            if (
                math.hypot(
                    max(b.south - c["lat"], c["lat"] - b.north, 0),
                    0.56 * max(b.west - c["lon"], c["lon"] - b.east, 0),
                )
                < 0.021
            ):
                yield a


def extract(c, R):
    x0 = (c["lon"] + 180) / 360 * 16384
    y0 = (1 - math.asinh(math.tan(math.radians(c["lat"]))) / math.pi) / 2 * 16384
    m = 40075016.68 * math.cos(math.radians(c["lat"])) / 16384
    scale = min(12, 2090 / R)
    stops = {}
    shops = {}
    footprints = {}
    houses = {}
    roads = defaultdict(list)
    for t in tiles(c):
        data = load(t)

        def xy(q):
            return (
                (t.x + q[0] / 4096 - x0) * m / scale,
                (t.y + q[1] / 4096 - y0) * m / scale,
            )

        for f in data.get("poi", {}).get("features", []):
            p = f["properties"]
            kind = p.get("subclass")
            name = p.get("name:ru") or p.get("name")
            if kind == "bus_stop" and name and f["geometry"]["type"] == "Point":
                x, z = xy(f["geometry"]["coordinates"])
                if math.hypot(x, z) < R:
                    stops[f["id"]] = [round(x, 1), round(z, 1), name, f["id"]]
            if kind not in (
                "supermarket",
                "convenience",
                "bakery",
                "pharmacy",
                "mall",
                "cafe",
                "books",
                "florist",
                "butcher",
                "bank",
                "optician",
            ):
                continue
            if not name or f["geometry"]["type"] != "Point":
                continue
            x, z = xy(f["geometry"]["coordinates"])
            shops[round(x, 2), round(z, 2)] = [kind, name, f["id"]]

        for f in data.get("building", {}).get("features", []):
            g = f["geometry"]
            p = f["properties"]
            if (
                g["type"] not in ("Polygon", "MultiPolygon")
                or p.get("render_min_height", 0) > 0
            ):
                continue
            for ring in (
                [g["coordinates"][0]]
                if g["type"] == "Polygon"
                else [poly[0] for poly in g["coordinates"]]
            ):
                if any(min(q) < -60 or max(q) > 4156 for q in ring):
                    continue
                a = Polygon(list(map(xy, ring)))
                if (
                    a.area * scale**2 < 125
                    or a.is_empty
                    or a.centroid.distance(origin) > R - 9
                ):
                    continue
                box = a.minimum_rotated_rectangle
                if box.area < 0.75 or a.area < box.area * 0.55:
                    continue
                x, z = box.centroid.coords[0]
                pts = list(box.exterior.coords)
                (d, _), (w, ang) = sorted(
                    (
                        math.dist(u, v) * scale,
                        math.atan2(u[1] - v[1], v[0] - u[0]) % math.pi,
                    )
                    for u, v in zip(pts, pts[1:3])
                )
                if w > 170 or d > 75:
                    continue
                h = p.get("render_height", 0) or 0
                footprints[round(x, 1), round(z, 1)] = a
                houses[round(x, 1), round(z, 1)] = (
                    min(2400, a.area * scale**2) * min(20, h + 4),
                    [
                        round(x, 1),
                        round(z, 1),
                        round(w),
                        round(d),
                        round(ang, 3),
                        round(h),
                        f["id"],
                        round(a.area * scale**2),
                    ],
                )
        for f in data.get("transportation_name", {}).get("features", []):
            p = f["properties"]
            g = f["geometry"]
            if p.get("class") not in [
                "motorway",
                "primary",
                "secondary",
                "trunk",
                "tertiary",
                "minor",
            ] or not p.get("name"):
                continue
            for line in (
                [g["coordinates"]]
                if g["type"] == "LineString"
                else g["coordinates"] if g["type"] == "MultiLineString" else []
            ):
                roads[p["name"]].append(
                    LineString([tuple(round(v, 1) for v in xy(q)) for q in line])
                )
    from shapely.strtree import STRtree

    keys = list(footprints)
    tree = STRtree(list(footprints.values()))
    stores = {}
    for (x, z), shop in shops.items():
        for i in tree.query(Point(x, z), predicate="covered_by"):
            stores.setdefault(keys[i], shop)
    result = []
    for name, parts in roads.items():
        g = unary_union(parts).intersection(origin.buffer(R))
        if g.is_empty or g.length < 25:
            continue
        if g.geom_type == "MultiLineString":
            g = linemerge(g)
        for l in [g] if g.geom_type == "LineString" else g.geoms:
            if l.length > 23:
                result.append(
                    [
                        name,
                        [[round(x, 1), round(z, 1)] for x, z in l.simplify(1.3).coords],
                    ]
                )
    return dict(
        scale=round(scale, 3),
        houses=[v for _, v in sorted(houses.values(), reverse=True)],
        roads=result,
        stores=stores,
        stops=list(stops.values()),
    )


def select(data, R):
    # Estimate the dominant block orientation modulo 90 degrees.
    segments = []
    for name, line in data["roads"]:
        for (x, z), (u, v) in zip(line, line[1:]):
            length = math.hypot(u - x, v - z)
            if length >= 12:
                segments.append(
                    (length, math.atan2(v - z, u - x), name, (x + u) / 2, (z + v) / 2)
                )

    def support(t):
        return sum(
            length * max(0, 1 - abs(math.sin(2 * (a - t))) * 2)
            for length, a, *_ in segments
        )

    th = max(range(90), key=lambda i: support(math.radians(i)))
    # Retain alternatives for sites blocked by landmarks or game infrastructure.
    counts = defaultdict(int)
    houses = []
    cottages = []
    small_counts = defaultdict(int)
    for x, z, w, d, ry, h, fid, area in data["houses"]:
        cell = (int((x + R) // 25), int((z + R) // 25))
        if R < 200 and 10 <= w <= 25 and d >= 7 and 3 <= h <= 8 and area < 320:
            if small_counts[cell] < 2 and (x, z) not in data["stores"]:
                cottages.append([x, z, ry, h, fid])
                small_counts[cell] += 1
        if area < 320 or counts[cell] >= 4 or w < 20 or d < 8 or h < 4:
            continue
        counts[cell] += 1
        houses.append([x, z, w, d, ry, h, fid])
    stores = [
        [x, z, *data["stores"][x, z]] for x, z, *_ in houses if (x, z) in data["stores"]
    ]
    return dict(
        scale=data["scale"],
        bearing=th,
        roads=data["roads"],
        houses=houses,
        cottages=cottages,
        stops=data["stops"],
        stores=stores,
    )


origin = Point(0, 0)
survey = {}
for key, (_, lat, lon, radius) in CENTERS.items():
    survey[key] = select(extract(dict(lat=lat, lon=lon), radius), radius)
print(
    "const CITY_SURVEY = "
    + json.dumps(survey, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    + ";"
)
