#!/usr/bin/env python3
"""
Fetch Live HKO Regional Weather Field (Wind / Temp / Humidity / Pressure)
into public/data/hk-weather-field.json as a zero-CORS static fallback for GitHub Pages.
"""

import datetime
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "public" / "data" / "hk-weather-field.json"
BASE = "https://data.weather.gov.hk/weatherAPI/hko_data/regional-weather"
UA = "Mozilla/5.0"

COORDS = {
    "中環碼頭": (22.2889, 114.1558, "Central Pier"),
    "赤鱲角": (22.3094, 113.9219, "Chek Lap Kok"),
    "長洲": (22.2011, 114.0267, "Cheung Chau"),
    "長洲泳灘": (22.2108, 114.0292, "Cheung Chau Beach"),
    "青洲": (22.2850, 114.1128, "Green Island"),
    "香港航海學校": (22.2142, 114.2186, "HK Sea School"),
    "啟德": (22.3097, 114.2133, "Kai Tak"),
    "啟德跑道公園": (22.3065, 114.2175, "Kai Tak Runway Park"),
    "京士柏": (22.3119, 114.1728, "King's Park"),
    "香港天文台": (22.3019, 114.1742, "HK Observatory"),
    "天文台": (22.3019, 114.1742, "HK Observatory"),
    "南丫島": (22.2261, 114.1086, "Lamma Island"),
    "流浮山": (22.4689, 113.9836, "Lau Fau Shan"),
    "昂坪": (22.2586, 113.9128, "Ngong Ping"),
    "北角": (22.2944, 114.1997, "North Point"),
    "坪洲": (22.2911, 114.0433, "Peng Chau"),
    "西貢": (22.3756, 114.2744, "Sai Kung"),
    "沙洲": (22.3458, 113.8911, "Sha Chau"),
    "沙田": (22.4025, 114.2100, "Sha Tin"),
    "石崗": (22.4361, 114.0847, "Shek Kong"),
    "赤柱": (22.2142, 114.2186, "Stanley"),
    "天星碼頭": (22.2931, 114.1686, "Star Ferry (TST)"),
    "打鼓嶺": (22.5286, 114.1567, "Ta Kwu Ling"),
    "大美督": (22.4753, 114.2375, "Tai Mei Tuk"),
    "大埔滘": (22.4425, 114.1842, "Tai Po Kau"),
    "大埔": (22.4461, 114.1789, "Tai Po"),
    "塔門": (22.4714, 114.3608, "Tap Mun"),
    "大老山": (22.3578, 114.2178, "Tate's Cairn"),
    "將軍澳": (22.3158, 114.2556, "Tseung Kwan O"),
    "青衣": (22.3442, 114.1100, "Tsing Yi"),
    "屯門": (22.3858, 113.9642, "Tuen Mun"),
    "橫瀾島": (22.1822, 114.3033, "Waglan Island"),
    "濕地公園": (22.4667, 114.0089, "Wetland Park"),
    "黃竹坑": (22.2478, 114.1736, "Wong Chuk Hang"),
    "清水灣": (22.2886, 114.2981, "Clear Water Bay"),
    "跑馬地": (22.2706, 114.1836, "Happy Valley"),
    "九龍城": (22.3350, 114.1847, "Kowloon City"),
    "觀塘": (22.3186, 114.2247, "Kwun Tong"),
    "深水埗": (22.3358, 114.1589, "Sham Shui Po"),
    "筲箕灣": (22.2817, 114.2361, "Shau Kei Wan"),
    "大帽山": (22.4106, 114.1244, "Tai Mo Shan"),
    "山頂": (22.2642, 114.1550, "The Peak"),
    "荃灣城門谷": (22.3756, 114.1267, "Tsuen Wan Shing Mun"),
    "荃灣可觀": (22.3836, 114.1078, "Tsuen Wan Ho Koon"),
    "黃大仙": (22.3394, 114.2053, "Wong Tai Sin"),
    "元朗公園": (22.4408, 114.0183, "Yuen Long Park"),
    "上水": (22.5019, 114.1111, "Sheung Shui"),
    "香港公園": (22.2783, 114.1622, "Hong Kong Park"),
    "滘西洲": (22.3703, 114.3125, "Kau Sai Chau"),
}

COMPASS = {
    "北": 0, "北北東": 22.5, "東北": 45, "東東北": 67.5,
    "東": 90, "東東南": 112.5, "東南": 135, "南東南": 157.5,
    "南": 180, "南西南": 202.5, "西南": 225, "西西南": 247.5,
    "西": 270, "西西北": 292.5, "西北": 315, "北西北": 337.5,
}


def fetch_lines(filename):
    req = urllib.request.Request(f"{BASE}/{filename}", headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=12) as r:
        txt = r.read().decode("utf-8-sig", errors="ignore")
    return [ln.strip() for ln in txt.splitlines()[1:] if ln.strip()]


def parse_dt(dt):
    return f"{dt[:4]}-{dt[4:6]}-{dt[6:8]} {dt[8:10]}:{dt[10:12]}" if len(dt) >= 12 else ""


def main():
    updated_at = ""
    stations = []
    for i, ln in enumerate(fetch_lines("latest_10min_wind_uc.csv")):
        p = [x.strip() for x in ln.split(",")]
        if len(p) < 4:
            continue
        dt, name, dir_zh, spd_s = p[:4]
        gust_s = p[4] if len(p) > 4 else spd_s
        if not updated_at:
            updated_at = parse_dt(dt)
        meta = COORDS.get(name)
        if not meta:
            continue
        try:
            spd = float(spd_s)
        except ValueError:
            continue
        try:
            gust = float(gust_s)
        except ValueError:
            gust = spd
        stations.append({
            "id": f"hko_w_{i}",
            "nameZh": name,
            "nameEn": meta[2],
            "lat": meta[0],
            "lng": meta[1],
            "dirZh": dir_zh or "無風",
            "deg": COMPASS.get(dir_zh),
            "speedKmh": spd,
            "gustKmh": gust,
        })

    def parse_scalar(fname, prefix):
        nonlocal updated_at
        out = []
        for i, ln in enumerate(fetch_lines(fname)):
            p = [x.strip() for x in ln.split(",")]
            if len(p) < 3:
                continue
            dt, name, val_s = p[:3]
            if not updated_at:
                updated_at = parse_dt(dt)
            meta = COORDS.get(name)
            if not meta:
                continue
            try:
                val = float(val_s)
            except ValueError:
                continue
            out.append({
                "id": f"{prefix}_{i}",
                "nameZh": name,
                "nameEn": meta[2],
                "lat": meta[0],
                "lng": meta[1],
                "val": val,
            })
        return out

    temps = parse_scalar("latest_1min_temperature_uc.csv", "hko_t")
    humidities = parse_scalar("latest_1min_humidity_uc.csv", "hko_h")
    pressures = parse_scalar("latest_1min_pressure_uc.csv", "hko_p")

    payload = {
        "source": "HKO Regional Weather Snapshot",
        "fetchedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "updatedAt": updated_at,
        "stations": stations,
        "temps": temps,
        "humidities": humidities,
        "pressures": pressures,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved hk-weather-field.json: wind={len(stations)}, temp={len(temps)}, hum={len(humidities)}, pres={len(pressures)}, updatedAt={updated_at}")


if __name__ == "__main__":
    main()
