#!/usr/bin/env python3
"""
Build Official EPD GREEN@COMMUNITY (綠在區區 — Stations, Stores, 585 Street Booths & Smart Bins),
Pure Community Recycling Points (NGO / Street Corner Shops), and Separate FEHD Refuse Collection Points (垃圾收集站)
-> public/data/hk-green-recycling.json

Source: Environmental Protection Department (EPD) Official Waste Less Open Data (wasteless.csv)
"""

import csv
import io
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-green-recycling.json"
WASTELESS_URL = "https://www.wastereduction.gov.hk/sites/default/files/wasteless.csv"

WASTE_TYPE_ZH = {
    "Paper": "廢紙",
    "Plastics": "塑膠",
    "Plastic Bottle": "膠樽",
    "Metals": "金屬",
    "Glass Bottles": "玻璃樽",
    "Beverage Cartons": "紙包飲品盒",
    "Small Electrical and Electronic Equipment": "小型電器",
    "Regulated Electrical Equipment": "四電一腦",
    "Rechargeable Batteries": "充電池",
    "Fluorescent Lamp": "慳電膽及光管",
    "Clothes": "衣物",
    "Food Waste": "廚餘",
    "Books": "書籍",
    "Toys": "玩具",
    "Computers": "電腦",
    "Printer Cartridges": "碳粉盒",
    "Wood": "木材",
    "Tyres": "輪胎",
    "Barbeque Fork": "燒烤叉",
}

DISTRICT_ZH = {
    "Central_and_Western": "中西區",
    "Wan_Chai": "灣仔區",
    "Eastern": "東區",
    "Southern": "南區",
    "Yau_Tsim_Mong": "油尖旺區",
    "Sham_Shui_Po": "深水埗區",
    "Kowloon_City": "九龍城區",
    "Wong_Tai_Sin": "黃大仙區",
    "Kwun_Tong": "觀塘區",
    "Kwai_Tsing": "葵青區",
    "Tsuen_Wan": "荃灣區",
    "Tuen_Mun": "屯門區",
    "Yuen_Long": "元朗區",
    "North": "北區",
    "Tai_Po": "大埔區",
    "Sha_Tin": "沙田區",
    "Sai_Kung": "西貢區",
    "Islands": "離島區",
}

# The 11 regional GREEN@COMMUNITY Recycling Stations (回收環保站) vs Stores (回收便利點)
STATION_KEYWORDS = [
    "綠在沙田", "綠在東區", "綠在觀塘", "綠在元朗", "綠在深水埗",
    "綠在屯門", "綠在大埔", "綠在葵青", "綠在荃灣", "綠在西貢", "綠在離島",
    "綠在西灣河", # check if store
]
REGIONAL_STATIONS = {
    "綠在沙田", "綠在東區", "綠在觀塘", "綠在元朗", "綠在深水埗",
    "綠在屯門", "綠在大埔", "綠在葵青", "綠在荃灣", "綠在西貢", "綠在離島",
}


def clean_str(s):
    if not s:
        return ""
    return re.sub(r"\s+", " ", str(s).replace("\ufeff", "").replace("\xa0", " ")).strip()


def norm_phone(s):
    digits = re.sub(r"\D+", "", s or "")
    return digits[-8:] if len(digits) >= 8 else ""


def parse_waste_types(wt_str):
    raw = [x.strip() for x in (wt_str or "").split(",") if x.strip()]
    zh = []
    for x in raw:
        zh.append(WASTE_TYPE_ZH.get(x, x))
    return zh, raw


def shorten_hours_tc(s):
    s = clean_str(s)
    if not s:
        return ""
    # Strip only the boilerplate EPD disclaimer "(基本上...)" while preserving real weekday/time notes
    s = re.sub(r"\s*[(（]\s*基本上[^)）]*[)）]", "", s)
    s = re.sub(r"\s*[(（]\s*有關休館日[^)）]*[)）]", "", s)
    s = re.sub(r"\s*[(（]\s*星期日及公眾假期[^)）]*休息[^)）]*[)）]", "（星期日及公眾假期休息）", s)
    return s.strip()


def shorten_hours_en(s):
    s = clean_str(s)
    if not s:
        return ""
    s = re.sub(r"\s*\(\s*basically all year round[^)]*\)", "", s, flags=re.I)
    return s.strip()


WEEKDAY_MAP = {"日": 0, "天": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6}


def parse_time_to_min(period: str, h: int, m: int):
    p = (period or "").strip().lower()
    if p in ("下午", "晚上", "pm", "p.m.") and h < 12:
        h += 12
    elif p in ("凌晨", "am", "a.m.") and h == 12:
        h = 0
    return h * 60 + m


def extract_schedule_meta(hours_tc: str, cat: str):
    """Extract structured weekdays (0=Sun..6=Sat) and opening window (startMin, endMin) for real-time status."""
    s = hours_tc or ""
    if "24小時" in s or "24 小時" in s or "00:00 - 23:59" in s:
        return {"days": [0, 1, 2, 3, 4, 5, 6], "startMin": 0, "endMin": 1440}

    days = set()
    # Range like 星期一至五 or 星期一至日
    for m in re.finditer(r"星期([一二三四五六日天])至(?:星期)?([一二三四五六日天])", s):
        a, b = WEEKDAY_MAP[m.group(1)], WEEKDAY_MAP[m.group(2)]
        cur = a
        for _ in range(7):
            days.add(cur)
            if cur == b:
                break
            cur = (cur + 1) % 7
    # Individual weekdays like 星期三、六 or 星期五
    for m in re.finditer(r"星期([一二三四五六日天])(?:[及、,，]([一二三四五六日天]))*", s):
        chunk = m.group(0)
        for ch in chunk:
            if ch in WEEKDAY_MAP:
                days.add(WEEKDAY_MAP[ch])
    if not days and cat in ("station", "store", "smart_bin"):
        days = {0, 1, 2, 3, 4, 5, 6}

    # Extract first time range
    start_min, end_min = None, None
    # Format 1: 早上8時至下午8時 / 下午2時30分至下午5時30分
    m1 = re.search(
        r"(早上|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2})\s*時(?:\s*(\d{1,2})\s*分)?\s*(?:至|-|–|~)\s*(早上|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2})\s*時(?:\s*(\d{1,2})\s*分)?",
        s,
    )
    if m1:
        start_min = parse_time_to_min(m1.group(1), int(m1.group(2)), int(m1.group(3) or 0))
        p2 = m1.group(4) or m1.group(1)
        end_min = parse_time_to_min(p2, int(m1.group(5)), int(m1.group(6) or 0))
        if end_min == 0 and m1.group(4) == "凌晨":
            end_min = 1440
    else:
        # Format 2: 上午7:00 - 凌晨12:00 / 10:00 - 20:00
        m2 = re.search(
            r"(早上|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2}):(\d{2})\s*(?:至|-|–|~)\s*(早上|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2}):(\d{2})",
            s,
        )
        if m2:
            start_min = parse_time_to_min(m2.group(1), int(m2.group(2)), int(m2.group(3)))
            p2 = m2.group(4) or (m2.group(1) if int(m2.group(5)) < 12 else "")
            end_min = parse_time_to_min(p2, int(m2.group(5)), int(m2.group(6)))
            if end_min == 0 and m2.group(4) == "凌晨":
                end_min = 1440

    meta = {}
    if days:
        meta["days"] = sorted(days)
    if start_min is not None and end_min is not None:
        meta["startMin"] = start_min
        meta["endMin"] = end_min
    return meta


def main():
    print("Downloading EPD wasteless.csv...")
    raw = subprocess.check_output(["curl", "-4sL", "--max-time", "30", WASTELESS_URL], text=True, errors="ignore")
    rows = list(csv.DictReader(io.StringIO(raw)))
    print(f"Loaded {len(rows)} rows from EPD wasteless.csv")

    # Pass 1: Build phone -> operating GREEN@COMMUNITY station/store map & district -> station map
    phone_to_op = {}
    dist_to_op = {}
    green_items = []
    community_recycling = []
    refuse_stations = []

    for r in rows:
        if r.get("cp_state") and r.get("cp_state") != "Accepted":
            continue
        lg = clean_str(r.get("legend"))
        if lg == "Recycling Stations/Recycling Stores":
            addr_tc = clean_str(r.get("address_tc"))
            addr_en = clean_str(r.get("address_en"))
            name_tc = addr_tc.split(" - ")[0].strip() if " - " in addr_tc else addr_tc
            name_en = addr_en.split(" - ")[0].strip() if " - " in addr_en else addr_en
            ph = norm_phone(r.get("contact_tc") or r.get("contact_en"))
            dist_id = clean_str(r.get("district_id"))
            if ph and name_tc:
                phone_to_op[ph] = (name_tc, name_en)
            if dist_id and name_tc in REGIONAL_STATIONS:
                dist_to_op[dist_id] = (name_tc, name_en)

    # Pass 2: Classify every accepted point cleanly
    seen_rcp = set()
    for r in rows:
        if r.get("cp_state") and r.get("cp_state") != "Accepted":
            continue
        try:
            lat = float(r.get("lat") or 0)
            lng = float(r.get("lgt") or 0)
        except ValueError:
            continue
        if not (22.1 <= lat <= 22.6 and 113.8 <= lng <= 114.5):
            continue

        cp_id = clean_str(r.get("\ufeffcp_id") or r.get("cp_id"))
        lg = clean_str(r.get("legend"))
        dist_id = clean_str(r.get("district_id"))
        dist_zh = DISTRICT_ZH.get(dist_id, dist_id.replace("_", " "))
        addr_tc = clean_str(r.get("address_tc"))
        addr2_tc = clean_str(r.get("address2_tc"))
        addr_en = clean_str(r.get("address_en"))
        addr2_en = clean_str(r.get("address2_en"))
        full_tc = f"{addr_tc} {addr2_tc}".strip() if addr2_tc and addr2_tc not in addr_tc else addr_tc
        full_en = f"{addr_en}, {addr2_en}".strip(", ") if addr2_en and addr2_en not in addr_en else addr_en
        tel = clean_str(r.get("contact_tc") or r.get("contact_en"))
        ph_key = norm_phone(tel)
        hrs_tc = shorten_hours_tc(r.get("openhour_tc"))
        hrs_en = shorten_hours_en(r.get("openhour_en"))
        wt_zh, wt_en = parse_waste_types(r.get("waste_type"))

        # 1. GREEN@COMMUNITY Stations & Stores
        if lg == "Recycling Stations/Recycling Stores":
            parts_tc = addr_tc.split(" - ", 1)
            parts_en = addr_en.split(" - ", 1)
            name_tc = parts_tc[0].strip()
            loc_tc = parts_tc[1].strip() if len(parts_tc) > 1 else full_tc
            name_en = parts_en[0].strip()
            loc_en = parts_en[1].strip() if len(parts_en) > 1 else full_en
            # Determine if Regional Station (回收環保站) vs Store (回收便利點)
            is_station = (name_tc in REGIONAL_STATIONS) or ("環保站" in (r.get("openhour_tc") or "") and "便利點" not in (r.get("openhour_tc") or ""))
            cat = "station" if is_station else "store"
            green_items.append({
                "id": f"grn_{cp_id}",
                "cat": cat,
                "zh": name_tc,
                "en": name_en,
                "addrZh": loc_tc,
                "addrEn": loc_en,
                "dist": dist_zh,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "tel": tel,
                "hoursZh": hrs_tc or ("每日 08:00–20:00" if is_station else "每日 09:00–19:00"),
                "hoursEn": hrs_en or ("Daily 08:00–20:00" if is_station else "Daily 09:00–19:00"),
                "opZh": name_tc,
                "opEn": name_en,
                "itemsZh": wt_zh,
                "itemsEn": wt_en,
                **extract_schedule_meta(hrs_tc, cat),
            })

        # 2. GREEN@COMMUNITY Weekly Street Booths / Recycling Spots (585街站!)
        elif lg == "Recycling Spots":
            op_tc, op_en = phone_to_op.get(ph_key) or dist_to_op.get(dist_id) or (f"綠在{dist_zh.replace('區','')}", f"GREEN@{dist_id.replace('_',' ').upper()}")
            green_items.append({
                "id": f"spot_{cp_id}",
                "cat": "spot",
                "zh": f"{addr_tc}（街站）" if "街站" not in addr_tc else addr_tc,
                "en": f"{addr_en} (Recycling Spot)",
                "addrZh": full_tc,
                "addrEn": full_en,
                "dist": dist_zh,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "tel": tel,
                "hoursZh": hrs_tc or "每週定時定點開放（詳見營運環保站公布）",
                "hoursEn": hrs_en or "Weekly fixed-schedule booth",
                "opZh": op_tc,
                "opEn": op_en,
                "itemsZh": wt_zh,
                "itemsEn": wt_en,
                **extract_schedule_meta(hrs_tc, "spot"),
            })

        # 3. GREEN@COMMUNITY Smart Bins / Machines (472智能回收箱!)
        elif lg == "Smart Bin":
            op_tc, op_en = phone_to_op.get(ph_key) or dist_to_op.get(dist_id) or ("綠在區區智能回收", "GREEN@COMMUNITY Smart Bin")
            zh_title = addr_tc if addr_tc else f"{dist_zh}智能回收箱"
            en_title = addr_en if addr_en else f"{dist_zh} Smart Recycling Bin"
            green_items.append({
                "id": f"sbin_{cp_id}",
                "cat": "smart_bin",
                "zh": zh_title,
                "en": en_title,
                "addrZh": addr2_tc or full_tc,
                "addrEn": addr2_en or full_en,
                "dist": dist_zh,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "tel": tel,
                "hoursZh": hrs_tc or "24 小時自助回收（視乎場地開放時間）",
                "hoursEn": hrs_en or "24-hour self-service (subject to venue hours)",
                "opZh": op_tc,
                "opEn": op_en,
                "itemsZh": wt_zh,
                "itemsEn": wt_en,
                **extract_schedule_meta(hrs_tc, "smart_bin"),
            })

        # 4. Separate FEHD Refuse Collection Points (垃圾收集站) vs Pure Community Recycling Points!
        elif lg == "Recycling Bins at Public Place":
            is_rcp = ("垃圾收集站" in full_tc) or ("垃圾站" in full_tc) or ("RCP" in full_en) or ("Refuse Collection Point" in full_en)
            if is_rcp:
                rk = (round(lat, 4), round(lng, 4), addr_tc[:12])
                if rk not in seen_rcp:
                    seen_rcp.add(rk)
                    refuse_stations.append({
                        "id": f"rcp_{cp_id}",
                        "zh": addr_tc or addr_en,
                        "en": addr_en or addr_tc,
                        "addrZh": full_tc,
                        "addrEn": full_en,
                        "dist": dist_zh,
                        "lat": round(lat, 5),
                        "lng": round(lng, 5),
                        "hoursZh": "一般為每日 07:00–15:30 / 19:30–23:30（部分 24 小時開放，視乎食環署各站安排）",
                        "hoursEn": "Typically Daily 07:00–15:30 / 19:30–23:30 (selected stations 24h)",
                        "hasRecycleBins": bool(wt_zh),
                        "itemsZh": wt_zh,
                    })

        # 5. Pure Community Recycling Points (NGO Collection Points + Street Corner Recycling Shops)
        elif lg in ("NGO Collection Points", "Street Corner Recycling Shops"):
            sub = "ngo" if lg == "NGO Collection Points" else "shop"
            parts_tc = addr_tc.split(" - ", 1)
            parts_en = addr_en.split(" - ", 1)
            community_recycling.append({
                "id": f"crec_{cp_id}",
                "cat": sub,
                "zh": parts_tc[0].strip() or addr_tc,
                "en": parts_en[0].strip() or addr_en,
                "addrZh": parts_tc[1].strip() if len(parts_tc) > 1 else full_tc,
                "addrEn": parts_en[1].strip() if len(parts_en) > 1 else full_en,
                "dist": dist_zh,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "tel": tel,
                "hoursZh": hrs_tc or "詳見機構／店舖開放時間",
                "hoursEn": hrs_en or "See operator hours",
                "itemsZh": wt_zh,
                "itemsEn": wt_en,
            })

    cat_counts = {}
    for g in green_items:
        cat_counts[g["cat"]] = cat_counts.get(g["cat"], 0) + 1

    payload = {
        "counts": {
            **cat_counts,
            "green_total": len(green_items),
            "community_recycling": len(community_recycling),
            "refuse_stations": len(refuse_stations),
        },
        "green_items": green_items,
        "community_recycling": community_recycling,
        "refuse_stations": refuse_stations,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"DONE -> {OUT_PATH} ({size_kb:.1f} KB) | counts={payload['counts']}")


if __name__ == "__main__":
    main()
