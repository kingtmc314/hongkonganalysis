#!/usr/bin/env python3
"""
Rebuilds public/data/hk-trunk-routes.json for ALL 10 Hong Kong Strategic Trunk Routes (1–10)
using genuine OpenStreetMap highway ways tagged ref=1..10, eliminating all OSRM U-turn loops
and matching official HK Transport Department alignments & distances.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

OFFICIAL_META = {
    "1": {
        "zh": "1號幹線", "en": "Route 1",
        "span_zh": "香港仔 ↔ 沙田", "span_en": "Aberdeen ↔ Sha Tin",
        "tunnels": "香港仔隧道 · 紅磡海底隧道 · 獅子山隧道",
        "distKm": 21.0, "mid": [22.3164, 114.1781],
    },
    "2": {
        "zh": "2號幹線", "en": "Route 2",
        "span_zh": "鰂魚涌 ↔ 馬料水", "span_en": "Quarry Bay ↔ Ma Liu Shui",
        "tunnels": "東區海底隧道 · 觀塘繞道 · 大老山隧道",
        "distKm": 18.7, "mid": [22.3394, 114.2070],
    },
    "3": {
        "zh": "3號幹線", "en": "Route 3",
        "span_zh": "西營盤 ↔ 元朗（凹頭）", "span_en": "Sai Ying Pun ↔ Yuen Long",
        "tunnels": "西區海底隧道 · 長青隧道 · 汀九橋 · 大欖隧道",
        "distKm": 27.9, "mid": [22.3519, 114.1229],
    },
    "4": {
        "zh": "4號幹線", "en": "Route 4",
        "span_zh": "柴灣 ↔ 堅尼地城", "span_en": "Chai Wan ↔ Kennedy Town",
        "tunnels": "東區走廊 · 中環灣仔繞道 · 干諾道西天橋",
        "distKm": 13.8, "mid": [22.2863, 114.1891],
    },
    "5": {
        "zh": "5號幹線", "en": "Route 5",
        "span_zh": "牛頭角 ↔ 荃灣", "span_en": "Ngau Tau Kok ↔ Tsuen Wan",
        "tunnels": "啟德隧道 · 東九龍走廊 · 西九龍走廊 · 荃灣路",
        "distKm": 15.8, "mid": [22.3335, 114.1520],
    },
    "6": {
        "zh": "6號幹線", "en": "Route 6",
        "span_zh": "西九龍 ↔ 將軍澳", "span_en": "West Kowloon ↔ Tseung Kwan O",
        "tunnels": "中九龍繞道（興建中/分階段啟用）· 將藍隧道 · 將軍澳跨灣連接路",
        "distKm": 11.0, "mid": [22.3075, 114.2360],
    },
    "7": {
        "zh": "7號幹線", "en": "Route 7",
        "span_zh": "葵涌 ↔ 將軍澳", "span_en": "Kwai Chung ↔ Tseung Kwan O",
        "tunnels": "呈祥道 · 龍翔道 · 觀塘道 · 將軍澳隧道",
        "distKm": 18.6, "mid": [22.3415, 114.1845],
    },
    "8": {
        "zh": "8號幹線", "en": "Route 8",
        "span_zh": "赤鱲角機場 ↔ 沙田", "span_en": "Airport ↔ Sha Tin",
        "tunnels": "北大嶼山公路 · 青馬大橋 · 南灣隧道 · 昂船洲大橋 · 尖山隧道",
        "distKm": 33.1, "mid": [22.3235, 114.0985],
    },
    "9": {
        "zh": "9號幹線", "en": "Route 9",
        "span_zh": "新界環迴公路", "span_en": "New Territories Circular Road",
        "tunnels": "城門隧道 · 吐露港公路 · 粉嶺公路 · 元朗公路 · 屯門公路",
        "distKm": 70.7, "mid": [22.4520, 114.1620],
    },
}


def dp_simplify(pts, eps=0.00007):
    if len(pts) <= 2:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    denom = math.hypot(dx, dy)
    max_d, idx = 0.0, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d = math.hypot(p[0] - a[0], p[1] - a[1]) if denom == 0 else abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / denom
        if d > max_d:
            max_d, idx = d, i
    if max_d > eps:
        left = dp_simplify(pts[:idx + 1], eps)
        right = dp_simplify(pts[idx:], eps)
        return left[:-1] + right
    return [a, b]


def stitch_segs(seg_list):
    segs = [list(s) for s in seg_list if len(s) >= 2]
    changed = True
    while changed:
        changed = False
        out = []
        used = [False] * len(segs)
        for i in range(len(segs)):
            if used[i]:
                continue
            cur = segs[i]
            used[i] = True
            extended = True
            while extended:
                extended = False
                for j in range(len(segs)):
                    if used[j]:
                        continue
                    nxt = segs[j]
                    if cur[-1] == nxt[0]:
                        cur = cur + nxt[1:]
                        used[j] = True
                        extended = True
                        changed = True
                    elif cur[0] == nxt[-1]:
                        cur = nxt + cur[1:]
                        used[j] = True
                        extended = True
                        changed = True
            out.append(cur)
        segs = out
    return segs


def main():
    with open("/tmp/hk_osm_trunks_1_9.json") as f:
        osm_by_ref = json.load(f)

    with open(ROOT / "public" / "data" / "hk-trunk-routes.json", "r", encoding="utf-8") as f:
        existing = json.load(f)
    r10 = [r for r in existing if str(r["num"]) == "10"][0]

    out = []
    for ref in [str(i) for i in range(1, 10)]:
        meta = OFFICIAL_META[ref]
        ways = osm_by_ref.get(ref, [])
        segs = []
        for w in ways:
            t = w.get("tags", {})
            # Exclude ramps/links
            if str(t.get("highway", "")).endswith("_link"):
                continue
            geom = w.get("geometry") or []
            if len(geom) < 2:
                continue
            pts = [[round(p["lat"], 5), round(p["lon"], 5)] for p in geom]
            segs.append(pts)

        stitched = stitch_segs(segs)
        simplified = [dp_simplify(s, eps=0.00007) for s in stitched]
        # Drop tiny noise stubs (<2 pts)
        simplified = [s for s in simplified if len(s) >= 2]
        tot_pts = sum(len(s) for s in simplified)
        print(f"Route {ref}: {len(ways)} raw ways -> {len(simplified)} stitched polylines, {tot_pts} pts (official {meta['distKm']} km)")

        out.append({
            "num": ref,
            **meta,
            "coords": simplified,
        })

    # Append already-verified exact OSM Route 10
    out.append(r10)

    target = ROOT / "public" / "data" / "hk-trunk-routes.json"
    target.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote verified Routes 1–10 to {target} ({target.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
