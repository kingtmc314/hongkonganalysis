#!/usr/bin/env python3
"""
Sync GREEN@COMMUNITY Recycling Stations (回收環保站) & Recycling Stores (回收便利點)
in public/data/hk-green-recycling.json directly from EPD's live official 2026 directory:
  https://www.wastereduction.gov.hk/zh-hk/waste-reduction-programme/green-at-community
Removes closed/defunct stores, updates renamed/relocated addresses & phone numbers,
and geocodes new/moved addresses via HKSAR Official Address Lookup Service (ALS).
"""

import html as html_lib
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "public" / "data" / "hk-green-recycling.json"
URL_TC = "https://www.wastereduction.gov.hk/zh-hk/waste-reduction-programme/green-at-community"
URL_EN = "https://www.wastereduction.gov.hk/en-hk/waste-reduction-programme/green-at-community"


def clean(s):
    s = html_lib.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def parse_tables(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    body = urllib.request.urlopen(req, timeout=15).read().decode("utf-8", "ignore")
    tables = re.findall(r"<table[^>]*>.*?</table>", body, re.S)
    results = []
    for t_idx, t in enumerate(tables[:2]):
        cat = "station" if t_idx == 0 else "store"
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S)
        region = ""
        for r in rows[1:]:
            cells = [clean(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, re.S)]
            if len(cells) == 1 and cells[0]:
                region = cells[0]
                continue
            if len(cells) >= 3 and cells[0]:
                results.append({
                    "cat": cat,
                    "region": region,
                    "name": cells[0],
                    "operator": cells[1],
                    "address": cells[2],
                    "phone": cells[3] if len(cells) > 3 else "",
                })
    return results


def geocode_als(query):
    try:
        q = urllib.parse.quote(query)
        url = f"https://www.als.gov.hk/lookup?q={q}&n=1"
        req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "Mozilla/5.0"})
        raw = json.loads(urllib.request.urlopen(req, timeout=8).read().decode("utf-8", "ignore"))
        sugg = raw.get("SuggestedAddress") or []
        if sugg:
            geo = sugg[0].get("Address", {}).get("PremisesAddress", {}).get("GeospatialInformation", {})
            if isinstance(geo, list):
                geo = geo[0] if geo else {}
            lat = float(geo.get("Latitude", 0))
            lng = float(geo.get("Longitude", 0))
            if 22.14 <= lat <= 22.58 and 113.82 <= lng <= 114.45:
                return round(lat, 6), round(lng, 6)
    except Exception:
        pass
    return None


def main():
    tc_rows = parse_tables(URL_TC)
    en_rows = parse_tables(URL_EN)
    print(f"Fetched live EPD directory: {len(tc_rows)} TC entries, {len(en_rows)} EN entries")

    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    old_items = data.get("green_items", [])

    # Index existing station/store items by normalized name & address for fast coordinate reuse
    old_by_name = {}
    old_by_addr = {}
    kept_other = []
    old_ss_count = 0
    for it in old_items:
        cat = it.get("cat")
        if cat in ("station", "store"):
            old_ss_count += 1
            nz = re.sub(r"\s+", "", it.get("zh", ""))
            az = re.sub(r"\s+", "", it.get("addrZh", ""))
            if nz:
                old_by_name[nz] = it
            if az:
                old_by_addr[az] = it
        else:
            kept_other.append(it)

    new_ss = []
    geocoded_cnt = 0
    reused_cnt = 0
    missed = []

    for idx, tc in enumerate(tc_rows):
        en = en_rows[idx] if idx < len(en_rows) and en_rows[idx]["cat"] == tc["cat"] else {}
        nz = re.sub(r"\s+", "", tc["name"])
        az = re.sub(r"\s+", "", tc["address"])

        # Match existing coordinate ONLY if address still matches closely, else re-geocode!
        prev = old_by_addr.get(az)
        if not prev and nz in old_by_name:
            cand = old_by_name[nz]
            old_az = re.sub(r"\s+", "", cand.get("addrZh", ""))
            # Check if address still shares at least 6 chars (not relocated)
            if old_az and (old_az[:6] in az or az[:6] in old_az):
                prev = cand

        lat, lng = None, None
        if prev and prev.get("lat") and prev.get("lng"):
            lat, lng = prev["lat"], prev["lng"]
            reused_cnt += 1
        else:
            # Geocode updated/new address via HK Gov ALS
            res = geocode_als(tc["address"]) or geocode_als(tc["name"] + " " + tc["address"][:18])
            if not res and en.get("address"):
                res = geocode_als(en["address"])
            if res:
                lat, lng = res
                geocoded_cnt += 1
            elif nz in old_by_name:
                lat, lng = old_by_name[nz]["lat"], old_by_name[nz]["lng"]
                missed.append(tc["name"] + " (fallback old)")
            else:
                missed.append(tc["name"] + " (NO COORD)")
                continue

        is_station = tc["cat"] == "station"
        default_hrs_zh = "08:00 - 20:30（農曆年初一至年初三休館）" if is_station else "09:00 - 22:00（含自助回收時段，農曆年初一至年初三休息）"
        default_hrs_en = "08:00 - 20:30 (Closed LNY Day 1-3)" if is_station else "09:00 - 22:00 (Incl. self-service hours)"
        default_waste_zh = ["廢紙", "金屬", "塑膠", "玻璃樽", "四電一腦", "小型電器", "慳電膽及光管", "充電池", "紙包飲品盒"]

        item = {
            "id": prev.get("id") if prev else f"epd26_{tc['cat']}_{idx}",
            "cat": tc["cat"],
            "zh": tc["name"],
            "en": en.get("name") or (prev.get("en") if prev else tc["name"]),
            "operatorZh": tc["operator"],
            "operatorEn": en.get("operator") or "",
            "addrZh": tc["address"],
            "addrEn": en.get("address") or (prev.get("addrEn") if prev else ""),
            "distZh": prev.get("distZh", tc["region"]) if prev else tc["region"],
            "distEn": prev.get("distEn", "") if prev else "",
            "lat": lat,
            "lng": lng,
            "phone": tc["phone"],
            "hoursZh": default_hrs_zh,
            "hoursEn": default_hrs_en,
            "wasteZh": prev.get("wasteZh", default_waste_zh) if prev else default_waste_zh,
            "verified2026": True,
        }
        new_ss.append(item)

    from datetime import datetime, timezone
    data["green_items"] = new_ss + kept_other
    data.pop("greenStations", None)
    data["updatedAt"] = f"{datetime.now(timezone.utc).strftime('%Y-%m-%d')} (EPD Live Directory Sync)"
    DATA_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    st_cnt = sum(1 for x in new_ss if x["cat"] == "station")
    store_cnt = sum(1 for x in new_ss if x["cat"] == "store")
    print(f"Replaced {old_ss_count} old station/store rows -> {len(new_ss)} verified 2026 EPD rows ({st_cnt} stations + {store_cnt} stores)")
    print(f"Reused coords: {reused_cnt}, Fresh ALS geocoded (new/relocated): {geocoded_cnt}")
    if missed:
        print("Missed/Fallback:", missed)


if __name__ == "__main__":
    main()
