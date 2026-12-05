#!/usr/bin/env python3
"""
Fetches real-time Hong Kong Immigration Control Point waiting times & daily passenger flow
(ImmD Open Data) and HKIA Live Passenger Departures & Arrivals (HKIA Flight Info REST API),
and writes compact JSON files to public/data/hk-border-live.json and public/data/hk-flights-live.json.
"""
import csv
import io
import json
import socket
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

# Force IPv4 to avoid intermittent IPv6 unreachable errors
_orig_getaddrinfo = socket.getaddrinfo
def _ipv4_getaddrinfo(*args, **kwargs):
    res = _orig_getaddrinfo(*args, **kwargs)
    return [r for r in res if r[0] == socket.AF_INET] or res
socket.getaddrinfo = _ipv4_getaddrinfo

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
}

CONTROL_POINTS = [
    {
        "code": "LWS", "csvName": "Lo Wu", "type": "rail",
        "zh": "羅湖管制站", "en": "Lo Wu Control Point",
        "lat": 22.5282, "lng": 114.1133,
        "hoursZh": "每日 06:30–00:00", "hoursEn": "Daily 06:30–00:00",
        "transportZh": "港鐵東鐵綫 羅湖站", "transportEn": "MTR East Rail Line (Lo Wu)",
    },
    {
        "code": "LSC", "csvName": "Lok Ma Chau Spur Line", "type": "rail",
        "zh": "落馬洲支線（福田口岸）", "en": "Lok Ma Chau Spur Line (Futian)",
        "lat": 22.5145, "lng": 114.0657,
        "hoursZh": "每日 06:30–22:30", "hoursEn": "Daily 06:30–22:30",
        "transportZh": "港鐵東鐵綫 落馬洲站 / 九巴 B1", "transportEn": "MTR Lok Ma Chau / KMB B1",
    },
    {
        "code": "SBC", "csvName": "Shenzhen Bay", "type": "road",
        "zh": "深圳灣管制站", "en": "Shenzhen Bay Control Point",
        "lat": 22.4956, "lng": 113.9447,
        "hoursZh": "每日 06:30–00:00", "hoursEn": "Daily 06:30–00:00",
        "transportZh": "城巴 B3/B3X · 嶼巴 B2/B2P", "transportEn": "CTB B3/B3X · NLB B2/B2P",
    },
    {
        "code": "HYW", "csvName": "Heung Yuen Wai", "type": "road",
        "zh": "香園圍（蓮塘口岸）", "en": "Heung Yuen Wai (Liantang)",
        "lat": 22.5546, "lng": 114.1526,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "城巴 B7/B8 · 九巴 B9", "transportEn": "CTB B7/B8 · KMB B9",
    },
    {
        "code": "HZM", "csvName": "Hong Kong-Zhuhai-Macao Bridge", "type": "road",
        "zh": "港珠澳大橋香港口岸", "en": "HZMB Hong Kong Port",
        "lat": 22.3164, "lng": 113.9512,
        "hoursZh": "24 小時通關", "hoursEn": "Open 24 Hours",
        "transportZh": "金巴 · 城巴/龍運 A線 · 嶼巴 B4/B6", "transportEn": "HZMB Shuttle · A-Buses · B4/B6",
    },
    {
        "code": "HGP", "csvName": "Express Rail Link West Kowloon", "type": "rail",
        "zh": "高鐵西九龍站", "en": "Express Rail Link West Kowloon",
        "lat": 22.3037, "lng": 114.1648,
        "hoursZh": "每日 06:30–23:30", "hoursEn": "Daily 06:30–23:30",
        "transportZh": "廣深港高鐵 · 港鐵柯士甸/九龍站", "transportEn": "High Speed Rail · Austin/Kowloon MTR",
    },
    {
        "code": "LMC", "csvName": "Lok Ma Chau", "type": "road",
        "zh": "落馬洲（皇崗口岸）", "en": "Lok Ma Chau (Huanggang)",
        "lat": 22.5150, "lng": 114.0756,
        "hoursZh": "24 小時通關（皇巴士）", "hoursEn": "Open 24 Hours (Yellow Bus)",
        "transportZh": "皇巴士 · 過境全日通巴士", "transportEn": "Huanggang Shuttle · Cross-border Coach",
    },
    {
        "code": "MKT", "csvName": "Man Kam To", "type": "road",
        "zh": "文錦渡管制站", "en": "Man Kam To Control Point",
        "lat": 22.5364, "lng": 114.1292,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "文錦渡快線（上水廣場）", "transportEn": "Man Kam To Express (Sheung Shui)",
    },
    {
        "code": "STK", "csvName": "Sha Tau Kok", "type": "road",
        "zh": "沙頭角管制站", "en": "Sha Tau Kok Control Point",
        "lat": 22.5489, "lng": 114.2233,
        "hoursZh": "旅檢服務暫停開放（重建中）", "hoursEn": "Passenger clearance suspended",
        "transportZh": "只限貨檢（旅檢暫停）", "transportEn": "Cargo only (Passenger suspended)",
        "status": "closed",
    },
    {
        "code": "AIR", "csvName": "Airport", "type": "air",
        "zh": "香港國際機場", "en": "Hong Kong International Airport",
        "lat": 22.3156, "lng": 113.9364,
        "hoursZh": "24 小時通關", "hoursEn": "Open 24 Hours",
        "transportZh": "機場快綫 · 65條機場巴士線", "transportEn": "Airport Express · 65 Bus Routes",
    },
    {
        "code": "MAC", "csvName": "Macau Ferry Terminal", "type": "sea",
        "zh": "港澳客輪碼頭（上環信德）", "en": "Macau Ferry Terminal (Sheung Wan)",
        "lat": 22.2889, "lng": 114.1522,
        "hoursZh": "每日 07:00–23:59", "hoursEn": "Daily 07:00–23:59",
        "transportZh": "港鐵上環站 D出口 · 噴射飛航/金光飛航", "transportEn": "MTR Sheung Wan · TurboJET / Cotai",
    },
    {
        "code": "CFT", "csvName": "China Ferry Terminal", "type": "sea",
        "zh": "中國客運碼頭（中港城）", "en": "China Ferry Terminal (TST)",
        "lat": 22.2995, "lng": 114.1674,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "尖沙咀中港城 · 大灣區高速客船", "transportEn": "China HK City · GBA Fast Ferries",
    },
]


def fetch_url(url, timeout=20):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.headers


def fetch_border_data():
    # 1. Real-time queue status
    queue_raw, hdrs = fetch_url("https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json")
    queue_json = json.loads(queue_raw.decode("utf-8"))

    srv_date = hdrs.get("Date")
    if srv_date:
        now_hkt = parsedate_to_datetime(srv_date).astimezone(timezone(timedelta(hours=8)))
    else:
        now_hkt = datetime.now(timezone(timedelta(hours=8)))

    # 2. Official ImmD Daily Passenger Traffic CSV (get latest date available!)
    csv_raw, _ = fetch_url("https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/statistics_on_daily_passenger_traffic.csv", timeout=30)
    csv_text = csv_raw.decode("utf-8-sig", errors="replace")
    rows = list(csv.DictReader(io.StringIO(csv_text)))

    latest_date = None
    pax_by_cp = {}  # { csvName: { arr: {...}, dep: {...} } }
    if rows:
        # CSV is chronological; last row has latest date
        latest_date = rows[-1].get("Date", "").strip()
        for row in reversed(rows):
            d = (row.get("Date") or "").strip()
            if d != latest_date:
                break
            cp = (row.get("Control Point") or "").strip()
            direction = (row.get("Arrival / Departure") or "").strip().lower()
            entry = {
                "hk": int(row.get("Hong Kong Residents") or 0),
                "mainland": int(row.get("Mainland Visitors") or 0),
                "other": int(row.get("Other Visitors") or 0),
                "total": int(row.get("Total") or 0),
            }
            pax_by_cp.setdefault(cp, {})
            if "arrival" in direction:
                pax_by_cp[cp]["arr"] = entry
            elif "departure" in direction:
                pax_by_cp[cp]["dep"] = entry

    total_arr = sum((v.get("arr", {}).get("total", 0)) for v in pax_by_cp.values())
    total_dep = sum((v.get("dep", {}).get("total", 0)) for v in pax_by_cp.values())

    points_out = []
    for cp in CONTROL_POINTS:
        q = queue_json.get(cp["code"], {})
        pax = pax_by_cp.get(cp["csvName"], {})
        points_out.append({
            **cp,
            "arrQueue": q.get("arrQueue", None),
            "depQueue": q.get("depQueue", None),
            "arrPax": pax.get("arr", {"hk": 0, "mainland": 0, "other": 0, "total": 0}),
            "depPax": pax.get("dep", {"hk": 0, "mainland": 0, "other": 0, "total": 0}),
        })

    out = {
        "updatedAtHkt": now_hkt.strftime("%Y-%m-%d %H:%M"),
        "paxDate": latest_date,
        "summary": {
            "totalArr": total_arr,
            "totalDep": total_dep,
            "totalAll": total_arr + total_dep,
        },
        "controlPoints": points_out,
    }
    (DATA_DIR / "hk-border-live.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote hk-border-live.json: updated={out['updatedAtHkt']}, paxDate={latest_date}, totalArr={total_arr:,}, totalDep={total_dep:,}")
    return now_hkt


def simplify_flight_list(raw_days, is_arrival):
    flights = []
    for day_block in raw_days:
        fdate = day_block.get("date", "")
        for item in day_block.get("list", []):
            fls = item.get("flight") or []
            if not fls:
                continue
            primary = fls[0]
            codeshares = [x.get("no", "") for x in fls[1:4] if x.get("no")]
            places = item.get("origin" if is_arrival else "destination") or []
            rec = {
                "date": fdate,
                "time": item.get("time", ""),
                "no": primary.get("no", ""),
                "airline": primary.get("airline", ""),
                "cs": codeshares,
                "iata": places[0] if places else "",
                "status": item.get("status", ""),
            }
            if is_arrival:
                rec["bag"] = item.get("baggage", "")
                rec["hall"] = item.get("hall", "")
            else:
                rec["term"] = item.get("terminal", "T1")
                rec["aisle"] = item.get("aisle", "")
                rec["gate"] = item.get("gate", "")
            flights.append(rec)
    return flights


def fetch_flights_data(now_hkt):
    date_str = now_hkt.strftime("%Y-%m-%d")
    dep_url = f"https://www.hongkongairport.com/flightinfo-rest/rest/flights/past?date={date_str}&lang=zh_HK&cargo=false&arrival=false"
    arr_url = f"https://www.hongkongairport.com/flightinfo-rest/rest/flights/past?date={date_str}&lang=zh_HK&cargo=false&arrival=true"

    dep_raw, _ = fetch_url(dep_url, timeout=25)
    arr_raw, _ = fetch_url(arr_url, timeout=25)

    dep_days = json.loads(dep_raw.decode("utf-8"))
    arr_days = json.loads(arr_raw.decode("utf-8"))

    # Keep only today's flights (plus recent late-night if today is small)
    departures = simplify_flight_list(dep_days, is_arrival=False)
    arrivals = simplify_flight_list(arr_days, is_arrival=True)

    # Filter to today's date first; fallback to all if today empty
    today_dep = [f for f in departures if f["date"] == date_str]
    today_arr = [f for f in arrivals if f["date"] == date_str]
    if len(today_dep) >= 10:
        departures = today_dep
    if len(today_arr) >= 10:
        arrivals = today_arr

    out = {
        "updatedAtHkt": now_hkt.strftime("%Y-%m-%d %H:%M"),
        "date": date_str,
        "departures": departures,
        "arrivals": arrivals,
    }
    (DATA_DIR / "hk-flights-live.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote hk-flights-live.json: date={date_str}, departures={len(departures)}, arrivals={len(arrivals)}")


if __name__ == "__main__":
    now_hkt = fetch_border_data()
    fetch_flights_data(now_hkt)
