#!/usr/bin/env python3
"""
Build & live-refresh all Hong Kong Athletics Sports Grounds from official LCSD Open Data:
1. Official LCSD facility-sg.json (25 grounds: coordinates, track length/lanes, maintenance days, facilities)
2. Official LCSD PhoneAddress.do (TC & EN: official addresses, exact daily opening hours, phones, detail URLs)
3. Official LCSD Details.do district pages (live temporary closure / redevelopment notices, e.g. Kowloon Bay SG, Yuen Long Stadium)
4. Kai Tak Youth Sports Ground (official Kai Tak Sports Park 9-lane 400m track)

Updates `sports_grounds` in public/data/hk-fitness-running.json in place.
"""
import html as html_lib
import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-fitness-running.json"

LCSD_SG_JSON = "https://www.lcsd.gov.hk/datagovhk/facility/facility-sg.json"
LCSD_PA_TC = "https://www.lcsd.gov.hk/clpss/tc/webApp/PhoneAddress.do?cat=SG&dist=ALL&keyword=&pageNo=1&sortField=&sortOrder="
LCSD_PA_EN = "https://www.lcsd.gov.hk/clpss/en/webApp/PhoneAddress.do?cat=SG&dist=ALL&keyword=&pageNo=1&sortField=&sortOrder="

DIST_MAP = {
    "中西區": "cw", "灣仔區": "wc", "東區": "ea", "南區": "so",
    "油尖旺區": "ytm", "深水埗區": "ssp", "九龍城區": "kc", "黃大仙區": "wts", "觀塘區": "kt",
    "葵青區": "kwt", "荃灣區": "tw", "屯門區": "tm", "元朗區": "yl", "北區": "no",
    "大埔區": "tp", "沙田區": "st", "西貢區": "sk", "離島區": "is",
}


def fetch_text(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; HKInfoMapPro/4.1)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8-sig", "ignore")


def strip_html(s: str) -> str:
    if not s:
        return ""
    s = html_lib.unescape(str(s))
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def dms_to_dec(dms: str):
    if not dms:
        return None
    parts = [float(p) for p in re.findall(r"[\d.]+", str(dms))]
    if len(parts) >= 3:
        return round(parts[0] + parts[1] / 60.0 + parts[2] / 3600.0, 6)
    if len(parts) == 1:
        return round(parts[0], 6)
    return None


def parse_phone_address(raw_html: str, is_en: bool = False) -> dict:
    out = {}
    rows = re.findall(r'<p class="addr-title[^>]*>.*?href="([^"]+)"[^>]*>([^<]+)</a>(.*?)</tr>', raw_html, re.S)
    addr_lbl = "Address" if is_en else "地址"
    hrs_lbl = "Daily Opening Hours" if is_en else "每日開放時間"
    for href, name, body in rows:
        href = html_lib.unescape(href).strip()
        name = re.sub(r"\s+", " ", html_lib.unescape(name)).strip()
        addr_m = re.search(rf"<b>{addr_lbl}</b></div>\s*<div[^>]*>(.*?)</div>", body, re.S | re.I)
        hrs_m = re.search(rf"<b>{hrs_lbl}</b></div>\s*<div[^>]*>(.*?)</div>", body, re.S | re.I)
        tel_m = re.search(r'ico-telphone[^>]*>(.*?)</p>', body, re.S)
        out[name] = {
            "url": href,
            "addr": strip_html(addr_m.group(1)) if addr_m else "",
            "hours": strip_html(hrs_m.group(1)) if hrs_m else "",
            "phone": strip_html(tel_m.group(1)) if tel_m else "",
        }
    return out


def parse_open_close_mins(hours_zh: str):
    """Parse Chinese opening hours string into [openMin, closeMin] (minutes from midnight)."""
    if not hours_zh:
        return 390, 1350  # 06:30 - 22:30 fallback
    # Special case: Kowloon Tsai seasonal hours
    if "十一月至翌年四月" in hours_zh or "11月至翌年4月" in hours_zh:
        return 390, 1080  # winter default; clinicHours handles seasonal check via seasonalHours flag

    def to_min(period: str, h: int, m: int) -> int:
        if period in ("下午", "晚上") and h < 12:
            h += 12
        return h * 60 + m

    matches = re.findall(r"(上午|早上|下午|晚上)\s*(\d+)\s*時(?:\s*(\d+)\s*分|(半))?", hours_zh)
    if len(matches) >= 2:
        p1, h1, m1, half1 = matches[0]
        p2, h2, m2, half2 = matches[1]
        om = to_min(p1, int(h1), 30 if half1 else int(m1 or 0))
        cm = to_min(p2, int(h2), 30 if half2 else int(m2 or 0))
        if 240 <= om < cm <= 1440:
            return om, cm
    return 390, 1350


def extract_track_spec(fac_zh: str, fac_en: str):
    """Extract accurate track length & lanes from official LCSD facilities description."""
    text = f"{fac_zh} {fac_en}"
    if "418米" in text:
        return "418m 緩跑徑 (1線)", "418m Jogging Track (1 lane)"
    if "350米" in text and "110米" in text:
        return "350m 緩跑徑 + 110m (6線)", "350m Jogging + 110m (6 lanes)"
    if "286米" in text:
        return "286m (6線)", "286m (6 lanes)"
    if "300米" in text:
        return "300m (6線)", "300m (6 lanes)"
    if "250米" in text and "5線" in text:
        return "250m (5線)", "250m (5 lanes)"
    if "100米5線" in text or ("100m" in text and "400米1線" in text):
        return "400m 緩步徑 (1線) + 100m (5線)", "400m Jogging (1 lane) + 100m (5 lanes)"
    if "6線400米" in text or "400米6線" in text or "6-lane 400" in text:
        return "400m (6線)", "400m (6 lanes)"
    if "八線400米" in text or "8線400米" in text or "400米8線" in text or "400米八線" in text or "8條標準(400m)" in text or "全長400米，8條跑道" in text or "8-lane 400" in text:
        return "400m (8線)", "400m (8 lanes)"
    return "400m", "400m"


def parse_maint_schedule(maint_zh: str, name_zh: str):
    """
    Parse official LCSD Maintenance_day_cn into structured rules so frontend never guesses!
    Returns dict:
      weekdays: list[int] (0=Sun..6=Sat) when track itself closes (whole or part day)
      grassOnly: bool (True if weekly maint only closes grass pitch, NOT running track)
      partialHours: [startMin, endMin] or None
      nthRules: list[{weekday: int, nths: list[int], startMin: int, endMin: int}]
    """
    day_map = {"日": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6}
    s = maint_zh or ""
    if "不適用" in s or not s.strip():
        return {"weekdays": [], "grassOnly": False, "partialHours": None, "nthRules": []}

    # Special cases with explicit official rules
    if "銅鑼灣運動場" in name_zh:
        return {"weekdays": [], "grassOnly": True, "partialHours": None, "nthRules": []}
    if "天水圍運動場" in name_zh:
        # Every Wed grass only; 2nd & 4th Wed 11:00-16:00 full venue maint
        return {
            "weekdays": [],
            "grassOnly": True,
            "partialHours": None,
            "nthRules": [{"weekday": 3, "nths": [2, 4], "startMin": 660, "endMin": 960}],
        }
    if "元朗大球場" in name_zh:
        # Every Wed grass only; 1st & 3rd Thu 09:00-13:00 venue maint
        return {
            "weekdays": [],
            "grassOnly": True,
            "partialHours": None,
            "nthRules": [{"weekday": 4, "nths": [1, 3], "startMin": 540, "endMin": 780}],
        }
    if "將軍澳運動場" in name_zh:
        # Main: Mon, Secondary: Fri (when main is closed, secondary is open; flag Mon as main track maint)
        return {"weekdays": [1], "grassOnly": False, "partialHours": None, "nthRules": []}
    if "屯門鄧肇堅運動場" in name_zh:
        return {
            "weekdays": [1],
            "grassOnly": False,
            "partialHours": None,
            "nthRules": [{"weekday": 4, "nths": [2, 4], "startMin": 0, "endMin": 1440}],
        }
    if "香港仔運動場" in name_zh:
        # Wed whole day + Fri from 14:00
        return {
            "weekdays": [3],
            "grassOnly": False,
            "partialHours": None,
            "nthRules": [{"weekday": 5, "nths": [1, 2, 3, 4, 5], "startMin": 840, "endMin": 1440}],
        }

    # Check partial-day hours (e.g. 小西灣 Mon 08:00-17:00, 深水埗 Mon 09:00-17:00, 大埔 Mon 12:00-15:00)
    partial = None
    m_part = re.search(r"(上午|早上|中午|下午)\s*(\d+)\s*時至(上午|中午|下午|晚上)\s*(\d+)\s*時", s)
    if m_part:
        p1, h1, p2, h2 = m_part.group(1), int(m_part.group(2)), m_part.group(3), int(m_part.group(4))
        smin = (h1 + 12 if p1 == "下午" and h1 < 12 else h1) * 60
        emin = (h2 + 12 if p2 in ("下午", "晚上") and h2 < 12 else h2) * 60
        partial = [smin, emin]

    wds = []
    for ch in re.findall(r"[逢逄]星期([一二三四五六日])", s):
        if ch in day_map and day_map[ch] not in wds:
            wds.append(day_map[ch])
    return {"weekdays": wds, "grassOnly": False, "partialHours": partial, "nthRules": []}


def fetch_closure_notices(detail_urls: dict) -> dict:
    """
    Fetch unique LCSD Details.do?ftid=38&did=... pages and detect live closure/redevelopment notices per venue name.
    Returns { name_zh: closure_notice_zh }.
    """
    unique_urls = sorted({u.split("#")[0] for u in detail_urls.values() if u})
    pages = {}

    def _get(u):
        try:
            return u, fetch_text(u, timeout=15)
        except Exception:
            return u, ""

    with ThreadPoolExecutor(max_workers=6) as ex:
        for u, body in ex.map(_get, unique_urls):
            pages[u] = body

    closures = {}
    for name_zh, url in detail_urls.items():
        base_url = url.split("#")[0]
        raw = pages.get(base_url, "")
        if not raw:
            continue
        # Search for a closure sentence mentioning this venue's name
        plain = strip_html(raw)
        # Look for patterns like "(九龍灣運動場暫停開放至...)" or "(元朗大球場於2022年8月15日起暫停開放...)"
        pat = re.compile(rf"[(（]?({re.escape(name_zh)}[^。)）\n]{{0,140}}(?:暫停開放|暫時關閉|重建工程|全面關閉)[^。)）\n]{{0,120}})[。)）]?")
        m = pat.search(plain)
        if m:
            notice = m.group(1).strip()
            notice = re.sub(r"^.*?簡介\s*[（(]\s*", "", notice).strip()
            # Exclude routine weekly maintenance sentences
            if "定期保養" not in notice and "草地球場保養" not in notice:
                is_partial = any(k in notice for k in ("部份設施", "部分設施", "草地足球場", "草地球場"))
                closures[name_zh] = {"notice": notice, "partial": is_partial}
    return closures


def main():
    print("Fetching official LCSD facility-sg.json & PhoneAddress.do (TC/EN)...")
    sg_raw = json.loads(fetch_text(LCSD_SG_JSON))
    pa_tc = parse_phone_address(fetch_text(LCSD_PA_TC), is_en=False)
    pa_en = parse_phone_address(fetch_text(LCSD_PA_EN), is_en=True)

    # Map venue name -> LCSD detail URL
    detail_urls = {k: v["url"] for k, v in pa_tc.items() if v.get("url")}
    print(f"Checking {len(set(u.split('#')[0] for u in detail_urls.values()))} LCSD district detail pages for live closure notices...")
    closures = fetch_closure_notices(detail_urls)
    print("Live closures detected:", closures)

    results = []
    for item in sg_raw:
        name_zh = (item.get("Name_cn") or "").strip()
        name_en = (item.get("Name_en") or "").strip()
        if not name_zh:
            continue

        lat = dms_to_dec(item.get("Latitude"))
        lng = dms_to_dec(item.get("Longitude"))
        if lat is None or lng is None:
            continue

        dist_zh = (item.get("District_cn") or "").strip()
        dist_id = DIST_MAP.get(dist_zh, "kc")

        pa_c = pa_tc.get(name_zh, {})
        pa_e = pa_en.get(name_en, {})

        addr_zh = (item.get("Address_cn") or "").strip() or pa_c.get("addr", "")
        addr_en = (item.get("Address_en") or "").strip() or pa_e.get("addr", "")
        hours_zh = strip_html(item.get("Opening_hours_cn")) or pa_c.get("hours", "") or "每日上午6時30分至晚上10時30分"
        hours_en = strip_html(item.get("Opening_hours_en")) or pa_e.get("hours", "") or "Daily 6:30 am – 10:30 pm"
        maint_zh = strip_html(item.get("Maintenance_day_cn"))
        maint_en = strip_html(item.get("Maintenance_day_en"))
        phone = (item.get("Phone") or "").strip() or pa_c.get("phone", "")
        fac_zh = strip_html(item.get("Facilities_cn"))
        fac_en = strip_html(item.get("Facilities_en"))

        track_zh, track_en = extract_track_spec(fac_zh, fac_en)
        open_min, close_min = parse_open_close_mins(hours_zh)
        maint_rule = parse_maint_schedule(maint_zh, name_zh)
        closure_info = closures.get(name_zh)

        has_locker = ("貯物櫃" in fac_zh) or ("更衣室" in fac_zh) or ("locker" in fac_en.lower()) or ("changing room" in fac_en.lower())
        has_floodlight = ("照明" in fac_zh) or ("泛光燈" in fac_zh) or ("floodlight" in fac_en.lower())

        entry = {
            "name_zh": name_zh,
            "name_en": name_en,
            "districtId": dist_id,
            "address_zh": addr_zh,
            "address_en": addr_en,
            "phone": phone,
            "track": track_zh,
            "track_en": track_en,
            "locker": has_locker,
            "floodlight": has_floodlight,
            "hours_zh": hours_zh,
            "hours_en": hours_en,
            "openMin": open_min,
            "closeMin": close_min,
            "seasonalHours": ("十一月至翌年四月" in hours_zh or "11月至翌年4月" in hours_zh),
            "maint_zh": maint_zh or "不適用",
            "maint_en": maint_en or "Not applicable",
            "maintRule": maint_rule,
            "facilities_zh": fac_zh[:320],
            "url": pa_c.get("url", ""),
            "operator": "LCSD",
            "lat": lat,
            "lng": lng,
        }
        if closure_info:
            if closure_info["partial"]:
                entry["status"] = "seasonal"
                entry["statusNoteZh"] = closure_info["notice"]
                entry["statusNoteEn"] = "Partial facility / turf maintenance in progress (check LCSD notice)."
            else:
                entry["status"] = "closed"
                entry["statusNoteZh"] = closure_info["notice"]
                entry["statusNoteEn"] = "Temporarily closed for works/redevelopment (per LCSD official notice)."

        results.append(entry)

    # Append Kai Tak Youth Sports Ground (Official Kai Tak Sports Park 9-lane 400m public track)
    results.append({
        "name_zh": "啟德青年運動場",
        "name_en": "Kai Tak Youth Sports Ground",
        "districtId": "kc",
        "address_zh": "九龍城承啟道38號啟德體育園",
        "address_en": "Kai Tak Sports Park, 38 Shing Kai Road, Kowloon City",
        "phone": "3165 8283",
        "track": "400m (9線 · 世界田聯認證)",
        "track_en": "400m (9 lanes · World Athletics Certified)",
        "locker": True,
        "floodlight": True,
        "hours_zh": "公眾緩跑 3 節：07:00–10:00（免費）、12:00–15:00（免費）、17:00–22:30（$18/位，須透過啟德體育園 App 預約）",
        "hours_en": "Public jogging 3 sessions: 07:00–10:00 (Free), 12:00–15:00 (Free), 17:00–22:30 (HK$18, booking via KTSP App)",
        "openMin": 420,
        "closeMin": 1350,
        "seasonalHours": False,
        "maint_zh": "按啟德體育園活動及預約時段安排（須預先登記「啟德體育園之友」）",
        "maint_en": "Subject to Kai Tak Sports Park event schedule & advance app booking",
        "maintRule": {"weekdays": [], "grassOnly": False, "partialHours": None, "nthRules": []},
        "facilities_zh": "符合世界田聯標準的 9 線 400 米全天候跑道、標準草地球場、5,000 座位看台、更衣室及淋浴設施。",
        "url": "https://www.kaitaksportspark.com.hk/tc/community-programmes/53",
        "operator": "KTSP",
        "lat": 22.3245,
        "lng": 114.19487,
    })

    # Sort nicely by district order
    hkt = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M HKT")
    data = json.loads(OUT_PATH.read_text(encoding="utf-8"))
    data["sports_grounds"] = results
    data["sportsGroundsUpdatedAt"] = hkt
    OUT_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    closed_list = [r["name_zh"] for r in results if r.get("status") == "closed"]
    print(f"Updated {OUT_PATH.name}: sports_grounds={len(results)} (LCSD={len(results)-1}, KTSP=1) | closed={closed_list} | {hkt}")


if __name__ == "__main__":
    main()
