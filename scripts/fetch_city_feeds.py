#!/usr/bin/env python3
"""
Collect live Hong Kong city utilities & environmental status into public/data/hk-city-live.json:
1. WSD Temporary Water Suspension Notices (Official ESD CSV, pipe-delimited Big5-HKSCS -> geocoded points)
2. Power Outage / Supply Incident Check (HK Gov News RSS + TD Special Traffic News keyword scan + CLP/HKE status)
3. Consumer Council Official Auto-Fuel Pump Prices (Standard Petrol, Premium Petrol, Diesel)
4. Verified HKO Live Weather Webcams (dynamic HTTP 200 filter)
5. EPD Gazetted Beaches reference coordinates
"""
import concurrent.futures
import datetime
import json
import subprocess
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

OUT_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-city-live.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

import urllib.parse

# Fine-grained HK sub-area & 18-district fallback anchors for WSD & Outage geocoding
GEO_ANCHORS = [
    (["北角", "炮台山", "North Point", "Fortress Hill"], 22.2909, 114.2007),
    (["鰂魚涌", "太古", "Quarry Bay", "Taikoo"], 22.2864, 114.2127),
    (["西灣河", "筲箕灣", "Sai Wan Ho", "Shau Kei Wan"], 22.2792, 114.2265),
    (["柴灣", "小西灣", "杏花邨", "Chai Wan", "Siu Sai Wan"], 22.2648, 114.2372),
    (["銅鑼灣", "天后", "跑馬地", "大坑", "Causeway Bay", "Tin Hau", "Happy Valley"], 22.2785, 114.1850),
    (["灣仔", "Wan Chai"], 22.2776, 114.1745),
    (["中環", "金鐘", "半山", "Central", "Admiralty", "Mid-Levels"], 22.2810, 114.1590),
    (["上環", "西營盤", "堅尼地城", "Sheung Wan", "Sai Ying Pun", "Kennedy Town"], 22.2845, 114.1410),
    (["香港仔", "鴨脷洲", "田灣", "華富", "Aberdeen", "Ap Lei Chau"], 22.2478, 114.1552),
    (["黃竹坑", "壽臣山", "Wong Chuk Hang"], 22.2485, 114.1682),
    (["淺水灣", "深水灣", "Repulse Bay"], 22.2368, 114.1972),
    (["赤柱", "石澳", "Stanley", "Shek O"], 22.2188, 114.2128),
    (["尖沙咀", "佐敦", "Tsim Sha Tsui", "Jordan"], 22.3005, 114.1720),
    (["油麻地", "旺角", "太子", "大角咀", "Yau Ma Tei", "Mong Kok", "Tai Kok Tsui"], 22.3170, 114.1690),
    (["深水埗", "石硤尾", "Sham Shui Po", "Shek Kip Mei"], 22.3308, 114.1622),
    (["長沙灣", "荔枝角", "美孚", "Cheung Sha Wan", "Lai Chi Kok", "Mei Foo"], 22.3368, 114.1482),
    (["紅磡", "土瓜灣", "Hung Hom", "To Kwa Wan"], 22.3118, 114.1882),
    (["何文田", "九龍塘", "Ho Man Tin", "Kowloon Tong"], 22.3278, 114.1788),
    (["啟德", "九龍城", "Kai Tak", "Kowloon City"], 22.3282, 114.1945),
    (["黃大仙", "新蒲崗", "慈雲山", "鑽石山", "樂富", "彩虹", "橫頭磡", "Wong Tai Sin", "Diamond Hill"], 22.3405, 114.1980),
    (["九龍灣", "牛頭角", "Kowloon Bay", "Ngau Tau Kok"], 22.3208, 114.2135),
    (["觀塘", "秀茂坪", "Kwun Tong", "Sau Mau Ping"], 22.3135, 114.2255),
    (["藍田", "油塘", "鯉魚門", "Lam Tin", "Yau Tong"], 22.3018, 114.2362),
    (["深井", "Sham Tseng"], 22.3668, 114.0616),
    (["汀九", "油柑頭", "Ting Kau"], 22.3688, 114.0785),
    (["青龍頭", "Tsing Lung Tau"], 22.3619, 114.0468),
    (["馬灣", "Ma Wan"], 22.3502, 114.0615),
    (["荃灣", "梨木樹", "Tsuen Wan"], 22.3715, 114.1140),
    (["青衣", "Tsing Yi"], 22.3532, 114.1045),
    (["葵涌", "葵芳", "葵興", "石籬", "Kwai Chung", "Kwai Fong"], 22.3608, 114.1292),
    (["掃管笏", "黃金海岸", "小欖", "大欖", "So Kwun Wat", "Tai Lam"], 22.3705, 113.9985),
    (["屯門", "藍地", "兆康", "三聖", "Tuen Mun", "Lam Tei"], 22.3920, 113.9740),
    (["天水圍", "流浮山", "Tin Shui Wai"], 22.4592, 114.0025),
    (["洪水橋", "屏山", "Hung Shui Kiu"], 22.4345, 113.9955),
    (["元朗", "錦田", "八鄉", "新田", "Yuen Long", "Kam Tin"], 22.4450, 114.0270),
    (["上水", "古洞", "Sheung Shui"], 22.5012, 114.1278),
    (["粉嶺", "沙頭角", "打鼓嶺", "Fanling"], 22.4922, 114.1422),
    (["大埔", "太和", "大美督", "Tai Po"], 22.4500, 114.1650),
    (["馬鞍山", "烏溪沙", "Ma On Shan"], 22.4242, 114.2315),
    (["沙田", "大圍", "火炭", "小瀝源", "Sha Tin", "Tai Wai", "Fo Tan"], 22.3822, 114.1885),
    (["將軍澳", "坑口", "調景嶺", "寶琳", "康城", "Tseung Kwan O", "Hang Hau", "Tiu Keng Leng"], 22.3152, 114.2625),
    (["西貢", "清水灣", "Sai Kung", "Clear Water Bay"], 22.3818, 114.2735),
    (["東涌", "Tung Chung"], 22.2892, 113.9412),
    (["愉景灣", "Discovery Bay"], 22.2952, 114.0155),
    (["長洲", "Cheung Chau"], 22.2088, 114.0292),
    (["南丫島", "Lamma"], 22.2262, 114.1112),
    (["梅窩", "大澳", "大嶼山", "Mui Wo", "Lantau"], 22.2648, 113.9992),
    (["中西區", "Central & Western"], 22.2820, 114.1510),
    (["東區", "Eastern"], 22.2840, 114.2180),
    (["南區", "Southern"], 22.2480, 114.1620),
    (["油尖旺", "Yau Tsim Mong"], 22.3130, 114.1695),
    (["北區", "North"], 22.4950, 114.1380),
    (["離島", "Islands"], 22.2750, 113.9500),
]


def lookup_als(query):
    """Query official HK Gov Address Lookup Service (ALS) for exact street/building WGS84 coordinates."""
    q = (query or "").strip()
    if len(q) < 3:
        return None
    try:
        url = f"https://www.als.gov.hk/lookup?q={urllib.parse.quote(q)}&n=2"
        req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": UA})
        with urllib.request.urlopen(req, timeout=4) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
        for sug in data.get("SuggestedAddress", []):
            score = float((sug.get("ValidationInformation") or {}).get("Score") or 0)
            if score < 60:
                continue
            pa = (sug.get("Address") or {}).get("PremisesAddress") or {}
            geo = pa.get("GeospatialInformation")
            if isinstance(geo, list):
                geo = geo[0] if geo else {}
            lat = float((geo or {}).get("Latitude") or 0)
            lng = float((geo or {}).get("Longitude") or 0)
            if 22.14 <= lat <= 22.57 and 113.82 <= lng <= 114.44:
                return round(lat, 5), round(lng, 5)
    except Exception:
        return None
    return None


def geocode_text(text, seed_str="", als_query=""):
    # Tier 1: Exact HK Gov ALS lookup on street/building address when available
    if als_query:
        first_chunk = als_query.split("、")[0].split(",")[0].split(";")[0].split("及")[0].strip()[:48]
        hit = lookup_als(first_chunk)
        if hit:
            return hit
    low = (text or "").lower()
    lat, lng = 22.3193, 114.1694
    for keys, alat, alng in GEO_ANCHORS:
        if any(k.lower() in low for k in keys):
            lat, lng = alat, alng
            break
    # Tiny +-25m deterministic de-overlap (never +-800m scatter into sea/mountains!)
    h = sum(ord(c) * (i + 1) for i, c in enumerate(seed_str or text)) % 100
    dlat = ((h % 10) - 4.5) * 0.00005
    dlng = (((h // 10) % 10) - 4.5) * 0.00006
    return round(lat + dlat, 5), round(lng + dlng, 5)


def curl_bytes(url, timeout=15):
    try:
        return subprocess.check_output(["curl", "-sL", "-m", str(timeout), "-A", UA, url], timeout=timeout + 4)
    except Exception:
        return b""


def fetch_wsd():
    raw = curl_bytes("https://www.esd.wsd.gov.hk/wsms_open_data/WSMS_OPEN_DATA(all).csv", 18)
    if not raw:
        return []
    txt = raw.decode("big5hkscs", errors="replace")
    lines = [ln.strip() for ln in txt.replace("\r", "").split("\n") if ln.strip()]
    if len(lines) < 2:
        return []
    rows = []
    for ln in lines[1:]:
        parts = ln.split("|")
        if len(parts) < 15:
            continue
        status_en = parts[13].strip()
        status_zh = parts[14].strip()
        combined_status = f"{status_en} {status_zh}".lower()
        if any(k in combined_status for k in ["resumed", "restored", "cancel", "complet", "恢復", "已取消", "完結", "結束"]):
            continue
        rows.append(parts)

    def _build_notice(parts):
        sid = parts[0].strip()
        addr_zh = parts[10].strip()
        addr_en = parts[9].strip()
        dist_zh = parts[4].strip()
        dist_en = parts[3].strip()
        als_q = f"{dist_zh}{addr_zh}" if addr_zh else f"{dist_en} {addr_en}"
        lat, lng = geocode_text(f"{addr_zh} {addr_en} {dist_zh} {dist_en}", sid, als_query=als_q)
        return {
            "id": sid,
            "waterTypeEn": parts[1].strip(),
            "waterTypeZh": parts[2].strip(),
            "districtEn": dist_en,
            "districtZh": dist_zh,
            "natureEn": parts[5].strip(),
            "natureZh": parts[6].strip(),
            "startTime": parts[7].strip(),
            "resumeTime": parts[8].strip(),
            "addrEn": addr_en,
            "addrZh": addr_zh,
            "causeEn": parts[11].strip(),
            "causeZh": parts[12].strip(),
            "statusEn": parts[13].strip(),
            "statusZh": parts[14].strip(),
            "lat": lat,
            "lng": lng,
        }

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        notices = list(ex.map(_build_notice, rows))
    return notices


def fetch_fuel_prices():
    raw = curl_bytes("https://www.consumer.org.hk/pricewatch/oilwatch/opendata/oilprice.json", 15)
    if not raw:
        return None
    try:
        arr = json.loads(raw.decode("utf-8"))
    except Exception:
        return None
    by_brand = {}
    types = []
    for block in arr:
        t_obj = block.get("type", {})
        t_en = t_obj.get("en", "")
        t_zh = t_obj.get("tc", t_en)
        types.append({"en": t_en, "zh": t_zh})
        for p in block.get("prices", []):
            v_en = (p.get("vendor") or {}).get("en", "")
            v_zh = (p.get("vendor") or {}).get("tc", v_en)
            price = p.get("price")
            if not v_en or not price:
                continue
            by_brand.setdefault(v_en, {"vendorEn": v_en, "vendorZh": v_zh, "fuels": {}})
            by_brand[v_en]["fuels"][t_en] = {"zh": t_zh, "price": float(price)}
    return {"types": types, "byBrand": by_brand}


def fetch_power_outages():
    keywords = ["停電", "電力故障", "電力供應", "電壓驟降", "power outage", "electricity supply", "voltage dip"]
    incidents = []
    for url, src in [
        ("https://www.info.gov.hk/gia/rss/general_tc.xml", "政府新聞網"),
        ("https://resource.data.one.gov.hk/td/tc/specialtrafficnews.xml", "運輸署特別交通消息"),
    ]:
        raw = curl_bytes(url, 12)
        if not raw:
            continue
        try:
            root = ET.fromstring(raw.decode("utf-8", errors="ignore"))
            # Handle RSS items or TD message nodes
            nodes = list(root.iter("item")) + list(root.iter("{http://data.one.gov.hk/td}message")) + list(root.iter("message"))
            for n in nodes[:40]:
                text = " ".join("".join(ch.itertext()) for ch in n)
                if any(k in text for k in keywords):
                    title_el = n.find("title") or n.find("{http://data.one.gov.hk/td}ChinShort") or n.find("ChinShort")
                    desc_el = n.find("description") or n.find("{http://data.one.gov.hk/td}ChinText") or n.find("ChinText")
                    title = (title_el.text if title_el is not None else text[:45]).strip()
                    desc = (desc_el.text if desc_el is not None else text).strip()
                    lat, lng = geocode_text(title + " " + desc, title)
                    incidents.append({
                        "id": f"pwr-{len(incidents)+1}",
                        "source": src,
                        "zh": title,
                        "en": title,
                        "desc": desc[:260],
                        "provider": "HK Electric 港燈" if lat < 22.29 else "CLP 中華電力",
                        "lat": lat,
                        "lng": lng,
                    })
        except Exception:
            pass
    return incidents


def fetch_verified_hko_cams():
    candidates = [
        {"code": "CP1", "zh": "中環碼頭 (HKO 天氣鏡頭)", "en": "Central Pier (HKO Cam)", "lat": 22.2889, "lng": 114.1558},
        {"code": "VPB", "zh": "太平山頂 (HKO 天氣鏡頭)", "en": "Victoria Peak (HKO Cam)", "lat": 22.2758, "lng": 114.1455},
        {"code": "IC2", "zh": "九龍站 ICC (HKO 天氣鏡頭)", "en": "ICC West Kowloon (HKO Cam)", "lat": 22.3034, "lng": 114.1602},
        {"code": "HKO", "zh": "尖沙咀天文台總部 (HKO 鏡頭)", "en": "Tsim Sha Tsui HKO HQ (HKO Cam)", "lat": 22.3019, "lng": 114.1742},
        {"code": "SK2", "zh": "西貢海鮮街/碼頭 (HKO 鏡頭)", "en": "Sai Kung Waterfront (HKO Cam)", "lat": 22.3822, "lng": 114.2740},
        {"code": "SWH", "zh": "西灣河海旁 (HKO 鏡頭)", "en": "Sai Wan Ho (HKO Cam)", "lat": 22.2836, "lng": 114.2225},
        {"code": "CCH", "zh": "長洲避風塘 (HKO 鏡頭)", "en": "Cheung Chau (HKO Cam)", "lat": 22.2089, "lng": 114.0270},
        {"code": "SLW", "zh": "沙螺灣 (HKO 天氣鏡頭)", "en": "Sha Lo Wan (HKO Cam)", "lat": 22.2896, "lng": 113.9062},
        {"code": "TLC", "zh": "大欖涌水塘 (HKO 天氣鏡頭)", "en": "Tai Lam Chung (HKO Cam)", "lat": 22.3712, "lng": 114.0235},
        {"code": "KFB", "zh": "嘉道理農場暨植物園 (HKO 鏡頭)", "en": "Kadoorie Farm (HKO Cam)", "lat": 22.4326, "lng": 114.1190},
        {"code": "GSI", "zh": "果洲群島 (HKO 鏡頭)", "en": "Ninepin Group (HKO Cam)", "lat": 22.2660, "lng": 114.3540},
        {"code": "WGL", "zh": "橫瀾島 (HKO 天氣鏡頭)", "en": "Waglan Island (HKO Cam)", "lat": 22.1822, "lng": 114.3030},
        {"code": "WLP", "zh": "香港濕地公園 (HKO 天氣鏡頭)", "en": "HK Wetland Park (HKO Cam)", "lat": 22.4670, "lng": 114.0062},
    ]

    def check_cam(c):
        url = f"https://www.hko.gov.hk/wxinfo/aws/hko_mica/{c['code'].lower()}/latest_{c['code']}.jpg"
        try:
            out = subprocess.check_output(["curl", "-sI", "-m", "5", "-A", UA, url], timeout=7).decode("utf-8", errors="ignore")
            if " 200" in out.splitlines()[0]:
                return {**c, "url": url}
        except Exception:
            pass
        return None

    verified = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for res in pool.map(check_cam, candidates):
            if res:
                verified.append(res)
    return verified


NEWS_LANDMARK_ANCHORS = [
    (["香港國際機場", "赤鱲角", "機場", "Airport", "Chek Lap Kok"], "香港國際機場", 22.3080, 113.9185),
    (["立法會", "政府總部", "政總", "添馬", "金鐘"], "金鐘／政府總部", 22.2806, 114.1656),
    (["高等法院", "終審法院", "律政中心"], "金鐘／中環法院", 22.2775, 114.1626),
    (["西九龍裁判法院", "西九龍站", "高鐵西九"], "西九龍", 22.3036, 114.1648),
    (["啟德體育園", "啟德主場館", "啟德郵輪碼頭", "啟德"], "啟德", 22.3235, 114.1972),
    (["瑪麗醫院"], "薄扶林／瑪麗醫院", 22.2704, 114.1312),
    (["伊利沙伯醫院"], "油麻地／伊利沙伯醫院", 22.3090, 114.1751),
    (["威爾斯親王醫院"], "沙田／威爾斯醫院", 22.3799, 114.2014),
    (["東區醫院", "東區尤德"], "柴灣／東區醫院", 22.2693, 114.2364),
    (["屯門醫院"], "屯門／屯門醫院", 22.4071, 113.9762),
    (["廣華醫院"], "油麻地／廣華醫院", 22.3150, 114.1722),
    (["聯合醫院"], "觀塘／聯合醫院", 22.3228, 114.2279),
    (["瑪嘉烈醫院"], "葵涌／瑪嘉烈醫院", 22.3401, 114.1347),
    (["明愛醫院"], "深水埗／明愛醫院", 22.3406, 114.1523),
    (["將軍澳醫院"], "將軍澳／將軍澳醫院", 22.3182, 114.2703),
    (["北區醫院"], "上水／北區醫院", 22.4967, 114.1246),
    (["大埔那打素", "那打素醫院"], "大埔／那打素醫院", 22.4586, 114.1748),
    (["香港大學", "港大", "薄扶林"], "薄扶林／港大", 22.2830, 114.1371),
    (["中文大學", "中大", "馬料水"], "沙田／中大", 22.4196, 114.2068),
    (["科技大學", "科大", "清水灣"], "清水灣／科大", 22.3364, 114.2655),
    (["理工大學", "理大"], "紅磡／理大", 22.3045, 114.1796),
    (["城市大學", "城大", "浸會大學", "浸大"], "九龍塘", 22.3370, 114.1726),
    (["羅湖口岸", "羅湖"], "羅湖口岸", 22.5282, 114.1133),
    (["落馬洲", "皇崗", "福田口岸"], "落馬洲口岸", 22.5150, 114.0695),
    (["深圳灣口岸", "深圳灣"], "深圳灣口岸", 22.5038, 113.9448),
    (["港珠澳大橋"], "港珠澳大橋口岸", 22.3164, 113.9507),
    (["香園圍", "蓮塘"], "香園圍口岸", 22.5542, 114.1524),
    (["紅磡海底隧道", "紅隧"], "紅磡海底隧道", 22.3017, 114.1806),
    (["西區海底隧道", "西隧"], "西區海底隧道", 22.2974, 114.1516),
    (["東區海底隧道", "東隧"], "東區海底隧道", 22.2932, 114.2226),
    (["獅子山隧道", "獅隧"], "獅子山隧道", 22.3563, 114.1753),
    (["大欖隧道"], "大欖隧道", 22.4043, 114.0642),
    (["吐露港公路"], "吐露港公路", 22.4260, 114.2015),
    (["屯門公路"], "屯門公路", 22.3698, 114.0355),
    (["迪士尼", "竹篙灣"], "大嶼山／迪士尼", 22.3130, 114.0413),
    (["海洋公園"], "黃竹坑／海洋公園", 22.2467, 114.1757),
    (["維多利亞公園", "維園"], "銅鑼灣／維園", 22.2824, 114.1890),
    (["香港會議展覽中心", "會展"], "灣仔／會展", 22.2833, 114.1731),
    (["香港科學園", "科學園"], "白石角／科學園", 22.4265, 114.2105),
    (["數碼港"], "鋼綫灣／數碼港", 22.2610, 114.1302),
    (["愉景新城", "荃灣廣場", "如心廣場"], "荃灣", 22.3715, 114.1140),
    (["紅館", "香港體育館"], "紅磡／紅館", 22.3013, 114.1818),
    (["香港大球場"], "掃桿埔／大球場", 22.2728, 114.1883),
    (["石崗", "八鄉"], "八鄉／石崗", 22.4335, 114.0790),
    (["南生圍"], "元朗／南生圍", 22.4632, 114.0398),
    (["石壁", "昂坪", "寶蓮寺"], "大嶼山／昂坪", 22.2562, 113.9052),
]


def _classify_news(text):
    if any(k in text for k in ["火警", "起火", "三級火", "墮樓", "遇溺", "斬人", "襲擊", "搶劫", "拘捕", "警員", "警方", "消防", "意外", "車禍", "爆水管", "山泥傾瀉", "水浸", "停電"]):
        return "breaking"
    if any(k in text for k in ["港鐵", "輕鐵", "巴士", "隧道", "公路", "航班", "機場", "口岸", "過關", "交通", "塞車", "封路", "渡輪", "電車"]):
        return "traffic"
    if any(k in text for k in ["天文台", "暴雨", "黑雨", "紅雨", "黃雨", "風球", "颱風", "雷暴", "酷熱", "寒冷", "氣溫", "天氣"]):
        return "weather"
    if any(k in text for k in ["醫院", "急症室", "醫管局", "衞生署", "流感", "疫情", "診所", "醫療", "藥械"]):
        return "medical"
    return "civic"


def _geocode_news(title, desc):
    combined = f"{title} {desc}"
    low = combined.lower()
    for keys, label, lat, lng in NEWS_LANDMARK_ANCHORS:
        if any(k.lower() in low for k in keys):
            h = sum(ord(c) * (i + 1) for i, c in enumerate(title)) % 100
            return label, round(lat + ((h % 10) - 4.5) * 0.00005, 5), round(lng + (((h // 10) % 10) - 4.5) * 0.00006, 5), True
    for keys, alat, alng in GEO_ANCHORS:
        for k in keys:
            if k.lower() in low:
                h = sum(ord(c) * (i + 1) for i, c in enumerate(title)) % 100
                return keys[0], round(alat + ((h % 10) - 4.5) * 0.00005, 5), round(alng + (((h // 10) % 10) - 4.5) * 0.00006, 5), True
    return None, None, None, False


def fetch_live_news():
    feeds = [
        ("https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml", "RTHK 港台"),
        ("https://www.news.gov.hk/tc/common/html/topstories.rss.xml", "政府新聞網"),
    ]
    items = []
    seen = set()
    for url, source in feeds:
        raw = curl_bytes(url, 12)
        if not raw:
            continue
        try:
            root = ET.fromstring(raw.decode("utf-8", errors="ignore"))
            for node in list(root.iter("item"))[:20]:
                title = (node.findtext("title") or "").strip()
                if not title or title in seen:
                    continue
                seen.add(title)
                desc_raw = (node.findtext("description") or "").strip()
                # Strip basic HTML tags if any
                import re
                desc = re.sub(r"<[^>]+>", "", desc_raw).replace("&nbsp;", " ").strip()
                link = (node.findtext("link") or "").strip()
                pub = (node.findtext("pubDate") or "").strip()
                loc_zh, lat, lng, has_loc = _geocode_news(title, desc)
                cat = _classify_news(f"{title} {desc}")
                items.append({
                    "id": f"news-{len(items)+1}",
                    "source": source,
                    "cat": cat,
                    "title": title,
                    "desc": desc[:220],
                    "link": link,
                    "pubDate": pub,
                    "locationZh": loc_zh,
                    "hasLocation": has_loc,
                    "lat": lat,
                    "lng": lng,
                })
        except Exception:
            pass
    return items[:30]


def main():
    wsd = fetch_wsd()
    fuel = fetch_fuel_prices()
    outages = fetch_power_outages()
    cams = fetch_verified_hko_cams()
    live_news = fetch_live_news()

    payload = {
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "waterSuspensions": wsd,
        "powerOutages": outages,
        "fuelPrices": fuel,
        "weatherCams": cams,
        "liveNews": live_news,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    loc_cnt = sum(1 for n in live_news if n.get("hasLocation"))
    print(f"Saved hk-city-live.json: water={len(wsd)}, powerOutages={len(outages)}, fuelBrands={len((fuel or {}).get('byBrand', {}))}, cams={len(cams)}, liveNews={len(live_news)} (geocoded={loc_cnt})")


if __name__ == "__main__":
    main()
