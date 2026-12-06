#!/usr/bin/env python3
"""
Rebuild public/data/hk-18-districts.geojson using official C&SD / LandsD
2021 Census Coastline-Clipped 18-District Polygons from Hong Kong CSDI Portal.

Eliminates rectilinear harbour/bay water rectangles (e.g. Kowloon Bay, Victoria Harbour,
Rambler Channel, Tolo Harbour) so every district boundary strictly follows natural coastlines
while preserving artificial land/reclamations (Kai Tak, West Kowloon, HKCEC, HKIA, HZMB HK Port).
"""
import json
import subprocess
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "public" / "data" / "hk-18-districts.geojson"

CSDI_DCD_URL = (
    "https://portal.csdi.gov.hk/server/rest/services/common/"
    "censtatd_rcd_1635932856094_19982/FeatureServer/0/query"
)

DC_TO_META = {
    "11": ("cw", "Central & Western", "中西區"),
    "12": ("wc", "Wan Chai", "灣仔區"),
    "13": ("ea", "Eastern", "東區"),
    "14": ("so", "Southern", "南區"),
    "27": ("ytm", "Yau Tsim Mong", "油尖旺區"),
    "23": ("ssp", "Sham Shui Po", "深水埗區"),
    "24": ("kc", "Kowloon City", "九龍城區"),
    "25": ("wts", "Wong Tai Sin", "黃大仙區"),
    "26": ("kt", "Kwun Tong", "觀塘區"),
    "31": ("kwt", "Kwai Tsing", "葵青區"),
    "32": ("tw", "Tsuen Wan", "荃灣區"),
    "33": ("tm", "Tuen Mun", "屯門區"),
    "34": ("yl", "Yuen Long", "元朗區"),
    "35": ("no", "North", "北區"),
    "36": ("tp", "Tai Po", "大埔區"),
    "37": ("st", "Sha Tin", "沙田區"),
    "38": ("sk", "Sai Kung", "西貢區"),
    "39": ("is", "Islands", "離島區"),
}


def round_coords(obj):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(obj[0]), 5), round(float(obj[1]), 5)]
        return [round_coords(x) for x in obj]
    return obj


def point_in_ring(lng, lat, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


def point_in_geom(lng, lat, g):
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for poly in polys:
        if point_in_ring(lng, lat, poly[0]):
            if not any(point_in_ring(lng, lat, hole) for hole in poly[1:]):
                return True
    return False


def main():
    qs = urllib.parse.urlencode(
        {
            "where": "1=1",
            "outFields": "dc,dc_chi,dc_eng",
            "outSR": "4326",
            "maxAllowableOffset": "0.00007",
            "geometryPrecision": "5",
            "f": "geojson",
        }
    )
    raw = subprocess.check_output(
        ["curl", "-sS", "--fail", "--max-time", "30", f"{CSDI_DCD_URL}?{qs}"],
        text=True,
    )
    gj = json.loads(raw)
    src_feats = gj.get("features") or []
    assert len(src_feats) == 18, f"Expected 18 districts, got {len(src_feats)}"

    out_feats = []
    seen_ids = set()
    for ft in src_feats:
        dc = str((ft.get("properties") or {}).get("dc") or "").strip()
        assert dc in DC_TO_META, f"Unknown dc code: {dc}"
        did, name_en, name_zh = DC_TO_META[dc]
        seen_ids.add(did)
        geom = {
            "type": ft["geometry"]["type"],
            "coordinates": round_coords(ft["geometry"]["coordinates"]),
        }
        out_feats.append(
            {
                "type": "Feature",
                "properties": {
                    "id": did,
                    "name_en": name_en,
                    "name_zh": name_zh,
                },
                "geometry": geom,
            }
        )

    expected_ids = {v[0] for v in DC_TO_META.values()}
    assert seen_ids == expected_ids, f"ID mismatch: missing={expected_ids - seen_ids}"

    water_tests = [
        ("Kowloon Bay water", 114.1980, 22.3120),
        ("Victoria Harbour center", 114.1720, 22.2880),
        ("Kai Tak Approach Channel", 114.2120, 22.3130),
        ("Tolo Harbour middle", 114.2400, 22.4400),
        ("Rambler Channel water", 114.1130, 22.3520),
    ]
    for label, lng, lat in water_tests:
        hits = [f["properties"]["id"] for f in out_feats if point_in_geom(lng, lat, f["geometry"])]
        assert not hits, f"Sea spillover at {label}: {hits}"

    land_tests = [
        ("Kai Tak Cruise Terminal", 114.2133, 22.3068, "kc"),
        ("Kai Tak Hospital", 114.2075, 22.3176, "kc"),
        ("West Kowloon Cultural District", 114.1565, 22.3012, "ytm"),
        ("Wan Chai HKCEC", 114.1732, 22.2833, "wc"),
        ("HKIA Terminal 1", 113.9365, 22.3150, "is"),
        ("HZMB HK Port island", 113.9506, 22.3162, "is"),
    ]
    for label, lng, lat, exp in land_tests:
        hits = [f["properties"]["id"] for f in out_feats if point_in_geom(lng, lat, f["geometry"])]
        assert exp in hits, f"Land miss at {label}: expected {exp}, got {hits}"

    out_fc = {"type": "FeatureCollection", "features": out_feats}
    OUT_FILE.write_text(
        json.dumps(out_fc, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    size_kb = OUT_FILE.stat().st_size / 1024.0
    print(
        f"SAVED {OUT_FILE.name}: {len(out_feats)} districts ({size_kb:.1f} KB) | "
        f"water_spillover=0/5 | land_coverage=6/6"
    )


if __name__ == "__main__":
    main()
