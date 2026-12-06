#!/usr/bin/env python3
"""
Rebuild public/data/hk-mtr-routes.geojson with unbroken, continuous track centerlines
for all 10 MTR lines from hkbus/route-waypoints (fixes broken gaps in TWL, TCL, AEL).
"""
import json
import math
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "public" / "data" / "hk-mtr-routes.geojson"

MTR_LINES = [
    ("ISL", "港島線", "Island Line", "#0075c2"),
    ("TWL", "荃灣線", "Tsuen Wan Line", "#e2231a"),
    ("KTL", "觀塘線", "Kwun Tong Line", "#00ab4e"),
    ("EAL", "東鐵線", "East Rail Line", "#5eb6e4"),
    ("TML", "屯馬線", "Tuen Ma Line", "#9a3b26"),
    ("TCL", "東涌線", "Tung Chung Line", "#f38b00"),
    ("TKL", "將軍澳線", "Tseung Kwan O Line", "#7d499d"),
    ("SIL", "南港島線", "South Island Line", "#b6bd00"),
    ("AEL", "機場快線", "Airport Express", "#00888a"),
    ("DRL", "迪士尼線", "Disneyland Resort Line", "#f173ac"),
]

RAW_BASE = "https://raw.githubusercontent.com/hkbus/route-waypoints/main/mtr"


def haversine_m(a, b):
    r = 6371000.0
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dp, dl = math.radians(b[1] - a[1]), math.radians(b[0] - a[0])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.atan2(math.sqrt(x), math.sqrt(1.0 - x))


def round_chain(chain):
    return [[round(float(pt[0]), 5), round(float(pt[1]), 5)] for pt in chain]


def count_connected_components(chains):
    n = len(chains)
    if n <= 1:
        return n
    adj = [[] for _ in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            linked = False
            for ep in (chains[i][0], chains[i][-1]):
                for pt in chains[j]:
                    if haversine_m(ep, pt) <= 150.0:
                        linked = True
                        break
                if linked:
                    break
            if not linked:
                for ep in (chains[j][0], chains[j][-1]):
                    for pt in chains[i]:
                        if haversine_m(ep, pt) <= 150.0:
                            linked = True
                            break
                    if linked:
                        break
            if linked:
                adj[i].append(j)
                adj[j].append(i)

    seen = [False] * n
    comps = 0
    for i in range(n):
        if seen[i]:
            continue
        comps += 1
        stack = [i]
        seen[i] = True
        while stack:
            u = stack.pop()
            for v in adj[u]:
                if not seen[v]:
                    seen[v] = True
                    stack.append(v)
    return comps


def main():
    features = []
    for code, name_zh, name_en, color in MTR_LINES:
        url = f"{RAW_BASE}/{code.lower()}.json"
        raw = subprocess.check_output(
            ["curl", "-sS", "--fail", "--max-time", "15", url],
            text=True,
        )
        src = json.loads(raw)
        chains = []
        for ft in src.get("features") or []:
            g = ft.get("geometry") or {}
            if g.get("type") == "LineString" and g.get("coordinates"):
                chains.append(round_chain(g["coordinates"]))
            elif g.get("type") == "MultiLineString" and g.get("coordinates"):
                for c in g["coordinates"]:
                    if c:
                        chains.append(round_chain(c))

        assert chains, f"No geometry chains found for {code}"
        comps = count_connected_components(chains)
        assert comps == 1, f"{code} has {comps} disconnected components (expected 1)"

        geom = (
            {"type": "LineString", "coordinates": chains[0]}
            if len(chains) == 1
            else {"type": "MultiLineString", "coordinates": chains}
        )
        pts = sum(len(c) for c in chains)
        print(f"  {code:4s} ({name_zh}): {geom['type']:15s} chains={len(chains):2d} pts={pts:3d} comps={comps}")

        features.append(
            {
                "type": "Feature",
                "properties": {
                    "code": code,
                    "name_zh": name_zh,
                    "name_en": name_en,
                    "color": color,
                },
                "geometry": geom,
            }
        )

    assert len(features) == 10, f"Expected 10 MTR lines, got {len(features)}"
    out_fc = {"type": "FeatureCollection", "features": features}
    OUT_FILE.write_text(
        json.dumps(out_fc, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"SAVED {OUT_FILE.name}: {len(features)} lines ({OUT_FILE.stat().st_size / 1024.0:.1f} KB)")


if __name__ == "__main__":
    main()
