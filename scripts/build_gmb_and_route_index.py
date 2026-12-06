#!/usr/bin/env python3
"""
Build:
1. public/data/hk-gmb-stops.json  (ALL HK Green Minibus stops + routes + fares via official GTFS-sourced hkbus routeFareList)
2. public/data/hk-route-index.json (Unified searchable HK transit route index: MTR, LRT, KMB, CTB, GMB, MTR Bus, Tram, Ferry)
"""
import json
import subprocess
import time
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GMB_OUT = ROOT / "public" / "data" / "hk-gmb-stops.json"
INDEX_OUT = ROOT / "public" / "data" / "hk-route-index.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def fetch_json(url, timeout=25):
    for attempt in range(3):
        try:
            out = subprocess.check_output(
                ["curl", "-sS", "-m", str(timeout), "-A", UA, url],
                timeout=timeout + 5,
            )
            return json.loads(out.decode("utf-8"))
        except Exception:
            if attempt == 2:
                return None
            time.sleep(0.4 * (attempt + 1))
    return None


def main():
    t0 = time.time()
    print("Fetching HK transit routeFareList (GMB/KMB/CTB/NLB/MTRB/GTFS master)...")
    master = fetch_json("https://data.hkbus.app/routeFareList.min.json", timeout=35) or {}
    route_list = master.get("routeList") or {}
    stop_list = master.get("stopList") or {}
    print(f"Loaded {len(route_list)} master routes & {len(stop_list)} stops in {time.time()-t0:.1f}s")

    # 1. Extract ALL Green Minibus (gmb) stops & routes
    stop_routes_map = defaultdict(list)
    gmb_routes_for_index = []
    seen_gmb_index = set()

    for _, r in route_list.items():
        if "gmb" not in (r.get("co") or []):
            continue
        rno = str(r.get("route") or "").strip()
        if not rno:
            continue
        gtfs_raw = str(r.get("gtfsId") or "").strip()
        rid = int(gtfs_raw) if gtfs_raw.isdigit() else gtfs_raw
        bound = (r.get("bound") or {}).get("gmb", "O")
        seq = 1 if bound == "O" else 2
        orig_zh = (r.get("orig") or {}).get("zh", "")
        orig_en = (r.get("orig") or {}).get("en", "")
        dest_zh = (r.get("dest") or {}).get("zh", "")
        dest_en = (r.get("dest") or {}).get("en", "")
        fares = r.get("fares") or []
        fare_val = fares[0] if fares else ""
        sids = (r.get("stops") or {}).get("gmb") or []

        # Infer HK Region (HKI / KLN / NT) from first stop coordinate
        reg_code = "NT"
        for s_Probe in sids:
            loc_p = (stop_list.get(str(s_Probe)) or {}).get("location") or {}
            plat, plng = float(loc_p.get("lat") or 0), float(loc_p.get("lng") or 0)
            if 22.12 <= plat <= 22.58:
                if plat < 22.293:
                    reg_code = "HKI"
                elif plat < 22.345 and 114.135 <= plng <= 114.245:
                    reg_code = "KLN"
                else:
                    reg_code = "NT"
                break

        for idx_s, sid_raw in enumerate(sids):
            sid = int(sid_raw) if str(sid_raw).isdigit() else str(sid_raw)
            stop_routes_map[sid].append({
                "rid": rid,
                "rno": rno,
                "reg": reg_code,
                "seq": seq,
                "sseq": idx_s + 1,
                "destZh": dest_zh,
                "destEn": dest_en,
                "fare": fare_val,
            })

        idx_key = (rno, bound, rid)
        if idx_key not in seen_gmb_index:
            seen_gmb_index.add(idx_key)
            # Keep primary service_type=1 or first variant per direction
            if str(r.get("serviceType") or "1") == "1" or (rno, bound) not in {(x["route"], x.get("bound")) for x in gmb_routes_for_index}:
                gmb_routes_for_index.append({
                    "op": "gmb",
                    "route": rno,
                    "reg": reg_code,
                    "bound": bound,
                    "seq": seq,
                    "rid": rid,
                    "fare": fare_val,
                    "origZh": orig_zh,
                    "origEn": orig_en,
                    "destZh": dest_zh,
                    "destEn": dest_en,
                })

    gmb_stops = []
    for sid, r_items in stop_routes_map.items():
        meta = stop_list.get(str(sid)) or {}
        loc = meta.get("location") or {}
        lat = float(loc.get("lat") or 0)
        lng = float(loc.get("lng") or 0)
        if not (22.12 <= lat <= 22.58 and 113.80 <= lng <= 114.45):
            continue
        names = meta.get("name") or {}
        zh = names.get("zh") or names.get("en") or ""
        en = names.get("en") or zh
        compact_routes = []
        seen = set()
        for x in r_items:
            key = (x["rid"], x["seq"])
            if key in seen:
                continue
            seen.add(key)
            compact_routes.append({
                "rid": x["rid"],
                "rno": x["rno"],
                "reg": x["reg"],
                "seq": x["seq"],
                "sseq": x["sseq"],
                "destZh": x["destZh"],
                "destEn": x["destEn"],
                "fare": x["fare"],
            })
        gmb_stops.append({
            "id": sid,
            "zh": zh,
            "en": en,
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "routes": compact_routes,
        })

    GMB_OUT.write_text(json.dumps(gmb_stops, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(gmb_stops)} GMB stops to {GMB_OUT.name} ({GMB_OUT.stat().st_size / 1024:.1f} KB) in {time.time()-t0:.1f}s")

    # 2. Build Unified Searchable Route Index (MTR, LRT, KMB, CTB, GMB, MTR Bus)
    index = []

    mtr_lines = [
        ("KTL", "觀塘線", "Kwun Tong Line", "黃埔", "Whampoa", "調景嶺", "Tiu Keng Leng", "#00ab4e"),
        ("TWL", "荃灣線", "Tsuen Wan Line", "中環", "Central", "荃灣", "Tsuen Wan", "#ed1d24"),
        ("ISL", "港島線", "Island Line", "堅尼地城", "Kennedy Town", "柴灣", "Chai Wan", "#0075c2"),
        ("SIL", "南港島線", "South Island Line", "金鐘", "Admiralty", "海怡半島", "South Horizons", "#bac429"),
        ("TKL", "將軍澳線", "Tseung Kwan O Line", "北角", "North Point", "寶琳/康城", "Po Lam / LOHAS Park", "#7d499d"),
        ("TCL", "東涌線", "Tung Chung Line", "香港", "Hong Kong", "東涌", "Tung Chung", "#f38b00"),
        ("AEL", "機場快線", "Airport Express", "香港", "Hong Kong", "博覽館", "AsiaWorld-Expo", "#007078"),
        ("DRL", "迪士尼線", "Disneyland Resort Line", "欣澳", "Sunny Bay", "迪士尼", "Disneyland Resort", "#f173ac"),
        ("EAL", "東鐵線", "East Rail Line", "金鐘", "Admiralty", "羅湖/落馬洲", "Lo Wu / Lok Ma Chau", "#53b7e8"),
        ("TML", "屯馬線", "Tuen Ma Line", "屯門", "Tuen Mun", "烏溪沙", "Wu Kai Sha", "#9a3b26"),
    ]
    for code, nzh, nen, ozh, oen, dzh, den, col in mtr_lines:
        index.append({
            "op": "mtr",
            "route": code,
            "labelZh": nzh,
            "labelEn": nen,
            "origZh": ozh,
            "origEn": oen,
            "destZh": dzh,
            "destEn": den,
            "color": col,
        })

    lrt_routes = [
        ("505", "三聖", "Sam Shing", "兆康", "Siu Hong"),
        ("507", "屯門碼頭", "Tuen Mun Ferry Pier", "田景", "Tin King"),
        ("610", "屯門碼頭", "Tuen Mun Ferry Pier", "元朗", "Yuen Long"),
        ("614", "屯門碼頭", "Tuen Mun Ferry Pier", "元朗", "Yuen Long"),
        ("614P", "屯門碼頭", "Tuen Mun Ferry Pier", "兆康", "Siu Hong"),
        ("615", "屯門碼頭", "Tuen Mun Ferry Pier", "元朗", "Yuen Long"),
        ("615P", "屯門碼頭", "Tuen Mun Ferry Pier", "兆康", "Siu Hong"),
        ("705", "天水圍循環線", "Tin Shui Wai (ACW)", "天水圍", "Tin Shui Wai"),
        ("706", "天水圍循環線", "Tin Shui Wai (CW)", "天水圍", "Tin Shui Wai"),
        ("751", "友愛", "Yau Oi", "天逸", "Tin Yat"),
        ("761P", "天逸", "Tin Yat", "元朗", "Yuen Long"),
    ]
    for rt, ozh, oen, dzh, den in lrt_routes:
        index.append({"op": "lrt", "route": rt, "origZh": ozh, "origEn": oen, "destZh": dzh, "destEn": den})

    # KMB Routes
    kmb_routes = (fetch_json("https://data.etabus.gov.hk/v1/transport/kmb/route/") or {}).get("data") or []
    seen_kmb = set()
    for r in kmb_routes:
        if str(r.get("service_type")) != "1":
            continue
        rt, bd = r.get("route"), r.get("bound")
        if (rt, bd) in seen_kmb:
            continue
        seen_kmb.add((rt, bd))
        index.append({
            "op": "kmb",
            "route": rt,
            "bound": bd,
            "origZh": r.get("orig_tc") or "",
            "origEn": r.get("orig_en") or "",
            "destZh": r.get("dest_tc") or "",
            "destEn": r.get("dest_en") or "",
        })

    # CTB Routes
    ctb_routes = (fetch_json("https://rt.data.gov.hk/v2/transport/citybus/route/CTB") or {}).get("data") or []
    for r in ctb_routes:
        rt = r.get("route")
        if not rt:
            continue
        index.append({
            "op": "ctb",
            "route": rt,
            "bound": "O",
            "origZh": r.get("orig_tc") or "",
            "origEn": r.get("orig_en") or "",
            "destZh": r.get("dest_tc") or "",
            "destEn": r.get("dest_en") or "",
        })

    # GMB Routes (deduplicated primary route list with direction-1 / rid)
    seen_gmb_rno = set()
    for g in gmb_routes_for_index:
        k = (g["route"], g["rid"])
        if k in seen_gmb_rno:
            continue
        seen_gmb_rno.add(k)
        index.append(g)

    # MTR Bus 26 Routes
    mtrb_defs = [
        ("506", "屯門碼頭", "Tuen Mun Pier", "兆麟", "Siu Lun"),
        ("K12", "大埔墟站", "Tai Po Market", "八號花園", "Eightland Garden"),
        ("K14", "大埔超級城", "Tai Po Mega Mall", "大埔墟站", "Tai Po Market"),
        ("K17", "大埔墟站", "Tai Po Market", "富善", "Fu Shin"),
        ("K18", "廣福", "Kwong Fuk", "大埔墟站", "Tai Po Market"),
        ("K51", "富泰", "Fu Tai", "大欖", "Tai Lam"),
        ("K51A", "富泰", "Fu Tai", "掃管笏", "So Kwun Wat"),
        ("K52", "悅湖山莊", "Yuet Wu Villa", "龍鼓灘", "Lung Kwu Tan"),
        ("K52A", "屯門站", "Tuen Mun Stn", "曾咀", "Tsang Tsui"),
        ("K52P", "龍鼓灘", "Lung Kwu Tan", "屯門站", "Tuen Mun Stn"),
        ("K53", "屯門站", "Tuen Mun Stn", "掃管笏(循環線)", "So Kwun Wat (Circ)"),
        ("K53S", "屯門站", "Tuen Mun Stn", "興富街(循環線)", "Hing Fu St (Circ)"),
        ("K54", "和田邨", "Wo Tin Estate", "屯門市中心(循環線)", "Tuen Mun TC (Circ)"),
        ("K54A", "和田邨", "Wo Tin Estate", "兆康站(北)", "Siu Hong Stn (N)"),
        ("K58", "富泰", "Fu Tai", "青山灣/管翠路", "Castle Peak Bay"),
        ("K65", "元朗站", "Yuen Long Stn", "流浮山", "Lau Fau Shan"),
        ("K65A", "天水圍站", "Tin Shui Wai Stn", "流浮山", "Lau Fau Shan"),
        ("K66", "朗屏", "Long Ping", "大棠黃泥墩村", "Tai Tong"),
        ("K68", "元朗工業邨", "Yuen Long Ind. Est.", "元朗公園(循環線)", "YL Park (Circ)"),
        ("K73", "天恆", "Tin Heng", "元朗西", "Yuen Long West"),
        ("K74", "天瑞邨", "Tin Shui Estate", "元朗(循環線)", "Yuen Long (Circ)"),
        ("K75A", "天水圍站", "Tin Shui Wai Stn", "洪水橋(循環線)", "Hung Shui Kiu (Circ)"),
        ("K75P", "天瑞", "Tin Shui", "洪水橋(循環線)", "Hung Shui Kiu (Circ)"),
        ("K75S", "天水圍站", "Tin Shui Wai Stn", "洪福邨(循環線)", "Hung Fuk Est (Circ)"),
        ("K76", "天恆", "Tin Heng", "天水圍站", "Tin Shui Wai Stn"),
        ("K76S", "濕地公園路", "Wetland Park Rd", "天水圍站", "Tin Shui Wai Stn"),
    ]
    for rt, ozh, oen, dzh, den in mtrb_defs:
        index.append({"op": "mtrb", "route": rt, "origZh": ozh, "origEn": oen, "destZh": dzh, "destEn": den})

    INDEX_OUT.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(index)} total routes to {INDEX_OUT.name} ({INDEX_OUT.stat().st_size / 1024:.1f} KB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
