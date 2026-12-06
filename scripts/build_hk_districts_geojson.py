#!/usr/bin/env python3
"""
Download official HKSAR Home Affairs Department (HAD) 18 Administrative District Boundaries
from https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json
which covers 100% of Hong Kong's coastlines, reclaimed land (Wan Chai North, Central, West Kowloon,
Kai Tak, Third Runway, HZMB HK Port, Tung Chung East, TM-CLKL, TKO Area 137) and all outlying islands.
"""
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-18-districts.geojson"
HAD_URL = "https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json"

CODE_META = {
    "A": ("cw", "Central & Western", "中西區"),
    "B": ("wc", "Wan Chai", "灣仔區"),
    "C": ("ea", "Eastern", "東區"),
    "D": ("so", "Southern", "南區"),
    "E": ("ytm", "Yau Tsim Mong", "油尖旺區"),
    "F": ("ssp", "Sham Shui Po", "深水埗區"),
    "G": ("kc", "Kowloon City", "九龍城區"),
    "H": ("wts", "Wong Tai Sin", "黃大仙區"),
    "J": ("kt", "Kwun Tong", "觀塘區"),
    "K": ("tw", "Tsuen Wan", "荃灣區"),
    "L": ("tm", "Tuen Mun", "屯門區"),
    "M": ("yl", "Yuen Long", "元朗區"),
    "N": ("no", "North", "北區"),
    "P": ("tp", "Tai Po", "大埔區"),
    "Q": ("sk", "Sai Kung", "西貢區"),
    "R": ("st", "Sha Tin", "沙田區"),
    "S": ("kwt", "Kwai Tsing", "葵青區"),
    "T": ("is", "Islands", "離島區"),
}


def round_coords(obj):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(obj[0]), 5), round(float(obj[1]), 5)]
        return [round_coords(x) for x in obj]
    return obj


def main():
    req = urllib.request.Request(HAD_URL, headers={"User-Agent": "Mozilla/5.0 (compatible; HKInfoMapPro/4.1)"})
    raw = json.loads(urllib.request.urlopen(req, timeout=25).read().decode("utf-8-sig"))
    features = []
    for f in raw.get("features", []):
        code = (f.get("properties", {}).get("地區號碼") or "").strip()
        if code not in CODE_META:
            continue
        did, en, zh = CODE_META[code]
        geom = f["geometry"]
        features.append({
            "type": "Feature",
            "properties": {"id": did, "name_en": en, "name_zh": zh},
            "geometry": {
                "type": geom["type"],
                "coordinates": round_coords(geom["coordinates"]),
            },
        })

    assert len(features) == 18, f"Expected 18 districts, got {len(features)}"
    out = {"type": "FeatureCollection", "features": features}
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.1f} KB) | {len(features)} official HAD districts")


if __name__ == "__main__":
    main()
