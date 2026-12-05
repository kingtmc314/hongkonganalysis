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
        "transports": [
            {"mode": "🚆 港鐵", "route": "東鐵綫 羅湖站", "detailZh": "直達上水/大埔/沙田/九龍塘/紅磡/金鐘（約45分鐘往金鐘）", "detailEn": "Direct to Sheung Shui, Sha Tin, Kowloon Tong, Admiralty", "fare": "HK$25.5–$53.5"},
            {"mode": "🚌 轉乘巴士", "route": "上水站轉乘", "detailZh": "於上水站轉乘九巴 270A / 277X / 278X / 龍運 A43 往全港各區", "detailEn": "Transfer at Sheung Shui for KMB 270A/277X/278X/A43", "fare": "HK$5.0–$32.4"},
            {"mode": "🚕 禁區提示", "route": "不設私家車/的士", "detailZh": "羅湖屬邊境禁區，只限港鐵乘客直達（的士須於上水站轉乘）", "detailEn": "Closed area: MTR rail access only", "fare": "—"},
        ],
    },
    {
        "code": "LSC", "csvName": "Lok Ma Chau Spur Line", "type": "rail",
        "zh": "落馬洲支線（福田口岸）", "en": "Lok Ma Chau Spur Line (Futian)",
        "lat": 22.5145, "lng": 114.0657,
        "hoursZh": "每日 06:30–22:30", "hoursEn": "Daily 06:30–22:30",
        "transportZh": "港鐵落馬洲站 · 九巴 B1 · 小巴 75 · 紅/綠的", "transportEn": "MTR Lok Ma Chau · KMB B1 · GMB 75 · Taxi",
        "transports": [
            {"mode": "🚆 港鐵", "route": "東鐵綫 落馬洲站", "detailZh": "直達上水/沙田/九龍塘/紅磡/金鐘（八達通 $25.5 起）", "detailEn": "MTR East Rail Line direct to Admiralty", "fare": "HK$25.5–$53.5"},
            {"mode": "🚌 九巴", "route": "B1", "detailZh": "天水圍天慈 ↔ 落馬洲站（經元朗大馬路、形點 YOHO）", "detailEn": "Tin Shui Wai (Tin Tsz) ↔ Lok Ma Chau via Yuen Long", "fare": "HK$14.5"},
            {"mode": "🚐 小巴", "route": "專線小巴 75", "detailZh": "元朗福康街 ↔ 落馬洲支線公共運輸交匯處", "detailEn": "Yuen Long (Fook Hong St) ↔ Lok Ma Chau", "fare": "HK$9.4"},
            {"mode": "🚕 的士", "route": "市區紅的 / 新界綠的", "detailZh": "口岸設公共運輸交匯處，紅的及綠的均可直達落客/候客", "detailEn": "Urban Red & NT Green Taxis direct access", "fare": "按錶收費"},
        ],
    },
    {
        "code": "SBC", "csvName": "Shenzhen Bay", "type": "road",
        "zh": "深圳灣管制站", "en": "Shenzhen Bay Control Point",
        "lat": 22.4956, "lng": 113.9447,
        "hoursZh": "每日 06:30–00:00", "hoursEn": "Daily 06:30–00:00",
        "transportZh": "城巴 B3/B3X/B3A · 嶼巴 B2/B2P/B2X · 小巴 618 · 直通巴", "transportEn": "CTB B3/B3X · NLB B2/B2P · GMB 618 · Coaches",
        "transports": [
            {"mode": "🚌 嶼巴", "route": "B2 / B2P / B2X", "detailZh": "B2 元朗站 ($13.5) · B2P 天水圍天慈 ($9.5) · B2X 天耀 ($9.5)", "detailEn": "B2 Yuen Long · B2P Tin Shui Wai · B2X Tin Yiu", "fare": "HK$9.5–$13.5"},
            {"mode": "🚌 城巴", "route": "B3 / B3X / B3A", "detailZh": "B3 屯門碼頭 · B3X 屯門市中心特快 · B3A 山景/良景", "detailEn": "B3 Tuen Mun Pier · B3X TM Central · B3A Shan King", "fare": "HK$15.0"},
            {"mode": "🚐 小巴", "route": "專線小巴 618", "detailZh": "天水圍天恩邨 ↔ 深圳灣口岸（經濕地公園、天水圍北）", "detailEn": "Tin Yan Estate ↔ Shenzhen Bay Port", "fare": "HK$13.0"},
            {"mode": "🚌 跨境巴", "route": "環島/中旅/永東直通巴", "detailZh": "直達尖沙咀、旺角、太子、銅鑼灣、灣仔、荃灣、觀塘及機場", "detailEn": "Direct coaches to TST, Mong Kok, CWB, Wan Chai, HKIA", "fare": "HK$50–$65"},
            {"mode": "🚕 的士", "route": "紅的 / 綠的 / 藍的", "detailZh": "市區、新界及大嶼山的士均可直達深圳灣口岸的士站", "detailEn": "All HK Taxis (Red/Green/Blue) direct access", "fare": "按錶收費"},
        ],
    },
    {
        "code": "HYW", "csvName": "Heung Yuen Wai", "type": "road",
        "zh": "香園圍（蓮塘口岸）", "en": "Heung Yuen Wai (Liantang)",
        "lat": 22.5546, "lng": 114.1526,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "城巴 B7/B8 · 九巴 B9/B9A · 小巴 59S · 預約停車場", "transportEn": "CTB B7/B8 · KMB B9/B9A · GMB 59S · Carpark",
        "transports": [
            {"mode": "🚌 城巴", "route": "B7 / B7X", "detailZh": "上水站 / 粉嶺站 ↔ 香園圍口岸（頻密班次，約15分鐘直達）", "detailEn": "Sheung Shui / Fanling Stn ↔ Heung Yuen Wai", "fare": "HK$10.0"},
            {"mode": "🚌 城巴", "route": "B8", "detailZh": "大圍站 ↔ 香園圍口岸（經沙田市中心、大埔廣福，週六日及假日服務）", "detailEn": "Tai Wai / Sha Tin / Tai Po ↔ HYW (Weekends/PH)", "fare": "HK$16.1"},
            {"mode": "🚌 九巴", "route": "B9 / B9A", "detailZh": "B9 屯門站/元朗形點 ($20.2) · B9A 元朗西 ($17.4)", "detailEn": "B9 Tuen Mun/Yuen Long · B9A Yuen Long West", "fare": "HK$17.4–$20.2"},
            {"mode": "🚐 小巴", "route": "專線小巴 59S", "detailZh": "上水站 ↔ 香園圍口岸（經粉嶺聯和墟）", "detailEn": "Sheung Shui Stn ↔ Heung Yuen Wai", "fare": "HK$9.9"},
            {"mode": "🅿️ 泊車/的士", "route": "口岸公眾停車場 + 的士", "detailZh": "首個支援私家車預約泊車及單車/行人直達過關口岸 · 紅/綠的直達", "detailEn": "Pre-booked public carpark + Red/Green Taxis", "fare": "時租/按錶"},
        ],
    },
    {
        "code": "HZM", "csvName": "Hong Kong-Zhuhai-Macao Bridge", "type": "road",
        "zh": "港珠澳大橋香港口岸", "en": "HZMB Hong Kong Port",
        "lat": 22.3164, "lng": 113.9512,
        "hoursZh": "24 小時通關", "hoursEn": "Open 24 Hours",
        "transportZh": "金巴 24h · 嶼巴 B4/B6 · 城巴 B5 · 全港 A線機場巴士", "transportEn": "HZMB Gold Bus · B4/B5/B6 · All A-Buses",
        "transports": [
            {"mode": "🚌 金巴", "route": "HZMB 穿梭巴士 (24h)", "detailZh": "24小時直達珠海口岸／澳門口岸（約 40 分鐘車程）", "detailEn": "24/7 Shuttle to Zhuhai / Macau Ports (~40 min)", "fare": "日 $65 / 夜 $70"},
            {"mode": "🚌 嶼巴/城巴", "route": "B4 / B5 / B6", "detailZh": "B4 機場客運大樓 ($8.6) · B5 欣澳站/迪士尼 ($6.1) · B6 東涌站/滿東 ($8.0)", "detailEn": "B4 Airport · B5 Sunny Bay · B6 Tung Chung", "fare": "HK$6.1–$8.6"},
            {"mode": "🚌 機場快線", "route": "城巴/龍運 A線 & NA通宵線", "detailZh": "A11/A21/A22/A29/A31/A33X/A36/A41/A43 等全港港九新界直達", "detailEn": "Direct Cityflyer & Long Win A/NA buses citywide", "fare": "HK$15.7–$49.7"},
            {"mode": "🚕 的士", "route": "紅的 / 綠的 / 藍的", "detailZh": "三色的士 24 小時均可直達旅檢大樓上落客區", "detailEn": "24/7 Red, Green & Blue Taxis", "fare": "按錶收費"},
        ],
    },
    {
        "code": "HGP", "csvName": "Express Rail Link West Kowloon", "type": "rail",
        "zh": "高鐵西九龍站", "en": "Express Rail Link West Kowloon",
        "lat": 22.3037, "lng": 114.1648,
        "hoursZh": "每日 06:30–23:30", "hoursEn": "Daily 06:30–23:30",
        "transportZh": "廣深港高鐵 · 港鐵柯士甸/九龍站 · W2/W3/W4 巴士", "transportEn": "High Speed Rail · Austin/Kowloon MTR · W2/W3/W4",
        "transports": [
            {"mode": "🚄 高鐵", "route": "廣深港高速鐵路", "detailZh": "福田 14分 ($75) · 深圳北 18分 ($82) · 廣州南 47分 ($236) · 直達全國 80+ 站", "detailEn": "Futian 14m · Shenzhen N 18m · Guangzhou S 47m", "fare": "HK$75起"},
            {"mode": "🚆 港鐵", "route": "柯士甸站 / 九龍站", "detailZh": "步行 3 分鐘達屯馬綫柯士甸站 · 步行 6 分鐘達東涌綫/機場快綫九龍站", "detailEn": "3m walk Austin (TML) · 6m walk Kowloon (TCL/AEL)", "fare": "HK$4.9–$105"},
            {"mode": "🚌 巴士", "route": "W2 / W3 / W4 + 佐敦道多線", "detailZh": "W2 觀塘站 · W3 上水/大埔/沙田 · W4 西九故宮 · 另設多條過海及九龍線", "detailEn": "W2 Kwun Tong · W3 Sheung Shui · W4 West Kowloon", "fare": "HK$5.4–$14.5"},
            {"mode": "🚕 的士", "route": "B2 層市區紅的站", "detailZh": "站內 B2 抵港層設大型室內冷氣的士候車處", "detailEn": "Indoor B2 Taxi Stand (Urban Red)", "fare": "按錶收費"},
        ],
    },
    {
        "code": "LMC", "csvName": "Lok Ma Chau", "type": "road",
        "zh": "落馬洲（皇崗口岸）", "en": "Lok Ma Chau (Huanggang)",
        "lat": 22.5150, "lng": 114.0756,
        "hoursZh": "24 小時通關（皇巴士）", "hoursEn": "Open 24 Hours (Yellow Bus)",
        "transportZh": "皇巴士 24h · 全日通跨境巴 · 九巴 276B/N73 · 小巴 44B", "transportEn": "Yellow Bus 24h · 24h Coaches · KMB 276B/N73 · GMB 44B",
        "transports": [
            {"mode": "🚌 皇巴士", "route": "落馬洲—皇崗穿梭巴 (24h)", "detailZh": "24小時往返新田皇巴站與深圳皇崗口岸（約 10–15 分鐘一班）", "detailEn": "24/7 Shuttle between San Tin & Huanggang", "fare": "HK$10.0"},
            {"mode": "🚌 跨境巴", "route": "24小時跨境全日通", "detailZh": "直達旺角、尖沙咀、灣仔、荃灣、觀塘、錦上路站（深宵照常服務）", "detailEn": "24/7 Direct Coaches to MK, TST, Wan Chai, TW, KT", "fare": "HK$40–$55"},
            {"mode": "🚌 九巴", "route": "276B / N73 (通宵)", "detailZh": "276B 天水圍 ↔ 上水（經落馬洲轉車站）· N73 通宵往大埔/沙田", "detailEn": "276B TSW-Sheung Shui · N73 Overnight Tai Po/Sha Tin", "fare": "HK$10.1–$19.3"},
            {"mode": "🚐 小巴", "route": "44B / 44B1 / 79S (通宵)", "detailZh": "44B/44B1 24小時往屯門站/碼頭 · 79S 通宵往天水圍", "detailEn": "44B/44B1 24h Tuen Mun · 79S Overnight TSW", "fare": "HK$14.4–$16.6"},
        ],
    },
    {
        "code": "MKT", "csvName": "Man Kam To", "type": "road",
        "zh": "文錦渡管制站", "en": "Man Kam To Control Point",
        "lat": 22.5364, "lng": 114.1292,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "文錦渡快線（上水廣場）· 九巴 73K", "transportEn": "Man Kam To Express (Sheung Shui) · KMB 73K",
        "transports": [
            {"mode": "🚌 過境巴", "route": "文錦渡快線", "detailZh": "上水廣場 ↔ 文錦渡口岸（每 15–20 分鐘一班，直達深圳羅湖區）", "detailEn": "Landmark North (Sheung Shui) ↔ Man Kam To", "fare": "HK$22.0"},
            {"mode": "🚌 九巴", "route": "73K（禁區外）", "detailZh": "上水 ↔ 文錦渡新屋嶺（禁區內須乘搭跨境巴士過關）", "detailEn": "Sheung Shui ↔ Man Kam To (Outside closed area)", "fare": "HK$5.6"},
        ],
    },
    {
        "code": "STK", "csvName": "Sha Tau Kok", "type": "road",
        "zh": "沙頭角管制站", "en": "Sha Tau Kok Control Point",
        "lat": 22.5489, "lng": 114.2233,
        "hoursZh": "旅檢服務暫停開放（重建中）", "hoursEn": "Passenger clearance suspended",
        "transportZh": "只限貨檢（旅檢暫停，請改用香園圍口岸）", "transportEn": "Cargo only (Use Heung Yuen Wai instead)",
        "status": "closed",
        "transports": [
            {"mode": "⛔ 公告", "route": "旅檢暫停開放", "detailZh": "沙頭角口岸正進行重建工程，旅客過境服務暫停；建議改用香園圍（蓮塘）口岸", "detailEn": "Under redevelopment; passenger clearance suspended. Use HYW.", "fare": "—"},
        ],
    },
    {
        "code": "AIR", "csvName": "Airport", "type": "air",
        "zh": "香港國際機場", "en": "Hong Kong International Airport",
        "lat": 22.3156, "lng": 113.9364,
        "hoursZh": "24 小時通關", "hoursEn": "Open 24 Hours",
        "transportZh": "機場快綫 · 67條機場巴士 · S1/S56/S64 · 海天快船", "transportEn": "Airport Express · 67 Bus Routes · S1/S64 · SkyPier",
        "transports": [
            {"mode": "🚆 機鐵", "route": "機場快綫 (24分鐘往中環)", "detailZh": "青衣 $73 · 九龍 $105 · 香港 $115 · 博覽館 $6（八達通免費接駁港鐵）", "detailEn": "Tsing Yi $73 · Kowloon $105 · HK $115 · Expo $6", "fare": "HK$73–$115"},
            {"mode": "🚌 巴士", "route": "67 條 A / E / N / NA 線", "detailZh": "城巴 A10–A29 ($34.6–$49.7) · 龍運 A30–A47X ($15.7–$32.4) · 平價 E線 ($11.2起)", "detailEn": "Cityflyer A10-A29 · Long Win A30-A47X · Budget E-routes", "fare": "HK$11.2–$49.7"},
            {"mode": "🚌 穿梭", "route": "S1 / S56 / S64 (往東涌站)", "detailZh": "5–10 分鐘一班直達東涌港鐵站，轉東涌綫出市區最抵", "detailEn": "Frequent shuttle to Tung Chung MTR", "fare": "HK$3.7–$3.8"},
            {"mode": "⛴️ 快船", "route": "海天中轉大樓 SkyPier", "detailZh": "禁區快船直達深圳蛇口、澳門、中山、東莞虎門、廣州南沙", "detailEn": "GBA Fast Ferries (Shekou, Macau, Zhongshan, Nansha)", "fare": "HK$175–$280"},
        ],
    },
    {
        "code": "MAC", "csvName": "Macau Ferry Terminal", "type": "sea",
        "zh": "港澳客輪碼頭（上環信德）", "en": "Macau Ferry Terminal (Sheung Wan)",
        "lat": 22.2889, "lng": 114.1522,
        "hoursZh": "每日 07:00–23:59", "hoursEn": "Daily 07:00–23:59",
        "transportZh": "噴射飛航/金光飛航 · 港鐵上環站 · 電車 · 多線巴士", "transportEn": "TurboJET/Cotai · MTR Sheung Wan · Tram · Buses",
        "transports": [
            {"mode": "⛴️ 客輪", "route": "噴射飛航 / 金光飛航", "detailZh": "往澳門外港／氹仔客運碼頭（約 55 分鐘航程，日航 $175 / 夜航 $220）", "detailEn": "Macau Outer Harbour / Taipa (~55 min)", "fare": "HK$175–$220"},
            {"mode": "⛴️ 客輪", "route": "珠江客運 CKS", "detailZh": "往珠海九洲港、深圳蛇口、中山港", "detailEn": "Zhuhai Jiuzhou, Shenzhen Shekou, Zhongshan", "fare": "HK$130–$220"},
            {"mode": "🚆 港鐵", "route": "港島綫 上環站 D 出口", "detailZh": "直通室內行人天橋連接信德中心商場及碼頭售票大堂", "detailEn": "MTR Island Line Sheung Wan Exit D direct", "fare": "HK$4.9–$16.5"},
            {"mode": "🚃 電車/巴", "route": "電車總站 + 干諾道中多線", "detailZh": "香港電車 ($3.3) · 城巴 A11 / E11 / 101 / 111 / 905 / 914 等", "detailEn": "HK Tram ($3.3) · CTB/KMB A11, E11, 101, 905", "fare": "HK$3.3–$41.9"},
        ],
    },
    {
        "code": "CFT", "csvName": "China Ferry Terminal", "type": "sea",
        "zh": "中國客運碼頭（中港城）", "en": "China Ferry Terminal (TST)",
        "lat": 22.2995, "lng": 114.1674,
        "hoursZh": "每日 07:00–22:00", "hoursEn": "Daily 07:00–22:00",
        "transportZh": "珠江客運/噴射飛航 · 港鐵柯士甸/尖沙咀站 · 中港城巴士總站", "transportEn": "CKS/TurboJET · MTR Austin/TST · China HK City Bus",
        "transports": [
            {"mode": "⛴️ 客輪", "route": "珠江客運 CKS / 噴射飛航", "detailZh": "往澳門氹仔、中山、珠海、順德、廣州南沙、深圳機場碼頭", "detailEn": "Macau Taipa, Zhongshan, Zhuhai, Shunde, SZX Airport", "fare": "HK$175–$240"},
            {"mode": "🚆 港鐵", "route": "柯士甸站 F / 尖沙咀站 A1", "detailZh": "步行 5 分鐘達屯馬綫柯士甸站 · 步行 7 分鐘達荃灣綫尖沙咀站", "detailEn": "5m walk Austin (TML) · 7m walk TST (TWL)", "fare": "HK$4.9–$27.8"},
            {"mode": "🚌 巴士", "route": "中港城總站 / 廣東道", "detailZh": "城巴 A21 / 九巴 3C / 14 / 238X / 260X / 268B / 271 等多條路線", "detailEn": "CTB A21 · KMB 3C, 14, 238X, 260X, 268B, 271", "fare": "HK$5.4–$34.6"},
        ],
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
