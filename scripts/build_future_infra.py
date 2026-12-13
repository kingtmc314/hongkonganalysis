#!/usr/bin/env python3
"""
Build public/data/hk-future-infra.json — Authoritative Hong Kong Under-Construction & Planned
Railways and Major Roads Dataset (4 Categories), based on:
  - Transport Department Annual Transport Digest 2026 (Oct 2026, Tables 1–5 & Map 3)
  - Transport and Logistics Bureau — Hong Kong: The Facts (Railway Network, Nov 2026)
  - Hong Kong Major Transport Infrastructure Development Blueprint & Transport Strategy Blueprint (Feb 2026)
  - Highways Department (HyD), Civil Engineering and Development Department (CEDD) & MTR Corp
Updated for Dec 2026 actual status (Central Kowloon Bypass Kowloon Bay Section opened 6 Dec 2026;
Fanling Bypass Eastern Section opened 3 May 2026 -> excluded from under-construction list).
"""

import json
import math
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MTR_GEO = ROOT / "public" / "data" / "hk-mtr-routes.geojson"
OUT_FILE = ROOT / "public" / "data" / "hk-future-infra.json"


def haversine_km(a, b):
    lat1, lon1 = math.radians(a[0]), math.radians(a[1])
    lat2, lon2 = math.radians(b[0]), math.radians(b[1])
    dlat, dlon = lat2 - lat1, lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6371.0 * 2 * math.asin(min(1.0, math.sqrt(h)))


def catmull_rom(pts, samples_per_seg=8):
    """Smooth polyline through control points using centripetal Catmull-Rom spline."""
    if len(pts) < 3:
        return [[round(p[0], 5), round(p[1], 5)] for p in pts]
    ext = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            lat = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            lng = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            out.append([round(lat, 5), round(lng, 5)])
    out.append([round(pts[-1][0], 5), round(pts[-1][1], 5)])
    return out


def osrm_road_snap(waypoints):
    """Snap an existing road corridor along actual HK roads via OSRM, with Catmull-Rom fallback."""
    try:
        coord_str = ";".join(f"{lng:.5f},{lat:.5f}" for lat, lng in waypoints)
        url = f"https://router.project-osrm.org/route/v1/driving/{coord_str}?overview=simplified&geometries=geojson"
        req = urllib.request.Request(url, headers={"User-Agent": "HKPulse-FutureInfra/1.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        routes = data.get("routes") or []
        if routes:
            coords = routes[0]["geometry"]["coordinates"]
            pts = [[round(lat, 5), round(lng, 5)] for lng, lat in coords]
            # Sanity check: reject wild detours (>2.1x direct path length)
            direct = sum(haversine_km(waypoints[i], waypoints[i + 1]) for i in range(len(waypoints) - 1))
            snapped = sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
            if direct <= 0.1 or snapped <= max(direct * 2.1, direct + 1.5):
                return pts
    except Exception as exc:
        print(f"  [osrm fallback] {exc}")
    return catmull_rom(waypoints, 6)


def load_mtr_track_clip(line_code, center_latlng, radius_km=1.1):
    """Extract existing MTR track points near an infill station so dashed overlay aligns seamlessly."""
    geo = json.loads(MTR_GEO.read_text(encoding="utf-8"))
    best_seg = []
    for feat in geo.get("features", []):
        if feat.get("properties", {}).get("code") != line_code:
            continue
        geom = feat.get("geometry", {})
        lines = geom["coordinates"] if geom["type"] == "MultiLineString" else [geom["coordinates"]]
        for line in lines:
            pts = [[round(lat, 5), round(lng, 5)] for lng, lat in line]
            # find closest vertex index
            dists = [haversine_km(p, center_latlng) for p in pts]
            min_d = min(dists)
            if min_d > 0.6:
                continue
            idx = dists.index(min_d)
            lo = idx
            while lo > 0 and haversine_km(pts[lo - 1], center_latlng) <= radius_km:
                lo -= 1
            hi = idx
            while hi < len(pts) - 1 and haversine_km(pts[hi + 1], center_latlng) <= radius_km:
                hi += 1
            seg = pts[lo : hi + 1]
            if len(seg) > len(best_seg):
                best_seg = seg
    return best_seg


def midpoint_of(corridors):
    if not corridors or not corridors[0]:
        return [22.3193, 114.1694]
    pts = corridors[0]
    return pts[len(pts) // 2]


def build_items():
    items = []

    # =========================================================================
    # CATEGORY 1: rail_construction — 興建中鐵路 (6 items)
    # =========================================================================
    ktu_clip = load_mtr_track_clip("EAL", [22.50765, 114.1045], radius_km=1.4)
    items.append({
        "id": "rc-kwu-tung",
        "category": "rail_construction",
        "zh": "東鐵綫古洞站",
        "en": "East Rail Line — Kwu Tung Station",
        "subTypeZh": "興建中新增車站",
        "subTypeEn": "Infill Station",
        "lengthKm": None,
        "costB": None,
        "startYear": "2023",
        "targetYear": "2027",
        "agencyZh": "港鐵公司 / 路政署",
        "agencyEn": "MTR Corp / HyD",
        "descZh": "位於東鐵綫落馬洲支綫上水站與落馬洲站之間，服務古洞北新發展區，並預留轉乘北環綫主綫及東延綫。",
        "descEn": "Infill station between Sheung Shui and Lok Ma Chau on the East Rail Line serving Kwu Tung North NDA, forming a future interchange with Northern Link.",
        "corridors": [ktu_clip or [[22.5075, 114.0955], [22.50765, 114.1045], [22.5077, 114.1140]]],
        "stations": [
            {"zh": "古洞站（興建中）", "en": "Kwu Tung (U/C)", "lat": 22.50765, "lng": 114.1045, "interchange": True},
        ],
        "url": "https://mtrnorthernlink.hk/",
    })

    items.append({
        "id": "rc-tung-chung-ext",
        "category": "rail_construction",
        "zh": "東涌綫延綫（東涌西及東涌東）",
        "en": "Tung Chung Line Extension (Tung Chung West & East)",
        "subTypeZh": "重鐵延綫＋新增車站",
        "subTypeEn": "Heavy Rail Extension & Infill",
        "lengthKm": 2.5,
        "costB": 24.2,
        "startYear": "2023",
        "targetYear": "2029",
        "agencyZh": "港鐵公司",
        "agencyEn": "MTR Corp",
        "descZh": "全長約2.5公里，向西伸延1.3公里至逸東邨附近設地下「東涌西站」，並於東涌東填海區增設地面「東涌東站」及改道段。",
        "descEn": "2.5 km project extending Tung Chung Line 1.3 km west to an underground Tung Chung West Station near Yat Tung Estate plus a new Tung Chung East infill station on reclaimed land.",
        "corridors": [
            catmull_rom([
                [22.2804, 113.9288],  # Tung Chung West (Yat Tung)
                [22.2838, 113.9336],
                [22.2870, 113.9378],
                [22.28924, 113.94137],  # Existing Tung Chung Station
            ], 6),
            catmull_rom([
                [22.2929, 113.9508],  # Track diversion west tie-in
                [22.2966, 113.9552],
                [22.2994, 113.9588],  # Tung Chung East Station
                [22.2992, 113.9638],
                [22.2986, 113.9665],  # Track diversion east tie-in
            ], 6),
        ],
        "stations": [
            {"zh": "東涌西站（興建中）", "en": "Tung Chung West (U/C)", "lat": 22.2804, "lng": 113.9288},
            {"zh": "東涌東站（興建中）", "en": "Tung Chung East (U/C)", "lat": 22.2994, "lng": 113.9588},
        ],
        "url": "https://mtrtungchunglineextension.hk/",
    })

    items.append({
        "id": "rc-tuen-mun-south",
        "category": "rail_construction",
        "zh": "屯門南延綫（第16區・屯門南）",
        "en": "Tuen Mun South Extension (A16 & Tuen Mun South)",
        "aliases": ["屯門南線", "屯門南延線", "屯門南", "第16區站"],
        "subTypeZh": "重鐵高架延綫",
        "subTypeEn": "Heavy Rail Extension",
        "lengthKm": 2.4,
        "costB": None,
        "startYear": "2023",
        "targetYear": "2030",
        "agencyZh": "港鐵公司",
        "agencyEn": "MTR Corp",
        "descZh": "由屯馬綫屯門站沿屯門河跨河高架橋向南伸延約2.4公里，經湖山遊樂場及湖景路，增設「第16區站」（原屯門泳池用地，已展開主體結構工程）及「屯門南站」（近屯門碼頭，兆禧橋已於2026年6月重置重開）。",
        "descEn": "2.4 km southern viaduct extension of the Tuen Ma Line from Tuen Mun Station along Tuen Mun River with two new stations at Area 16 and Tuen Mun South (near Ferry Pier).",
        "corridors": [
            catmull_rom([
                [22.39495, 113.97311],  # Tuen Mun Station
                [22.3886, 113.9722],
                [22.3822, 113.9708],    # Area 16 Station
                [22.3772, 113.9690],
                [22.3730, 113.9668],    # Tuen Mun South Station (Ferry Pier)
            ], 6),
        ],
        "stations": [
            {"zh": "第16區站（興建中）", "en": "A16 Station (U/C)", "lat": 22.3822, "lng": 113.9708},
            {"zh": "屯門南站（興建中）", "en": "Tuen Mun South (U/C)", "lat": 22.3730, "lng": 113.9668},
        ],
        "url": "https://mtrtuenmunsouth.hk/",
    })

    oyb_clip = load_mtr_track_clip("TCL", [22.3090, 113.9875], radius_km=1.2)
    items.append({
        "id": "rc-oyster-bay",
        "category": "rail_construction",
        "zh": "東涌綫小蠔灣站",
        "en": "Tung Chung Line — Oyster Bay Station",
        "subTypeZh": "興建中新增車站",
        "subTypeEn": "Infill Station",
        "lengthKm": None,
        "costB": None,
        "startYear": "2023",
        "targetYear": "2030",
        "agencyZh": "港鐵公司",
        "agencyEn": "MTR Corp",
        "descZh": "於東涌綫欣澳站與東涌東站之間（小蠔灣車廠上蓋發展區）興建的新車站，配合約2萬個住宅單位社區發展。",
        "descEn": "New infill station on the Tung Chung Line between Sunny Bay and Tung Chung East serving the Oyster Bay (Siu Ho Wan) depot topside community.",
        "corridors": [oyb_clip or [[22.3049, 113.9803], [22.3090, 113.9875], [22.3143, 113.9954]]],
        "stations": [
            {"zh": "小蠔灣站（興建中）", "en": "Oyster Bay (U/C)", "lat": 22.3090, "lng": 113.9875},
        ],
        "url": "https://mtrrailwayprojects.hk/en",
    })

    hsk_clip = load_mtr_track_clip("TML", [22.43357, 113.98934], radius_km=1.2)
    items.append({
        "id": "rc-hung-shui-kiu",
        "category": "rail_construction",
        "zh": "屯馬綫洪水橋站",
        "en": "Tuen Ma Line — Hung Shui Kiu Station",
        "subTypeZh": "興建中新增車站",
        "subTypeEn": "Infill Station",
        "lengthKm": None,
        "costB": None,
        "startYear": "2024",
        "targetYear": "2030",
        "agencyZh": "港鐵公司",
        "agencyEn": "MTR Corp",
        "descZh": "於屯馬綫天水圍站與兆康站之間加建高架車站，作為洪水橋／厦村新發展區核心交通樞紐，日後接駁港深西部鐵路及綠色集體運輸。",
        "descEn": "Elevated infill station on the Tuen Ma Line between Tin Shui Wai and Siu Hong serving Hung Shui Kiu/Ha Tsuen NDA, linking to HSWRL and SGMTS.",
        "corridors": [hsk_clip or [[22.4265, 113.9860], [22.43357, 113.98934], [22.4408, 113.9935]]],
        "stations": [
            {"zh": "洪水橋站（興建中）", "en": "Hung Shui Kiu (U/C)", "lat": 22.43357, "lng": 113.98934, "interchange": True},
        ],
        "url": "https://mtrhungshuikiu.hk/",
    })

    items.append({
        "id": "rc-northern-link-main",
        "category": "rail_construction",
        "zh": "北環綫主綫（錦上路至古洞）",
        "en": "Northern Link Main Line (Kam Sheung Rd – Kwu Tung)",
        "subTypeZh": "興建中新鐵路綫",
        "subTypeEn": "New Heavy Rail Line",
        "lengthKm": 10.7,
        "costB": None,
        "startYear": "2025",
        "targetYear": "2034或之前",
        "agencyZh": "港鐵公司 / 路政署",
        "agencyEn": "MTR Corp / HyD",
        "descZh": "全長約10.7公里，2025年10月已動工，連接屯馬綫錦上路站及東鐵綫古洞站，中途設凹頭、牛潭尾及新田3個車站，構建新界環狀鐵路網。",
        "descEn": "10.7 km railway commenced Oct 2025 linking Kam Sheung Road (TML) and Kwu Tung (EAL) via Au Tau, Ngau Tam Mei and San Tin stations, completing an NT rail loop.",
        "corridors": [
            catmull_rom([
                [22.43480, 114.06342],  # Kam Sheung Road
                [22.4432, 114.0501],    # Au Tau
                [22.4605, 114.0518],
                [22.4805, 114.0577],    # Ngau Tam Mei
                [22.4935, 114.0672],
                [22.4992, 114.0762],    # San Tin
                [22.5042, 114.0908],
                [22.50765, 114.1045],   # Kwu Tung
            ], 6),
        ],
        "stations": [
            {"zh": "凹頭站（興建中）", "en": "Au Tau (U/C)", "lat": 22.4432, "lng": 114.0501},
            {"zh": "牛潭尾站（興建中）", "en": "Ngau Tam Mei (U/C)", "lat": 22.4805, "lng": 114.0577},
            {"zh": "新田站（興建中）", "en": "San Tin (U/C)", "lat": 22.4992, "lng": 114.0762, "interchange": True},
        ],
        "url": "https://mtrnorthernlink.hk/",
    })

    items.append({
        "id": "rc-hk-overrun-tunnel",
        "category": "rail_construction",
        "zh": "機場鐵路掉頭隧道延展段（香港站掉車隧道）",
        "en": "Airport Railway Extended Overrun Tunnel (HK Station)",
        "aliases": ["香港站掉車隧道", "掉頭隧道", "東涌線掉車隧道"],
        "subTypeZh": "興建中地下鐵路隧道",
        "subTypeEn": "Underground Overrun Tunnel",
        "lengthKm": 0.46,
        "costB": None,
        "startYear": "2023",
        "targetYear": "2032",
        "agencyZh": "港鐵公司",
        "agencyEn": "MTR Corp",
        "descZh": "於中環香港站東面龍和道地底建造長約460米地下掉頭隧道，讓東涌綫及機場快綫列車更頻密轉換路軌掉頭，全面釋放載客量。",
        "descEn": "460 m underground overrun tunnel under Lung Wo Road east of Hong Kong Station enabling higher train frequencies for Tung Chung Line & Airport Express (target 2032).",
        "corridors": [
            catmull_rom([
                [22.2849, 114.1583],  # Hong Kong Station east end
                [22.2836, 114.1610],  # Lung Wo Road underground
                [22.2824, 114.1636],  # Near Tamar
            ], 5),
        ],
        "stations": [
            {"zh": "香港站掉車隧道（龍和道地底）", "en": "HK Station Overrun Tunnel", "lat": 22.2836, "lng": 114.1610},
        ],
        "url": "https://www.legco.gov.hk/yr2026/chinese/panels/tp/tp_rsc/papers/tp_rsc20261030cb3-1239-3-c.pdf",
    })

    items.append({
        "id": "rc-airportcity-link-p1",
        "category": "rail_construction",
        "zh": "機場「航天走廊」自動駕駛運輸系統（一期）",
        "en": "HKIA Airportcity Link Autonomous Transit (Phase 1)",
        "aliases": ["航天走廊", "機場無人駕駛", "港珠澳大橋航天城"],
        "subTypeZh": "興建中自動駕駛集體運輸",
        "subTypeEn": "Autonomous Transit Bridge",
        "lengthKm": 1.5,
        "costB": None,
        "startYear": "2022",
        "targetYear": "2026年底/2027初",
        "agencyZh": "香港機場管理局",
        "agencyEn": "Airport Authority HK",
        "descZh": "專屬橋樑自動駕駛運輸系統，約3分鐘直達港珠澳大橋香港口岸人工島與機場 SKYTOPIA 航天城／亞洲國際博覽館。",
        "descEn": "Dedicated autonomous mass transit bridge linking HZMB Hong Kong Port directly with SKYCITY / AsiaWorld-Expo in ~3 minutes.",
        "corridors": [
            catmull_rom([
                [22.3168, 113.9498],  # HZMB HK Port Island
                [22.3175, 113.9448],  # Dedicated bridge
                [22.3186, 113.9398],  # SKYCITY / 11 SKIES / AWE
            ], 5),
        ],
        "stations": [
            {"zh": "港珠澳大橋香港口岸站", "en": "HZMB HK Port", "lat": 22.3168, "lng": 113.9498},
            {"zh": "航天城站 (SKYTOPIA)", "en": "SKYCITY / SKYTOPIA", "lat": 22.3186, "lng": 113.9398},
        ],
        "url": "https://www.hongkongairport.com/",
    })

    # =========================================================================
    # CATEGORY 2: rail_planned — 規劃中鐵路及集體運輸 (18 items)
    # =========================================================================
    items.append({
        "id": "rp-nol-spur",
        "category": "rail_planned",
        "zh": "北環綫支綫（新田至皇崗口岸）",
        "en": "Northern Link Spur Line (San Tin – Huanggang Port)",
        "subTypeZh": "跨境規劃鐵路",
        "subTypeEn": "Cross-Boundary Rail",
        "lengthKm": 6.2,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2034或之前",
        "agencyZh": "運輸及物流局 / 港鐵公司",
        "agencyEn": "TLB / MTR Corp",
        "descZh": "長約6.2公里，與北環綫主綫合併推展，由新田站出發經洲頭及河套港深創科園，直接接入深圳新皇崗口岸，目標2034年或之前同步開通。",
        "descEn": "6.2 km cross-boundary spur integrated with NOL Main Line from San Tin via Chau Tau and Hetao Innovation Park directly to Shenzhen's New Huanggang Port (target <=2034).",
        "corridors": [
            catmull_rom([
                [22.4992, 114.0762],   # San Tin
                [22.5072, 114.0750],   # Chau Tau
                [22.5192, 114.0788],   # Hetao / Lok Ma Chau Loop
                [22.5262, 114.0755],   # New Huanggang Port (SZ)
            ], 6),
        ],
        "stations": [
            {"zh": "洲頭站（規劃中）", "en": "Chau Tau (Planned)", "lat": 22.5072, "lng": 114.0750},
            {"zh": "河套站（規劃中）", "en": "Hetao (Planned)", "lat": 22.5192, "lng": 114.0788},
            {"zh": "新皇崗口岸站（規劃中）", "en": "New Huanggang Port (Planned)", "lat": 22.5262, "lng": 114.0755},
        ],
        "url": "https://www.tlb.gov.hk/tc/publications/transport/publications/railwaynetworkNov2026.html",
    })

    items.append({
        "id": "rp-hswrl",
        "category": "rail_planned",
        "zh": "港深西部鐵路（洪水橋至前海）",
        "en": "Hong Kong – Shenzhen Western Rail Link (HSWRL)",
        "subTypeZh": "跨境規劃鐵路",
        "subTypeEn": "Cross-Boundary Rail",
        "lengthKm": "7.3（香港段）/ 18.1（全長）",
        "costB": None,
        "startYear": "2027招標",
        "targetYear": "2035",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "全長約18.1公里（香港段7.3公里），由洪水橋經厦村及流浮山跨越后海灣，直達深圳灣口岸（一地兩檢）及深圳前海灣，目標2034年完工、2035年開通。",
        "descEn": "18.1 km cross-boundary underground rail (7.3 km HK section) from Hung Shui Kiu via Ha Tsuen & Lau Fau Shan across Deep Bay to Shenzhen Bay Port & Qianhaiwan (target 2035).",
        "corridors": [
            catmull_rom([
                [22.43357, 113.98934],  # Hung Shui Kiu
                [22.4465, 113.9912],    # Ha Tsuen
                [22.4676, 113.9840],    # Lau Fau Shan
                [22.4865, 113.9640],    # Deep Bay tunnel
                [22.5018, 113.9450],    # Shenzhen Bay Port
                [22.5210, 113.9220],
                [22.5365, 113.8975],    # Qianhaiwan (SZ)
            ], 6),
        ],
        "stations": [
            {"zh": "厦村站（規劃中）", "en": "Ha Tsuen (Planned)", "lat": 22.4465, "lng": 113.9912},
            {"zh": "流浮山站（規劃中）", "en": "Lau Fau Shan (Planned)", "lat": 22.4676, "lng": 113.9840},
            {"zh": "深圳灣口岸站（規劃中）", "en": "Shenzhen Bay Port (Planned)", "lat": 22.5018, "lng": 113.9450},
            {"zh": "前海灣站（深圳）", "en": "Qianhaiwan (SZ)", "lat": 22.5365, "lng": 113.8975},
        ],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    items.append({
        "id": "rp-central-rail-link",
        "category": "rail_planned",
        "zh": "中鐵綫（錦田至九龍塘）",
        "en": "Central Rail Link (Kam Tin – Kowloon Tong)",
        "subTypeZh": "策略性規劃重鐵",
        "subTypeEn": "Strategic Heavy Rail",
        "lengthKm": 17.0,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "2039後",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "長約17公里，由元朗錦田經荃景圍（連接荃灣綫延伸）、東北荃灣（梨木樹一帶）及東北葵涌（石籬一帶）直達九龍塘站，大幅紓緩屯馬綫壓力。",
        "descEn": "17 km strategic rail from Kam Tin via Tsuen King Circuit (interchanging with extended TWL), NE Tsuen Wan and NE Kwai Chung to Kowloon Tong, relieving Tuen Ma Line.",
        "corridors": [
            catmull_rom([
                [22.43480, 114.06342],  # Kam Sheung Road / Kam Tin
                [22.4080, 114.0860],    # Under Tai Mo Shan west
                [22.3782, 114.1095],    # Tsuen King Circuit
                [22.3772, 114.1325],    # NE Tsuen Wan (Lei Muk Shue / Cheung Shan)
                [22.3655, 114.1392],    # NE Kwai Chung (Shek Lei / Shek Yam)
                [22.3505, 114.1565],
                [22.33700, 114.17586],  # Kowloon Tong
            ], 6),
            # Tsuen Wan Line west extension spur to Tsuen King Circuit
            catmull_rom([
                [22.37374, 114.11764],  # Existing Tsuen Wan Station
                [22.3760, 114.1136],
                [22.3782, 114.1095],    # Tsuen King Circuit Interchange
            ], 5),
        ],
        "stations": [
            {"zh": "荃景圍站（規劃中·轉乘荃灣綫）", "en": "Tsuen King Circuit (Planned)", "lat": 22.3782, "lng": 114.1095, "interchange": True},
            {"zh": "東北荃灣站（規劃中）", "en": "NE Tsuen Wan (Planned)", "lat": 22.3772, "lng": 114.1325},
            {"zh": "東北葵涌站（規劃中）", "en": "NE Kwai Chung (Planned)", "lat": 22.3655, "lng": 114.1392},
        ],
        "url": "https://www.tlb.gov.hk/tc/publications/transport/publications/railwaynetworkNov2026.html",
    })

    items.append({
        "id": "rp-tko-south-ext",
        "category": "rail_planned",
        "zh": "將軍澳綫南延綫（康城至第137區）",
        "en": "Tseung Kwan O Line Southern Extension (to Area 137)",
        "subTypeZh": "規劃中重鐵延綫",
        "subTypeEn": "Planned Rail Extension",
        "lengthKm": 4.0,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "配合137區入伙",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "長約4公里，將軍澳綫由康城站向南伸延至將軍澳第137區新社區，配合當地約5萬個住宅單位及海濱發展。",
        "descEn": "4 km southward extension of the Tseung Kwan O Line from LOHAS Park Station to the new Tseung Kwan O Area 137 residential community.",
        "corridors": [
            catmull_rom([
                [22.29556, 114.26875],  # LOHAS Park
                [22.2855, 114.2708],
                [22.2755, 114.2735],
                [22.2668, 114.2752],    # TKO Area 137
            ], 6),
        ],
        "stations": [
            {"zh": "將軍澳第137區站（規劃中）", "en": "TKO Area 137 (Planned)", "lat": 22.2668, "lng": 114.2752},
        ],
        "url": "https://www.tlb.gov.hk/tc/publications/transport/publications/railwaynetworkNov2026.html",
    })

    items.append({
        "id": "rp-nol-east-ext",
        "category": "rail_planned",
        "zh": "北環綫東延綫（古洞至坪輋）",
        "en": "Northern Link Eastern Extension (Kwu Tung – Ping Che)",
        "subTypeZh": "北部都會區規劃鐵路",
        "subTypeEn": "Northern Metropolis Rail",
        "lengthKm": 9.5,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "配合新界北新市鎮",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "長約9.5公里，由古洞站向東延伸經羅湖南、文錦渡、老鼠嶺至坪輋／打鼓嶺，串連新界北新市鎮與多個邊境口岸。",
        "descEn": "9.5 km eastern extension of the Northern Link from Kwu Tung via Lo Wu South, Man Kam To and Lo Shue Ling to Ping Che/Ta Kwu Ling.",
        "corridors": [
            catmull_rom([
                [22.50765, 114.1045],  # Kwu Tung
                [22.5198, 114.1195],   # Lo Wu South
                [22.5320, 114.1320],   # Man Kam To
                [22.5310, 114.1490],   # Lo Shue Ling
                [22.5195, 114.1645],   # Ping Che / Ta Kwu Ling
            ], 6),
        ],
        "stations": [
            {"zh": "羅湖南站（規劃中）", "en": "Lo Wu South (Planned)", "lat": 22.5198, "lng": 114.1195},
            {"zh": "文錦渡站（規劃中）", "en": "Man Kam To (Planned)", "lat": 22.5320, "lng": 114.1320},
            {"zh": "坪輋／打鼓嶺站（規劃中）", "en": "Ping Che / Ta Kwu Ling (Planned)", "lat": 22.5195, "lng": 114.1645, "interchange": True},
        ],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    items.append({
        "id": "rp-ne-nt-line",
        "category": "rail_planned",
        "zh": "新界東北綫（香園圍至粉嶺）",
        "en": "Northeast New Territories Line (Heung Yuen Wai – Fanling)",
        "subTypeZh": "北部都會區規劃鐵路",
        "subTypeEn": "Northern Metropolis Rail",
        "lengthKm": 8.5,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "配合新界北新市鎮",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "長約8.5公里南北向鐵路，由香園圍口岸途經坪輋／打鼓嶺及皇后山，南接東鐵綫粉嶺站，打通北都東部發展節點。",
        "descEn": "8.5 km north-south rail corridor from Heung Yuen Wai BCP via Ping Che and Queen's Hill connecting to East Rail Line Fanling Station.",
        "corridors": [
            catmull_rom([
                [22.5518, 114.1538],   # Heung Yuen Wai BCP
                [22.5355, 114.1605],
                [22.5195, 114.1645],   # Ping Che / Ta Kwu Ling
                [22.5043, 114.1563],   # Queen's Hill
                [22.49199, 114.13881], # Fanling Station
            ], 6),
        ],
        "stations": [
            {"zh": "香園圍站（規劃中）", "en": "Heung Yuen Wai (Planned)", "lat": 22.5518, "lng": 114.1538},
            {"zh": "皇后山站（規劃中）", "en": "Queen's Hill (Planned)", "lat": 22.5043, "lng": 114.1563},
        ],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    items.append({
        "id": "rp-hkiw-hsk-rail",
        "category": "rail_planned",
        "zh": "港島西至洪水橋鐵路",
        "en": "Hong Kong Island West – Hung Shui Kiu Rail Link",
        "subTypeZh": "策略性長遠規劃鐵路",
        "subTypeEn": "Strategic Long-Term Rail",
        "lengthKm": 30.0,
        "costB": None,
        "startYear": "規劃研究中",
        "targetYear": "配合交椅洲人工島",
        "agencyZh": "發展局 / 土木工程拓展署",
        "agencyEn": "DEVB / CEDD",
        "descZh": "長約30公里南北鐵路大動脈，由港島西香港大學站經交椅洲人工島、欣澳、小欖／屯門東伸延至洪水橋，串連港島、交椅洲與北部都會區。",
        "descEn": "30 km strategic rail corridor connecting HKU on HK Island West via Kau Yi Chau Artificial Islands, Sunny Bay and Tuen Mun East/Siu Lam to Hung Shui Kiu.",
        "corridors": [
            catmull_rom([
                [22.28398, 114.13551],  # HKU
                [22.2845, 114.1045],
                [22.2860, 114.0720],    # Kau Yi Chau Artificial Islands
                [22.3105, 114.0485],
                [22.33198, 114.02891],  # Sunny Bay
                [22.3685, 114.0155],    # Siu Lam / Tuen Mun East
                [22.4025, 114.0030],
                [22.43357, 113.98934],  # Hung Shui Kiu
            ], 6),
        ],
        "stations": [
            {"zh": "交椅洲人工島站（規劃中）", "en": "Kau Yi Chau (Planned)", "lat": 22.2860, "lng": 114.0720},
            {"zh": "小欖／屯門東站（規劃中）", "en": "Siu Lam / Tuen Mun East (Planned)", "lat": 22.3685, "lng": 114.0155},
        ],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    psk_clip = load_mtr_track_clip("EAL", [22.4319, 114.2005], radius_km=1.1)
    items.append({
        "id": "rp-pak-shek-kok",
        "category": "rail_planned",
        "zh": "東鐵綫白石角站",
        "en": "East Rail Line — Pak Shek Kok Station",
        "subTypeZh": "規劃中新增車站",
        "subTypeEn": "Planned Infill Station",
        "lengthKm": None,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "待定",
        "agencyZh": "運輸及物流局 / 港鐵公司",
        "agencyEn": "TLB / MTR Corp",
        "descZh": "擬於東鐵綫大埔墟站與大學站之間的教大運動中心用地興建，服務香港科學園及白石角住宅區。",
        "descEn": "Planned infill station on the East Rail Line between Tai Po Market and University serving Hong Kong Science Park and Pak Shek Kok.",
        "corridors": [psk_clip or [[22.4255, 114.2075], [22.4319, 114.2005], [22.4368, 114.1982]]],
        "stations": [
            {"zh": "白石角站（規劃中）", "en": "Pak Shek Kok (Planned)", "lat": 22.4319, "lng": 114.2005},
        ],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rp-sgmts-east-kowloon",
        "category": "rail_planned",
        "zh": "東九龍智慧綠色集體運輸系統",
        "en": "East Kowloon Smart & Green Mass Transit System",
        "subTypeZh": "智慧綠色集體運輸",
        "subTypeEn": "Smart & Green Mass Transit",
        "lengthKm": 7.0,
        "costB": None,
        "startYear": "2026招標 / 2027批約",
        "targetYear": "2033或之前",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "全長約7公里（約6公里高架道＋1公里隧道貫穿五桂山），設9個車站：彩虹東、彩雲、順利、順安、秀茂坪、寶達、馬游塘、藍田北及油塘東。",
        "descEn": "7 km elevated & 1 km tunnel green transit system serving East Kowloon uphill estates with 9 stations from Choi Hung East to Yau Tong East (tender launched Jul 2026, target <=2033).",
        "corridors": [
            catmull_rom([
                [22.3349, 114.2102],  # Choi Hung East
                [22.3324, 114.2156],  # Choi Wan
                [22.3302, 114.2252],  # Shun Lee
                [22.3278, 114.2275],  # Shun On
                [22.3198, 114.2315],  # Sau Mau Ping
                [22.3175, 114.2364],  # Po Tat
                [22.3185, 114.2442],  # Ma Yau Tong
                [22.3108, 114.2392],  # Lam Tin North
                [22.2977, 114.2390],  # Yau Tong East
            ], 5),
        ],
        "stations": [
            {"zh": "彩虹東站", "en": "Choi Hung East", "lat": 22.3349, "lng": 114.2102, "interchange": True},
            {"zh": "彩雲站", "en": "Choi Wan", "lat": 22.3324, "lng": 114.2156},
            {"zh": "順利站", "en": "Shun Lee", "lat": 22.3302, "lng": 114.2252},
            {"zh": "順安站", "en": "Shun On", "lat": 22.3278, "lng": 114.2275},
            {"zh": "秀茂坪站", "en": "Sau Mau Ping", "lat": 22.3198, "lng": 114.2315},
            {"zh": "寶達站", "en": "Po Tat", "lat": 22.3175, "lng": 114.2364},
            {"zh": "馬游塘站", "en": "Ma Yau Tong", "lat": 22.3185, "lng": 114.2442},
            {"zh": "藍田北站", "en": "Lam Tin North", "lat": 22.3108, "lng": 114.2392},
            {"zh": "油塘東站", "en": "Yau Tong East", "lat": 22.2977, "lng": 114.2390, "interchange": True},
        ],
        "url": "https://www.hyd.gov.hk/tc/our_projects/railway_projects/sgmts_ek/index.html",
    })

    items.append({
        "id": "rp-sil-west",
        "category": "rail_planned",
        "zh": "南港島綫（西段）智慧綠色集體運輸系統",
        "en": "South Island Line (West) — SGMTS",
        "subTypeZh": "智慧綠色集體運輸",
        "subTypeEn": "Smart & Green Mass Transit",
        "lengthKm": 7.5,
        "costB": None,
        "startYear": "2027前期工程",
        "targetYear": "2034或之前",
        "agencyZh": "運輸及物流局 / 港鐵公司",
        "agencyEn": "TLB / MTR Corp",
        "descZh": "長約7.5公里專屬高架橋及隧道，採用智慧綠色集體運輸，設8個車站連接黃竹坑、香港仔、田灣、華貴、華富、數碼港、瑪麗醫院及香港大學。",
        "descEn": "7.5 km SGMTS loop with 8 stations linking Wong Chuk Hang, Aberdeen, Tin Wan, Wah Kwai, Wah Fu, Cyberport, Queen Mary Hospital and HKU (target <=2034).",
        "corridors": [
            catmull_rom([
                [22.24786, 114.16751],  # Wong Chuk Hang
                [22.2472, 114.1558],    # Aberdeen
                [22.2487, 114.1482],    # Tin Wan
                [22.2497, 114.1401],    # Wah Kwai
                [22.2516, 114.1372],    # Wah Fu
                [22.2598, 114.1322],    # Cyberport
                [22.2694, 114.1308],    # Queen Mary Hospital
                [22.28398, 114.13551],  # HKU
            ], 5),
        ],
        "stations": [
            {"zh": "香港仔站", "en": "Aberdeen", "lat": 22.2472, "lng": 114.1558},
            {"zh": "田灣站", "en": "Tin Wan", "lat": 22.2487, "lng": 114.1482},
            {"zh": "華貴站", "en": "Wah Kwai", "lat": 22.2497, "lng": 114.1401},
            {"zh": "華富站", "en": "Wah Fu", "lat": 22.2516, "lng": 114.1372},
            {"zh": "數碼港站", "en": "Cyberport", "lat": 22.2598, "lng": 114.1322},
            {"zh": "瑪麗醫院站", "en": "Queen Mary Hospital", "lat": 22.2694, "lng": 114.1308},
        ],
        "url": "https://www.tlb.gov.hk/tc/publications/transport/publications/railwaynetworkNov2026.html",
    })

    items.append({
        "id": "rp-sgmts-kai-tak",
        "category": "rail_planned",
        "zh": "啟德智慧綠色集體運輸系統",
        "en": "Smart & Green Mass Transit System in Kai Tak",
        "subTypeZh": "智慧綠色集體運輸",
        "subTypeEn": "Smart & Green Mass Transit",
        "lengthKm": 3.5,
        "costB": None,
        "startYear": "2026批約 / 2027動工",
        "targetYear": "2031",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "全港首個智慧綠色集體運輸項目，長約3.5公里高架專屬走廊，設6個車站連接啟德郵輪碼頭、承景街、啟德空中花園、承豐道公園、啟德體育園及港鐵啟德站。",
        "descEn": "Hong Kong's first SGMTS: 3.5 km elevated guideway with 6 stations linking Kai Tak Cruise Terminal, Shing King St, Sky Garden, Shing Fung Rd Park, Sports Park and MTR Kai Tak.",
        "corridors": [
            catmull_rom([
                [22.3069, 114.2123],   # Kai Tak Cruise Terminal
                [22.3118, 114.2082],   # Shing King Street
                [22.3164, 114.2044],   # Kai Tak Sky Garden
                [22.3208, 114.2010],   # Shing Fung Road Park
                [22.3252, 114.1976],   # Kai Tak Sports Park
                [22.33050, 114.19937], # MTR Kai Tak Station
            ], 5),
        ],
        "stations": [
            {"zh": "啟德郵輪碼頭站", "en": "Kai Tak Cruise Terminal", "lat": 22.3069, "lng": 114.2123},
            {"zh": "承景街站", "en": "Shing King St", "lat": 22.3118, "lng": 114.2082},
            {"zh": "啟德空中花園站", "en": "Kai Tak Sky Garden", "lat": 22.3164, "lng": 114.2044},
            {"zh": "承豐道公園站", "en": "Shing Fung Rd Park", "lat": 22.3208, "lng": 114.2010},
            {"zh": "啟德體育園站", "en": "Kai Tak Sports Park", "lat": 22.3252, "lng": 114.1976},
        ],
        "url": "https://www.cedd.gov.hk/tc/our-projects/major-projects/index-id-180.html",
    })

    items.append({
        "id": "rp-sgmts-hsk",
        "category": "rail_planned",
        "zh": "洪水橋／厦村及元朗南智慧綠色集體運輸系統",
        "en": "Hung Shui Kiu / Ha Tsuen & Yuen Long South SGMTS",
        "subTypeZh": "智慧綠色集體運輸",
        "subTypeEn": "Smart & Green Mass Transit",
        "lengthKm": 16.0,
        "costB": 1.4,
        "startYear": "2027初動工（第一階段）",
        "targetYear": "2031起分期",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "全長約16公里分三期推展：第一期洪水橋西線（2027年初動工、2031年通車）、第二期洪水橋東線及第三期元朗南線，接駁屯馬綫、輕鐵及未來港深西部鐵路。",
        "descEn": "16 km three-phase green transit network (HSK West Line Ph1 starting early 2027 for 2031 opening, HSK East Line Ph2, Yuen Long South Line Ph3) linking TML, LRT & HSWRL.",
        "corridors": [
            # Phase 1: HSK West Line (Tin Shui Wai <-> HSK Station <-> Ha Tsuen / West Logistics)
            catmull_rom([
                [22.4481, 114.0017],    # Tin Shui Wai
                [22.4455, 113.9935],    # Ha Tsuen
                [22.4388, 113.9848],
                [22.43357, 113.98934],  # Hung Shui Kiu Station
                [22.4255, 113.9865],    # HSK South / Lam Tei
            ], 5),
            # Phase 2/3: HSK East & Yuen Long South Line
            catmull_rom([
                [22.43357, 113.98934],  # Hung Shui Kiu Station
                [22.4342, 114.0025],    # HSK East / Tong Yan San Tsuen
                [22.4265, 114.0185],    # Yuen Long South NDA
                [22.4355, 114.0278],
                [22.4462, 114.0352],    # Yuen Long Station
            ], 5),
        ],
        "stations": [
            {"zh": "洪水橋西（物流區）", "en": "HSK West Logistics", "lat": 22.4388, "lng": 113.9848},
            {"zh": "元朗南新發展區", "en": "Yuen Long South NDA", "lat": 22.4265, "lng": 114.0185},
        ],
        "url": "https://www.hskhtsgmts.hk/tc/home/",
    })

    items.append({
        "id": "rp-sgmts-kyc",
        "category": "rail_planned",
        "zh": "交椅洲人工島環保集體運輸系統",
        "en": "Kau Yi Chau Artificial Islands Green Mass Transit System",
        "subTypeZh": "智慧綠色集體運輸",
        "subTypeEn": "Green Mass Transit Loop",
        "lengthKm": None,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "配合人工島發展",
        "agencyZh": "發展局 / 土木工程拓展署",
        "agencyEn": "DEVB / CEDD",
        "descZh": "擬建於交椅洲人工島內的環保集體運輸環狀系統，連接島上三個填海島嶼核心商業區、住宅區及港島西至洪水橋鐵路站。",
        "descEn": "Planned internal green mass transit loop serving the three reclaimed islands of Kau Yi Chau Artificial Islands and connecting to the regional rail hub.",
        "corridors": [
            catmull_rom([
                [22.2860, 114.0720],
                [22.2935, 114.0790],
                [22.2910, 114.0905],
                [22.2815, 114.0890],
                [22.2755, 114.0760],
                [22.2795, 114.0630],
                [22.2860, 114.0720],
            ], 5),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rp-tsim-bei-tsui-pak-nai",
        "category": "rail_planned",
        "zh": "尖鼻咀至白泥綠色運輸走廊",
        "en": "Green Transport Corridor from Tsim Bei Tsui to Pak Nai",
        "subTypeZh": "綠色運輸走廊",
        "subTypeEn": "Green Transport Corridor",
        "lengthKm": 10.0,
        "costB": None,
        "startYear": "可行性研究中",
        "targetYear": "待定",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "沿后海灣海岸連接尖鼻咀、流浮山、下白泥及上白泥的綠色生態旅遊及社區運輸走廊，配合尖鼻咀及白泥生態旅遊節點規劃。",
        "descEn": "Proposed coastal green transport corridor along Deep Bay linking Tsim Bei Tsui, Lau Fau Shan, Ha Pak Nai and Sheung Pak Nai for eco-tourism and local access.",
        "corridors": [
            catmull_rom([
                [22.4875, 114.0095],  # Tsim Bei Tsui
                [22.4785, 113.9970],
                [22.4676, 113.9840],  # Lau Fau Shan
                [22.4565, 113.9685],
                [22.4425, 113.9545],  # Ha Pak Nai
                [22.4305, 113.9455],  # Sheung Pak Nai
            ], 5),
        ],
        "stations": [
            {"zh": "尖鼻咀", "en": "Tsim Bei Tsui", "lat": 22.4875, "lng": 114.0095},
            {"zh": "下白泥", "en": "Ha Pak Nai", "lat": 22.4425, "lng": 113.9545},
        ],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rp-north-island-line",
        "category": "rail_planned",
        "zh": "北港島綫（長遠規劃）",
        "en": "North Island Line (Long-Term Planning)",
        "subTypeZh": "長遠規劃重鐵",
        "subTypeEn": "Long-Term Heavy Rail",
        "lengthKm": 5.0,
        "costB": None,
        "startYear": "長遠規劃檢視中",
        "targetYear": "待定",
        "agencyZh": "運輸及物流局 / 港鐵公司",
        "agencyEn": "TLB / MTR Corp",
        "descZh": "沿港島北岸海濱連接添馬、會展、銅鑼灣北至北角，把東涌綫與將軍澳綫接通或轉乘以紓緩港島綫中環至北角段負荷。",
        "descEn": "Long-term northern Hong Kong Island waterfront rail linking Tamar, Exhibition Centre, Causeway Bay North and North Point to relieve the Island Line.",
        "corridors": [
            catmull_rom([
                [22.2850, 114.1582],   # Hong Kong Station
                [22.2812, 114.1654],   # Tamar
                [22.2820, 114.1755],   # Exhibition Centre
                [22.2842, 114.1865],   # Causeway Bay North
                [22.29091, 114.20075], # North Point
            ], 5),
        ],
        "stations": [
            {"zh": "添馬站（規劃）", "en": "Tamar (Planned)", "lat": 22.2812, "lng": 114.1654},
            {"zh": "銅鑼灣北站（規劃）", "en": "Causeway Bay North (Planned)", "lat": 22.2842, "lng": 114.1865},
        ],
        "url": "https://www.tlb.gov.hk/tc/publications/transport/publications/rds.html",
    })

    items.append({
        "id": "rp-hswrl-south-ext",
        "category": "rail_planned",
        "zh": "港深西部鐵路南延段（洪水橋至香港國際機場）",
        "en": "HSWRL Southern Extension (Hung Shui Kiu – HKIA Air-Rail)",
        "aliases": ["港深西部鐵路南延", "空鐵聯運", "洪水橋機場鐵路"],
        "subTypeZh": "《運輸策略藍圖》八縱八橫規劃",
        "subTypeEn": "2026 Blueprint Air-Rail Link",
        "lengthKm": 16.0,
        "costB": None,
        "startYear": "2027提出初步方案",
        "targetYear": "長遠規劃",
        "agencyZh": "運輸及物流局",
        "agencyEn": "TLB",
        "descZh": "2026年《運輸策略藍圖》提出「八縱八橫」重要一縱，將港深西部鐵路由洪水橋向南延伸至香港國際機場（途經屯門西），實現北都與前海「空鐵聯運」。",
        "descEn": "Proposed in the Feb 2026 Transport Strategy Blueprint (preliminary plan in 2027) extending HSWRL south from Hung Shui Kiu to HKIA for Greater Bay Area air-rail connectivity.",
        "corridors": [
            catmull_rom([
                [22.43357, 113.98934],  # Hung Shui Kiu
                [22.4030, 113.9620],    # Tuen Mun West
                [22.3710, 113.9515],    # Pillar Point / Coast
                [22.3400, 113.9410],    # Under Urmston Road
                [22.3155, 113.9365],    # HKIA / SKYTOPIA
            ], 6),
        ],
        "stations": [
            {"zh": "香港國際機場接駁站（構思）", "en": "HKIA Air-Rail Hub (Concept)", "lat": 22.3155, "lng": 113.9365},
        ],
        "url": "https://www.legco.gov.hk/yr2026/chinese/panels/tp/papers/tp20260211cb3-89-4-c.pdf",
    })

    items.append({
        "id": "rp-airportcity-link-p2",
        "category": "rail_planned",
        "zh": "航天走廊延伸段（航天城至東涌市中心）",
        "en": "Airportcity Link Phase 2 (SKYCITY – Tung Chung)",
        "aliases": ["航天走廊二期", "機場無人駕駛東涌"],
        "subTypeZh": "規劃中自動駕駛集體運輸",
        "subTypeEn": "Autonomous Transit Extension",
        "lengthKm": 3.8,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2028",
        "agencyZh": "香港機場管理局",
        "agencyEn": "Airport Authority HK",
        "descZh": "機管局「航天走廊」第二期延伸，把自動駕駛運輸系統由航天城／港珠澳大橋口岸進一步沿東涌北延伸至東涌市中心，預計2028年通車。",
        "descEn": "Phase 2 extension of HKIA's Airportcity Link autonomous transit system from SKYCITY / HZMB Port south to Tung Chung Town Centre (target 2028).",
        "corridors": [
            catmull_rom([
                [22.3186, 113.9398],   # SKYCITY
                [22.3105, 113.9438],
                [22.3005, 113.9455],   # Tung Chung North waterfront
                [22.28924, 113.94137], # Tung Chung Town Centre
            ], 5),
        ],
        "stations": [
            {"zh": "東涌北站（規劃）", "en": "Tung Chung North (Planned)", "lat": 22.3005, "lng": 113.9455},
        ],
        "url": "https://www.hongkongairport.com/",
    })

    lws_clip = load_mtr_track_clip("EAL", [22.5210, 114.1190], radius_km=0.9)
    items.append({
        "id": "rp-lo-wu-south",
        "category": "rail_planned",
        "zh": "東鐵綫羅湖南站（規劃研究中）",
        "en": "East Rail Line — Lo Wu South Station (Under Study)",
        "aliases": ["羅湖南站", "羅湖南"],
        "subTypeZh": "規劃研究中新增車站",
        "subTypeEn": "Infill Station Under Study",
        "lengthKm": None,
        "costB": None,
        "startYear": "規劃研究中",
        "targetYear": "配合新界北新市鎮",
        "agencyZh": "發展局 / 運輸及物流局",
        "agencyEn": "DEVB / TLB",
        "descZh": "納入新界北新市鎮及文錦渡規劃研究，擬於東鐵綫上水站與羅湖站之間增設羅湖南站，接駁未來北環綫東延綫。",
        "descEn": "Proposed infill station on the East Rail Line between Sheung Shui and Lo Wu under the New Territories North New Town planning study, linking with NOL Eastern Extension.",
        "corridors": [lws_clip or [[22.5130, 114.1225], [22.5210, 114.1190], [22.5280, 114.1135]]],
        "stations": [
            {"zh": "羅湖南站（東鐵綫研究）", "en": "Lo Wu South (Under Study)", "lat": 22.5210, "lng": 114.1190},
        ],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    # =========================================================================
    # CATEGORY 3: road_construction — 興建中道路 (12 items)
    # =========================================================================
    items.append({
        "id": "rdc-shatin-t4",
        "category": "road_construction",
        "zh": "沙田 T4 號主幹路",
        "en": "Trunk Road T4 in Sha Tin",
        "subTypeZh": "興建中主幹路",
        "subTypeEn": "Trunk Road Under Construction",
        "lengthKm": 2.3,
        "costB": 6.81,
        "startYear": "2024",
        "targetYear": "2030",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "長約2.3公里雙程雙線主幹路，連接城門隧道公路／青沙公路至沙田路（跨城門河），分流大埔公路（沙田段）及沙田市中心擠塞。",
        "descEn": "2.3 km dual two-lane trunk road connecting Shing Mun Tunnel Road/Tsing Sha Highway across Shing Mun River to Sha Tin Road, relieving Tai Po Road (Sha Tin).",
        "corridors": [
            catmull_rom([
                [22.3742, 114.1755],  # Shing Mun Tunnel Rd / Tai Wai west
                [22.3755, 114.1835],  # Near Che Kung Temple / Shing Mun River crossing
                [22.3782, 114.1912],  # Sha Tin Tau / Sha Tin Wai
                [22.3822, 114.1988],  # Sha Tin Road tie-in
            ], 6),
        ],
        "stations": [],
        "url": "https://www.t4shatin.hk/",
    })

    items.append({
        "id": "rdc-fanling-hwy-kwutung",
        "category": "road_construction",
        "zh": "粉嶺公路（古洞段）擴闊工程",
        "en": "Widening of Fanling Highway (Kwu Tung Section)",
        "subTypeZh": "興建中公路擴闊",
        "subTypeEn": "Highway Widening",
        "lengthKm": 4.0,
        "costB": 8.97,
        "startYear": "2024",
        "targetYear": "2031",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "全長約4.0公里，把粉嶺公路（古洞段）擴闊並興建古洞北交匯處及連接路，配合古洞北新發展區交通需求。",
        "descEn": "4.0 km widening of Fanling Highway (Kwu Tung section) with new interchanges serving Kwu Tung North New Development Area (2024–2031).",
        "corridors": [
            osrm_road_snap([
                [22.4998, 114.0785],  # San Tin Interchange east
                [22.5016, 114.0985],  # Kwu Tung
                [22.5008, 114.1195],  # Pak Shek Au / Sheung Shui west
            ]),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rdc-fanling-bypass-west",
        "category": "road_construction",
        "zh": "粉嶺繞道（西段）",
        "en": "Fanling Bypass (Western Section)",
        "subTypeZh": "興建中繞道",
        "subTypeEn": "Bypass Under Construction",
        "lengthKm": 1.8,
        "costB": 2.6,
        "startYear": "2025",
        "targetYear": "2031",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "全長約1.8公里，繼已於2026年5月通車的東段後，由石湖新村迴旋處沿梧桐河北岸向西延伸至文錦渡路，完善粉嶺北新發展區外圍幹道。",
        "descEn": "1.8 km western section extending west from Shek Wu San Tsuen Roundabout (East Section opened May 2026) along Ng Tung River north bank to Man Kam To Road.",
        "corridors": [
            catmull_rom([
                [22.5128, 114.1422],  # Shek Wu San Tsuen Roundabout (East section terminus)
                [22.5142, 114.1358],  # North bank of Ng Tung River
                [22.5150, 114.1292],
                [22.5158, 114.1235],  # Man Kam To Road tie-in
            ], 6),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rdc-hirams-stage2",
        "category": "road_construction",
        "zh": "西貢公路改善工程第二期",
        "en": "Hiram's Highway Improvement Stage 2",
        "subTypeZh": "興建中道路擴闊",
        "subTypeEn": "Road Improvement",
        "lengthKm": 4.6,
        "costB": 2.7,
        "startYear": "2024",
        "targetYear": "2032",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約4.6公里，把介乎匡湖居至西貢市中心普通道一段西貢公路擴闊為雙程雙線分隔行車道，並改善白沙灣及西貢市路口。",
        "descEn": "4.6 km widening of Hiram's Highway from Marina Cove via Pak Sha Wan to Po Tung Road / Sai Kung Town into a dual two-lane carriageway (2024–2032).",
        "corridors": [
            osrm_road_snap([
                [22.3558, 114.2516],  # Marina Cove
                [22.3647, 114.2594],  # Pak Sha Wan
                [22.3752, 114.2675],  # Tui Min Hoi
                [22.3821, 114.2738],  # Sai Kung Town / Po Tung Rd
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/index.html",
    })

    items.append({
        "id": "rdc-tsuen-tsing",
        "category": "road_construction",
        "zh": "荃青交匯處改善工程",
        "en": "Improvement Works at Tsuen Tsing Interchange",
        "subTypeZh": "興建中交匯處工程",
        "subTypeEn": "Interchange Improvement",
        "lengthKm": 1.5,
        "costB": 0.58,
        "startYear": "2024",
        "targetYear": "2027",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約1.5公里交匯處及連接路改善工程，包括擴闊德士古道、荃青交匯處及青荃橋連接線，紓緩荃灣及青衣北橋一帶擠塞。",
        "descEn": "1.5 km capacity upgrade at Tsuen Tsing Interchange (Texaco Rd / Tsuen Wan Rd / Tsing Tsuen Bridge approaches) to ease Tsuen Wan–Tsing Yi congestion (2024–2027).",
        "corridors": [
            osrm_road_snap([
                [22.3652, 114.1135],  # Texaco Rd / Tsuen Wan Rd
                [22.3612, 114.1112],  # Tsuen Tsing Interchange
                [22.3618, 114.1040],  # Tsing Tsuen Bridge east
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/index.html",
    })

    items.append({
        "id": "rdc-castle-peak-bay",
        "category": "road_construction",
        "zh": "青山公路（青山灣段）擴闊工程",
        "en": "Widening of Castle Peak Road — Castle Peak Bay",
        "subTypeZh": "興建中道路擴闊",
        "subTypeEn": "Road Widening",
        "lengthKm": 1.9,
        "costB": 0.76,
        "startYear": "2020",
        "targetYear": "2027",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "將介乎海榮路與掃管笏路之間長約1.9公里的青山公路（青山灣段）擴闊至雙程雙線行車，改善屯門黃金海岸及掃管笏對外交通。",
        "descEn": "1.9 km widening of Castle Peak Road (Castle Peak Bay) between Hoi Wing Road and So Kwun Wat Road into dual two-lane carriageway.",
        "corridors": [
            osrm_road_snap([
                [22.3822, 113.9788],  # Hoi Wing Road
                [22.3765, 113.9865],  # Castle Peak Bay
                [22.3712, 113.9945],  # Golden Beach / So Kwun Wat Rd
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/index.html",
    })

    items.append({
        "id": "rdc-fuk-hang-tsuen",
        "category": "road_construction",
        "zh": "福亨村路擴闊工程（藍地）",
        "en": "Widening of Fuk Hang Tsuen Road (Lam Tei)",
        "subTypeZh": "興建中地區道路",
        "subTypeEn": "Road Widening",
        "lengthKm": 0.6,
        "costB": None,
        "startYear": "2023",
        "targetYear": "2027",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "擴闊介乎青山公路（藍地段）至福亨村里長約600米行車道至10.3米闊，改善藍地一帶車輛出入及行人設施。",
        "descEn": "Widening a 600 m section of Fuk Hang Tsuen Road between Castle Peak Road (Lam Tei) and Fuk Hang Tsuen Lane.",
        "corridors": [
            osrm_road_snap([
                [22.4202, 113.9838],
                [22.4235, 113.9888],
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/6852th/index.html",
    })

    items.append({
        "id": "rdc-p1-tung-chung-east",
        "category": "road_construction",
        "zh": "大嶼山 P1 公路（東涌東填海段）",
        "en": "Road P1 — Tung Chung East Reclamation Section",
        "subTypeZh": "興建中新市鎮主幹道",
        "subTypeEn": "New Town Trunk Road",
        "lengthKm": 2.5,
        "costB": None,
        "startYear": "2022",
        "targetYear": "2028起分期",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "東涌新市鎮擴展核心海濱主幹路，連接東涌市中心、東涌東新填海區至大蠔交匯處，未來無縫銜接規劃中的 P1 公路（大蠔至欣澳段）。",
        "descEn": "Waterfront trunk road under construction across Tung Chung East reclamation linking Tung Chung town to Tai Ho Interchange and future Road P1 (Tai Ho–Sunny Bay).",
        "corridors": [
            catmull_rom([
                [22.2935, 113.9470],
                [22.2998, 113.9565],
                [22.3025, 113.9680],
                [22.3012, 113.9775],  # Tai Ho Interchange
            ], 6),
        ],
        "stations": [],
        "url": "https://www.tung-chung.hk/",
    })

    items.append({
        "id": "rdc-yuen-long-hwy-widen",
        "category": "road_construction",
        "zh": "元朗公路（藍地至唐人新村段）擴闊工程",
        "en": "Widening of Yuen Long Highway (Lam Tei – Tong Yan San Tsuen)",
        "aliases": ["元朗公路擴闊", "藍地至唐人新村"],
        "subTypeZh": "興建中公路擴闊",
        "subTypeEn": "Highway Widening Under Construction",
        "lengthKm": 3.0,
        "costB": None,
        "startYear": "2026年6月",
        "targetYear": "2031",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "合約 HY/2025/13 已於2026年6月29日動工，全長約3.0公里，把元朗公路介乎藍地至唐人新村交匯處擴闊為雙程四線行車道，預計2031年啟用。",
        "descEn": "Contract HY/2025/13 commenced 29 Jun 2026: 3.0 km widening of Yuen Long Highway from dual 3-lane to dual 4-lane between Lam Tei and Tong Yan San Tsuen (target 2031).",
        "corridors": [
            osrm_road_snap([
                [22.4215, 113.9875],
                [22.4310, 113.9985],
                [22.4388, 114.0120],
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/6888th/index.html",
    })

    items.append({
        "id": "rdc-ktn-fln-roads",
        "category": "road_construction",
        "zh": "古洞北及粉嶺北新發展區主幹道路網",
        "en": "Kwu Tung North & Fanling North NDA Primary Roads",
        "aliases": ["古洞北道路", "粉嶺北道路", "古洞北主幹路"],
        "subTypeZh": "興建中新發展區幹道",
        "subTypeEn": "NDA Primary Road Network",
        "lengthKm": 6.5,
        "costB": None,
        "startYear": "2021",
        "targetYear": "2027–2031分期",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "古洞北及粉嶺北新發展區第一及餘下階段主要地區幹道（D1/D2/L1路），貫穿古洞站周邊及粉嶺北新市鎮並接駁粉嶺繞道與粉嶺公路。",
        "descEn": "Primary district distributor road network (Roads D1/D2/L1) under construction across Kwu Tung North and Fanling North NDAs connecting to Fanling Bypass & Fanling Highway.",
        "corridors": [
            catmull_rom([
                [22.5025, 114.0955],
                [22.5088, 114.1045],
                [22.5135, 114.1135],
            ], 5),
            catmull_rom([
                [22.5045, 114.1365],
                [22.5095, 114.1425],
                [22.5128, 114.1485],
            ], 5),
        ],
        "stations": [],
        "url": "https://www.cedd.gov.hk/tc/our-projects/major-projects/index.html",
    })

    items.append({
        "id": "rdc-hsk-yls-roads",
        "category": "road_construction",
        "zh": "洪水橋／厦村及元朗南新發展區主要道路網",
        "en": "Hung Shui Kiu / Ha Tsuen & Yuen Long South NDA Roads",
        "aliases": ["洪水橋道路", "元朗南道路", "洪水橋D1D2路"],
        "subTypeZh": "興建中新發展區幹道",
        "subTypeEn": "NDA Primary Road Network",
        "lengthKm": 8.0,
        "costB": None,
        "startYear": "2020",
        "targetYear": "2027–2032分期",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "洪水橋／厦村（第一及二期）及元朗南新發展區核心主幹道（D1/D2/P1路及交匯處），預計配合2031–2032年全面落成並銜接元朗公路與智慧綠色集運。",
        "descEn": "Core distributor road network (D1/D2/P1 roads & interchanges) under construction across Hung Shui Kiu/Ha Tsuen and Yuen Long South NDAs (completing 2027–2032).",
        "corridors": [
            catmull_rom([
                [22.4310, 113.9860],
                [22.4415, 113.9895],
                [22.4510, 113.9920],
            ], 5),
            catmull_rom([
                [22.4325, 114.0055],
                [22.4265, 114.0185],
                [22.4330, 114.0285],
            ], 5),
        ],
        "stations": [],
        "url": "https://www.cedd.gov.hk/tc/our-projects/major-projects/index.html",
    })

    items.append({
        "id": "rdc-anderson-quarry-roads",
        "category": "road_construction",
        "zh": "安達臣道石礦場發展區道路改善及新連接橋",
        "en": "Anderson Road Quarry — Road Improvements & New Bridge",
        "aliases": ["安達臣道", "安達臣道石礦場道路"],
        "subTypeZh": "興建中地區道路改善",
        "subTypeEn": "District Road & Bridge Works",
        "lengthKm": 3.0,
        "costB": None,
        "startYear": "2016",
        "targetYear": "2027年中（主橋）",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "安達臣道石礦場發展區對外道路改善、寶琳路／清水灣道路口擴闊及新連接行車橋，主體橋樑工程預計2027年年中具備通車條件。",
        "descEn": "External road improvements, junction upgrades and new vehicular bridge for Anderson Road Quarry Development (main bridge structure targeted mid-2027).",
        "corridors": [
            catmull_rom([
                [22.3315, 114.2310],  # Clear Water Bay Rd / On Sau Rd north
                [22.3248, 114.2355],  # Anderson Road Quarry core
                [22.3185, 114.2412],  # Po Lam Road junction
            ], 5),
        ],
        "stations": [],
        "url": "https://www.cedd.gov.hk/tc/our-projects/major-projects/index-id-67.html",
    })

    # =========================================================================
    # CATEGORY 4: road_planned — 規劃中道路 (16 items)
    # =========================================================================
    items.append({
        "id": "rdp-nm-highway",
        "category": "road_planned",
        "zh": "北都公路（天水圍至打鼓嶺／坪輋）",
        "en": "Northern Metropolis Highway",
        "subTypeZh": "策略性東西主幹道",
        "subTypeEn": "Strategic East-West Highway",
        "lengthKm": 24.0,
        "costB": None,
        "startYear": "勘查研究及刊憲中",
        "targetYear": "新田段2034 / 其餘分階段",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "全長約24公里，分為天水圍段、新田段、古洞段及打鼓嶺（新界北新市鎮）段四段，貫通北部都會區主要發展區及五大陸路口岸，新田段目標2034年率先通車。",
        "descEn": "24 km strategic east-west highway across Northern Metropolis in 4 sections (Tin Shui Wai, San Tin, Kwu Tung, Ta Kwu Ling/Ping Che); San Tin section targeted 2034.",
        "corridors": [
            catmull_rom([
                [22.4465, 113.9975],  # Tin Shui Wai West / Hung Shui Kiu north
                [22.4640, 114.0185],  # Tin Shui Wai North
                [22.4730, 114.0410],  # Ngau Tam Mei / Yuen Long North
                [22.4975, 114.0640],  # San Tin West
                [22.5070, 114.0840],  # San Tin Technopole
                [22.5175, 114.1045],  # Kwu Tung North
                [22.5235, 114.1280],  # Lo Wu South / Man Kam To
                [22.5255, 114.1520],  # Ta Kwu Ling
                [22.5220, 114.1695],  # Ping Che / Heung Yuen Wai Hwy tie-in
            ], 6),
        ],
        "stations": [
            {"zh": "北都公路（天水圍段）", "en": "NM Hwy — Tin Shui Wai", "lat": 22.4640, "lng": 114.0185},
            {"zh": "北都公路（新田段·2034）", "en": "NM Hwy — San Tin (2034)", "lat": 22.5070, "lng": 114.0840},
            {"zh": "北都公路（古洞至打鼓嶺段）", "en": "NM Hwy — Kwu Tung to Ta Kwu Ling", "lat": 22.5235, "lng": 114.1280},
        ],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/895th/index.html",
    })

    items.append({
        "id": "rdp-route-11",
        "category": "road_planned",
        "zh": "十一號幹線（元朗至北大嶼山段·含青龍大橋）",
        "en": "Route 11 (Yuen Long – North Lantau incl. Tsing Lung Bridge)",
        "subTypeZh": "策略性新編號幹線",
        "subTypeEn": "New Strategic Trunk Route",
        "lengthKm": 15.0,
        "costB": None,
        "startYear": "2027年中動工（青龍大橋已招標）",
        "targetYear": "2033年起",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約15公里雙程四線新幹道，包括藍地隧道、掃管笏連接路、大欖涌隧道、青龍頭交匯處及主跨1.3公里的「青龍大橋」（2026年11月已招標），大幅分流屯門公路及大欖隧道。",
        "descEn": "15 km dual 4-lane corridor (Lam Tei Tunnel, So Kwun Wat Link, Tai Lam Chung Tunnel & 1.3 km suspension Tsing Lung Bridge — tendered Nov 2026) relieving Tuen Mun Rd & Tai Lam Tunnel.",
        "corridors": [
            catmull_rom([
                [22.4230, 113.9915],  # Lam Tei / Yuen Long Hwy interchange
                [22.4040, 114.0005],  # Lam Tei Tunnel
                [22.3820, 114.0105],  # So Kwun Wat Link
                [22.3710, 114.0275],  # Tai Lam Chung Tunnel
                [22.3612, 114.0455],  # Tsing Lung Tau Interchange
                [22.3455, 114.0415],  # Tsing Lung Bridge (1.3 km suspension span)
                [22.3335, 114.0355],  # North Lantau Interchange (Pa Tau Kwu)
            ], 6),
        ],
        "stations": [
            {"zh": "藍地隧道", "en": "Lam Tei Tunnel", "lat": 22.4040, "lng": 114.0005},
            {"zh": "大欖涌隧道", "en": "Tai Lam Chung Tunnel", "lat": 22.3710, "lng": 114.0275},
            {"zh": "青龍大橋（2027動工）", "en": "Tsing Lung Bridge (2027)", "lat": 22.3455, "lng": 114.0415},
        ],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-shatin-bypass",
        "category": "road_planned",
        "zh": "沙田繞道（大埔至西九龍）",
        "en": "Shatin Bypass (Tai Po – West Kowloon)",
        "subTypeZh": "策略性南北幹道",
        "subTypeEn": "Strategic North-South Highway",
        "lengthKm": 15.0,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "2039後",
        "agencyZh": "運輸及物流局 / 路政署",
        "agencyEn": "TLB / HyD",
        "descZh": "長約15公里南北向新主幹道，開通大埔至西九龍直達通道（繞過沙田市中心並設長距離隧道），紓緩吐露港公路及獅子山／大老山隧道壓力。",
        "descEn": "15 km new north-south trunk road bypassing Sha Tin town via tunnels from Tai Po (Tolo Highway) directly to West Kowloon / Route 8.",
        "corridors": [
            catmull_rom([
                [22.4485, 114.1785],  # Tai Po / Tolo Highway tie-in
                [22.4260, 114.1660],  # Tai Po Kau / Tai Mo Shan east flank
                [22.4010, 114.1610],  # Shing Mun / Needle Hill tunnel
                [22.3760, 114.1555],
                [22.3530, 114.1510],  # Lai Chi Kok / Butterfly Valley
                [22.3370, 114.1425],  # Cheung Sha Wan / Route 8 West Kowloon
            ], 6),
        ],
        "stations": [],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    items.append({
        "id": "rdp-hkiw-nel-link",
        "category": "road_planned",
        "zh": "港島西至大嶼山東北連接路",
        "en": "Hong Kong Island West – Northeast Lantau Link",
        "subTypeZh": "跨海策略性幹道",
        "subTypeEn": "Cross-Harbour Strategic Highway",
        "lengthKm": 13.0,
        "costB": None,
        "startYear": "規劃研究中",
        "targetYear": "配合交椅洲人工島",
        "agencyZh": "發展局 / 土木工程拓展署",
        "agencyEn": "DEVB / CEDD",
        "descZh": "長約13公里，以海底隧道及高架橋貫通港島西（堅尼地城／西區海底隧道方向）、交椅洲人工島與大嶼山東北（欣澳／十一號幹線），構成第四條過海通道。",
        "descEn": "13 km cross-harbour highway via immersed tunnels & viaducts linking HK Island West, Kau Yi Chau Artificial Islands and NE Lantau / Route 11.",
        "corridors": [
            catmull_rom([
                [22.2855, 114.1325],  # HK Island West (Kennedy Town / Route 4)
                [22.2850, 114.1040],  # Green Island / Sulphur Channel tunnel
                [22.2855, 114.0755],  # Kau Yi Chau Artificial Islands
                [22.3095, 114.0510],  # Kau Yi Chau to NE Lantau crossing
                [22.3335, 114.0355],  # NE Lantau / Route 11 Interchange
            ], 6),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rdp-tuen-mun-bypass",
        "category": "road_planned",
        "zh": "屯門繞道",
        "en": "Tuen Mun Bypass",
        "subTypeZh": "規劃中繞道隧道",
        "subTypeEn": "Planned Bypass & Tunnel",
        "lengthKm": 10.0,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2033起",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約10公里，由屯門—赤鱲角隧道北面入口穿過屯門東隧道直達藍地交匯處（銜接十一號幹線及元朗公路），讓往返機場與新界西北車輛無須途經屯門公路。",
        "descEn": "10 km bypass linking Tuen Mun–Chek Lap Kok Tunnel northwards via tunnels east of Tuen Mun directly to Lam Tei Interchange (Route 11 / Yuen Long Highway).",
        "corridors": [
            catmull_rom([
                [22.3695, 113.9585],  # TM-CLKT northern portal (Pillar Point)
                [22.3785, 113.9725],  # Tuen Mun South / Castle Peak Bay tunnel
                [22.3925, 113.9885],  # East of Tuen Mun Town
                [22.4085, 113.9935],  # Fu Tai / Lam Tei South
                [22.4230, 113.9915],  # Lam Tei Interchange
            ], 6),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-p1-taiho-sunnybay",
        "category": "road_planned",
        "zh": "大嶼山 P1 公路（大蠔至欣澳段）",
        "en": "Road P1 (Tai Ho – Sunny Bay Section, Lantau)",
        "subTypeZh": "規劃中主幹道",
        "subTypeEn": "Planned Coastal Highway",
        "lengthKm": 9.5,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2033起",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "長約9.5公里，沿大嶼山北海岸平行北大嶼山公路興建，連接大蠔、小蠔灣發展區至欣澳交匯處，提供北大嶼山額外備援通道。",
        "descEn": "9.5 km dual carriageway along the North Lantau shoreline parallel to North Lantau Highway from Tai Ho via Oyster Bay to Sunny Bay.",
        "corridors": [
            catmull_rom([
                [22.3012, 113.9775],  # Tai Ho
                [22.3092, 113.9885],  # Oyster Bay
                [22.3185, 113.9995],
                [22.3260, 114.0145],
                [22.3328, 114.0285],  # Sunny Bay
            ], 6),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rdp-tsing-yi-lantau-link",
        "category": "road_planned",
        "zh": "青衣至大嶼山連接路",
        "en": "Tsing Yi – Lantau Link",
        "subTypeZh": "跨海大橋及連接路",
        "subTypeEn": "Cross-Channel Bridge Link",
        "lengthKm": 5.2,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2033起",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約5.2公里，與十一號幹線同步規劃，提供平行青馬大橋的新跨海通道，連接北大嶼山交匯處、馬灣南面至青衣西北／青衣西路及八號幹線。",
        "descEn": "5.2 km alternative crossing parallel to Tsing Ma Bridge linking Route 11 (North Lantau) across Ma Wan Channel directly to Tsing Yi and Route 8.",
        "corridors": [
            catmull_rom([
                [22.3335, 114.0355],  # North Lantau Interchange
                [22.3355, 114.0535],  # South of Ma Wan
                [22.3385, 114.0725],  # Kap Shui Mun / Ma Wan Channel
                [22.3455, 114.0885],  # Tsing Yi West
                [22.3490, 114.0985],  # Tsing Yi / Route 8 tie-in
            ], 6),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-tko-yau-tong-tunnel",
        "category": "road_planned",
        "zh": "將軍澳－油塘隧道",
        "en": "Tseung Kwan O – Yau Tong Tunnel",
        "subTypeZh": "規劃中行車隧道",
        "subTypeEn": "Planned Road Tunnel",
        "lengthKm": 3.5,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "配合137區發展",
        "agencyZh": "運輸及物流局 / 土木工程拓展署",
        "agencyEn": "TLB / CEDD",
        "descZh": "長約3.5公里，將軍澳第三條對外行車隧道，由將軍澳南（跨灣連接路／第137區方向）直駁油塘／茶果嶺及東區海底隧道方向。",
        "descEn": "3.5 km third road tunnel out of Tseung Kwan O linking TKO South / Area 137 directly to Yau Tong, Cha Kwo Ling and the Eastern Harbour Crossing corridor.",
        "corridors": [
            catmull_rom([
                [22.2880, 114.2670],  # TKO South / Area 137 approach
                [22.2905, 114.2545],  # Tunnel under Chiu Keng Wan / Devil's Peak
                [22.2955, 114.2425],  # Yau Tong
                [22.2995, 114.2335],  # Cha Kwo Ling / EHC tie-in
            ], 6),
        ],
        "stations": [],
        "url": "https://www.td.gov.hk/mini_site/atd/2026/tc/section1.html",
    })

    items.append({
        "id": "rdp-hetao-east-road",
        "category": "road_planned",
        "zh": "河套區發展—東面連接道路（河套至古洞北）",
        "en": "Lok Ma Chau Loop — Eastern Connection Road",
        "aliases": ["河套東面連接道路", "河套道路"],
        "subTypeZh": "規劃中創科園區幹道",
        "subTypeEn": "Innovation Park Connection Road",
        "lengthKm": 3.2,
        "costB": None,
        "startYear": "環評及設計中",
        "targetYear": "配合河套二期",
        "agencyZh": "土木工程拓展署 / 路政署",
        "agencyEn": "CEDD / HyD",
        "descZh": "繼西面連接道路後，興建河套香港園區第二條對外通道，由河套東端以高架橋及隧道直接駁通古洞北新發展區及北都公路。",
        "descEn": "Second external vehicular link for Hetao HK Park (CE 35/2023(HY)), connecting the eastern end of the Loop via viaducts/tunnel to Kwu Tung North NDA & Northern Metropolis Highway.",
        "corridors": [
            catmull_rom([
                [22.5198, 114.0825],  # Hetao HK Park East
                [22.5180, 114.0935],
                [22.5145, 114.1045],  # Kwu Tung North NDA road tie-in
            ], 5),
        ],
        "stations": [],
        "url": "https://www.nm.gov.hk/tc/transport-infrastructure",
    })

    items.append({
        "id": "rdp-tko-137-road",
        "category": "road_planned",
        "zh": "將軍澳第137區及第132區對外連接道路",
        "en": "TKO Area 137 & 132 External Road Link (Wan Po Rd Ext)",
        "aliases": ["將軍澳137區道路", "環保大道延長段"],
        "subTypeZh": "規劃中新發展區幹道",
        "subTypeEn": "NDA External Road Link",
        "lengthKm": 3.5,
        "costB": None,
        "startYear": "2026撥款及詳細設計",
        "targetYear": "配合137區入伙",
        "agencyZh": "土木工程拓展署",
        "agencyEn": "CEDD",
        "descZh": "配合將軍澳第137區約5萬伙住宅及第132區設施發展，擴建環保大道並興建對外連接路銜接將軍澳跨灣連接路及未來將軍澳—油塘隧道。",
        "descEn": "External trunk road network & Wan Po Road extension serving Tseung Kwan O Area 137 & 132, connecting to Cross Bay Link and future TKO–Yau Tong Tunnel.",
        "corridors": [
            catmull_rom([
                [22.2950, 114.2705],  # Wan Po Rd / LOHAS Park
                [22.2815, 114.2720],  # TKO Industrial Estate
                [22.2665, 114.2755],  # TKO Area 137
            ], 5),
        ],
        "stations": [],
        "url": "https://www.cedd.gov.hk/tc/our-projects/major-projects/index-id-35.html",
    })

    items.append({
        "id": "rdp-nim-wan-deep-bay",
        "category": "road_planned",
        "zh": "稔灣路（南／北）與深灣路改善工程",
        "en": "Nim Wan Road (South & North) & Deep Bay Road Upgrading",
        "subTypeZh": "新界西北沿海主幹道",
        "subTypeEn": "Coastal Road Upgrading",
        "lengthKm": 10.2,
        "costB": None,
        "startYear": "規劃中",
        "targetYear": "待定",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "全長約10.2公里，興建稔灣路（南）連接龍鼓灘與曾咀，並改善稔灣路（北）及深灣路經下白泥至流浮山／天水圍，打通屯門西至元朗西海岸通道。",
        "descEn": "10.2 km new Nim Wan Road (South) and upgrading of Nim Wan Road (North) & Deep Bay Road linking Lung Kwu Tan, Tsang Tsui, Pak Nai and Lau Fau Shan.",
        "corridors": [
            catmull_rom([
                [22.3910, 113.9205],  # Lung Kwu Tan
                [22.4110, 113.9225],  # Tsang Tsui / Nim Wan South
                [22.4255, 113.9385],  # Nim Wan / Sheung Pak Nai
                [22.4425, 113.9545],  # Ha Pak Nai
                [22.4565, 113.9685],
                [22.4676, 113.9840],  # Lau Fau Shan / Deep Bay Rd
                [22.4590, 113.9935],  # Tin Ying Rd / Deep Bay Rd tie-in
            ], 5),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-tuen-mun-major-roads",
        "category": "road_planned",
        "zh": "屯門區內主要道路擴展工程",
        "en": "Extension Works to Major Roads in Tuen Mun",
        "subTypeZh": "規劃中地區幹道",
        "subTypeEn": "District Trunk Road Upgrade",
        "lengthKm": 2.1,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "配合屯門繞道",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約2.1公里，改善及擴闊皇珠路、龍富路及屯門西連接道路，提升屯門內區對外接駁屯門繞道及屯赤隧道的容車量。",
        "descEn": "2.1 km upgrade of Wong Chu Road, Lung Fu Road and Tuen Mun West connectors to pair with Tuen Mun Bypass and TM-CLKT.",
        "corridors": [
            osrm_road_snap([
                [22.3765, 113.9612],  # Lung Fu Rd south
                [22.3845, 113.9665],  # Wong Chu Rd west
                [22.3878, 113.9775],  # Wong Chu Rd / Tuen Mun Rd interchange
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-tsuen-wan-road-widen",
        "category": "road_planned",
        "zh": "荃灣路擴闊工程",
        "en": "Widening of Tsuen Wan Road",
        "subTypeZh": "規劃中公路擴闊",
        "subTypeEn": "Viaduct Widening",
        "lengthKm": 1.7,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "待定",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約1.7公里，擴闊荃灣路（介乎荃青交匯處至柴灣角）高架橋及相關路口，配合十一號幹線及新界西車流增長。",
        "descEn": "1.7 km widening of Tsuen Wan Road viaduct between Tsuen Tsing Interchange and Chai Wan Kok with associated junction improvements.",
        "corridors": [
            osrm_road_snap([
                [22.3612, 114.1112],  # Tsuen Tsing Interchange
                [22.3688, 114.1072],  # Tsuen Wan West
                [22.3728, 114.1025],  # Chai Wan Kok
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-lion-rock-tunnel",
        "category": "road_planned",
        "zh": "獅子山隧道改善工程",
        "en": "Improvement of Lion Rock Tunnel",
        "subTypeZh": "規劃中隧道重建擴闊",
        "subTypeEn": "Tunnel Reconstruction",
        "lengthKm": 1.4,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "2034起",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約1.4公里，在現有兩條行車管道之間興建一條新三線管道，並分階段翻新現有管道，將獅子山隧道全面擴闊為雙程三線行車。",
        "descEn": "1.4 km improvement constructing a new 3-lane tube between existing Lion Rock Tunnel tubes and rehabilitating existing tubes into a dual 3-lane tunnel.",
        "corridors": [
            osrm_road_snap([
                [22.3470, 114.1755],  # Kowloon portal
                [22.3595, 114.1732],  # Sha Tin portal
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-t6-bridge",
        "category": "road_planned",
        "zh": "大老山公路 T6 橋擴闊工程",
        "en": "Widening of T6 Bridge of Tate's Cairn Highway",
        "subTypeZh": "規劃中橋樑擴闊",
        "subTypeEn": "Bridge Widening",
        "lengthKm": 0.6,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "待定",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "長約0.6公里，擴闊跨城門河的大老山公路 T6 橋，改善馬鞍山、石門及沙田往返吐露港公路與大老山隧道的交通瓶頸。",
        "descEn": "0.6 km widening of the T6 Bridge across Shing Mun River on Tate's Cairn Highway connecting Ma On Shan, Shek Mun and Tolo Highway.",
        "corridors": [
            osrm_road_snap([
                [22.3935, 114.2055],
                [22.4005, 114.2082],
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    items.append({
        "id": "rdp-kam-tin-lam-kam",
        "category": "road_planned",
        "zh": "錦田公路及林錦公路餘下路段改善工程",
        "en": "Upgrading of Remaining Sections of Kam Tin Rd & Lam Kam Rd",
        "subTypeZh": "規劃中道路改善",
        "subTypeEn": "Road Upgrading",
        "lengthKm": 6.0,
        "costB": None,
        "startYear": "規劃及設計中",
        "targetYear": "待定",
        "agencyZh": "路政署",
        "agencyEn": "HyD",
        "descZh": "改善及擴闊介乎錦上路／八鄉至大埔林村一段的錦田公路及林錦公路，加強元朗錦田與大埔之間的東西向幹道連接。",
        "descEn": "Upgrading remaining sections of Kam Tin Road and Lam Kam Road between Kam Sheung Road/Pat Heung and Lam Tsuen/Tai Po.",
        "corridors": [
            osrm_road_snap([
                [22.4375, 114.0672],  # Kam Tin
                [22.4335, 114.0910],  # Pat Heung / Sheung Tsuen
                [22.4535, 114.1325],  # Lam Tsuen
                [22.4555, 114.1510],  # Tai Wo / Tolo Hwy
            ]),
        ],
        "stations": [],
        "url": "https://www.hyd.gov.hk/tc/our_projects/road_projects/projects_under_planning.html",
    })

    for it in items:
        it["mid"] = midpoint_of(it["corridors"])

    counts = {}
    for it in items:
        counts[it["category"]] = counts.get(it["category"], 0) + 1

    payload = {
        "updatedAt": "2026-12-13",
        "sourceZh": "運輸署《交通運輸年報2026》、運輸及物流局《香港便覽—鐵路網絡(2026年11月)》、路政署及土木工程拓展署",
        "sourceEn": "TD Annual Transport Digest 2026, TLB Railway Network (Nov 2026), HyD & CEDD",
        "counts": counts,
        "total": len(items),
        "items": items,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes): total={len(items)} counts={counts}")


if __name__ == "__main__":
    build_items()
