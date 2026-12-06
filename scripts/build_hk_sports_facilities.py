#!/usr/bin/env python3
"""
Build Complete Official Hong Kong Sports Facilities Dataset (Swimming Pools, Sports Centres,
Football/Multi-Sport Grounds, Basketball, Tennis, Squash, Skating, Golf, Bowls & Other Sports)
-> public/data/hk-sports-facilities.json

Source: Lands Department Official iGeoCom Geo-Community Database (CLASS == 'RSF')
"""

import json
import re
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-sports-facilities.json"
IGEOCOM_ZIP = Path("/tmp/iGeoCom_GeoJSON.zip")
IGEOCOM_URL = "https://open.hkmapservice.gov.hk/open-data/iGeoCom_GeoJSON.zip"

# Include all real sports facilities (exclude pavilions PAV, small sitting-out RGD, viewpoints VPT, playgrounds PLG, zoos, theme parks)
TYPE_TO_CAT = {
    "SPL": "pool",
    "IGH": "sports_centre",
    "STD": "pitch_ground",
    "SGD": "pitch_ground",
    "BAS": "basketball",
    "TCT": "tennis",
    "SCO": "squash",
    "ISR": "skate_other",
    "GCO": "skate_other",
    "BWG": "skate_other",
    "BWR": "skate_other",
    "OSA": "skate_other",
}

CAT_HOURS = {
    "pool": (
        "夏季（4–10月）一般為 06:30–12:00、13:00–17:00、18:00–22:00；冬季（11–3月）僅暖水池開放（逢星期每週大清潔日暫停開放一節）",
        "Summer (Apr–Oct): 06:30–12:00, 13:00–17:00, 18:00–22:00; Winter (Nov–Mar): Heated pools only (weekly cleaning day applies)",
    ),
    "sports_centre": (
        "每日 07:00–23:00（每月兩次定期保養日除外，設施須經 SmartPLAY 康體通預訂）",
        "Daily 07:00–23:00 (Closed on bi-monthly maintenance days; book via SmartPLAY)",
    ),
    "pitch_ground": (
        "一般為每日 07:00–23:00（草地／人造草地足球場及運動場按康文署 SmartPLAY 預約及保養日安排）",
        "Typically Daily 07:00–23:00 (Subject to SmartPLAY booking & maintenance days)",
    ),
    "basketball": (
        "戶外球場一般每日 07:00–23:00 免費開放（設有泛光燈照明至 23:00）",
        "Outdoor courts typically open Daily 07:00–23:00 free of charge (floodlights until 23:00)",
    ),
    "tennis": (
        "每日 07:00–23:00（須經康文署 SmartPLAY 康體通預約）",
        "Daily 07:00–23:00 (Advance booking via LCSD SmartPLAY required)",
    ),
    "squash": (
        "每日 07:00–23:00（須經康文署 SmartPLAY 康體通預約）",
        "Daily 07:00–23:00 (Advance booking via LCSD SmartPLAY required)",
    ),
    "skate_other": (
        "一般為每日 08:00–22:00（溜冰場、高爾夫球、草地滾球、保齡球及體育會請參閱場館公布）",
        "Typically Daily 08:00–22:00 (Check venue schedule for ice rinks, golf, bowls & bowling)",
    ),
}


def ensure_igeocom():
    if IGEOCOM_ZIP.exists() and IGEOCOM_ZIP.stat().st_size > 1_000_000:
        return
    subprocess.check_call(["curl", "-4skL", "-o", str(IGEOCOM_ZIP), IGEOCOM_URL])


def clean_str(s):
    if not s:
        return ""
    s = str(s).replace("\xa0", " ").strip()
    return "" if s in ("N.A.", "N/A", "null", "None") else re.sub(r"\s+", " ", s)


def main():
    ensure_igeocom()
    with zipfile.ZipFile(IGEOCOM_ZIP) as zf:
        jname = [n for n in zf.namelist() if n.endswith(".json") or n.endswith(".geojson")][0]
        raw = json.loads(zf.read(jname))

    items = []
    seen = set()
    for feat in raw.get("features", []):
        p = feat.get("properties") or {}
        if p.get("CLASS") != "RSF":
            continue
        rtype = p.get("TYPE") or ""
        if rtype not in TYPE_TO_CAT:
            continue
        coords = (feat.get("geometry") or {}).get("coordinates")
        if not coords or len(coords) < 2:
            continue
        lng, lat = float(coords[0]), float(coords[1])
        if not (22.1 <= lat <= 22.6 and 113.8 <= lng <= 114.5):
            continue

        zh = clean_str(p.get("CHINESENAME"))
        en = clean_str(p.get("ENGLISHNAME"))
        if not zh and not en:
            continue
        zh = zh or en
        en = en or zh

        # Re-classify swimming pools mentioned in SGD/other if needed
        cat = TYPE_TO_CAT[rtype]
        if "游泳池" in zh or "swimming pool" in en.lower():
            cat = "pool"
        elif "壁球" in zh or "squash" in en.lower():
            cat = "squash"
        elif "網球" in zh or "tennis" in en.lower():
            cat = "tennis"
        elif "籃球" in zh or "basketball" in en.lower():
            cat = "basketball"

        dedup = (re.sub(r"\s+", "", zh).lower()[:16], round(lat, 4), round(lng, 4))
        if dedup in seen:
            continue
        seen.add(dedup)

        tel = clean_str(p.get("TEL_NO"))
        url = clean_str(p.get("WEB_SITE"))
        addr_zh = clean_str(p.get("C_ADDRESS"))
        addr_en = clean_str(p.get("E_ADDRESS"))
        dist = clean_str(p.get("C_DISTRICT")) or clean_str(p.get("E_DISTRICT"))
        hz, he = CAT_HOURS[cat]

        rec = {
            "id": f"spf_{p.get('GEONAMEID') or len(items)}",
            "zh": zh,
            "en": en,
            "cat": cat,
            "dist": dist,
            "addrZh": addr_zh,
            "addrEn": addr_en,
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "hoursZh": hz,
            "hoursEn": he,
        }
        if tel:
            rec["tel"] = tel
        if url:
            rec["url"] = url
        items.append(rec)

    cat_order = {"pool": 0, "sports_centre": 1, "pitch_ground": 2, "basketball": 3, "tennis": 4, "squash": 5, "skate_other": 6}
    items.sort(key=lambda x: (cat_order.get(x["cat"], 9), x["zh"]))
    counts = {}
    for it in items:
        counts[it["cat"]] = counts.get(it["cat"], 0) + 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"DONE -> {OUT_PATH} ({size_kb:.1f} KB) | total={len(items)} | cats={counts}")


if __name__ == "__main__":
    main()
