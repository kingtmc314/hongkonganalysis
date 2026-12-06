#!/usr/bin/env python3
"""
Rebuild all 12 directional Hong Kong Tramways routes in public/data/hk-tram-ferry.json
using real street-level OpenStreetMap `route=tram` track relations.
"""

import json
import math
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TF_FILE = ROOT / "public" / "data" / "hk-tram-ferry.json"

OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

OVERPASS_QUERY = """[out:json][timeout:25];
relation["route"="tram"](22.26,114.12,22.30,114.24);
out geom;"""

TRAM_RELATIONS = [
    {
        "rel_id": 4088321,
        "route_zh": "筲箕灣 - 上環(西港城)線",
        "route_en": "Shau Kei Wan - Western Market",
        "name_zh": "筲箕灣 → 上環(西港城)",
        "name_en": "Shau Kei Wan → Western Market",
        "from_coord": [114.23021, 22.27791],
        "to_coord": [114.15068, 22.28686],
    },
    {
        "rel_id": 4088368,
        "route_zh": "筲箕灣 - 上環(西港城)線",
        "route_en": "Shau Kei Wan - Western Market",
        "name_zh": "上環(西港城) → 筲箕灣",
        "name_en": "Western Market → Shau Kei Wan",
        "from_coord": [114.15068, 22.28686],
        "to_coord": [114.23021, 22.27791],
    },
    {
        "rel_id": 4088518,
        "route_zh": "筲箕灣 - 跑馬地線",
        "route_en": "Shau Kei Wan - Happy Valley",
        "name_zh": "筲箕灣 → 跑馬地",
        "name_en": "Shau Kei Wan → Happy Valley",
        "from_coord": [114.23021, 22.27791],
        "to_coord": [114.18415, 22.26982],
    },
    {
        "rel_id": 4088517,
        "route_zh": "筲箕灣 - 跑馬地線",
        "route_en": "Shau Kei Wan - Happy Valley",
        "name_zh": "跑馬地 → 筲箕灣",
        "name_en": "Happy Valley → Shau Kei Wan",
        "from_coord": [114.18415, 22.26982],
        "to_coord": [114.23021, 22.27791],
    },
    {
        "rel_id": 3263757,
        "route_zh": "堅尼地城 - 跑馬地線",
        "route_en": "Kennedy Town - Happy Valley",
        "name_zh": "堅尼地城 → 跑馬地",
        "name_en": "Kennedy Town → Happy Valley",
        "from_coord": [114.12631, 22.28300],
        "to_coord": [114.18415, 22.26982],
    },
    {
        "rel_id": 4088000,
        "route_zh": "堅尼地城 - 跑馬地線",
        "route_en": "Kennedy Town - Happy Valley",
        "name_zh": "跑馬地 → 堅尼地城",
        "name_en": "Happy Valley → Kennedy Town",
        "from_coord": [114.18415, 22.26982],
        "to_coord": [114.12631, 22.28300],
    },
    {
        "rel_id": 4088087,
        "route_zh": "石塘咀 - 銅鑼灣線",
        "route_en": "Shek Tong Tsui - Causeway Bay",
        "name_zh": "石塘咀 → 銅鑼灣",
        "name_en": "Shek Tong Tsui → Causeway Bay",
        "from_coord": [114.13508, 22.28709],
        "to_coord": [114.18702, 22.27928],
    },
    {
        "rel_id": 4088086,
        "route_zh": "石塘咀 - 銅鑼灣線",
        "route_en": "Shek Tong Tsui - Causeway Bay",
        "name_zh": "銅鑼灣 → 石塘咀",
        "name_en": "Causeway Bay → Shek Tong Tsui",
        "from_coord": [114.18702, 22.27928],
        "to_coord": [114.13508, 22.28709],
    },
    {
        "rel_id": 4088457,
        "route_zh": "北角 - 石塘咀線",
        "route_en": "North Point - Shek Tong Tsui",
        "name_zh": "北角 → 石塘咀",
        "name_en": "North Point → Shek Tong Tsui",
        "from_coord": [114.19877, 22.29117],
        "to_coord": [114.13508, 22.28709],
    },
    {
        "rel_id": 4088481,
        "route_zh": "北角 - 石塘咀線",
        "route_en": "North Point - Shek Tong Tsui",
        "name_zh": "石塘咀 → 北角",
        "name_en": "Shek Tong Tsui → North Point",
        "from_coord": [114.13508, 22.28709],
        "to_coord": [114.19877, 22.29117],
    },
    {
        "rel_id": 4088263,
        "route_zh": "筲箕灣 - 堅尼地城線",
        "route_en": "Shau Kei Wan - Kennedy Town",
        "name_zh": "筲箕灣 → 堅尼地城",
        "name_en": "Shau Kei Wan → Kennedy Town",
        "from_coord": [114.23021, 22.27791],
        "to_coord": [114.12631, 22.28300],
    },
    {
        "rel_id": 4088262,
        "route_zh": "筲箕灣 - 堅尼地城線",
        "route_en": "Shau Kei Wan - Kennedy Town",
        "name_zh": "堅尼地城 → 筲箕灣",
        "name_en": "Kennedy Town → Shau Kei Wan",
        "from_coord": [114.12631, 22.28300],
        "to_coord": [114.23021, 22.27791],
    },
]


def dist_m(a, b):
    cos_lat = math.cos(math.radians(22.28))
    return math.hypot((a[0] - b[0]) * 111320 * cos_lat, (a[1] - b[1]) * 110540)


def point_to_seg_dist_m(p, a, b):
    cos_lat = math.cos(math.radians(22.28))
    px, py = p[0] * 111320 * cos_lat, p[1] * 110540
    ax, ay = a[0] * 111320 * cos_lat, a[1] * 110540
    bx, by = b[0] * 111320 * cos_lat, b[1] * 110540
    dx, dy = bx - ax, by - ay
    d2 = dx * dx + dy * dy
    if d2 <= 1e-9:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / d2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def perp_dist_deg(pt, a, b):
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    if dx == 0 and dy == 0:
        return math.hypot(pt[0] - a[0], pt[1] - a[1])
    t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    return math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy))


def douglas_peucker(pts, eps=0.000012):
    if len(pts) <= 2:
        return pts
    max_d = 0.0
    idx = 0
    for i in range(1, len(pts) - 1):
        d = perp_dist_deg(pts[i], pts[0], pts[-1])
        if d > max_d:
            max_d = d
            idx = i
    if max_d > eps:
        left = douglas_peucker(pts[: idx + 1], eps)
        right = douglas_peucker(pts[idx:], eps)
        return left[:-1] + right
    # Preserve an intermediate OSM track vertex on long straight stretches (> 150m)
    if dist_m(pts[0], pts[-1]) > 150.0 and len(pts) > 2:
        mid = len(pts) // 2
        left = douglas_peucker(pts[: mid + 1], eps)
        right = douglas_peucker(pts[mid:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def densify_long_segments(pts, max_seg_m=150.0):
    out = [pts[0]]
    for nxt in pts[1:]:
        prev = out[-1]
        d = dist_m(prev, nxt)
        if d > max_seg_m:
            steps = int(math.ceil(d / max_seg_m))
            for k in range(1, steps):
                t = k / steps
                out.append([
                    round(prev[0] + (nxt[0] - prev[0]) * t, 5),
                    round(prev[1] + (nxt[1] - prev[1]) * t, 5),
                ])
        out.append(nxt)
    return out


def fetch_osm_tram_relations():
    # Primary: official OSM 0.6 relation/full.json endpoint (no Overpass rate limits)
    rels = {}
    try:
        for spec in TRAM_RELATIONS:
            rid = spec["rel_id"]
            url = f"https://api.openstreetmap.org/api/0.6/relation/{rid}/full.json"
            req = urllib.request.Request(url, headers={"User-Agent": "HKInfoMapPro/3.2.1"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            els = data.get("elements", [])
            nodes = {e["id"]: [e["lon"], e["lat"]] for e in els if e.get("type") == "node"}
            ways = {e["id"]: [nodes[nid] for nid in e.get("nodes", []) if nid in nodes] for e in els if e.get("type") == "way"}
            rel = next((e for e in els if e.get("type") == "relation" and e.get("id") == rid), None)
            if not rel:
                raise KeyError(f"Relation {rid} missing from OSM API response")
            for m in rel.get("members", []):
                if m.get("type") == "way" and m.get("ref") in ways:
                    m["geometry"] = [{"lon": p[0], "lat": p[1]} for p in ways[m["ref"]]]
            rels[rid] = rel
        if len(rels) == len(TRAM_RELATIONS):
            return rels
    except Exception as osm_exc:
        last_err = osm_exc
    else:
        last_err = None

    # Fallback: Overpass API mirrors
    body = urllib.parse.urlencode({"data": OVERPASS_QUERY}).encode("utf-8") if hasattr(urllib, "parse") else ("data=" + OVERPASS_QUERY).encode("utf-8")
    for url in OVERPASS_URLS:
        try:
            req = urllib.request.Request(
                url,
                data=body,
                headers={"User-Agent": "HKInfoMapPro/3.2.1"},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                txt = resp.read().decode("utf-8")
            if not txt.strip().startswith("{"):
                continue
            data = json.loads(txt)
            rels = {e["id"]: e for e in data.get("elements", []) if e.get("type") == "relation"}
            if len(rels) >= 12:
                return rels
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Failed to fetch OSM tram relations: {last_err}")


def stitch_relation(rel):
    segs = []
    for m in rel.get("members", []):
        if m.get("type") != "way" or not m.get("geometry"):
            continue
        role = m.get("role", "")
        if "platform" in role or "stop" in role:
            continue
        pts = [[g["lon"], g["lat"]] for g in m["geometry"]]
        if len(pts) >= 2:
            segs.append(pts)
    if not segs:
        raise ValueError(f"Relation {rel['id']} has no track ways")

    stitched = []
    if len(segs) >= 2:
        df = min(dist_m(segs[0][-1], segs[1][0]), dist_m(segs[0][-1], segs[1][-1]))
        dr = min(dist_m(segs[0][0], segs[1][0]), dist_m(segs[0][0], segs[1][-1]))
        stitched.extend(segs[0] if df <= dr else list(reversed(segs[0])))
    else:
        stitched.extend(segs[0])

    max_gap = 0.0
    for seg in segs[1:]:
        df = dist_m(stitched[-1], seg[0])
        dr = dist_m(stitched[-1], seg[-1])
        use = seg if df <= dr else list(reversed(seg))
        gap = min(df, dr)
        max_gap = max(max_gap, gap)
        if gap < 2.0:
            stitched.extend(use[1:])
        else:
            stitched.extend(use)

    assert max_gap <= 5.0, f"Rel {rel['id']} max_gap={max_gap:.2f}m > 5.0m"
    return stitched, max_gap


def main():
    rels = fetch_osm_tram_relations()
    new_tram_features = []

    for spec in TRAM_RELATIONS:
        rel_id = spec["rel_id"]
        rel = rels.get(rel_id)
        if not rel:
            raise KeyError(f"Missing OSM relation {rel_id}")

        raw_pts, max_gap = stitch_relation(rel)
        score_fwd = dist_m(raw_pts[0], spec["from_coord"]) + dist_m(raw_pts[-1], spec["to_coord"])
        score_rev = dist_m(raw_pts[-1], spec["from_coord"]) + dist_m(raw_pts[0], spec["to_coord"])
        if score_rev < score_fwd:
            raw_pts.reverse()

        simp = douglas_peucker(raw_pts, eps=0.000012)
        coords = []
        for p in simp:
            pt = [round(p[0], 5), round(p[1], 5)]
            if not coords or pt != coords[-1]:
                coords.append(pt)
        coords = densify_long_segments(coords, max_seg_m=150.0)

        max_seg = max(dist_m(coords[i], coords[i + 1]) for i in range(len(coords) - 1))
        total_km = sum(dist_m(coords[i], coords[i + 1]) for i in range(len(coords) - 1)) / 1000.0
        start_err = dist_m(coords[0], spec["from_coord"])
        end_err = dist_m(coords[-1], spec["to_coord"])

        assert max_seg <= 180.0, f"Rel {rel_id} max_seg={max_seg:.1f}m > 180m"
        assert start_err <= 300.0, f"Rel {rel_id} start_err={start_err:.1f}m > 300m"
        assert end_err <= 300.0, f"Rel {rel_id} end_err={end_err:.1f}m > 300m"
        assert 5.8 <= total_km <= 13.8, f"Rel {rel_id} len={total_km:.2f}km out of range"

        print(
            f"rel {rel_id}: {spec['name_zh']} | pts={len(coords)} | len={total_km:.2f}km "
            f"| max_gap={max_gap:.1f}m | max_seg={max_seg:.1f}m | start_err={start_err:.0f}m end_err={end_err:.0f}m"
        )

        new_tram_features.append(
            {
                "type": "Feature",
                "properties": {
                    "mode": "tram",
                    "directional": True,
                    "company": "TRAM",
                    "osm_rel": rel_id,
                    "route_zh": spec["route_zh"],
                    "route_en": spec["route_en"],
                    "name_zh": spec["name_zh"],
                    "name_en": spec["name_en"],
                },
                "geometry": {
                    "type": "LineString",
                    "coordinates": coords,
                },
            }
        )

    data = json.loads(TF_FILE.read_text(encoding="utf-8"))
    ferry_features = [f for f in data["routes"]["features"] if f.get("properties", {}).get("mode") != "tram"]
    assert len(ferry_features) == 49, f"Expected 49 ferry features preserved, got {len(ferry_features)}"

    # Fix 4 English stop name typos while leaving coordinates intact
    stops_fixed = 0
    for st in data["stops"]:
        if st.get("mode") != "tram":
            continue
        en = st.get("name_en", "")
        zh = st.get("name_zh", "")
        if en == "Holy Cross Patht (West bound)":
            st["name_en"] = "Holy Cross Path (West bound)"
            stops_fixed += 1
        elif en == "Kennnedy Town Terminus":
            st["name_en"] = "Kennedy Town Terminus"
            stops_fixed += 1
        elif en == "Kennnedy Town Praya (West bound)":
            st["name_en"] = "Kennedy Town Praya (West bound)"
            stops_fixed += 1
        elif zh == "太安街 (東行方向)" and en == "Tai Hong Street (East bound)":
            st["name_en"] = "Tai On Street (East bound)"
            stops_fixed += 1

    # Verify all 115 tram stops lie within 60m of rebuilt tram track segments
    all_segs = []
    for f in new_tram_features:
        c = f["geometry"]["coordinates"]
        for i in range(len(c) - 1):
            all_segs.append((c[i], c[i + 1]))

    max_stop_dist = 0.0
    max_stop_name = ""
    tram_stop_cnt = 0
    for st in data["stops"]:
        if st.get("mode") != "tram":
            continue
        tram_stop_cnt += 1
        pt = [st["lng"], st["lat"]]
        dmin = min(point_to_seg_dist_m(pt, a, b) for a, b in all_segs)
        if dmin > max_stop_dist:
            max_stop_dist = dmin
            max_stop_name = st["name_zh"]
        assert dmin <= 60.0, f"Tram stop {st['name_zh']} is {dmin:.1f}m away from rebuilt tracks"

    data["routes"]["features"] = new_tram_features + ferry_features
    TF_FILE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    print(
        f"Updated {TF_FILE.name}: {len(new_tram_features)} directional tram routes + "
        f"{len(ferry_features)} ferry routes | fixed_stop_typos={stops_fixed} | "
        f"tram_stops={tram_stop_cnt} max_stop_track_dist={max_stop_dist:.1f}m ({max_stop_name})"
    )


if __name__ == "__main__":
    main()
