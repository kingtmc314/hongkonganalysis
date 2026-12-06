#!/usr/bin/env python3
"""
Build public/data/hk-energy-stations.json containing:
1. All HK Petrol / Auto-LPG stations (Shell, Esso, Caltex, Sinopec, PetroChina) from OSM
2. Upgraded HK EV Charging Stations combining OSM charging stations + existing hk-extra-pois.json
   with operator classification, speed, power kW, connectors, and accurate HK tariff reference.
"""
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "public" / "data" / "hk-energy-stations.json"
EXTRA_FILE = ROOT / "public" / "data" / "hk-extra-pois.json"

OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]


def query_overpass(ql):
    data = urllib.parse.urlencode({"data": ql}).encode("utf-8")
    for base in OVERPASS_URLS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(base, data=data, headers={"User-Agent": "HKInfoMapPro/1.0"})
                with urllib.request.urlopen(req, timeout=45) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except Exception as e:
                print(f"  Overpass retry ({base}, try {attempt+1}): {e}")
                time.sleep(2.5 * (attempt + 1))
    raise RuntimeError("Overpass failed")


def haversine_m(lat1, lng1, lat2, lng2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371000.0 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def normalize_petrol_brand(tags):
    raw = " ".join([
        tags.get("brand", ""),
        tags.get("brand:en", ""),
        tags.get("brand:zh", ""),
        tags.get("operator", ""),
        tags.get("name", ""),
        tags.get("name:zh", ""),
        tags.get("name:en", ""),
    ]).lower()
    if "shell" in raw or "蜆殼" in raw:
        return "Shell", "蜆殼 Shell"
    if "esso" in raw or "埃索" in raw:
        return "Esso", "埃索 Esso"
    if "caltex" in raw or "加德士" in raw:
        return "Caltex", "加德士 Caltex"
    if "sinopec" in raw or "中石化" in raw:
        return "Sinopec", "中石化 Sinopec"
    if "petrochina" in raw or "中國石油" in raw or "中石油" in raw:
        return "PetroChina", "中國石油 PetroChina"
    if "lpg" in raw or "石油氣" in raw:
        return "LPG", "專用石油氣站 LPG"
    return "Other", "加油站"


def classify_ev_tariff(raw_name, speed_hint=""):
    low = (raw_name + " " + speed_hint).lower()
    if "tesla" in low or "supercharger" in low:
        return ("Tesla Supercharger", "250kW 超充", "CCS2", "HK$2.85–$4.15 / kWh（分時段浮動）", "HK$2.85–$4.15 / kWh (Time-of-use)")
    if "shell" in low:
        return ("Shell Recharge", "60–180kW 快充 / 22kW", "CCS2 / Type 2", "快充 DC ~HK$3.6–$4.5 / kWh · 中充 HK$2.5 / kWh", "DC ~HK$3.6–$4.5/kWh · AC HK$2.5/kWh")
    if "cornerstone" in low or "基石" in low:
        return ("Cornerstone", "60–120kW 快充 / 中充", "CCS2 / Type 2", "快充 HK$3.2–$4.2 / kWh · 中充 HK$2.4–$3.0 / kWh", "DC HK$3.2–$4.2/kWh · AC HK$2.4–$3.0/kWh")
    if "clp" in low or "中電" in low:
        return ("CLP 中電", "50kW 快充 / 22kW", "CCS2 / CHAdeMO / Type 2", "部分車位免費 或 HK$2.5–$3.5 / kWh", "Free at selected sites / HK$2.5–$3.5/kWh")
    if "hk electric" in low or "hke" in low or "港燈" in low:
        return ("HK Electric 港燈", "50kW 快充 / 中充", "CCS2 / CHAdeMO / Type 2", "政府／公眾停車場按錶收費或 HK$2.5 / kWh 起", "From HK$2.5/kWh or hourly parking fee")
    if "smart charge" in low or "hkt" in low:
        return ("Smart Charge", "22kW 中充", "Type 2", "月費計劃或 ~HK$2.8 / kWh", "Subscription / ~HK$2.8/kWh")
    if "fast" in low or "dc" in low or "快充" in low or "super" in low or "chademo" in low or "ccs" in low:
        return ("Public Fast DC", "50–120kW 快充", "CCS2 / CHAdeMO", "快充參考價 ~HK$3.0–$4.5 / kWh（視乎場地）", "Est. DC Fast HK$3.0–$4.5/kWh")
    return ("Public AC / Mall", "7–22kW 中充", "Type 2 (IEC 62196)", "免費（泊車優惠）／HK$2.0–$3.2 / kWh 或按時租", "Free w/ parking or HK$2.0–$3.2/kWh")


def main():
    # 1. Petrol Stations via Overpass
    print("Querying Overpass for HK Petrol / Auto-LPG stations...")
    fuel_ql = """
    [out:json][timeout:45];
    (
      node["amenity"="fuel"](22.15,113.83,22.56,114.43);
      way["amenity"="fuel"](22.15,113.83,22.56,114.43);
    );
    out center;
    """
    fuel_raw = query_overpass(fuel_ql)
    petrol_stations = []
    for el in fuel_raw.get("elements", []):
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if not lat or not lng:
            continue
        if not (22.15 <= lat <= 22.54 and 113.83 <= lng <= 114.43):
            continue
        tags = el.get("tags", {})
        brand_en, brand_zh = normalize_petrol_brand(tags)
        zh = tags.get("name:zh") or tags.get("name:zh-Hant") or tags.get("name") or brand_zh
        en = tags.get("name:en") or tags.get("name") or brand_en
        # Prefix brand in zh if name is generic
        if brand_en != "Other" and brand_zh.split()[0] not in zh and brand_en.lower() not in zh.lower():
            zh = f"{brand_zh.split()[0]} {zh}".strip()
        addr = tags.get("addr:street") or tags.get("addr:full") or ""
        if tags.get("addr:housenumber") and addr:
            addr = f"{tags['addr:housenumber']} {addr}"
        petrol_stations.append({
            "id": f"fuel-{el['type']}-{el['id']}",
            "brand": brand_en,
            "brandZh": brand_zh,
            "zh": zh,
            "en": en,
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "addr": addr,
            "lpg": tags.get("fuel:lpg") == "yes" or brand_en == "LPG",
            "is24": "24/7" in (tags.get("opening_hours") or ""),
            "hasEv": brand_en in ("Shell", "Sinopec", "PetroChina") and "ev" in (zh + en).lower(),
        })

    print(f"Fetched {len(petrol_stations)} HK petrol / LPG stations")
    time.sleep(1.5)

    # 2. EV Charging Stations via Overpass + merge existing hk-extra-pois.json
    print("Querying Overpass for HK EV Charging stations...")
    ev_ql = """
    [out:json][timeout:45];
    (
      node["amenity"="charging_station"](22.15,113.83,22.56,114.43);
      way["amenity"="charging_station"](22.15,113.83,22.56,114.43);
    );
    out center;
    """
    ev_raw = query_overpass(ev_ql)
    ev_list = []

    existing = json.loads(EXTRA_FILE.read_text(encoding="utf-8")).get("ev_chargers", [])
    for idx, ex in enumerate(existing):
        op, spd, conn, t_zh, t_en = classify_ev_tariff(f"{ex.get('zh','')} {ex.get('sub','')}")
        ev_list.append({
            "id": f"ev-cur-{idx}",
            "operator": op,
            "zh": ex.get("zh", "電動車充電站"),
            "en": ex.get("en", "EV Charging Station"),
            "lat": round(float(ex["lat"]), 5),
            "lng": round(float(ex["lng"]), 5),
            "speed": spd,
            "connectors": conn,
            "tariffZh": t_zh,
            "tariffEn": t_en,
            "sub": f"{op} · {spd}",
            "is24": True,
        })

    for el in ev_raw.get("elements", []):
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if not lat or not lng:
            continue
        if not (22.15 <= lat <= 22.53 and 113.83 <= lng <= 114.43):
            continue
        if any(haversine_m(lat, lng, cur["lat"], cur["lng"]) < 25.0 for cur in ev_list):
            continue
        tags = el.get("tags", {})
        zh = tags.get("name:zh") or tags.get("name") or f"{tags.get('operator', '')} 電動車充電站".strip()
        en = tags.get("name:en") or tags.get("name") or f"{tags.get('operator', '')} EV Charging Station".strip()
        hint = " ".join([
            tags.get("operator", ""),
            tags.get("network", ""),
            tags.get("socket:type2_combo:output", ""),
            tags.get("socket:type2_combo", ""),
            tags.get("socket:chademo", ""),
            zh,
            en,
        ])
        op, spd, conn, t_zh, t_en = classify_ev_tariff(hint)
        ev_list.append({
            "id": f"ev-{el['type']}-{el['id']}",
            "operator": op,
            "zh": zh or "電動車充電站",
            "en": en or "EV Charging Station",
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "speed": spd,
            "connectors": conn,
            "tariffZh": t_zh,
            "tariffEn": t_en,
            "sub": f"{op} · {spd}",
            "is24": "24/7" in (tags.get("opening_hours") or "") or op in ("Tesla Supercharger", "Shell Recharge"),
        })

    out = {
        "petrol_stations": petrol_stations,
        "ev_chargers": ev_list,
    }
    OUT_FILE.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(petrol_stations)} petrol stations + {len(ev_list)} EV chargers to {OUT_FILE.name} ({OUT_FILE.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
