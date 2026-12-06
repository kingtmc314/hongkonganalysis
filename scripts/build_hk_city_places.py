#!/usr/bin/env python3
"""
Build 6 official Hong Kong city place datasets for HK InfoMap Pro v3.6.0:
  1. public/data/hk-buildings.json            — All HK Buildings (sub-typed + LandReg OC / HAD OComm status)
  2. public/data/hk-commercial-buildings.json — All HK Commercial / Office Buildings (sub-typed + OC status)
  3. public/data/hk-malls.json                — All HK Shopping Malls (LandsD iGeoCom + HA, sub-typed)
  4. public/data/hk-restaurants.json          — Official FEHD Licensed Restaurants (geocoded via LandsD+OC+iGeoCom, sub-typed)
  5. public/data/hk-religious.json            — All HK Churches, Temples, Mosques & Religious Places (LandsD iGeoCom, sub-typed)
  6. public/data/hk-welfare.json              — All HK Social Welfare, Social Work & Community Facilities (LandsD iGeoCom, sub-typed)

All sources are 100% official Hong Kong Government Open Data:
  - LandsD iGeoCOM_POI.geojson (36,776 POIs)
  - LandsD Building CSDI (landsd_rcd_1637211194312_35158 — 68,182 named buildings)
  - Land Registry Index of Owners' Corporations (landreg_rcd_1668151937201_80478 — 10,837 OCs)
  - HAD Index of Owners' Committees (had_rcd_1665042670005_49262 — 776 OComms)
  - Housing Authority Shopping Centres JSON
  - FEHD Licensed Restaurants XML (LP_Restaurants_TC.XML + LP_Restaurants_EN.XML — 17,271 licences)
"""

import concurrent.futures
import hashlib
import json
import math
import re
import subprocess
import urllib.parse
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "data"
IGEO_ZIP = Path("/tmp/iGeoCom_GeoJSON.zip")
FEHD_TC_XML = Path("/tmp/LP_Restaurants_TC.XML")
FEHD_EN_XML = Path("/tmp/LP_Restaurants_EN.XML")

CSDI_OC_URL = "https://portal.csdi.gov.hk/server/rest/services/common/landreg_rcd_1668151937201_80478/MapServer/0/query"
CSDI_OCOMM_URL = "https://portal.csdi.gov.hk/server/rest/services/common/had_rcd_1665042670005_49262/MapServer/0/query"
CSDI_BLDG_URL = "https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/MapServer/0/query"
HA_MALLS_URL = "https://www.housingauthority.gov.hk/datagovhk/shopping-centres.json"
IGEOCOM_URL = "https://open.hkmapservice.gov.hk/OpenData/directDownload?productName=iGeoCom&sheetName=iGeoCom&productFormat=GEOJSON"
FEHD_TC_URL = "https://www.fehd.gov.hk/tc_chi/licensing/license/text/LP_Restaurants_TC.XML"
FEHD_EN_URL = "https://www.fehd.gov.hk/english/licensing/license/text/LP_Restaurants_EN.XML"

DISTRICT_CENTERS = {
    "cw": (22.282, 114.150),
    "wc": (22.277, 114.178),
    "ea": (22.280, 114.222),
    "so": (22.248, 114.165),
    "ytm": (22.311, 114.169),
    "ssp": (22.331, 114.159),
    "kc": (22.323, 114.191),
    "wts": (22.342, 114.196),
    "kt": (22.313, 114.226),
    "kwt": (22.357, 114.126),
    "tw": (22.371, 114.114),
    "tm": (22.391, 113.973),
    "yl": (22.444, 114.027),
    "no": (22.497, 114.138),
    "tp": (22.451, 114.169),
    "st": (22.382, 114.194),
    "sk": (22.315, 114.262),
    "is": (22.263, 113.960),
}

DIST_NAME_TO_ID = {
    "中西區": "cw", "central & western": "cw", "central and western": "cw", "central": "cw",
    "灣仔區": "wc", "灣仔": "wc", "wan chai": "wc", "wanchai": "wc",
    "東區": "ea", "eastern": "ea",
    "南區": "so", "southern": "so",
    "油尖旺區": "ytm", "油尖旺": "ytm", "yau tsim mong": "ytm", "yau tsim": "ytm", "mong kok": "ytm",
    "深水埗區": "ssp", "深水埗": "ssp", "sham shui po": "ssp",
    "九龍城區": "kc", "九龍城": "kc", "kowloon city": "kc",
    "黃大仙區": "wts", "黃大仙": "wts", "wong tai sin": "wts",
    "觀塘區": "kt", "觀塘": "kt", "kwun tong": "kt",
    "葵青區": "kwt", "葵青": "kwt", "kwai tsing": "kwt",
    "荃灣區": "tw", "荃灣": "tw", "tsuen wan": "tw",
    "屯門區": "tm", "屯門": "tm", "tuen mun": "tm",
    "元朗區": "yl", "元朗": "yl", "yuen long": "yl",
    "北區": "no", "north": "no",
    "大埔區": "tp", "大埔": "tp", "tai po": "tp",
    "沙田區": "st", "沙田": "st", "sha tin": "st", "shatin": "st",
    "西貢區": "sk", "西貢": "sk", "sai kung": "sk",
    "離島區": "is", "離島": "is", "islands": "is",
}

FEHD_DIST_TO_ID = {
    "11": "ea", "12": "wc", "15": "so", "17": "cw", "18": "cw",
    "51": "ytm", "52": "ytm", "53": "ssp", "61": "kc", "62": "wts", "63": "kt",
    "91": "is", "92": "tw", "93": "tm", "94": "yl", "95": "no", "96": "tp",
    "97": "st", "98": "sk", "99": "kwt",
}


def curl_json(url, timeout=25):
    raw = subprocess.check_output(
        ["curl", "-4", "-sSkL", "--fail", "--max-time", str(timeout), url],
        text=True,
    )
    return json.loads(raw)


def nearest_district(lat, lng):
    best_id = "cw"
    best_d = 1e9
    for did, (dlat, dlng) in DISTRICT_CENTERS.items():
        d = (lat - dlat) ** 2 + (lng - dlng) ** 2
        if d < best_d:
            best_d = d
            best_id = did
    return best_id


def parse_district(name, lat, lng):
    if name:
        s = str(name).strip().lower().replace(" district", "")
        if s in DIST_NAME_TO_ID:
            return DIST_NAME_TO_ID[s]
        for k, v in DIST_NAME_TO_ID.items():
            if k in s:
                return v
    return nearest_district(lat, lng)


def norm_name(s):
    if not s:
        return ""
    s = str(s).strip().lower()
    # Fullwidth digits/letters to ASCII
    out = []
    for ch in s:
        code = ord(ch)
        if 0xFF01 <= code <= 0xFF5E:
            out.append(chr(code - 0xFEE0))
        else:
            out.append(ch)
    s = "".join(out)
    s = s.replace("邨", "村").replace("臺", "台").replace("滙", "匯").replace("咀", "嘴")
    s = re.sub(r"[\s\-_.,()（）「」『』/\\&·•]+", "", s)
    return s


def strip_block_suffix(zh):
    if not zh:
        return ""
    s = re.sub(r"(第?[0-9０-９一二三四五六七八九十百]+[座幢期翼樓]|block\s*[a-z0-9]+|tower\s*[a-z0-9]+|[a-z]座)$", "", zh.strip(), flags=re.I)
    return s.strip()


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a)))


def is_valid_hk(lat, lng):
    return (
        isinstance(lat, (int, float))
        and isinstance(lng, (int, float))
        and 22.14 <= lat <= 22.57
        and 113.82 <= lng <= 114.44
    )


def fetch_csdi_paginated(base_url, where, out_fields, extra_params=None, page_size=2000, max_workers=6):
    qs_cnt = urllib.parse.urlencode({"where": where, "returnCountOnly": "true", "f": "json"})
    total = curl_json(f"{base_url}?{qs_cnt}").get("count", 0)
    print(f"  Fetching {total} records from {base_url.split('/common/')[1].split('/')[0]}...")
    offsets = list(range(0, total, page_size))

    def fetch_page(offset):
        params = {
            "where": where,
            "outFields": out_fields,
            "outSR": "4326",
            "resultOffset": str(offset),
            "resultRecordCount": str(page_size),
            "f": "json",
        }
        if extra_params:
            params.update(extra_params)
        url = f"{base_url}?{urllib.parse.urlencode(params)}"
        for attempt in range(3):
            try:
                return curl_json(url, timeout=30).get("features", [])
            except Exception as exc:
                if attempt == 2:
                    print(f"    WARN offset={offset} failed: {exc}")
                    return []
        return []

    rows = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as ex:
        for batch in ex.map(fetch_page, offsets):
            rows.extend(batch)
    return rows


def geom_centroid(geom):
    if not geom:
        return None
    if "x" in geom and "y" in geom:
        return (geom["y"], geom["x"])
    rings = geom.get("rings")
    if rings and rings[0]:
        pts = rings[0]
        lng = sum(p[0] for p in pts) / len(pts)
        lat = sum(p[1] for p in pts) / len(pts)
        return (lat, lng)
    return None


def ensure_local_files():
    if not IGEO_ZIP.exists():
        print("Downloading iGeoCom_GeoJSON.zip...")
        subprocess.check_call(["curl", "-4", "-sSkL", "--max-time", "90", "-o", str(IGEO_ZIP), IGEOCOM_URL])
    if not FEHD_TC_XML.exists():
        print("Downloading LP_Restaurants_TC.XML...")
        subprocess.check_call(["curl", "-4", "-sSL", "--max-time", "30", "-o", str(FEHD_TC_XML), FEHD_TC_URL])
    if not FEHD_EN_XML.exists():
        print("Downloading LP_Restaurants_EN.XML...")
        subprocess.check_call(["curl", "-4", "-sSL", "--max-time", "30", "-o", str(FEHD_EN_XML), FEHD_EN_URL])


# ---------------------------------------------------------------------------
# Classifiers
# ---------------------------------------------------------------------------

MEGA_MALL_KW = [
    "海港城", "時代廣場", "國際金融中心", "ifc", "太古廣場", "太古城中心", "圓方", "elements",
    "又一城", "新城市廣場", "朗豪坊", "apm", "k11", "崇光", "sogo", "東薈城", "citygate",
    "yoho", "形點", "v city", "屯門市廣場", "新都會廣場", "荃新天地", "如心廣場", "popcorn",
    "德福廣場", "淘大商場", "奧海城", "青衣城", "圍方", "the wai", "airside", "啟德零售館",
    "the southside", "置地廣場", "landmark", "利園", "希慎廣場", "荷里活廣場", "mikiki",
    "新世紀廣場", "moko", "大埔超級城", "上水廣場", "新港城中心", "mostown", "東港城",
    "將軍澳中心", "康城", "the lohas", "megabox", "黃埔天地", "海之戀", "op mall", "荃灣廣場",
]
MTR_MALL_KW = [
    "德福廣場", "青衣城", "圓方", "popcorn", "the lohas", "康城", "圍方", "the wai",
    "the southside", "杏花新城", "綠楊坊", "連理街", "蔚藍灣畔", "海趣坊", "新屯門商場",
    "恒福商場", "駿景廣場", "銀禧薈", "城中薈", "elements",
]
SPECIALTY_MALL_KW = [
    "電腦", "computer", "黃金", "高登", "先達", "信和", "兆萬", "潮流", "特區", "名店",
    "outlet", "奧特萊斯", "家居", "homesquare", "傢俬", "免稅", "免税", "廣場中心", "銀座",
    "百貨", "department", "ikea", "aeon", "永安", "一田", "donki", "citysuper",
]


def classify_mall(zh, en, is_ha=False):
    txt = f"{zh} {en}".lower()
    if any(k in txt for k in MEGA_MALL_KW):
        return "mega"
    if any(k in txt for k in MTR_MALL_KW):
        return "mtr"
    if is_ha or any(k in txt for k in ["邨", "苑", "房委會", "領展", "link", "街市", "屋邨", "shopping centre", "estate"]):
        return "estate"
    if any(k in txt for k in SPECIALTY_MALL_KW):
        return "specialty"
    return "community"


def classify_religious(typ, zh, en):
    txt = f"{zh} {en}".lower()
    if typ == "MOS" or "清真" in txt or "mosque" in txt or "islamic" in txt:
        return "mosque_other"
    if typ in ("SYN", "SMY", "RPS") or any(k in txt for k in ["猶太", "synagogue", "錫克", "sikh", "印度廟", "hindu", "神學院", "seminary", "巴哈伊"]):
        return "mosque_other"
    if typ == "TMP" or any(k in txt for k in ["廟", "宮", "壇", "道觀", "道堂", "道院", "天后", "車公", "黃大仙", "關帝", "文武", "北帝", "譚公", "洪聖", "祠", "宗祠", "觀音廟", "土地", "temple", "taoist"]):
        if any(k in txt for k in ["佛", "禪", "寺", "buddhist"]) and "道" not in txt:
            return "buddhist"
        return "taoist_temple"
    if typ == "MON":
        if any(k in txt for k in ["天主", "修女", "修會", "修道院", "catholic", "convent", "sisters", "monastery of our lady", "trappist"]):
            return "catholic"
        if any(k in txt for k in ["道觀", "道堂", "道院", "仙館", "taoist", "宮"]):
            return "taoist_temple"
        return "buddhist"
    # CHU: distinguish Catholic vs Protestant
    if any(k in txt for k in [
        "天主", "catholic", "主教座堂", "玫瑰堂", "聖母", "聖若瑟", "聖瑪加利大", "聖德肋撒",
        "聖方濟各", "聖伯多祿", "聖保祿", "聖猶達", "聖安德肋", "聖文德", "聖雲先", "聖十字架",
        "聖葉理諾", "聖老楞佐", "聖家", "聖若望", "聖神", "葛達二聖", "贖世主", "基督君王",
        "中華殉道", "耶穌復活", "露德", "法蒂瑪", "parish", "st. joseph", "st. teresa",
        "st. margaret", "st. jude", "st. francis", "st. vincent", "st. bonaventure", "our lady",
    ]) and not any(k in txt for k in ["聖公會", "anglican", "信義會", "浸信", "宣道", "循道", "中華基督教會"]):
        return "catholic"
    return "protestant"


def classify_welfare(cls, typ, zh, en):
    txt = f"{zh} {en}".lower()
    if typ == "FSC" or any(k in txt for k in ["綜合家庭", "ifsc", "社工", "家庭服務", "家福會", "輔導", "戒毒", "危機", "家暴", "庇護中心", "family service", "social service", "counselling"]):
        return "ifsc"
    if typ == "REH" or any(k in txt for k in ["復康", "展能", "庇護工場", "傷健", "聽障", "視障", "盲人", "聾人", "自閉", "精神健康", "rehabilitation", "disability", "sheltered workshop"]):
        return "rehab"
    if typ == "ELD" or any(k in txt for k in ["安老", "護老", "頤養", "長者", "耆康", "老人", "護養", "elderly", "nursing home", "care and attention", "aged"]):
        return "elderly"
    if typ == "SCU" or any(k in txt for k in ["青少年", "青年", "兒童", "童軍", "女童軍", "男童軍", "ywca", "ymca", "boys'", "girls'", "youth", "children", "playground association"]):
        return "youth_child"
    return "community_hall"


GRADE_A_KW = [
    "國際金融中心", "ifc", "環球貿易廣場", "icc", "中銀大廈", "匯豐總行", "長江集團中心",
    "交易廣場", "置地", "太古坊", "太古廣場", "港島東中心", "中環中心", "中環廣場",
    "時代廣場", "利園", "希慎廣場", "合和中心", "海港城", "朗豪坊", "airside", "k11 atelier",
    "landmark", "two ifc", "one ifc", "cheung kong", "exchange square", "pacific place",
    "one island east", "the center", "central plaza", "bank of china tower", "hsbc main",
    "jardine house", "citibank tower", "three garden road", "chater house", "alexandra house",
    "prince's building", "gloucester tower", "edinburgh tower", "york house", "the henderson",
    "ninety nine", "企業廣場", "宏利金融中心", "創紀之城", "millennium city", "九龍貿易中心",
    "kcc", "海濱匯", "the quayside", "朗壹廣場", "環球大廈", "怡和大廈", "遮打大廈", "太子大廈",
]
COMMERCIAL_KW = [
    "商業大廈", "商業中心", "商貿中心", "商貿大廈", "金融中心", "寫字樓", "辦公大樓",
    "貿易中心", "貿易廣場", "交易廣場", "中心大廈", "企業廣場", "企業中心", "環球貿易",
    "廣場大廈", "商場大廈", "銀行大廈", "銀行中心", "保險大廈", "大廈商業", "商業廣場",
    "commercial building", "commercial centre", "commercial center", "office tower",
    "trade centre", "trade center", "financial centre", "financial center", "exchange",
    "enterprise square", "business centre", "business center", "plaza tower", "bank building",
    "bank tower", "office building",
]
GOV_OFFICE_KW = [
    "政府合署", "政府大樓", "政府總部", "市政大廈", "政總", "海關總部", "入境事務大樓",
    "稅務大樓", "水務署", "立法會", "終審法院", "高等法院", "區域法院", "裁判法院",
    "government offices", "government building", "central government", "municipal services",
    "revenue tower", "immigration tower", "customs headquarters",
]
INDUSTRIAL_KW = [
    "工業大廈", "工業中心", "工業邨", "工貿中心", "工貿大廈", "工廠大廈", "貨倉大廈", "貨倉",
    "工業樓", "industrial building", "industrial centre", "industrial center", "factory building",
    "godown", "warehouse", "industrial estate",
]
PRH_KW = [
    "邨", "公屋", "廉租", "房協", "明華大廈", "祖堯邨", "勵德邨", "樂民新村", "真善美村",
    "健康村", "家維邨", "乙明邨", "祈德尊新邨", "滿樂大廈", "觀龍樓", "漁光村", "estate",
]
HOS_KW = [
    "苑", "居屋", "綠置居", "夾屋", "置安心", "悅庭軒", "浩景臺", "宏福花園", "疊翠軒",
    "欣圖軒", "景新臺", "茵怡花園", "旭輝臺", "青泰苑", "court",
]
SKIP_BLDG_KW = [
    "變電站", "配電站", "抽水站", "泵房", "垃圾站", "垃圾收集站", "公廁", "廁所", "警崗",
    "保安亭", "更亭", "涼亭", "涼棚", "雨亭", "避雨亭", "停車場大樓", "機房", "水箱",
    "substation", "pumping station", "refuse collection", "public toilet", "pavilion", "kiosk",
    "guard house", "transformer", "sewage", "reservoir", "footbridge", "subway", "lift tower",
    "escalator", "jetty", "pier", "shelter", "shed", "storeroom", "boiler",
]


def is_commercial_building(zh, en):
    txt = f"{zh} {en}".lower()
    if any(k in txt for k in SKIP_BLDG_KW):
        return False
    if any(k in txt for k in GRADE_A_KW):
        return True
    if any(k in txt for k in GOV_OFFICE_KW):
        return True
    if any(k in txt for k in COMMERCIAL_KW):
        return True
    # Also catch named towers/centres that are clearly commercial offices (not residential)
    if (zh.endswith("商業樓") or zh.endswith("辦公樓") or zh.endswith("商廈") or zh.endswith("貿易大廈") or zh.endswith("金融大廈")):
        return True
    if ("中心" in zh or "大廈" in zh or "廣場" in zh) and any(k in txt for k in ["銀行", "金融", "證券", "保險", "電訊", "航運", "地產", "集團", "控股", "實業", "企業", "貿易", "商務", "商會", "協會", "大律師", "會計", "數碼港", "科學園", "cyberport", "science park"]):
        if not any(k in txt for k in ["邨", "苑", "花園", "豪庭", "豪園", "居", "閣"]):
            return True
    return False


def classify_commercial(zh, en, storeys=None):
    txt = f"{zh} {en}".lower()
    if any(k in txt for k in GOV_OFFICE_KW):
        return "gov_office"
    if any(k in txt for k in GRADE_A_KW) or (storeys and storeys >= 35 and any(k in txt for k in ["中心", "廣場", "tower", "plaza", "centre", "center"])):
        return "grade_a"
    if any(k in txt for k in ["工貿", "商貿", "工業", "科技", "數碼港", "科學園", "cyberport", "science park", "industrial", "trade"]):
        return "commercial_trade"
    if any(k in txt for k in ["商住", "綜合", "composite", "residential"]):
        return "mixed"
    return "office"


def classify_building(zh, en, storeys=None):
    txt = f"{zh} {en}".lower()
    if any(k in txt for k in INDUSTRIAL_KW):
        return "industrial"
    # Public Rental Housing (exclude private estates ending with 新村/村 that are villages)
    if "邨" in zh or any(k in txt for k in ["房委會", "公屋", "真善美村", "樂民新村", "健康村", "漁光村", "觀龍樓", "明華大廈"]):
        return "prh"
    if "苑" in zh and not any(k in txt for k in ["別墅", "villa", "洋房"]):
        return "hos"
    if any(k in txt for k in ["綠置居", "居屋", "夾屋", "悅庭軒", "浩景臺", "宏福花園", "疊翠軒", "茵怡花園"]):
        return "hos"
    if any(k in txt for k in ["村屋", "村第", "別墅", "洋房", "山莊", "新村", "圍村", "villa", "house no", "bungalow"]) or (storeys is not None and storeys <= 3 and ("村" in zh or "圍" in zh or "里" in zh)):
        return "village"
    if any(k in txt for k in ["花園", "豪庭", "豪園", "名城", "半島", "海岸", "海灣", "海景", "天宇", "匯璽", "日出康城", "美孚新邨", "太古城", "杏花邨", "黃埔花園", "麗港城", "海怡半島", "沙田第一城", "嘉湖山莊", "愉景灣", "映灣園", "柏慧豪廷", "將軍澳中心", "維景灣畔", "都會駅", "新都城", "寶盈花園", "康怡花園", "城市花園", "和富中心", "海逸豪園", "翔龍灣", "泓景臺", "昇悅居", "宇晴軒", "碧海藍天", "曼克頓山", "凱旋門", "天璽", "君臨天下", "擎天半島", "漾日居", "奧運", "柏景灣", "帝柏海灣", "維港灣", "浪澄灣", "一號銀海", "瓏門", "御半山", "yoho", "大都會", "第1座", "第2座", "第3座", "1座", "2座", "3座", "座", "garden", "estates", "residence", "park", "heights", "bay", "island"]):
        return "private_estate"
    return "private_single"


def classify_restaurant(zh, en, ltype):
    txt = f"{zh} {en}".lower()
    if any(k in txt for k in ["咖啡", "coffee", "cafe", "café", "starbucks", "星巴克", "pacific coffee", "太平洋咖啡", "烘焙", "麵包", "餅店", "bakery", "cake", "甜品", "雪糕", "gelato", "dessert", "patisserie", "西餐", "扒房", "steak", "pizza", "意粉", "pasta", "bistro", "grill", "burger", "漢堡", "shake shack", "five guys", "outback", "ruby tuesday", "italian", "french", "西餅"]):
        return "western_cafe"
    if any(k in txt for k in ["壽司", "sushi", "拉麵", "ramen", "刺身", "日本", "日式", "居酒屋", "燒肉", "yakiniku", "牛角", "壽喜燒", "吉野家", "sukiya", "元氣", "爭鮮", "壽司郎", "sushiro", "韓", "korean", "泰", "thai", "越", "viet", "pho", "咖喱", "curry", "印度", "indian", "新加坡", "馬來", "叻沙", "laksa", "東南亞", "海南雞", "台灣", "台式", "魯肉", "牛肉麵", "udon", "烏冬", "天丼", "丼", "串燒"]):
        return "asian"
    if any(k in txt for k in ["麥當勞", "mcdonald", "肯德基", "kfc", "大家樂", "大快活", "美心mx", "maxim's mx", "吉野家", "jollibee", "快樂蜂", "薩莉亞", "saizeriya", "subway", "mos burger", "譚仔", "三哥", "一粥麵", "米線", "快餐", "fast food", "food court", "美食廣場", "食代館"]):
        return "fast_food"
    if any(k in txt for k in ["茶餐廳", "冰室", "冰廳", "茶記", "粥麵", "粉麵", "雲吞麵", "車仔麵", "燒味", "燒臘", "飯堂", "大排檔", "茶居", "冰室", "太興", "敏華", "翠華", "金記", "華嫂", "牛奶公司", "紅茶", "銀龍", "百份百", "意樂", "牛奶冰室", "noodle", "congee"]):
        return "cha_chaan_teng"
    if any(k in txt for k in ["酒吧", "bar", "pub", "lounge", "酒館", "啤酒", "taproom", "izakaya", "小食", "串燒", "糖水", "茶飲", "手搖", "奶茶", "喜茶", "霸王茶姬", "天仁", "貢茶", "珍煮丹", "一芳", "涼茶", "果汁", "juice", "smoothie", "snack"]) or ltype == "RR":
        return "snack_bar"
    if any(k in txt for k in ["酒樓", "酒家", "海鮮", "茶樓", "點心", "火鍋", "打邊爐", "hotpot", "川菜", "湘菜", "上海", "京川滬", "潮州", "客家", "粵菜", "順德", "私房菜", "烤魚", "酸菜魚", "小籠包", "鼎泰豐", "稻香", "美心皇宮", "翠園", "利苑", "陶源", "海港", "譽宴", "明星", "龍皇", "名苑", "海底撈", "牛大人", "一品雞煲", "中菜", "餐廳", "飯店", "食府", "軒", "閣", "樓"]):
        return "chinese"
    return "chinese" if ltype == "RL" else "snack_bar"


def main():
    ensure_local_files()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load iGeoCOM_POI.geojson
    print("Loading iGeoCOM_POI.geojson...")
    with zipfile.ZipFile(IGEO_ZIP) as zf:
        igeo = json.loads(zf.read("iGeoCOM_POI.geojson").decode("utf-8"))["features"]
    print(f"  Loaded {len(igeo)} iGeoCom POIs.")

    # Spatial lookup dictionary for geocoding FEHD restaurants: norm_name -> [(lat, lng, districtId)]
    geo_lookup = defaultdict(list)

    def add_lookup(name, lat, lng, did):
        k = norm_name(name)
        if len(k) >= 2:
            if len(geo_lookup[k]) < 3:
                geo_lookup[k].append((lat, lng, did))

    for f in igeo:
        p = f["properties"]
        c = f["geometry"]["coordinates"]
        lng, lat = c[0], c[1]
        if not is_valid_hk(lat, lng):
            continue
        did = parse_district(p.get("C_DISTRICT") or p.get("E_DISTRICT"), lat, lng)
        add_lookup(p.get("CHINESENAME"), lat, lng, did)
        add_lookup(p.get("ENGLISHNAME"), lat, lng, did)
        add_lookup(p.get("C_SITENAME"), lat, lng, did)

    # 2. Build Malls (iGeoCom CMF/MAL + HA shopping-centres.json)
    print("Building hk-malls.json...")
    malls = []
    seen_malls = set()
    for f in igeo:
        p = f["properties"]
        if p.get("CLASS") == "CMF" and p.get("TYPE") == "MAL":
            lng, lat = f["geometry"]["coordinates"][:2]
            if not is_valid_hk(lat, lng):
                continue
            zh = (p.get("CHINESENAME") or p.get("ENGLISHNAME") or "").strip()
            en = (p.get("ENGLISHNAME") or zh).strip()
            if not zh:
                continue
            key = (norm_name(zh), round(lat, 3), round(lng, 3))
            if key in seen_malls:
                continue
            seen_malls.add(key)
            did = parse_district(p.get("C_DISTRICT") or p.get("E_DISTRICT"), lat, lng)
            malls.append({
                "id": f"mal_{p.get('GEONAMEID') or len(malls)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": classify_mall(zh, en, is_ha=False),
                "addr": (p.get("C_ADDRESS") or p.get("E_ADDRESS") or "").strip(),
                "tel": (p.get("TEL_NO") or "").strip(),
                "url": (p.get("WEB_SITE") or "").strip(),
            })

    try:
        ha_malls = curl_json(HA_MALLS_URL, timeout=15)
        for hm in ha_malls:
            lat = hm.get("Estate Map Latitude")
            lng = hm.get("Estate Map Longitude")
            if not is_valid_hk(lat, lng):
                continue
            zh = (hm.get("Estate Name", {}).get("zh-Hant") or "").strip()
            en = (hm.get("Estate Name", {}).get("en") or zh).strip()
            if not zh:
                continue
            key = (norm_name(zh), round(lat, 3), round(lng, 3))
            if key in seen_malls:
                continue
            seen_malls.add(key)
            did = parse_district(hm.get("District Name", {}).get("zh-Hant"), lat, lng)
            malls.append({
                "id": f"mal_ha_{len(malls)}",
                "zh": zh,
                "en": en,
                "lat": round(float(lat), 5),
                "lng": round(float(lng), 5),
                "d": did,
                "cat": classify_mall(zh, en, is_ha=True),
                "addr": "",
                "tel": "",
                "url": "",
            })
            add_lookup(zh, float(lat), float(lng), did)
            add_lookup(en, float(lat), float(lng), did)
    except Exception as exc:
        print(f"  WARN HA malls skipped: {exc}")

    # 3. Build Religious Places (iGeoCom REM/*)
    print("Building hk-religious.json...")
    religious = []
    seen_rel = set()
    for f in igeo:
        p = f["properties"]
        if p.get("CLASS") == "REM":
            lng, lat = f["geometry"]["coordinates"][:2]
            if not is_valid_hk(lat, lng):
                continue
            zh = (p.get("CHINESENAME") or p.get("ENGLISHNAME") or "").strip()
            en = (p.get("ENGLISHNAME") or zh).strip()
            if not zh:
                continue
            key = (norm_name(zh), round(lat, 4), round(lng, 4))
            if key in seen_rel:
                continue
            seen_rel.add(key)
            did = parse_district(p.get("C_DISTRICT") or p.get("E_DISTRICT"), lat, lng)
            religious.append({
                "id": f"rel_{p.get('GEONAMEID') or len(religious)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": classify_religious(p.get("TYPE"), zh, en),
                "addr": (p.get("C_ADDRESS") or p.get("E_ADDRESS") or "").strip(),
                "tel": (p.get("TEL_NO") or "").strip(),
                "url": (p.get("WEB_SITE") or "").strip(),
            })

    # 4. Build Social Welfare Facilities (iGeoCom COM/FSC, COM/CMC, HNC/ELD, HNC/REH, MUF/CSC, CUF/SCU, CUF/CHL)
    print("Building hk-welfare.json...")
    welfare = []
    seen_wel = set()
    WELFARE_PAIRS = {
        ("COM", "FSC"), ("COM", "CMC"), ("HNC", "ELD"), ("HNC", "REH"),
        ("MUF", "CSC"), ("CUF", "SCU"), ("CUF", "CHL"),
    }
    for f in igeo:
        p = f["properties"]
        if (p.get("CLASS"), p.get("TYPE")) in WELFARE_PAIRS:
            lng, lat = f["geometry"]["coordinates"][:2]
            if not is_valid_hk(lat, lng):
                continue
            zh = (p.get("CHINESENAME") or p.get("ENGLISHNAME") or "").strip()
            en = (p.get("ENGLISHNAME") or zh).strip()
            if not zh:
                continue
            key = (norm_name(zh), round(lat, 4), round(lng, 4))
            if key in seen_wel:
                continue
            seen_wel.add(key)
            did = parse_district(p.get("C_DISTRICT") or p.get("E_DISTRICT"), lat, lng)
            welfare.append({
                "id": f"wel_{p.get('GEONAMEID') or len(welfare)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": classify_welfare(p.get("CLASS"), p.get("TYPE"), zh, en),
                "addr": (p.get("C_ADDRESS") or p.get("E_ADDRESS") or "").strip(),
                "tel": (p.get("TEL_NO") or "").strip(),
                "url": (p.get("WEB_SITE") or "").strip(),
            })

    # 5. Fetch Official Land Registry OC Index (10,837) & HAD OComm Index (776)
    print("Fetching Land Registry OC Index & HAD OComm Index...")
    oc_rows = fetch_csdi_paginated(
        CSDI_OC_URL,
        "1=1",
        "OBJECTID,CORPORATION_NUM,THE_INCORPORATED_OWNERS_OF_IN_CHN,THE_INCORPORATED_OWNERS_OF_IN_ENG,ADDRES_OF_THE_BUILDING_IN_CHN,ADDRES_OF_THE_BUILDING_IN_ENG",
        page_size=2000,
    )
    ocomm_rows = fetch_csdi_paginated(
        CSDI_OCOMM_URL,
        "1=1",
        "OBJECTID,NAME_OF_OCOMM_IN_CHN,NAME_OF_OCOMM_IN_ENG,ADDR_OF_BUILDING_IN_CHN,ADDR_OF_BUILDING_IN_ENG",
        page_size=2000,
    )

    oc_by_name = {}
    oc_grid = defaultdict(list)
    oc_items = []
    for r in oc_rows:
        pt = geom_centroid(r.get("geometry"))
        if not pt or not is_valid_hk(pt[0], pt[1]):
            continue
        lat, lng = pt
        a = r.get("attributes") or {}
        zh = (a.get("THE_INCORPORATED_OWNERS_OF_IN_CHN") or a.get("THE_INCORPORATED_OWNERS_OF_IN_ENG") or "").strip()
        en = (a.get("THE_INCORPORATED_OWNERS_OF_IN_ENG") or zh).strip()
        addr = (a.get("ADDRES_OF_THE_BUILDING_IN_CHN") or a.get("ADDRES_OF_THE_BUILDING_IN_ENG") or "").strip()
        oc_no = (a.get("CORPORATION_NUM") or "").strip()
        if not zh:
            continue
        rec = {"zh": zh, "en": en, "addr": addr, "ocNo": oc_no, "lat": lat, "lng": lng, "oc": 1}
        oc_items.append(rec)
        did = parse_district(addr, lat, lng)
        add_lookup(zh, lat, lng, did)
        add_lookup(en, lat, lng, did)
        nzh = norm_name(zh)
        if nzh:
            oc_by_name[nzh] = rec
            base_zh = norm_name(strip_block_suffix(zh))
            if base_zh and base_zh not in oc_by_name:
                oc_by_name[base_zh] = rec
        gx, gy = int(lat * 2000), int(lng * 2000)  # ~55m grid cell
        oc_grid[(gx, gy)].append(rec)

    ocomm_by_name = {}
    ocomm_grid = defaultdict(list)
    ocomm_items = []
    for r in ocomm_rows:
        pt = geom_centroid(r.get("geometry"))
        if not pt or not is_valid_hk(pt[0], pt[1]):
            continue
        lat, lng = pt
        a = r.get("attributes") or {}
        zh = (a.get("NAME_OF_OCOMM_IN_CHN") or a.get("NAME_OF_OCOMM_IN_ENG") or "").strip()
        en = (a.get("NAME_OF_OCOMM_IN_ENG") or zh).strip()
        addr = (a.get("ADDR_OF_BUILDING_IN_CHN") or a.get("ADDR_OF_BUILDING_IN_ENG") or "").strip()
        if not zh:
            continue
        # Clean trailing 業主委員會 for building name lookup
        clean_zh = re.sub(r"(業主委員會|屋苑業主委員會)$", "", zh).strip() or zh
        rec = {"zh": clean_zh, "en": en, "addr": addr, "ocNo": "", "ocZh": zh, "lat": lat, "lng": lng, "oc": 2}
        ocomm_items.append(rec)
        did = parse_district(addr, lat, lng)
        add_lookup(clean_zh, lat, lng, did)
        nzh = norm_name(clean_zh)
        if nzh:
            ocomm_by_name[nzh] = rec
        gx, gy = int(lat * 2000), int(lng * 2000)
        ocomm_grid[(gx, gy)].append(rec)

    def match_oc(zh, lat, lng):
        nzh = norm_name(zh)
        base = norm_name(strip_block_suffix(zh))
        if nzh in oc_by_name:
            return oc_by_name[nzh]
        if base in oc_by_name:
            return oc_by_name[base]
        gx, gy = int(lat * 2000), int(lng * 2000)
        best = None
        best_d = 42.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cand in oc_grid.get((gx + dx, gy + dy), ()):
                    d = haversine_m(lat, lng, cand["lat"], cand["lng"])
                    if d < best_d:
                        best_d = d
                        best = cand
        if best:
            return best
        if nzh in ocomm_by_name:
            return ocomm_by_name[nzh]
        if base in ocomm_by_name:
            return ocomm_by_name[base]
        best_d = 42.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cand in ocomm_grid.get((gx + dx, gy + dy), ()):
                    d = haversine_m(lat, lng, cand["lat"], cand["lng"])
                    if d < best_d:
                        best_d = d
                        best = cand
        return best

    # 6. Fetch LandsD Named Buildings (68,182 named buildings -> Buildings + Commercial Buildings)
    print("Fetching LandsD Named Buildings...")
    bldg_rows = fetch_csdi_paginated(
        CSDI_BLDG_URL,
        "BuildingNameTC IS NOT NULL OR BuildingNameEN IS NOT NULL",
        "OBJECTID,BuildingNameTC,BuildingNameEN,BuildingBlockType,Storeys,TopHeight",
        extra_params={"returnGeometry": "true", "maxAllowableOffset": "0.001"},
        page_size=2000,
        max_workers=8,
    )
    print(f"  Fetched {len(bldg_rows)} LandsD named building records.")

    buildings = []
    commercial = []
    seen_bldg = set()
    seen_comm = set()

    # First seed all LandReg OC buildings so every registered OC building is guaranteed present with address & OC number
    for oc in oc_items:
        lat, lng = oc["lat"], oc["lng"]
        zh, en = oc["zh"], oc["en"]
        did = parse_district(oc["addr"], lat, lng)
        if is_commercial_building(zh, en):
            k = (norm_name(zh), round(lat, 3), round(lng, 3))
            if k not in seen_comm:
                seen_comm.add(k)
                commercial.append({
                    "id": f"com_oc_{len(commercial)}",
                    "zh": zh,
                    "en": en,
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "d": did,
                    "cat": classify_commercial(zh, en),
                    "oc": 1,
                    "ocNo": oc["ocNo"],
                    "addr": oc["addr"],
                })
        else:
            k = (norm_name(zh), round(lat, 3), round(lng, 3))
            if k not in seen_bldg:
                seen_bldg.add(k)
                buildings.append({
                    "id": f"bld_oc_{len(buildings)}",
                    "zh": zh,
                    "en": en,
                    "lat": round(lat, 5),
                    "lng": round(lng, 5),
                    "d": did,
                    "cat": classify_building(zh, en),
                    "oc": 1,
                    "ocNo": oc["ocNo"],
                    "addr": oc["addr"],
                })

    # Seed HAD OComm buildings (not already in OC)
    for ocm in ocomm_items:
        lat, lng = ocm["lat"], ocm["lng"]
        zh, en = ocm["zh"], ocm["en"]
        did = parse_district(ocm["addr"], lat, lng)
        k = (norm_name(zh), round(lat, 3), round(lng, 3))
        if k not in seen_bldg and not is_commercial_building(zh, en):
            seen_bldg.add(k)
            buildings.append({
                "id": f"bld_ocm_{len(buildings)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": classify_building(zh, en),
                "oc": 2,
                "ocNo": "",
                "addr": ocm["addr"],
            })

    # Process LandsD named buildings: collapse tiny numbered house estates (>8 blocks with same prefix) cleanly
    # while keeping ALL distinct towers, estates, PRH blocks, HOS blocks, commercial towers, and industrial buildings
    estate_block_counts = Counter()
    for r in bldg_rows:
        a = r.get("attributes") or {}
        zh = (a.get("BuildingNameTC") or a.get("BuildingNameEN") or "").strip()
        if not zh:
            continue
        base = strip_block_suffix(zh)
        if base and base != zh:
            estate_block_counts[norm_name(base)] += 1

    # Keep all LandsD buildings in geo_lookup for FEHD geocoding, and add non-duplicate buildings to output
    for r in bldg_rows:
        pt = geom_centroid(r.get("geometry"))
        if not pt or not is_valid_hk(pt[0], pt[1]):
            continue
        lat, lng = pt
        a = r.get("attributes") or {}
        zh = (a.get("BuildingNameTC") or a.get("BuildingNameEN") or "").strip()
        en = (a.get("BuildingNameEN") or zh).strip()
        if not zh:
            continue
        txt = f"{zh} {en}".lower()
        if any(k in txt for k in SKIP_BLDG_KW):
            continue
        did = nearest_district(lat, lng)
        add_lookup(zh, lat, lng, did)
        add_lookup(en, lat, lng, did)
        base_zh = strip_block_suffix(zh)
        if base_zh and base_zh != zh:
            add_lookup(base_zh, lat, lng, did)

        storeys = a.get("Storeys")
        if storeys is not None:
            try:
                storeys = int(storeys)
            except Exception:
                storeys = None

        # Skip pure schools/hospitals/churches/police/fire already in dedicated layers
        if any(k in txt for k in ["中學", "小學", "幼稚園", "大學", "醫院", "警署", "消防局", "教堂", "聖堂", "教會", "廟", "secondary school", "primary school", "kindergarten", "hospital", "police station", "fire station", "church"]):
            continue

        oc_hit = match_oc(zh, lat, lng)
        oc_flag = oc_hit["oc"] if oc_hit else 0
        oc_no = oc_hit["ocNo"] if oc_hit else ""
        addr = oc_hit["addr"] if oc_hit and oc_hit.get("addr") else ""

        if is_commercial_building(zh, en):
            k = (norm_name(zh), round(lat, 3), round(lng, 3))
            if k in seen_comm:
                continue
            seen_comm.add(k)
            rec = {
                "id": f"com_{a.get('OBJECTID') or len(commercial)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": classify_commercial(zh, en, storeys),
                "oc": oc_flag,
            }
            if oc_no:
                rec["ocNo"] = oc_no
            if storeys:
                rec["st"] = storeys
            if addr:
                rec["addr"] = addr
            commercial.append(rec)
            continue

        # Collapse massive low-rise villa estates (e.g. Palm Springs 500 houses -> keep max 4 representative entries)
        cat = classify_building(zh, en, storeys)
        if cat == "village" and base_zh and estate_block_counts[norm_name(base_zh)] > 8:
            k_base = ("vil_" + norm_name(base_zh), round(lat, 2), round(lng, 2))
            if k_base in seen_bldg:
                continue
            seen_bldg.add(k_base)
            zh_use = base_zh
            en_use = strip_block_suffix(en) or en
        else:
            zh_use, en_use = zh, en

        k = (norm_name(zh_use), round(lat, 3), round(lng, 3))
        if k in seen_bldg:
            continue
        seen_bldg.add(k)
        rec = {
            "id": f"bld_{a.get('OBJECTID') or len(buildings)}",
            "zh": zh_use,
            "en": en_use,
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "d": did,
            "cat": cat,
            "oc": oc_flag,
        }
        if oc_no:
            rec["ocNo"] = oc_no
        if storeys:
            rec["st"] = storeys
        if addr:
            rec["addr"] = addr
        buildings.append(rec)

    # Also add Government Office buildings from iGeoCom GOV/GOF into commercial buildings
    for f in igeo:
        p = f["properties"]
        if p.get("CLASS") == "GOV" and p.get("TYPE") in ("GOF", "GOD", "DOF"):
            lng, lat = f["geometry"]["coordinates"][:2]
            if not is_valid_hk(lat, lng):
                continue
            zh = (p.get("CHINESENAME") or p.get("ENGLISHNAME") or "").strip()
            en = (p.get("ENGLISHNAME") or zh).strip()
            if not zh:
                continue
            k = (norm_name(zh), round(lat, 3), round(lng, 3))
            if k in seen_comm:
                continue
            seen_comm.add(k)
            did = parse_district(p.get("C_DISTRICT") or p.get("E_DISTRICT"), lat, lng)
            commercial.append({
                "id": f"com_gov_{p.get('GEONAMEID') or len(commercial)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": "gov_office",
                "oc": 0,
                "addr": (p.get("C_ADDRESS") or p.get("E_ADDRESS") or "").strip(),
            })

    # 7. Geocode Official FEHD Licensed Restaurants (17,271 licences!) against geo_lookup
    print(f"Geocoding FEHD Licensed Restaurants against {len(geo_lookup)} known HK places/buildings...")
    en_by_lic = {}
    try:
        en_root = ET.parse(FEHD_EN_XML).getroot()
        for lp in en_root.findall(".//LP"):
            lic = (lp.findtext("LICNO") or "").strip()
            if lic:
                en_by_lic[lic] = {
                    "en": (lp.findtext("SS") or "").strip(),
                    "adr_en": (lp.findtext("ADR") or "").strip(),
                }
    except Exception as exc:
        print(f"  WARN FEHD EN parse: {exc}")

    # Build fast suffix/place matcher from geo_lookup keys of length 3..14 (Chinese building/mall/estate names)
    # Extract candidate Chinese building/mall/estate tokens from restaurant addresses
    BLDG_TOKEN_RE = re.compile(
        r"([\u4e00-\u9fffA-Za-z0-9]{2,12}(?:商場|廣場|中心|大廈|大樓|大飯店|酒店|邨|苑|花園|豪庭|豪園|城|坊|薈|天地|匯|閣|臺|台|居|軒|樓|座|市場|街市|會堂|俱樂部|會所|碼頭|車站|站))"
    )
    STREET_NUM_RE = re.compile(r"([\u4e00-\u9fff]{2,8}(?:道|街|路|里|巷|徑|坊|圍))")

    # Also build street-level centroid fallback from OC + iGeoCom addresses
    street_coords = defaultdict(list)
    for rec in oc_items:
        did = parse_district(rec["addr"], rec["lat"], rec["lng"])
        for m in STREET_NUM_RE.findall(rec["addr"]):
            if len(street_coords[(did, m)]) < 10:
                street_coords[(did, m)].append((rec["lat"], rec["lng"]))
    for f in igeo:
        p = f["properties"]
        c = f["geometry"]["coordinates"]
        if not is_valid_hk(c[1], c[0]):
            continue
        addr = p.get("C_ADDRESS") or ""
        did = parse_district(p.get("C_DISTRICT"), c[1], c[0])
        for m in STREET_NUM_RE.findall(addr):
            if len(street_coords[(did, m)]) < 10:
                street_coords[(did, m)].append((c[1], c[0]))

    street_centroid = {}
    for k, pts in street_coords.items():
        street_centroid[k] = (
            sum(p[0] for p in pts) / len(pts),
            sum(p[1] for p in pts) / len(pts),
        )

    tc_root = ET.parse(FEHD_TC_XML).getroot()
    restaurants = []
    seen_rest = set()
    matched_bldg = 0
    matched_street = 0

    for lp in tc_root.findall(".//LP"):
        lic = (lp.findtext("LICNO") or "").strip()
        ltype = (lp.findtext("TYPE") or "RL").strip()
        zh = (lp.findtext("SS") or "").strip()
        adr = (lp.findtext("ADR") or "").strip()
        dist_code = (lp.findtext("DIST") or "").strip()
        exp = (lp.findtext("EXPDATE") or "").strip()
        if not zh or not adr:
            continue
        en_meta = en_by_lic.get(lic, {})
        en = en_meta.get("en") or zh
        did = FEHD_DIST_TO_ID.get(dist_code, "")

        # 1) Try matching building/mall/estate tokens in address against geo_lookup (preferring same district)
        found = None
        tokens = BLDG_TOKEN_RE.findall(adr)
        for tok in tokens:
            ntok = norm_name(tok)
            cands = geo_lookup.get(ntok)
            if not cands:
                # Try shorter tail (e.g. remove leading district like 九龍旺角朗豪坊 -> 朗豪坊)
                for cut in range(1, min(6, len(ntok) - 2)):
                    sub = ntok[cut:]
                    if sub in geo_lookup:
                        cands = geo_lookup[sub]
                        break
            if cands:
                same_d = [c for c in cands if not did or c[2] == did]
                found = same_d[0] if same_d else cands[0]
                matched_bldg += 1
                break

        # 2) Fallback: street centroid within the same district
        if not found and did:
            for st_name in STREET_NUM_RE.findall(adr):
                sc = street_centroid.get((did, st_name))
                if sc:
                    found = (sc[0], sc[1], did)
                    matched_street += 1
                    break

        if not found:
            continue

        lat, lng, fdid = found
        # Deterministic micro-jitter (<= 14m) by licence number so restaurants in the same mall don't stack on 1 pixel
        h = int(hashlib.md5(lic.encode("utf-8")).hexdigest()[:8], 16)
        ang = (h % 360) * math.pi / 180.0
        rad = ((h >> 9) % 14) * 0.000009
        jlat = round(lat + math.sin(ang) * rad, 5)
        jlng = round(lng + math.cos(ang) * rad, 5)

        dedup_k = (norm_name(zh), round(jlat, 4), round(jlng, 4))
        if dedup_k in seen_rest:
            continue
        seen_rest.add(dedup_k)

        restaurants.append({
            "id": f"res_{lic}",
            "zh": zh,
            "en": en,
            "lat": jlat,
            "lng": jlng,
            "d": did or fdid,
            "cat": classify_restaurant(zh, en, ltype),
            "lt": ltype,
            "lic": lic,
            "exp": exp,
            "addr": adr,
        })

    # Also add iGeoCom MUF/CFS (93 Cooked Food Markets / Stalls)
    for f in igeo:
        p = f["properties"]
        if p.get("CLASS") == "MUF" and p.get("TYPE") == "CFS":
            lng, lat = f["geometry"]["coordinates"][:2]
            if not is_valid_hk(lat, lng):
                continue
            zh = (p.get("CHINESENAME") or p.get("ENGLISHNAME") or "").strip()
            en = (p.get("ENGLISHNAME") or zh).strip()
            if not zh:
                continue
            did = parse_district(p.get("C_DISTRICT"), lat, lng)
            restaurants.append({
                "id": f"res_cfs_{p.get('GEONAMEID') or len(restaurants)}",
                "zh": zh,
                "en": en,
                "lat": round(lat, 5),
                "lng": round(lng, 5),
                "d": did,
                "cat": "cha_chaan_teng",
                "lt": "CFS",
                "addr": (p.get("C_ADDRESS") or p.get("E_ADDRESS") or "").strip(),
            })

    # Write all 6 compact JSON files
    outputs = [
        ("hk-buildings.json", buildings),
        ("hk-commercial-buildings.json", commercial),
        ("hk-malls.json", malls),
        ("hk-restaurants.json", restaurants),
        ("hk-religious.json", religious),
        ("hk-welfare.json", welfare),
    ]
    print("\n=== SUMMARY ===")
    for fname, items in outputs:
        path = OUT_DIR / fname
        path.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        sz_kb = path.stat().st_size / 1024.0
        cats = Counter(x.get("cat") for x in items)
        extra = ""
        if fname in ("hk-buildings.json", "hk-commercial-buildings.json"):
            ocs = Counter(x.get("oc", 0) for x in items)
            extra = f" | OC={dict(ocs)}"
        print(f"  {fname:30s}: {len(items):6d} items ({sz_kb:7.1f} KB) | cats={dict(cats)}{extra}")
    print(f"  FEHD geocoded: building_match={matched_bldg}, street_match={matched_street}")


if __name__ == "__main__":
    main()
