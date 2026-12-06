#!/usr/bin/env python3
"""
Rebuild public/data/hk-light-rail.json `tracks` GeoJSON using genuine high-precision curved
OSM `railway=light_rail` ways (3m tolerance), keeping all 68 stations and 11 routes intact.
"""
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

LRT_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-light-rail.json"
OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]


def query_overpass(ql):
    data = urllib.parse.urlencode({"data": ql}).encode("utf-8")
    for base in OVERPASS_URLS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(
                    base,
                    data=data,
                    headers={"User-Agent": "HKInfoMapPro/1.0"},
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except Exception as e:
                print(f"  Overpass retry ({base}, try {attempt+1}): {e}")
                time.sleep(2 * (attempt + 1))
    raise RuntimeError("All Overpass mirrors failed")


def perp_dist(pt, a, b):
    x, y = pt
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(x - ax, y - ay)
    t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - (ax + t * dx), y - (ay + t * dy))


def rdp(pts, eps=0.000025):
    if len(pts) <= 2:
        return pts
    dmax = 0.0
    idx = 0
    for i in range(1, len(pts) - 1):
        d = perp_dist(pts[i], pts[0], pts[-1])
        if d > dmax:
            dmax = d
            idx = i
    if dmax > eps:
        left = rdp(pts[: idx + 1], eps)
        right = rdp(pts[idx:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def merge_chains(ways):
    """Merge connected OpenStreetMap railway ways sharing endpoints cleanly into continuous curved lines."""
    pool = [list(w) for w in ways if len(w) >= 2]
    merged = []
    used = [False] * len(pool)

    def key(pt):
        return (round(pt[0], 5), round(pt[1], 5))

    for i in range(len(pool)):
        if used[i]:
            continue
        used[i] = True
        chain = list(pool[i])
        changed = True
        while changed:
            changed = False
            head = key(chain[0])
            tail = key(chain[-1])
            for j in range(len(pool)):
                if used[j]:
                    continue
                cand = pool[j]
                c0, c1 = key(cand[0]), key(cand[-1])
                if c0 == tail:
                    chain.extend(cand[1:])
                    used[j] = True
                    changed = True
                    tail = key(chain[-1])
                elif c1 == tail:
                    chain.extend(list(reversed(cand))[1:])
                    used[j] = True
                    changed = True
                    tail = key(chain[-1])
                elif c1 == head:
                    chain = cand[:-1] + chain
                    used[j] = True
                    changed = True
                    head = key(chain[0])
                elif c0 == head:
                    chain = list(reversed(cand))[:-1] + chain
                    used[j] = True
                    changed = True
                    head = key(chain[0])
        merged.append([[round(p[0], 5), round(p[1], 5)] for p in rdp(chain, 0.000008)])
    return merged


def main():
    ql = """
    [out:json][timeout:45];
    way["railway"="light_rail"](22.365,113.955,22.478,114.055);
    (._;>;);
    out body;
    """
    print("Querying Overpass for full curved HK Light Rail ways...")
    osm = query_overpass(ql)
    nodes = {}
    ways = []
    for el in osm.get("elements", []):
        if el["type"] == "node":
            nodes[el["id"]] = (el["lon"], el["lat"])
        elif el["type"] == "way":
            pts = [nodes[nid] for nid in el.get("nodes", []) if nid in nodes]
            if len(pts) >= 2:
                ways.append(pts)

    print(f"Fetched {len(ways)} raw OSM Light Rail ways")
    chains = merge_chains(ways)
    total_pts = sum(len(c) for c in chains)
    multi_pt = sum(1 for c in chains if len(c) > 3)
    print(f"Merged into {len(chains)} curved chains, total vertices={total_pts} (chains >3 pts: {multi_pt})")

    if total_pts < 900:
        raise RuntimeError(f"Expected >= 900 curved vertices for Light Rail, got {total_pts}")

    lrt = json.loads(LRT_FILE.read_text(encoding="utf-8"))
    lrt["tracks"] = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "name_zh": "香港輕鐵網絡 (全部 11 條路線 · OSM 精確彎曲路軌)",
                    "name_en": "HK Light Rail Network (All 11 Routes · Curved OSM Geometry)",
                    "color": "#d97706",
                },
                "geometry": {
                    "type": "MultiLineString",
                    "coordinates": chains,
                },
            }
        ],
    }
    LRT_FILE.write_text(json.dumps(lrt, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {LRT_FILE.name} ({LRT_FILE.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
