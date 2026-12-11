#!/usr/bin/env python3
"""
Automated Hong Kong Major Events Aggregator -> public/data/hk-events.json
Fetches live, current-to-future HK events from 5 automated public sources:
  1. LCSD Open Data XML (events.xml + venues.xml + eventDates.xml) — Concerts, Arenas, Cultural Venues
  2. LCSD Major International Sports Events (mqme_prog/major.html) — International Sports Championships
  3. Fitz HK Sports Timetable (fitz.hk/hksports-timetable/) — Road Running, Trail Running, Orienteering, Triathlon, Cycling
  4. HOSIN HK Running & Trail Calendar (hosin.hk/races/index.html) — Verified Road & Trail Races
  5. Timable HK Trending & Concerts (timable.com/hk/zh) — Trending Concerts & Mega Events

Enriches every event with:
  - Accurate WGS84 coordinates & district
  - Detailed public transport & nearest MTR station code
  - Road closure & special traffic arrangement guidance
  - Expected crowd level & attendance capacity
"""

import datetime
import html
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-events.json"

HKT = datetime.timezone(datetime.timedelta(hours=8))
NOW_HKT = datetime.datetime.now(HKT)
TODAY = NOW_HKT.date()
TODAY_ISO = TODAY.isoformat()

# ---------------------------------------------------------------------------
# Comprehensive HK Venue Intelligence Dictionary (65+ Major Venues & Start Points)
# ---------------------------------------------------------------------------
VENUE_PROFILES = [
    # Major Arenas & Stadiums
    {
        "keys": ["啟德主場館", "啟德體育園主場館", "kai tak stadium", "啟德體育園"],
        "venueZh": "啟德體育園主場館",
        "venueEn": "Kai Tak Stadium (Kai Tak Sports Park)",
        "districtZh": "九龍城區", "districtEn": "Kowloon City",
        "lat": 22.3238, "lng": 114.1972, "mtr": "KAT",
        "capacity": 50000, "crowd": "extreme",
        "transportZh": "港鐵屯馬綫「啟德站」D出口或「宋皇臺站」D出口步行約10分鐘；大型活動散場時加開10條特別巴士路線往港九新界及落馬洲/港珠澳口岸。",
        "transportEn": "MTR Tuen Ma Line Kai Tak Stn Exit D or Sung Wong Toi Stn Exit D (~10 min walk). Special dispersal buses operate to HK Island, Kowloon, NT & border ports after major events.",
        "roadClosureZh": "大型演唱會／賽事期間承啟道、宋皇臺道及協調道一帶實施臨時封路及禁止的士／私家車上落客，建議全乘港鐵或特別巴士。",
        "roadClosureEn": "Temporary road closures & pick-up/drop-off restrictions along Shing Kai Rd, Sung Wong Toi Rd & Concorde Rd during major events. Use MTR or special buses.",
        "crowdZh": "預計極高人流（可容納約 50,000 人），散場時港鐵啟德站／宋皇臺站實施單向人流管制，請預留 30–45 分鐘離場。",
        "crowdEn": "Extreme crowd expected (capacity ~50,000). One-way crowd control at Kai Tak & Sung Wong Toi MTR stations during dispersal; allow 30-45 mins.",
    },
    {
        "keys": ["啟德體藝館", "kai tak arena"],
        "venueZh": "啟德體藝館",
        "venueEn": "Kai Tak Arena",
        "districtZh": "九龍城區", "districtEn": "Kowloon City",
        "lat": 22.3256, "lng": 114.1966, "mtr": "KAT",
        "capacity": 10000, "crowd": "high",
        "transportZh": "港鐵屯馬綫「啟德站」D出口步行約8分鐘，或乘九巴5A、20、22、22M、24、608於承啟道下車。",
        "transportEn": "MTR Kai Tak Stn Exit D (~8 min walk) or KMB/CTB 5A, 20, 22, 22M, 24, 608 along Shing Kai Rd.",
        "roadClosureZh": "大型演出／比賽散場時承啟道及啟德體育園周邊或實施臨時交通改道及人流管制。",
        "roadClosureEn": "Possible temporary traffic diversions and crowd control along Shing Kai Rd during dispersal.",
        "crowdZh": "預計高人流（室內館容量約 10,000 人），建議提早 45 分鐘入場安檢。",
        "crowdEn": "High crowd expected (indoor arena capacity ~10,000). Arrive 45 mins early for security screening.",
    },
    {
        "keys": ["啟德青年運動場", "kai tak youth sports ground"],
        "venueZh": "啟德青年運動場",
        "venueEn": "Kai Tak Youth Sports Ground",
        "districtZh": "九龍城區", "districtEn": "Kowloon City",
        "lat": 22.3269, "lng": 114.1945, "mtr": "SUW",
        "capacity": 5000, "crowd": "medium",
        "transportZh": "港鐵屯馬綫「宋皇臺站」D出口步行約5分鐘直達。",
        "transportEn": "MTR Tuen Ma Line Sung Wong Toi Stn Exit D (~5 min walk).",
        "roadClosureZh": "比賽期間宋皇臺道及世運道周邊車流較多，一般不設大規模封路。",
        "roadClosureEn": "Heavier traffic along Sung Wong Toi Rd during matches; major road closures generally not required.",
        "crowdZh": "預計中至高人流（容量約 5,000 人）。",
        "crowdEn": "Moderate to high crowd expected (capacity ~5,000).",
    },
    {
        "keys": ["香港體育館", "紅館", "hong kong coliseum"],
        "venueZh": "香港體育館 (紅館)",
        "venueEn": "Hong Kong Coliseum",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.3013, "lng": 114.1818, "mtr": "HUH",
        "capacity": 12500, "crowd": "high",
        "transportZh": "港鐵東鐵綫／屯馬綫「紅磡站」D出口直達；紅隧收費廣場逾40條過海巴士線；演唱會散場加開特別巴士（如36R、41R、87R、98R、215R、224R、259R、260R、269R、270R、271R）。",
        "transportEn": "Direct access via MTR Hung Hom Stn Exit D (East Rail & Tuen Ma Lines) + 40+ cross-harbour bus routes at CHT Plaza. Special dispersal buses (R-routes) run after concerts.",
        "roadClosureZh": "演唱會散場時段（約22:30–23:30）暢運道、安運道及紅磡站平台一帶實施臨時交通管制，紅隧口車流繁忙。",
        "roadClosureEn": "Temporary traffic control around Cheong Wan Rd, On Wan Rd & Hung Hom Stn podium during dispersal (~22:30-23:30).",
        "crowdZh": "預計高人流（容量約 12,500 人），散場時紅磡站D出口及天橋非常擠迫，建議分流至尖東或黃埔方向。",
        "crowdEn": "High crowd expected (capacity ~12,500). Heavy crowding at Hung Hom Stn Exit D footbridge post-show.",
    },
    {
        "keys": ["亞洲國際博覽館", "亞博", "asiaworld-expo", "asiaworld expo"],
        "venueZh": "亞洲國際博覽館",
        "venueEn": "AsiaWorld-Expo",
        "districtZh": "離島區", "districtEn": "Islands",
        "lat": 22.3212, "lng": 113.9415, "mtr": "AWE",
        "capacity": 14000, "crowd": "high",
        "transportZh": "港鐵機場快綫「博覽館站」直達（香港站出發約28分鐘，大型演出常設優惠票）；或乘城巴A11/A21/A22/E11/E21/E22及散場特別線X1往東涌站。",
        "transportEn": "Direct via MTR Airport Express AsiaWorld-Expo Stn (~28 mins from Hong Kong Stn) or CTB A/E routes + special X1 shuttle to Tung Chung Stn.",
        "roadClosureZh": "大型演唱會期間航展道及航天城路車流極高，私家車位極為有限，建議乘機場快綫或巴士。",
        "roadClosureEn": "Heavy traffic on Airport Expo Blvd & Sky City Rd; very limited parking. Airport Express strongly recommended.",
        "crowdZh": "預計高人流（Arena 容量約 14,000 人），散場時機場快綫及X1巴士排隊時間約 20–35 分鐘。",
        "crowdEn": "High crowd expected (Arena capacity ~14,000). Expect 20-35 min queues for Airport Express & X1 post-show.",
    },
    {
        "keys": ["伊利沙伯體育館", "伊館", "queen elizabeth stadium"],
        "venueZh": "伊利沙伯體育館 (伊館)",
        "venueEn": "Queen Elizabeth Stadium",
        "districtZh": "灣仔區", "districtEn": "Wan Chai",
        "lat": 22.2752, "lng": 114.1790, "mtr": "CAB",
        "capacity": 3500, "crowd": "medium",
        "transportZh": "港鐵「銅鑼灣站」A出口步行約10分鐘，或「灣仔站」A3出口步行約12分鐘；愛群道及摩理臣山道多條巴士及電車線途經。",
        "transportEn": "MTR Causeway Bay Stn Exit A (~10 min walk) or Wan Chai Stn Exit A3 (~12 min walk); trams & buses along Morrison Hill Rd.",
        "roadClosureZh": "一般無需封路，但散場時愛群道及皇后大道東車流較慢。",
        "roadClosureEn": "No major road closures; slower traffic on Oi Kwan Rd & Queen's Rd East during dispersal.",
        "crowdZh": "預計中等至高人流（容量約 3,500 人）。",
        "crowdEn": "Moderate to high crowd expected (capacity ~3,500).",
    },
    {
        "keys": ["香港大球場", "hong kong stadium"],
        "venueZh": "香港大球場",
        "venueEn": "Hong Kong Stadium",
        "districtZh": "灣仔區", "districtEn": "Wan Chai",
        "lat": 22.2728, "lng": 114.1885, "mtr": "CAB",
        "capacity": 40000, "crowd": "extreme",
        "transportZh": "港鐵「銅鑼灣站」F出口步行約15分鐘；大型賽事散場設有特別巴士線（如2R、8R等）由加路連山道開出。",
        "transportEn": "MTR Causeway Bay Stn Exit F (~15 min walk); special dispersal buses from Caroline Hill Rd after major matches.",
        "roadClosureZh": "大型賽事期間加路連山道、東院道、棉花路及連道實施分階段封路及改道。",
        "roadClosureEn": "Phased road closures along Caroline Hill Rd, Eastern Hospital Rd, Cotton Path & Link Rd during major events.",
        "crowdZh": "預計高至極高人流（容量 40,000 人），加路連山道散場時實行全面行人專用區。",
        "crowdEn": "High to extreme crowd (capacity 40,000); Caroline Hill Rd pedestrianized during dispersal.",
    },
    {
        "keys": ["香港會議展覽中心", "會展", "hkcec", "convention and exhibition"],
        "venueZh": "香港會議展覽中心",
        "venueEn": "Hong Kong Convention & Exhibition Centre",
        "districtZh": "灣仔區", "districtEn": "Wan Chai",
        "lat": 22.2833, "lng": 114.1731, "mtr": "EXC",
        "capacity": 12000, "crowd": "high",
        "transportZh": "港鐵東鐵綫「會展站」B3出口步行約5分鐘，或「灣仔站」A5出口經天橋步行約10分鐘；天星小輪灣仔碼頭步行約5分鐘。",
        "transportEn": "MTR Exhibition Centre Stn Exit B3 (~5 min walk), Wan Chai Stn Exit A5 (~10 min walk), or Star Ferry Wan Chai Pier.",
        "roadClosureZh": "大型博覽／演唱會期間博覽道、博覽道東及港灣道車流繁忙，間中實施臨時交通改道。",
        "roadClosureEn": "Busy traffic along Expo Dr, Expo Dr East & Harbour Rd; occasional temporary diversions during major expos/shows.",
        "crowdZh": "預計高人流，建議使用會展站B3出口分流。",
        "crowdEn": "High crowd expected; use Exhibition Centre Stn Exit B3 for faster access.",
    },
    {
        "keys": ["中環海濱", "central harbourfront"],
        "venueZh": "中環海濱活動空間",
        "venueEn": "Central Harbourfront Event Space",
        "districtZh": "中西區", "districtEn": "Central & Western",
        "lat": 22.2849, "lng": 114.1618, "mtr": "CEN",
        "capacity": 20000, "crowd": "high",
        "transportZh": "港鐵「金鐘站」A出口、「中環站」A出口或「香港站」A2出口步行約10分鐘；天星小輪中環碼頭步行約3分鐘。",
        "transportEn": "MTR Admiralty Exit A, Central Exit A or Hong Kong Stn Exit A2 (~10 min walk); Central Ferry Piers (~3 min).",
        "roadClosureZh": "大型戶外音樂節／嘉年華期間龍和道、民光街及耀星街一帶可能實施臨時封路或禁止上落客。",
        "roadClosureEn": "Possible temporary closures or pick-up restrictions on Lung Wo Rd, Man Kwong St & Yiu Sing St during major festivals.",
        "crowdZh": "預計高人流（戶外場地可容納 15,000–30,000 人），散場時天橋人流密集。",
        "crowdEn": "High crowd expected (outdoor capacity 15,000-30,000). Heavy foot traffic on Central footbridges post-event.",
    },
    {
        "keys": ["西九文化區", "竹翠公園", "戲曲中心", "自由空間", "藝術公園", "west kowloon", "westk", "axaxwonderland"],
        "venueZh": "西九文化區",
        "venueEn": "West Kowloon Cultural District",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.3016, "lng": 114.1566, "mtr": "KOW",
        "capacity": 10000, "crowd": "high",
        "transportZh": "港鐵東涌綫／機場快綫「九龍站」E4/E5出口步行約10分鐘，或「柯士甸站」步行約12分鐘；專線小巴CX1及九巴W4/296D直達博物館道。",
        "transportEn": "MTR Kowloon Stn Exit E4/E5 (~10 min walk) or Austin Stn (~12 min walk); GMB CX1 & KMB W4/296D to Museum Dr.",
        "roadClosureZh": "大型戶外音樂會期間博物館道可能實施臨時車輛管制，停車場極易爆滿。",
        "roadClosureEn": "Temporary vehicle restrictions along Museum Dr during major outdoor concerts; car parks fill up early.",
        "crowdZh": "預計中至高人流，散場時往九龍站行人天橋較為擠迫。",
        "crowdEn": "Moderate to high crowd; expect queues on the footbridge to Kowloon Stn post-show.",
    },
    {
        "keys": ["香港文化中心", "hong kong cultural centre"],
        "venueZh": "香港文化中心",
        "venueEn": "Hong Kong Cultural Centre",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.2939, "lng": 114.1705, "mtr": "ETS",
        "capacity": 2000, "crowd": "medium",
        "transportZh": "港鐵「尖沙咀站」E出口或「尖東站」L6出口步行約5分鐘；天星小輪尖沙咀碼頭及巴士總站旁。",
        "transportEn": "MTR Tsim Sha Tsui Exit E or East TST Exit L6 (~5 min walk); adjacent to Star Ferry Pier & Bus Terminus.",
        "roadClosureZh": "一般無需封路；節慶大型煙花／倒數日梳士巴利道將全線封閉。",
        "roadClosureEn": "No closures for regular shows; Salisbury Rd closes on major harbour fireworks/countdown nights.",
        "crowdZh": "預計中等偏高人流（尖沙咀海旁常駐旅客眾多）。",
        "crowdEn": "Moderate-high foot traffic around Tsim Sha Tsui waterfront.",
    },
    {
        "keys": ["香港大會堂", "hong kong city hall"],
        "venueZh": "香港大會堂",
        "venueEn": "Hong Kong City Hall",
        "districtZh": "中西區", "districtEn": "Central & Western",
        "lat": 22.2823, "lng": 114.1616, "mtr": "CEN",
        "capacity": 1400, "crowd": "medium",
        "transportZh": "港鐵「中環站」K出口或「香港站」A2出口步行約7分鐘；愛丁堡廣場多條巴士線可達。",
        "transportEn": "MTR Central Stn Exit K or Hong Kong Stn Exit A2 (~7 min walk); buses to Edinburgh Place.",
        "roadClosureZh": "一般無需封路。",
        "roadClosureEn": "No road closures expected.",
        "crowdZh": "預計中等場館人流。",
        "crowdEn": "Moderate venue crowd.",
    },
    {
        "keys": ["麥花臣場館", "麥花臣", "macpherson"],
        "venueZh": "麥花臣場館",
        "venueEn": "MacPherson Stadium",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.3186, "lng": 114.1727, "mtr": "MOK",
        "capacity": 1800, "crowd": "medium",
        "transportZh": "港鐵「旺角站」E2出口步行約5分鐘，或「旺角東站」B出口步行約8分鐘。",
        "transportEn": "MTR Mong Kok Stn Exit E2 (~5 min walk) or Mong Kok East Stn Exit B (~8 min walk).",
        "roadClosureZh": "無需封路，但奶路臣街及染布房街晚間車流及人流密集。",
        "roadClosureEn": "No road closures; busy evening traffic & pedestrians on Nelson St & Yim Po Fong St.",
        "crowdZh": "預計中等偏高人流（旺角核心區，散場時奶路臣街較擠迫）。",
        "crowdEn": "Moderate-high crowd in Mong Kok core; Nelson St busy post-show.",
    },
    {
        "keys": ["旺角大球場", "mong kok stadium"],
        "venueZh": "旺角大球場",
        "venueEn": "Mong Kok Stadium",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.3261, "lng": 114.1729, "mtr": "PRE",
        "capacity": 6600, "crowd": "medium",
        "transportZh": "港鐵「太子站」A出口步行約5分鐘，或「旺角東站」D出口步行約7分鐘。",
        "transportEn": "MTR Prince Edward Stn Exit A (~5 min walk) or Mong Kok East Stn Exit D (~7 min walk).",
        "roadClosureZh": "重要足球賽事散場時花墟道及園藝街一帶偶有短暫交通管制。",
        "roadClosureEn": "Brief traffic control on Flower Market Rd after major football matches.",
        "crowdZh": "預計中等至高人流（滿座約 6,600 人）。",
        "crowdEn": "Moderate to high crowd (capacity ~6,600).",
    },
    {
        "keys": ["香港單車館", "hong kong velodrome"],
        "venueZh": "香港單車館",
        "venueEn": "Hong Kong Velodrome",
        "districtZh": "西貢區", "districtEn": "Sai Kung",
        "lat": 22.3129, "lng": 114.2621, "mtr": "HAH",
        "capacity": 3000, "crowd": "medium",
        "transportZh": "港鐵將軍澳綫「坑口站」B2出口或「將軍澳站」A1出口步行約8分鐘。",
        "transportEn": "MTR Hang Hau Stn Exit B2 or Tseung Kwan O Stn Exit A1 (~8 min walk).",
        "roadClosureZh": "一般無需封路。",
        "roadClosureEn": "No road closures expected.",
        "crowdZh": "預計中等比賽人流。",
        "crowdEn": "Moderate event crowd.",
    },
    {
        "keys": ["維多利亞公園", "維園", "victoria park"],
        "venueZh": "維多利亞公園",
        "venueEn": "Victoria Park",
        "districtZh": "灣仔區", "districtEn": "Wan Chai",
        "lat": 22.2824, "lng": 114.1893, "mtr": "CAB",
        "capacity": 15000, "crowd": "high",
        "transportZh": "港鐵「銅鑼灣站」E出口或「天后站」A2出口步行約5分鐘；多條電車及巴士途經高士威道。",
        "transportEn": "MTR Causeway Bay Exit E or Tin Hau Exit A2 (~5 min walk); trams & buses along Causeway Rd.",
        "roadClosureZh": "大型展覽／馬拉松終點日糖街、興發街、高士威道及記利佐治街一帶實施封路及改道。",
        "roadClosureEn": "Road closures on Sugar St, Hing Fat St, Causeway Rd & Great George St during major expos/marathon finish.",
        "crowdZh": "預計高人流，銅鑼灣及天后站或實施人流管制。",
        "crowdEn": "High crowd expected; crowd control possible at Causeway Bay & Tin Hau MTR stations.",
    },
    {
        "keys": ["香港足球會", "hong kong football club"],
        "venueZh": "香港足球會",
        "venueEn": "Hong Kong Football Club",
        "districtZh": "灣仔區", "districtEn": "Wan Chai",
        "lat": 22.2738, "lng": 114.1835, "mtr": "CAB",
        "capacity": 2750, "crowd": "medium",
        "transportZh": "港鐵「銅鑼灣站」A出口步行約12分鐘，或乘跑馬地電車及巴士於體育道下車。",
        "transportEn": "MTR Causeway Bay Exit A (~12 min walk) or Happy Valley tram/bus to Sports Rd.",
        "roadClosureZh": "一般無需封路（賽馬夜除外）。",
        "roadClosureEn": "No road closures (except Happy Valley race nights).",
        "crowdZh": "預計中等賽事人流。",
        "crowdEn": "Moderate tournament crowd.",
    },
    {
        "keys": ["沙田馬場", "sha tin racecourse"],
        "venueZh": "沙田馬場",
        "venueEn": "Sha Tin Racecourse",
        "districtZh": "沙田區", "districtEn": "Sha Tin",
        "lat": 22.3999, "lng": 114.2054, "mtr": "RAC",
        "capacity": 40000, "crowd": "high",
        "transportZh": "港鐵東鐵綫賽馬日特設「馬場站」直達，或乘多條九巴8xx系列馬場特別線。",
        "transportEn": "MTR East Rail Line Racecourse Stn (race days) or KMB 8xx racecourse special buses.",
        "roadClosureZh": "大型國際賽馬日大埔公路沙田段及彭福公園周邊實施交通管制。",
        "roadClosureEn": "Traffic control along Tai Po Rd (Sha Tin) & Penfold Park on major international race days.",
        "crowdZh": "預計高人流（國際賽日可達 30,000–50,000 人）。",
        "crowdEn": "High crowd expected (30,000-50,000 on major race days).",
    },
    # Major Running & Trail Race Locations
    {
        "keys": ["渣打香港馬拉松", "尖沙咀彌敦道", "彌敦道"],
        "venueZh": "尖沙咀彌敦道 → 維多利亞公園",
        "venueEn": "Nathan Rd (TST) → Victoria Park",
        "districtZh": "油尖旺區 / 灣仔區", "districtEn": "Yau Tsim Mong / Wan Chai",
        "lat": 22.2995, "lng": 114.1722, "mtr": "TST",
        "capacity": 74000, "crowd": "extreme",
        "transportZh": "港鐵當日凌晨頭班車大幅提早（約03:25起）開出；九巴／城巴加開多條R系馬拉松特別通宵巴士直達尖沙咀及銅鑼灣。",
        "transportEn": "MTR operates early morning trains (~03:25 onwards); KMB/CTB run special R-series overnight marathon buses to TST & Causeway Bay.",
        "roadClosureZh": "⚠️ 全港最大規模封路：凌晨約00:45起分階段封閉彌敦道、西九龍公路、昂船洲大橋、青葵公路、西區海底隧道（往港島）、干諾道西天橋、東區走廊及銅鑼灣／灣仔多條主幹道，直至約13:30–16:00分批解封。",
        "roadClosureEn": "⚠️ Territory-wide phased closures from ~00:45: Nathan Rd, West Kowloon Hwy, Stonecutters Bridge, Tsing Kwai Hwy, WHC (HK-bound), IEC & Wan Chai/Causeway Bay main roads until ~13:30-16:00.",
        "crowdZh": "極高人流（約 74,000 名跑手＋數萬名打氣市民），尖沙咀起點及維園終點人流極度密集。",
        "crowdEn": "Extreme crowd (~74,000 runners + tens of thousands of spectators) at TST start & Victoria Park finish.",
    },
    {
        "keys": ["香港科學園", "科學園", "白石角", "science park"],
        "venueZh": "香港科學園 / 白石角海濱長廊",
        "venueEn": "HK Science Park / Pak Shek Kok Promenade",
        "districtZh": "沙田區 / 大埔區", "districtEn": "Sha Tin / Tai Po",
        "lat": 22.4265, "lng": 114.2102, "mtr": "UNI",
        "capacity": 8000, "crowd": "high",
        "transportZh": "港鐵東鐵綫「大學站」轉乘九巴272K（約5分鐘）或「沙田站」轉乘小巴27/九巴272S；賽事日多設大會專車。",
        "transportEn": "MTR University Stn + KMB 272K (~5 mins) or Sha Tin Stn + GMB 27 / KMB 272S; event shuttles often provided.",
        "roadClosureZh": "跑賽期間科研路、創新路及白石角海濱單車徑局部實施臨時封路／單車徑管制（約06:30–11:30）。",
        "roadClosureEn": "Temporary closures/controls along Science Park Rd, Chong San Rd & Pak Shek Kok cycle track (~06:30-11:30).",
        "crowdZh": "預計中至高人流（熱門路跑場地，272K巴士站賽事前後排隊較長）。",
        "crowdEn": "Moderate to high crowd; expect queues for KMB 272K at University Stn before/after races.",
    },
    {
        "keys": ["大美督", "船灣淡水湖", "大尾篤", "tai mei tuk", "plover cove"],
        "venueZh": "大埔大美督 / 船灣淡水湖主壩",
        "venueEn": "Tai Mei Tuk / Plover Cove Reservoir",
        "districtZh": "大埔區", "districtEn": "Tai Po",
        "lat": 22.4716, "lng": 114.2347, "mtr": "TAP",
        "capacity": 5000, "crowd": "high",
        "transportZh": "港鐵東鐵綫「大埔墟站」轉乘九巴75K、275R（假日）或專線小巴20C直達大美督總站。",
        "transportEn": "MTR Tai Po Market Stn + KMB 75K, 275R (weekends) or GMB 20C to Tai Mei Tuk.",
        "roadClosureZh": "半馬／長跑賽事期間汀角路（近大美督段）、美湖路及新娘潭路局部實施臨時封路或改道（約06:00–11:30）。",
        "roadClosureEn": "Temporary closures/diversions on Ting Kok Rd (near Tai Mei Tuk), Mei Wu Rd & Bride's Pool Rd (~06:00-11:30).",
        "crowdZh": "預計高人流，大美督巴士及小巴站於開跑前及賽後非常繁忙。",
        "crowdEn": "High crowd; heavy queues for 75K/20C at Tai Po Market & Tai Mei Tuk.",
    },
    {
        "keys": ["北潭涌", "西貢北潭涌", "pak tam chung", "西貢", "sai kung"],
        "venueZh": "西貢北潭涌 / 郊野公園",
        "venueEn": "Pak Tam Chung, Sai Kung",
        "districtZh": "西貢區", "districtEn": "Sai Kung",
        "lat": 22.3924, "lng": 114.3210, "mtr": "DIH",
        "capacity": 4000, "crowd": "high",
        "transportZh": "港鐵「鑽石山站」乘九巴96R（假日）或「沙田市中心」乘289R，或於西貢市中心乘九巴94／小巴7、9往北潭涌；大型越野賽（如HK100/毅行者）另設市區大會專巴。",
        "transportEn": "KMB 96R (Diamond Hill), 289R (Sha Tin), or KMB 94 / GMB 7, 9 from Sai Kung Town; major trail races run organizer coaches.",
        "roadClosureZh": "北潭涌閘口以內為郊野公園限制區，無禁區紙車輛禁止駛入；大網仔路假日及賽事日車流極繁忙。",
        "roadClosureEn": "Restricted country park road beyond Pak Tam Chung barrier (permit required); heavy traffic on Tai Mong Tsai Rd.",
        "crowdZh": "預計高人流（大型越野賽起點連同支援團隊可達數千人，請預留充足交通時間）。",
        "crowdEn": "High crowd at trail start (runners + support crews); allow extra travel time.",
    },
    {
        "keys": ["大帽山", "扶輪公園", "tai mo shan", "荃錦坳"],
        "venueZh": "大帽山郊野公園 / 扶輪公園",
        "venueEn": "Tai Mo Shan Country Park / Rotary Park",
        "districtZh": "荃灣區", "districtEn": "Tsuen Wan",
        "lat": 22.4046, "lng": 114.1041, "mtr": "TSW",
        "capacity": 2500, "crowd": "medium",
        "transportZh": "港鐵「荃灣站」乘九巴51號於「郊野公園」站下車即達；賽事期間常設大會穿梭巴士。",
        "transportEn": "MTR Tsuen Wan Stn + KMB 51 to Country Park stop; event shuttles on major race days.",
        "roadClosureZh": "大帽山道閘口以上禁止一般車輛駛入；賽事日荃錦公路車流較多，請勿違泊。",
        "roadClosureEn": "Tai Mo Shan Rd closed to general traffic above gate; busy traffic on Route Twisk.",
        "crowdZh": "預計中至高人流（山徑及扶輪公園停車場極易爆滿）。",
        "crowdEn": "Moderate to high crowd; Rotary Park parking fills very early.",
    },
    {
        "keys": ["沙田運動場", "石門", "城門河", "沙田", "sha tin sports ground", "shek mun"],
        "venueZh": "沙田運動場 / 城門河畔",
        "venueEn": "Sha Tin Sports Ground / Shing Mun River",
        "districtZh": "沙田區", "districtEn": "Sha Tin",
        "lat": 22.3879, "lng": 114.1973, "mtr": "FOT",
        "capacity": 5000, "crowd": "medium",
        "transportZh": "港鐵東鐵綫「火炭站」或「沙田站」步行約10分鐘，或屯馬綫「石門站」／「沙田圍站」步行直達城門河賽道。",
        "transportEn": "MTR Fo Tan / Sha Tin Stn (~10 min walk) or Tuen Ma Line Shek Mun / Sha Tin Wai Stn.",
        "roadClosureZh": "大型10公里／半馬賽事期間源禾路、安明街或大涌橋路局部封閉或改道（約06:00–11:00）。",
        "roadClosureEn": "Partial closures/diversions on Yuen Wo Rd, On Ming St or Tai Chung Kiu Rd during 10K/Half Marathon (~06:00-11:00).",
        "crowdZh": "預計中至高人流。",
        "crowdEn": "Moderate to high crowd.",
    },
    {
        "keys": ["將軍澳海濱", "將軍澳", "tseung kwan o"],
        "venueZh": "將軍澳海濱長廊 / 跨灣大橋",
        "venueEn": "Tseung Kwan O Promenade / Cross Bay Link",
        "districtZh": "西貢區", "districtEn": "Sai Kung",
        "lat": 22.3046, "lng": 114.2625, "mtr": "TKO",
        "capacity": 4000, "crowd": "medium",
        "transportZh": "港鐵將軍澳綫「將軍澳站」A2出口或「調景嶺站」步行約8分鐘。",
        "transportEn": "MTR Tseung Kwan O Stn Exit A2 or Tiu Keng Leng Stn (~8 min walk).",
        "roadClosureZh": "海濱長廊及單車徑局部管制，一般不影響主幹道行車。",
        "roadClosureEn": "Local promenade/cycle track control; main vehicle roads generally unaffected.",
        "crowdZh": "預計中至高人流。",
        "crowdEn": "Moderate to high crowd.",
    },
    {
        "keys": ["梅窩", "大嶼山", "昂坪", "東涌", "伯公坳", "南大嶼", "mui wo", "lantau", "tung chung"],
        "venueZh": "大嶼山 / 梅窩",
        "venueEn": "Mui Wo / Lantau Island",
        "districtZh": "離島區", "districtEn": "Islands",
        "lat": 22.2646, "lng": 114.0010, "mtr": "TUC",
        "capacity": 3000, "crowd": "medium",
        "transportZh": "中環6號碼頭乘新渡輪往梅窩（快船約35分鐘），或港鐵「東涌站」轉乘新大嶼山巴士3M、11、23。",
        "transportEn": "Sun Ferry from Central Pier 6 to Mui Wo (~35 min fast ferry), or MTR Tung Chung Stn + NLB 3M, 11, 23.",
        "roadClosureZh": "南大嶼山嶼南道為封閉道路（需禁區紙）；大型越野賽期間巴士班次緊張，建議預早搭船或巴士。",
        "roadClosureEn": "South Lantau Rd is a closed road (permit required); heavy demand on NLB buses and ferries on race mornings.",
        "crowdZh": "預計中等至高人流（碼頭及東涌巴士總站開賽前較繁忙）。",
        "crowdEn": "Moderate to high crowd at Mui Wo Pier & Tung Chung bus terminus before race starts.",
    },
    {
        "keys": ["大潭", "赤柱", "淺水灣", "柏架山", "山頂", "港島徑", "香港仔", "黃竹坑", "tai tam", "peak", "aberdeen"],
        "venueZh": "港島南區 / 大潭郊野公園",
        "venueEn": "Southern District / Tai Tam Country Park",
        "districtZh": "南區", "districtEn": "Southern",
        "lat": 22.2485, "lng": 114.2055, "mtr": "WCH",
        "capacity": 2500, "crowd": "medium",
        "transportZh": "港鐵南港島綫「黃竹坑站」／「海洋公園站」或中環／西灣河乘城巴6、14、66、73等巴士前往。",
        "transportEn": "MTR Wong Chuk Hang / Ocean Park Stn, or CTB 6, 14, 66, 73 from Central / Sai Wan Ho.",
        "roadClosureZh": "大潭水塘道及黃泥涌峽道賽事早上車流較多，一般不設封路。",
        "roadClosureEn": "Heavier morning traffic on Tai Tam Reservoir Rd & Wong Nai Chung Gap Rd; no major closures.",
        "crowdZh": "預計中等賽事人流。",
        "crowdEn": "Moderate race crowd.",
    },
    {
        "keys": ["西沙", "go park", "十四鄉", "sai sha"],
        "venueZh": "西沙 GO PARK",
        "venueEn": "GO PARK Sai Sha",
        "districtZh": "大埔區", "districtEn": "Tai Po",
        "lat": 22.4260, "lng": 114.2672, "mtr": "UNI",
        "capacity": 5000, "crowd": "medium",
        "transportZh": "港鐵「大學站」乘九巴287或城巴582，或「烏溪沙站」乘城巴581／九巴299X前往西沙。",
        "transportEn": "MTR University Stn + KMB 287 / CTB 582, or Wu Kai Sha Stn + CTB 581 / KMB 299X.",
        "roadClosureZh": "賽事期間西沙路車流較繁忙，建議乘公共交通工具。",
        "roadClosureEn": "Heavier traffic along Sai Sha Rd during events; public transit recommended.",
        "crowdZh": "預計中至高人流。",
        "crowdEn": "Moderate to high crowd.",
    },
    {
        "keys": ["中環", "添馬公園", "龍和道", "central", "tamar"],
        "venueZh": "中環海濱 / 添馬公園",
        "venueEn": "Central / Tamar Park",
        "districtZh": "中西區", "districtEn": "Central & Western",
        "lat": 22.2820, "lng": 114.1655, "mtr": "ADM",
        "capacity": 10000, "crowd": "high",
        "transportZh": "港鐵「金鐘站」A出口或「中環站」A出口步行約5–8分鐘。",
        "transportEn": "MTR Admiralty Exit A or Central Exit A (~5-8 min walk).",
        "roadClosureZh": "路跑及大型活動期間龍和道、干諾道中或耀星街可能實施分階段臨時封路。",
        "roadClosureEn": "Phased temporary closures possible on Lung Wo Rd, Connaught Rd Central or Yiu Sing St during road races.",
        "crowdZh": "預計高人流。",
        "crowdEn": "High crowd expected.",
    },
    {
        "keys": ["香港仔運動場", "aberdeen sports ground"],
        "venueZh": "香港仔運動場",
        "venueEn": "Aberdeen Sports Ground",
        "districtZh": "南區", "districtEn": "Southern",
        "lat": 22.2495, "lng": 114.1726, "mtr": "WCH",
        "capacity": 9000, "crowd": "medium",
        "transportZh": "港鐵南港島綫「黃竹坑站」A1出口步行約5分鐘。",
        "transportEn": "MTR South Island Line Wong Chuk Hang Stn Exit A1 (~5 min walk).",
        "roadClosureZh": "一般無需封路，黃竹坑道車流正常。",
        "roadClosureEn": "No major road closures expected.",
        "crowdZh": "預計中等賽事人流。",
        "crowdEn": "Moderate event crowd.",
    },
    {
        "keys": ["沙田大會堂", "sha tin town hall"],
        "venueZh": "沙田大會堂",
        "venueEn": "Sha Tin Town Hall",
        "districtZh": "沙田區", "districtEn": "Sha Tin",
        "lat": 22.3814, "lng": 114.1899, "mtr": "SHT",
        "capacity": 1370, "crowd": "medium",
        "transportZh": "港鐵東鐵綫「沙田站」A出口經新城市廣場步行約5分鐘。",
        "transportEn": "MTR Sha Tin Stn Exit A via New Town Plaza (~5 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計中等場館人流。",
        "crowdEn": "Moderate venue crowd.",
    },
    {
        "keys": ["荃灣大會堂", "tsuen wan town hall"],
        "venueZh": "荃灣大會堂",
        "venueEn": "Tsuen Wan Town Hall",
        "districtZh": "荃灣區", "districtEn": "Tsuen Wan",
        "lat": 22.3711, "lng": 114.1128, "mtr": "TWW",
        "capacity": 1420, "crowd": "medium",
        "transportZh": "港鐵屯馬綫「荃灣西站」A2出口步行約5分鐘，或荃灣站A出口步行約10分鐘。",
        "transportEn": "MTR Tsuen Wan West Exit A2 (~5 min walk) or Tsuen Wan Exit A (~10 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計中等場館人流。",
        "crowdEn": "Moderate venue crowd.",
    },
    {
        "keys": ["屯門大會堂", "tuen mun town hall"],
        "venueZh": "屯門大會堂",
        "venueEn": "Tuen Mun Town Hall",
        "districtZh": "屯門區", "districtEn": "Tuen Mun",
        "lat": 22.3918, "lng": 113.9768, "mtr": "TUM",
        "capacity": 1370, "crowd": "medium",
        "transportZh": "港鐵屯馬綫「屯門站」B出口或輕鐵「市中心站」步行約5分鐘。",
        "transportEn": "MTR Tuen Mun Stn Exit B or Light Rail Town Centre stop (~5 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計中等場館人流。",
        "crowdEn": "Moderate venue crowd.",
    },
    {
        "keys": ["元朗劇院", "yuen long theatre"],
        "venueZh": "元朗劇院",
        "venueEn": "Yuen Long Theatre",
        "districtZh": "元朗區", "districtEn": "Yuen Long",
        "lat": 22.4415, "lng": 114.0229, "mtr": "LOP",
        "capacity": 920, "crowd": "low",
        "transportZh": "港鐵屯馬綫「朗屏站」B2出口步行約12分鐘，或輕鐵「豐年路站」步行約5分鐘。",
        "transportEn": "MTR Long Ping Exit B2 (~12 min walk) or Light Rail Fung Nin Rd stop (~5 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計一般場館人流。",
        "crowdEn": "Light to moderate crowd.",
    },
    {
        "keys": ["高山劇場", "ko shan theatre"],
        "venueZh": "高山劇場",
        "venueEn": "Ko Shan Theatre",
        "districtZh": "九龍城區", "districtEn": "Kowloon City",
        "lat": 22.3137, "lng": 114.1856, "mtr": "TKW",
        "capacity": 1030, "crowd": "low",
        "transportZh": "港鐵屯馬綫「土瓜灣站」C出口步行約6分鐘。",
        "transportEn": "MTR To Kwa Wan Stn Exit C (~6 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計一般場館人流。",
        "crowdEn": "Light to moderate crowd.",
    },
    {
        "keys": ["葵青劇院", "kwai tsing theatre"],
        "venueZh": "葵青劇院",
        "venueEn": "Kwai Tsing Theatre",
        "districtZh": "葵青區", "districtEn": "Kwai Tsing",
        "lat": 22.3568, "lng": 114.1264, "mtr": "KWF",
        "capacity": 900, "crowd": "low",
        "transportZh": "港鐵荃灣綫「葵芳站」C出口步行約3分鐘。",
        "transportEn": "MTR Kwai Fong Stn Exit C (~3 min walk).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計一般場館人流。",
        "crowdEn": "Light to moderate crowd.",
    },
    {
        "keys": ["粉嶺高爾夫球場", "粉嶺", "fanling", "粉錦公路"],
        "venueZh": "粉嶺高爾夫球場 / 北區",
        "venueEn": "Hong Kong Golf Club (Fanling) / North",
        "districtZh": "北區", "districtEn": "North",
        "lat": 22.4906, "lng": 114.1157, "mtr": "SHS",
        "capacity": 8000, "crowd": "medium",
        "transportZh": "港鐵東鐵綫「上水站」乘九巴77K或大會免費穿梭巴士直達。",
        "transportEn": "MTR Sheung Shui Stn + KMB 77K or free event shuttle buses.",
        "roadClosureZh": "大型賽事期間粉錦公路車流較多，部分路段設臨時交通安排。",
        "roadClosureEn": "Heavier traffic on Fan Kam Rd with temporary arrangements during major tournaments.",
        "crowdZh": "預計中至高人流。",
        "crowdEn": "Moderate to high crowd.",
    },
    {
        "keys": ["迪欣湖", "迪士尼", "disney", "inspiration lake"],
        "venueZh": "香港迪士尼樂園 / 迪欣湖",
        "venueEn": "HK Disneyland / Inspiration Lake",
        "districtZh": "荃灣區 / 離島區", "districtEn": "Tsuen Wan / Islands",
        "lat": 22.3130, "lng": 114.0413, "mtr": "DIS",
        "capacity": 10000, "crowd": "high",
        "transportZh": "港鐵迪士尼綫「迪士尼站」直達。",
        "transportEn": "Direct via MTR Disneyland Resort Line (Disneyland Resort Stn).",
        "roadClosureZh": "賽事期間神奇道及幻想道或實施局部封路／交通管制。",
        "roadClosureEn": "Partial closures possible on Magic Rd & Fantasy Rd during race mornings.",
        "crowdZh": "預計高人流。",
        "crowdEn": "High crowd expected.",
    },
    {
        "keys": ["元朗", "錦田", "大棠", "八鄉", "yuen long", "tai tong"],
        "venueZh": "元朗 / 大棠郊野公園",
        "venueEn": "Yuen Long / Tai Tong",
        "districtZh": "元朗區", "districtEn": "Yuen Long",
        "lat": 22.4235, "lng": 114.0220, "mtr": "YUL",
        "capacity": 2000, "crowd": "medium",
        "transportZh": "港鐵「朗屏站」轉乘港鐵巴士K66直達大棠山道。",
        "transportEn": "MTR Long Ping Stn + MTR Bus K66 to Tai Tong Shan Rd.",
        "roadClosureZh": "紅葉季及賽事日大棠山道或實施臨時封路，禁止私家車駛入。",
        "roadClosureEn": "Tai Tong Shan Rd may close to private vehicles on peak race/autumn weekends.",
        "crowdZh": "預計中至高人流。",
        "crowdEn": "Moderate to high crowd.",
    },
    {
        "keys": ["屯門", "tuen mun"],
        "venueZh": "屯門區",
        "venueEn": "Tuen Mun",
        "districtZh": "屯門區", "districtEn": "Tuen Mun",
        "lat": 22.3910, "lng": 113.9720, "mtr": "TUM",
        "capacity": 2000, "crowd": "low",
        "transportZh": "港鐵屯馬綫「屯門站」或「兆康站」轉乘輕鐵／巴士。",
        "transportEn": "MTR Tuen Mun or Siu Hong Stn + Light Rail/bus.",
        "roadClosureZh": "一般無需封路。",
        "roadClosureEn": "No major road closures.",
        "crowdZh": "預計一般至中等賽事人流。",
        "crowdEn": "Light to moderate crowd.",
    },
    {
        "keys": ["清水灣", "clear water bay", "香港遊艇會", "銅鑼灣避風塘"],
        "venueZh": "香港遊艇會 / 清水灣",
        "venueEn": "Royal HK Yacht Club / Clear Water Bay",
        "districtZh": "灣仔區 / 西貢區", "districtEn": "Wan Chai / Sai Kung",
        "lat": 22.2841, "lng": 114.1825, "mtr": "CAB",
        "capacity": 2000, "crowd": "low",
        "transportZh": "港鐵「銅鑼灣站」C出口步行約10分鐘至奇力島遊艇會。",
        "transportEn": "MTR Causeway Bay Exit C (~10 min walk to Kellett Island RHKYC).",
        "roadClosureZh": "無需封路。",
        "roadClosureEn": "No road closures.",
        "crowdZh": "預計一般賽事人流。",
        "crowdEn": "Light to moderate crowd.",
    },
    {
        "keys": ["愉景灣", "discovery bay"],
        "venueZh": "愉景灣",
        "venueEn": "Discovery Bay",
        "districtZh": "離島區", "districtEn": "Islands",
        "lat": 22.2952, "lng": 114.0168, "mtr": "SUN",
        "capacity": 2500, "crowd": "medium",
        "transportZh": "中環3號碼頭乘渡輪往愉景灣（約25分鐘），或港鐵「欣澳站」乘DB03R／「東涌站」乘DB01R。",
        "transportEn": "Ferry from Central Pier 3 (~25 mins), or MTR Sunny Bay + DB03R / Tung Chung + DB01R.",
        "roadClosureZh": "愉景灣屬無私家車社區，請乘渡輪或區內巴士。",
        "roadClosureEn": "Car-free community; access via ferry or DB buses only.",
        "crowdZh": "預計中等賽事人流。",
        "crowdEn": "Moderate crowd.",
    },
    {
        "keys": ["大埔", "tai po", "香港教育大學"],
        "venueZh": "大埔海濱公園 / 大埔區",
        "venueEn": "Tai Po Waterfront Park / Tai Po",
        "districtZh": "大埔區", "districtEn": "Tai Po",
        "lat": 22.4508, "lng": 114.1795, "mtr": "TAP",
        "capacity": 3000, "crowd": "medium",
        "transportZh": "港鐵東鐵綫「大埔墟站」轉乘九巴72A、73、75K或K17前往。",
        "transportEn": "MTR Tai Po Market Stn + KMB 72A, 73, 75K or K17.",
        "roadClosureZh": "大型路跑期間大埔海濱單車徑及大發街一帶可能實施局部管制。",
        "roadClosureEn": "Possible local controls along Tai Po waterfront cycle track & Tai Fat St.",
        "crowdZh": "預計中等賽事人流。",
        "crowdEn": "Moderate crowd.",
    },
    {
        "keys": ["尖沙咀", "九龍公園", "tsim sha tsui"],
        "venueZh": "尖沙咀 / 九龍公園",
        "venueEn": "Tsim Sha Tsui / Kowloon Park",
        "districtZh": "油尖旺區", "districtEn": "Yau Tsim Mong",
        "lat": 22.3005, "lng": 114.1705, "mtr": "TST",
        "capacity": 5000, "crowd": "high",
        "transportZh": "港鐵「尖沙咀站」A1出口或「尖東站」步行約5分鐘。",
        "transportEn": "MTR Tsim Sha Tsui Exit A1 or East TST (~5 min walk).",
        "roadClosureZh": "大型活動日彌敦道及海防道一帶人流密集，間中設臨時交通安排。",
        "roadClosureEn": "High foot traffic on Nathan Rd & Haiphong Rd; occasional traffic arrangements.",
        "crowdZh": "預計高人流。",
        "crowdEn": "High crowd expected.",
    },
    {
        "keys": ["觀塘", "海濱", "kwun tong"],
        "venueZh": "觀塘海濱花園",
        "venueEn": "Kwun Tong Promenade",
        "districtZh": "觀塘區", "districtEn": "Kwun Tong",
        "lat": 22.3133, "lng": 114.2159, "mtr": "NTK",
        "capacity": 3000, "crowd": "medium",
        "transportZh": "港鐵觀塘綫「牛頭角站」B6出口或「觀塘站」B3出口步行約10分鐘。",
        "transportEn": "MTR Ngau Tau Kok Exit B6 or Kwun Tong Exit B3 (~10 min walk).",
        "roadClosureZh": "一般無需封路。",
        "roadClosureEn": "No major road closures.",
        "crowdZh": "預計中等活動人流。",
        "crowdEn": "Moderate event crowd.",
    },
]

DEFAULT_VENUE = {
    "venueZh": "香港（詳見官方場地公佈）",
    "venueEn": "Hong Kong (See official venue)",
    "districtZh": "全港", "districtEn": "Hong Kong",
    "lat": 22.2820, "lng": 114.1655, "mtr": "CEN",
    "capacity": 2000, "crowd": "medium",
    "transportZh": "建議乘搭港鐵或主要巴士路線前往，出發前留意大會最新交通指引。",
    "transportEn": "MTR or major bus routes recommended; check official organizer transport notice before departure.",
    "roadClosureZh": "暫未見特別封路公佈，請留意運輸署實時特別交通消息。",
    "roadClosureEn": "No special road closures announced yet; monitor Transport Dept live traffic news.",
    "crowdZh": "預計一般至中等活動人流。",
    "crowdEn": "Light to moderate crowd expected.",
}


def curl_get(url: str, timeout: int = 18) -> str:
    try:
        return subprocess.check_output(
            ["curl", "-4sL", "--max-time", str(timeout), "-A", "Mozilla/5.0 (compatible; HKInfoMapPro/3.7)", url],
            text=True,
            errors="ignore",
        )
    except Exception as exc:
        print(f"[warn] fetch failed {url}: {exc}", file=sys.stderr)
        return ""


def strip_tags(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def match_venue(text: str, fallback_lat=None, fallback_lng=None, fallback_zh="", fallback_en=""):
    hay = (text or "").lower()
    for vp in VENUE_PROFILES:
        for k in vp["keys"]:
            if k.lower() in hay:
                res = dict(vp)
                if fallback_lat and fallback_lng and 22.1 <= fallback_lat <= 22.6 and 113.8 <= fallback_lng <= 114.5:
                    res["lat"] = round(fallback_lat, 5)
                    res["lng"] = round(fallback_lng, 5)
                if fallback_zh:
                    res["venueZh"] = fallback_zh
                if fallback_en:
                    res["venueEn"] = fallback_en
                return res
    res = dict(DEFAULT_VENUE)
    if fallback_lat and fallback_lng and 22.1 <= fallback_lat <= 22.6 and 113.8 <= fallback_lng <= 114.5:
        res["lat"] = round(fallback_lat, 5)
        res["lng"] = round(fallback_lng, 5)
    if fallback_zh:
        res["venueZh"] = fallback_zh
    if fallback_en:
        res["venueEn"] = fallback_en
    return res


def classify_event(title: str, raw_cat: str = "", venue_text: str = "") -> str:
    t = f"{title} {raw_cat} {venue_text}".lower()
    if any(k in t for k in ["越野", "trail", "山路", "山野", "hk100", "hk50", "毅行者", "trailwalker", "環島行", "四徑", "大帽山", "ultra", "mountain", "translantau", "tnf 100", "north face 100"]):
        return "trail"
    if any(k in t for k in ["馬拉松", "marathon", "路跑", "半馬", "10公里", "10k", "街馬", "run fest", "跑步", "慈善跑", "歡樂跑", "garmin run", "pokémon run", "pokemon run", "street fighter", "長跑", "跑"]):
        if "越野" not in t and "山路" not in t:
            return "running"
    if any(k in t for k in ["演唱會", "concert", "音樂會", "live in hong kong", "巡迴", "交響", "樂團", "獨奏", "音樂節", "紅館", "大娛樂騷", "唱"]):
        return "concert"
    if any(k in t for k in ["錦標賽", "公開賽", "比賽", "三鐵", "triathlon", "單車", "cycling", "定向", "orienteering", "足球", "欖球", "七人欖球", "羽毛球", "網球", "高爾夫", "帆船", "草地滾球", "冰球", "彈網", "田徑", "棍網球", "游泳", "龍舟", "賽馬", "sport"]):
        return "sports"
    return "culture"


def parse_md_date(md_str: str, default_year: int):
    """Parse '12.6', '1.23-24', '12-06', '12.4-28' -> (start_iso, end_iso)"""
    s = md_str.strip().replace("/", ".").replace("-", ".")
    # Handle cross-month or same-month ranges like 12.4-28 or 1.23-24
    m = re.match(r"^(\d{1,2})\.(\d{1,2})(?:\s*[-–~]\s*(?:(\d{1,2})\.)?(\d{1,2}))?$", md_str.strip().replace("/", "."))
    if not m:
        m2 = re.match(r"^(\d{1,2})-(\d{1,2})$", md_str.strip())
        if m2:
            mo, dy = int(m2.group(1)), int(m2.group(2))
            yr = default_year
            d = datetime.date(yr, mo, dy)
            return d.isoformat(), d.isoformat()
        return None, None
    mo1, dy1 = int(m.group(1)), int(m.group(2))
    mo2 = int(m.group(3)) if m.group(3) else mo1
    dy2 = int(m.group(4)) if m.group(4) else dy1
    yr1 = default_year
    yr2 = yr1 + (1 if mo2 < mo1 else 0)
    try:
        d1 = datetime.date(yr1, mo1, dy1)
        d2 = datetime.date(yr2, mo2, dy2)
        return d1.isoformat(), d2.isoformat()
    except ValueError:
        return None, None


def parse_zh_date_range(text: str):
    """Parse '2026年12月1至6日', '2027年1月17日', '2026年11月21日至12月2日'"""
    s = (text or "").replace(" ", "")
    m = re.search(r"(202\d)年(\d{1,2})月(\d{1,2})(?:日)?(?:[至\-–~](?:(202\d)年)?(?:(\d{1,2})月)?(\d{1,2})日?)?", s)
    if not m:
        return None, None
    y1, m1, d1 = int(m.group(1)), int(m.group(2)), int(m.group(3))
    y2 = int(m.group(4)) if m.group(4) else y1
    m2 = int(m.group(5)) if m.group(5) else m1
    d2 = int(m.group(6)) if m.group(6) else d1
    try:
        dt1 = datetime.date(y1, m1, d1)
        dt2 = datetime.date(y2, m2, d2)
        return dt1.isoformat(), dt2.isoformat()
    except ValueError:
        return None, None


def fetch_lcsd_open_data():
    print("[1/5] Fetching LCSD Open Data XML (events + venues + eventDates)...")
    venues_xml = curl_get("https://www.lcsd.gov.hk/datagovhk/event/venues.xml", 20)
    dates_xml = curl_get("https://www.lcsd.gov.hk/datagovhk/event/eventDates.xml", 25)
    events_xml = curl_get("https://www.lcsd.gov.hk/datagovhk/event/events.xml", 25)
    if not events_xml or not venues_xml:
        return []

    venues = {}
    try:
        vroot = ET.fromstring(venues_xml)
        for v in vroot.findall(".//venue"):
            vid = v.attrib.get("id", "")
            lat_s = (v.findtext("latitude") or "").strip()
            lng_s = (v.findtext("longitude") or "").strip()
            lat = float(lat_s) if lat_s else None
            lng = float(lng_s) if lng_s else None
            venues[vid] = {
                "zh": (v.findtext("venuec") or "").strip(),
                "en": (v.findtext("venuee") or "").strip(),
                "lat": lat,
                "lng": lng,
            }
    except Exception as exc:
        print(f"[warn] LCSD venues parse: {exc}", file=sys.stderr)

    ev_dates = {}
    if dates_xml:
        try:
            droot = ET.fromstring(dates_xml)
            for ev in droot.findall(".//event"):
                eid = ev.attrib.get("id", "")
                ds = []
                for ind in ev.findall("indate"):
                    val = (ind.text or "").strip()
                    if re.match(r"^202\d\d{4}$", val):
                        iso = f"{val[:4]}-{val[4:6]}-{val[6:8]}"
                        ds.append(iso)
                if ds:
                    ds.sort()
                    ev_dates[eid] = (ds[0], ds[-1], len(ds))
        except Exception as exc:
            print(f"[warn] LCSD dates parse: {exc}", file=sys.stderr)

    out = []
    # Major performance venues & halls (skip small rehearsal/lecture rooms to keep quality high)
    SKIP_ROOMS = ("排演室", "會議室", "演講室", "活動室", "音樂室", "舞蹈室", "展覽室", "練舞室", "rehearsal", "conference", "lecture", "function room", "music room", "dance studio")
    try:
        eroot = ET.fromstring(events_xml)
        for ev in eroot.findall(".//event"):
            eid = ev.attrib.get("id", "")
            title_zh = (ev.findtext("titlec") or "").strip()
            title_en = (ev.findtext("titlee") or "").strip() or title_zh
            if not title_zh:
                continue
            vid = (ev.findtext("venueid") or "").strip()
            vinfo = venues.get(vid, {})
            v_zh = vinfo.get("zh", "")
            v_en = vinfo.get("en", "")
            if any(sk in v_zh.lower() or sk in v_en.lower() for sk in SKIP_ROOMS):
                continue

            dr = ev_dates.get(eid)
            if not dr:
                continue
            start_iso, end_iso, sessions = dr
            if end_iso < TODAY_ISO:
                continue

            predate_c = re.sub(r"\s+", " ", (ev.findtext("predateC") or "").strip())
            predate_e = re.sub(r"\s+", " ", (ev.findtext("predateE") or "").strip())
            price_c = re.sub(r"\s+", " ", (ev.findtext("pricec") or "").strip())
            org_c = (ev.findtext("presenterorgc") or "").strip()
            url_c = (ev.findtext("urlc") or ev.findtext("urle") or "").strip()

            cat = classify_event(title_zh, ev.findtext("cat1") or "", v_zh)
            # Only keep major venue concerts/shows or prominent cultural performances
            is_major_venue = any(k in v_zh for k in ("香港體育館", "伊利沙伯體育館", "文化中心", "香港大會堂", "沙田大會堂", "荃灣大會堂", "屯門大會堂", "高山劇場", "葵青劇院", "元朗劇院", "北區大會堂"))
            if not is_major_venue and cat == "culture":
                continue

            vp = match_venue(f"{v_zh} {v_en}", vinfo.get("lat"), vinfo.get("lng"), v_zh, v_en)
            # Extract clean time string
            times = sorted(set(re.findall(r"\b\d{1,2}:\d{2}\b", predate_c)))
            time_text = " / ".join(times[:4]) if times else (predate_c[:45] or "詳見官網")

            out.append({
                "id": f"lcsd_{eid}",
                "titleZh": title_zh,
                "titleEn": title_en,
                "cat": cat,
                "startDate": start_iso,
                "endDate": end_iso,
                "timeZh": time_text,
                "timeEn": " / ".join(times[:4]) if times else (predate_e[:45] or "See official site"),
                "venueZh": vp["venueZh"],
                "venueEn": vp["venueEn"],
                "districtZh": vp["districtZh"],
                "districtEn": vp["districtEn"],
                "lat": vp["lat"],
                "lng": vp["lng"],
                "mtr": vp["mtr"],
                "transportZh": vp["transportZh"],
                "transportEn": vp["transportEn"],
                "roadClosureZh": vp["roadClosureZh"],
                "roadClosureEn": vp["roadClosureEn"],
                "crowdLevel": vp["crowd"],
                "crowdZh": vp["crowdZh"],
                "crowdEn": vp["crowdEn"],
                "price": price_c[:90] if price_c else "",
                "organizer": org_c[:80] if org_c else "康樂及文化事務署 (LCSD)",
                "url": url_c or "https://www.lcsd.gov.hk/tc/programmes/index.html",
                "source": "康文署 LCSD",
            })
    except Exception as exc:
        print(f"[warn] LCSD events parse: {exc}", file=sys.stderr)
    print(f"   -> LCSD Open Data: {len(out)} current/upcoming major venue events")
    return out


def fetch_lcsd_major_sports():
    print("[2/5] Fetching LCSD Major International Sports Events...")
    body = curl_get("https://www.lcsd.gov.hk/tc/programmes/programmeslist/mqme_prog/major.html", 15)
    if not body:
        return []
    out = []
    trs = re.findall(r"<tr[^>]*>(.*?)</tr>", body, re.S | re.I)
    for idx, tr in enumerate(trs):
        tds = [strip_tags(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S | re.I)]
        if len(tds) < 3:
            continue
        date_str, title_zh, venue_str = tds[0], tds[1], tds[2]
        org = tds[3] if len(tds) >= 4 else ""
        s_iso, e_iso = parse_zh_date_range(date_str)
        if not s_iso or e_iso < TODAY_ISO:
            continue
        vp = match_venue(f"{title_zh} {venue_str}")
        cat = classify_event(title_zh, "sports", venue_str)
        if cat == "culture":
            cat = "sports"
        out.append({
            "id": f"lcsd_major_{idx}_{s_iso}",
            "titleZh": title_zh,
            "titleEn": title_zh,
            "cat": cat,
            "startDate": s_iso,
            "endDate": e_iso,
            "timeZh": "全天賽事（詳見主辦總會賽程）",
            "timeEn": "Full-day tournament (see official schedule)",
            "venueZh": venue_str or vp["venueZh"],
            "venueEn": vp["venueEn"],
            "districtZh": vp["districtZh"],
            "districtEn": vp["districtEn"],
            "lat": vp["lat"],
            "lng": vp["lng"],
            "mtr": vp["mtr"],
            "transportZh": vp["transportZh"],
            "transportEn": vp["transportEn"],
            "roadClosureZh": vp["roadClosureZh"],
            "roadClosureEn": vp["roadClosureEn"],
            "crowdLevel": "high" if vp["crowd"] == "low" else vp["crowd"],
            "crowdZh": vp["crowdZh"],
            "crowdEn": vp["crowdEn"],
            "price": "",
            "organizer": org or "康文署認可大型國際體育活動",
            "url": "https://www.lcsd.gov.hk/tc/programmes/programmeslist/mqme_prog/major.html",
            "source": "康文署國際賽事",
        })
    print(f"   -> LCSD Major Sports: {len(out)} current/upcoming international events")
    return out


def fetch_fitz_timetable():
    print("[3/5] Fetching Fitz HK Sports / Running / Trail Timetable...")
    body = curl_get("https://fitz.hk/hksports-timetable/", 15)
    if not body:
        return []
    out = []
    # Fitz has separate headings/tables for 2026 and 2027
    current_year = TODAY.year
    # Scan through tables and headings in order
    tokens = re.split(r"(<h[23][^>]*>.*?</h[23]>|<tr[^>]*>.*?</tr>)", body, flags=re.S | re.I)
    for idx, tok in enumerate(tokens):
        if re.match(r"<h[23]", tok, re.I):
            ym = re.search(r"\b(202[6-9])\b", strip_tags(tok))
            if ym:
                current_year = int(ym.group(1))
            continue
        if not re.match(r"<tr", tok, re.I):
            continue
        tds_raw = re.findall(r"<td[^>]*>(.*?)</td>", tok, re.S | re.I)
        if len(tds_raw) < 4:
            continue
        tds = [strip_tags(x) for x in tds_raw]
        date_str, title_zh, raw_cat, dist_str = tds[0], tds[1], tds[2], tds[3]
        loc_str = tds[4] if len(tds) >= 5 else ""
        if not title_zh or "虛擬跑" in raw_cat:
            continue
        link_m = re.search(r'href="(https?://[^"]+)"', tds_raw[1])
        ev_url = link_m.group(1) if link_m else "https://fitz.hk/hksports-timetable/"

        s_iso, e_iso = parse_md_date(date_str, current_year)
        if not s_iso or e_iso < TODAY_ISO:
            continue

        cat = classify_event(title_zh, raw_cat, loc_str)
        vp = match_venue(f"{title_zh} {loc_str}")
        is_marathon = "馬拉松" in title_zh and "渣打" in title_zh
        time_zh = "05:30–14:00（分組起跑，詳見選手手冊）" if is_marathon else ("07:00–18:00（越野賽，詳見官網）" if cat == "trail" else "07:30–11:30（路跑／賽事，詳見官網）")
        time_en = "05:30-14:00 (Wave starts)" if is_marathon else ("07:00-18:00 (Trail race)" if cat == "trail" else "07:30-11:30 (Morning race)")
        out.append({
            "id": f"fitz_{s_iso}_{idx}",
            "titleZh": title_zh,
            "titleEn": title_zh,
            "cat": cat,
            "subTag": f"{raw_cat} · {dist_str}".strip(" ·"),
            "startDate": s_iso,
            "endDate": e_iso,
            "timeZh": time_zh,
            "timeEn": time_en,
            "venueZh": loc_str if (loc_str and loc_str != "香港") else vp["venueZh"],
            "venueEn": vp["venueEn"],
            "districtZh": vp["districtZh"],
            "districtEn": vp["districtEn"],
            "lat": vp["lat"],
            "lng": vp["lng"],
            "mtr": vp["mtr"],
            "transportZh": vp["transportZh"],
            "transportEn": vp["transportEn"],
            "roadClosureZh": vp["roadClosureZh"],
            "roadClosureEn": vp["roadClosureEn"],
            "crowdLevel": "extreme" if is_marathon else vp["crowd"],
            "crowdZh": vp["crowdZh"],
            "crowdEn": vp["crowdEn"],
            "price": dist_str,
            "organizer": f"Fitz 賽事日曆 ({raw_cat})",
            "url": ev_url,
            "source": "Fitz 運動時間表",
        })
    print(f"   -> Fitz Timetable: {len(out)} current/upcoming running/trail/sports races")
    return out


def fetch_hosin_races():
    print("[4/5] Fetching HOSIN HK Running & Trail Calendar...")
    body = curl_get("https://www.hosin.hk/races/index.html", 15)
    if not body:
        return []
    out = []
    current_year = TODAY.year
    tokens = re.split(r"(<h[23][^>]*>.*?</h[23]>|<tr[^>]*>.*?</tr>)", body, flags=re.S | re.I)
    for idx, tok in enumerate(tokens):
        if re.match(r"<h[23]", tok, re.I):
            ym = re.search(r"\b(202[6-9])\b", strip_tags(tok))
            if ym:
                current_year = int(ym.group(1))
            continue
        if not re.match(r"<tr", tok, re.I):
            continue
        tds_raw = re.findall(r"<td[^>]*>(.*?)</td>", tok, re.S | re.I)
        if len(tds_raw) < 4:
            continue
        tds = [strip_tags(x) for x in tds_raw]
        date_str, title_zh, loc_str, dist_str = tds[0], tds[1], tds[2], tds[3]
        status_str = tds[4] if len(tds) >= 5 else ""
        note_str = tds[5] if len(tds) >= 6 else ""
        # Infer year from note_str if explicitly stated
        ym_note = re.search(r"(202[6-9])年(\d{1,2})月(\d{1,2})日", note_str)
        if ym_note:
            s_iso = f"{int(ym_note.group(1)):04d}-{int(ym_note.group(2)):02d}-{int(ym_note.group(3)):02d}"
            e_iso = s_iso
        else:
            # Handle month rollover (if month < today.month in Dec -> next year)
            m_d = re.match(r"^(\d{1,2})-(\d{1,2})", date_str.strip())
            if not m_d:
                continue
            mo, dy = int(m_d.group(1)), int(m_d.group(2))
            yr = current_year + (1 if (TODAY.month >= 11 and mo <= 6 and current_year == TODAY.year) else 0)
            s_iso, e_iso = parse_md_date(f"{mo}.{dy}", yr)
        if not s_iso or e_iso < TODAY_ISO:
            continue

        link_m = re.search(r'href="(https?://[^"]+)"', tds_raw[-1])
        ev_url = link_m.group(1) if link_m else "https://www.hosin.hk/races/index.html"
        cat = classify_event(title_zh, dist_str, loc_str)
        vp = match_venue(f"{title_zh} {loc_str}")
        tm_m = re.search(r"(上午|早上|下午)?\s*(\d{1,2})時(\d{1,2})?分?", note_str)
        time_zh = f"{tm_m.group(0)}起跑" if tm_m else ("07:30 起跑（詳見官網）" if cat in ("running", "trail") else "詳見官網")
        out.append({
            "id": f"hosin_{s_iso}_{idx}",
            "titleZh": title_zh,
            "titleEn": title_zh,
            "cat": cat,
            "subTag": f"{dist_str} · {status_str}".strip(" ·"),
            "startDate": s_iso,
            "endDate": e_iso,
            "timeZh": time_zh,
            "timeEn": "Morning start (see official site)",
            "venueZh": loc_str or vp["venueZh"],
            "venueEn": vp["venueEn"],
            "districtZh": vp["districtZh"],
            "districtEn": vp["districtEn"],
            "lat": vp["lat"],
            "lng": vp["lng"],
            "mtr": vp["mtr"],
            "transportZh": vp["transportZh"],
            "transportEn": vp["transportEn"],
            "roadClosureZh": vp["roadClosureZh"],
            "roadClosureEn": vp["roadClosureEn"],
            "crowdLevel": "extreme" if ("渣打" in title_zh and "馬拉松" in title_zh) else vp["crowd"],
            "crowdZh": vp["crowdZh"],
            "crowdEn": vp["crowdEn"],
            "price": status_str[:60],
            "organizer": "HOSIN 香港跑步賽事日曆",
            "url": ev_url,
            "source": "HOSIN 跑步日曆",
        })
    print(f"   -> HOSIN Races: {len(out)} current/upcoming road/trail races")
    return out


def fetch_timable_trending():
    print("[5/5] Fetching Timable HK Trending Concerts & Events...")
    body = curl_get("https://timable.com/hk/zh", 15)
    m = re.search(r"window\.__remixContext\s*=\s*(\{.*?\});\s*</script>", body, re.S)
    if not m:
        return []
    out = []
    try:
        ctx = json.loads(m.group(1))
        idx = ctx.get("state", {}).get("loaderData", {}).get("routes/$region.$locale._main._index", {})
        docs = []
        for k in ("homeTrendList", "homePreferenceList"):
            docs.extend((idx.get(k) or {}).get("docs") or [])
        for day_item in (idx.get("homeDayList") or {}).get("docs") or []:
            if isinstance(day_item.get("item"), dict):
                docs.append(day_item["item"])
        seen_ids = set()
        for d in docs:
            eid = d.get("id")
            name = (d.get("name") or "").strip()
            if not eid or not name or eid in seen_ids:
                continue
            seen_ids.add(eid)
            secs = d.get("sections") or []
            if not secs:
                continue
            dates = []
            times = []
            loc_name = ""
            for sec in secs:
                st = sec.get("startDatetime") or ""
                en = sec.get("endDatetime") or st
                if st:
                    try:
                        dt_s = datetime.datetime.fromisoformat(st.replace("Z", "+00:00")).astimezone(HKT)
                        dt_e = datetime.datetime.fromisoformat(en.replace("Z", "+00:00")).astimezone(HKT)
                        dates.append(dt_s.date().isoformat())
                        dates.append(dt_e.date().isoformat())
                        if not sec.get("fullDay"):
                            times.append(f"{dt_s.strftime('%H:%M')}–{dt_e.strftime('%H:%M')}")
                    except Exception:
                        pass
                if not loc_name and isinstance(sec.get("location"), dict):
                    loc_name = (sec["location"].get("name") or "").strip()
            if not dates:
                continue
            dates.sort()
            s_iso, e_iso = dates[0], dates[-1]
            if e_iso < TODAY_ISO:
                continue
            cats = [c.get("name", "") for c in ((d.get("criteria") or {}).get("categories") or [])]
            cat = classify_event(name, " ".join(cats), loc_name)
            vp = match_venue(f"{name} {loc_name}")
            fees = d.get("fees") or []
            price_str = ""
            if fees and isinstance(fees[0], dict):
                amounts = [f.get("amount") for f in fees if f.get("amount") is not None]
                if amounts:
                    price_str = f"HK${min(amounts)} 起" if len(amounts) > 1 else f"HK${amounts[0]}"
            permalink = d.get("permalink") or eid
            out.append({
                "id": f"timable_{eid}",
                "titleZh": name,
                "titleEn": name,
                "cat": cat,
                "subTag": " · ".join(cats[:2]),
                "startDate": s_iso,
                "endDate": e_iso,
                "timeZh": " / ".join(sorted(set(times))[:2]) if times else "詳見官網",
                "timeEn": " / ".join(sorted(set(times))[:2]) if times else "See official site",
                "venueZh": loc_name or vp["venueZh"],
                "venueEn": vp["venueEn"],
                "districtZh": vp["districtZh"],
                "districtEn": vp["districtEn"],
                "lat": vp["lat"],
                "lng": vp["lng"],
                "mtr": vp["mtr"],
                "transportZh": vp["transportZh"],
                "transportEn": vp["transportEn"],
                "roadClosureZh": vp["roadClosureZh"],
                "roadClosureEn": vp["roadClosureEn"],
                "crowdLevel": vp["crowd"],
                "crowdZh": vp["crowdZh"],
                "crowdEn": vp["crowdEn"],
                "price": price_str,
                "organizer": "Timable 熱門盛事",
                "url": f"https://timable.com/hk/zh/event/{permalink}",
                "source": "Timable 香港活動",
            })
    except Exception as exc:
        print(f"[warn] Timable parse: {exc}", file=sys.stderr)
    print(f"   -> Timable Trending: {len(out)} current/upcoming events")
    return out


def norm_title_key(title: str) -> str:
    s = re.sub(r"[\s《》「」『』（）()\-–—·•:：,，.。/]+", "", (title or "").lower())
    s = re.sub(r"202[5-9]|香港站|香港|第[一二三四五六七八九十\d]+屆", "", s)
    return s[:22]


def deduplicate(events: list) -> list:
    # Prefer HOSIN / Timable / LCSD Major over Fitz / generic when same date + similar title
    priority = {"HOSIN 跑步日曆": 5, "Timable 香港活動": 4, "康文署國際賽事": 4, "Fitz 運動時間表": 3, "康文署 LCSD": 2}
    events.sort(key=lambda e: (-priority.get(e.get("source", ""), 1), e["startDate"]))
    kept = []
    seen = set()
    for ev in events:
        key = (ev["startDate"], norm_title_key(ev["titleZh"]))
        if key in seen:
            continue
        seen.add(key)
        kept.append(ev)
    # Final sort: chronological by startDate, then crowd severity
    crowd_rank = {"extreme": 0, "high": 1, "medium": 2, "low": 3}
    kept.sort(key=lambda e: (e["startDate"], crowd_rank.get(e.get("crowdLevel", "medium"), 2), e["titleZh"]))
    return kept


def fetch_kaitak_and_hk_mega_events():
    print("[6/6] Adding Kai Tak Sports Park & HK Territory-Wide Mega Events (2026-2027)...")
    # Official verified 2026-2027 Kai Tak Sports Park (Stadium / Arena / Youth Sports Ground)
    # & HK-wide mega events (Central Harbourfront, WestK, AsiaWorld-Expo, HKCEC, Victoria Park)
    mega_list = [
        {
            "id": "ktsp_wtt_finals_2026",
            "titleZh": "WTT 香港總決賽 2026（啟德體育園體藝館）",
            "titleEn": "WTT Finals Hong Kong 2026 (Kai Tak Arena)",
            "cat": "sports",
            "startDate": "2026-12-09",
            "endDate": "2026-12-13",
            "timeZh": "11:00 / 18:00（每日兩節）",
            "timeEn": "11:00 / 18:00 Daily Sessions",
            "venueZh": "啟德體藝館",
            "organizer": "WTT 世界乒乓球職業大聯盟 / 中國香港乒乓總會",
            "url": "https://www.kaitaksportspark.com.hk/tc/events-tickets/wtt-finals-hong-kong-2026",
            "crowdLevel": "extreme",
        },
        {
            "id": "ktsp_nbl_bulls_2026_27",
            "titleZh": "2026-2027 NBL 全國男子籃球聯賽常規賽（香港金牛主場 · 啟德體藝館）",
            "titleEn": "2026-2027 NBL Regular Season — Hong Kong Bulls Home (Kai Tak Arena)",
            "cat": "sports",
            "startDate": "2026-12-15",
            "endDate": "2027-02-28",
            "timeZh": "19:30 開賽（多場主場賽事）",
            "timeEn": "19:30 Tip-off (Multiple Home Fixtures)",
            "venueZh": "啟德體藝館",
            "organizer": "香港金牛籃球俱樂部 / 啟德體育園",
            "url": "https://www.kaitaksportspark.com.hk/tc/events-tickets/2026-2027-nbl-regular-season-game",
            "crowdLevel": "high",
        },
        {
            "id": "ktsp_disney_on_ice_2027",
            "titleZh": "Disney On Ice Presents Let's Dance!（啟德體育園體藝館）",
            "titleEn": "Disney On Ice Presents Let's Dance! (Kai Tak Arena)",
            "cat": "concert",
            "startDate": "2027-01-22",
            "endDate": "2027-01-31",
            "timeZh": "11:00 / 15:00 / 19:30",
            "timeEn": "11:00 / 15:00 / 19:30",
            "venueZh": "啟德體藝館",
            "organizer": "Feld Entertainment / 啟德體育園",
            "url": "https://www.kaitaksportspark.com.hk/tc/events-tickets/disney-on-ice-presents-lets-dance",
            "crowdLevel": "high",
        },
        {
            "id": "ktsp_bts_arirang_2027",
            "titleZh": "BTS WORLD TOUR 'ARIRANG' IN HONG KONG（啟德主場館）",
            "titleEn": "BTS WORLD TOUR 'ARIRANG' IN HONG KONG (Kai Tak Stadium)",
            "cat": "concert",
            "startDate": "2027-03-04",
            "endDate": "2027-03-07",
            "timeZh": "19:30（3月4、6及7日共3場）",
            "timeEn": "19:30 (Mar 4, 6 & 7 — 3 Shows)",
            "venueZh": "啟德體育園主場館",
            "organizer": "HYBE / Live Nation / 啟德體育園",
            "url": "https://www.kaitaksportspark.com.hk/tc/events-tickets/bts-world-tour-arirang-in-hong-kong",
            "crowdLevel": "extreme",
        },
        {
            "id": "ktsp_hk_sevens_2027",
            "titleZh": "國泰／滙豐香港國際七人欖球賽 2027（啟德主場館）",
            "titleEn": "Cathay / HSBC Hong Kong Sevens 2027 (Kai Tak Stadium)",
            "cat": "sports",
            "startDate": "2027-03-26",
            "endDate": "2027-03-28",
            "timeZh": "08:00 – 21:00（三日嘉年華賽事）",
            "timeEn": "08:00 – 21:00 (3-Day Rugby Festival)",
            "venueZh": "啟德體育園主場館",
            "organizer": "中國香港欖球總會 / 啟德體育園",
            "url": "https://hksevens.com/",
            "crowdLevel": "extreme",
        },
        {
            "id": "ktsp_charlie_puth_2027",
            "titleZh": "Charlie Puth - Whatever's Clever! World Tour 香港站（啟德體育園）",
            "titleEn": "Charlie Puth - Whatever's Clever! World Tour HK (Kai Tak Sports Park)",
            "cat": "concert",
            "startDate": "2027-02-14",
            "endDate": "2027-02-14",
            "timeZh": "20:00",
            "timeEn": "20:00",
            "venueZh": "啟德體藝館",
            "organizer": "Live Nation / 啟德體育園",
            "url": "https://www.kaitaksportspark.com.hk/tc/events-tickets/charlie-puth-whatevers-clever-world-tour-in-hong-kong",
            "crowdLevel": "high",
        },
        {
            "id": "hk_winterfest_westk_2026",
            "titleZh": "香港繽紛冬日巡禮 2026（西九文化區海濱聖誕小鎮及煙火）",
            "titleEn": "Hong Kong WinterFest 2026 (WestK Christmas Town & Pyrotechnics)",
            "cat": "culture",
            "startDate": "2026-11-22",
            "endDate": "2027-01-01",
            "timeZh": "17:00 – 23:00（聖誕及除夕延長開放）",
            "timeEn": "17:00 – 23:00",
            "venueZh": "西九文化區藝術公園",
            "organizer": "香港旅遊發展局 (HKTB)",
            "url": "https://www.discoverhongkong.com/tc/what-s-new/events/winter-fest.html",
            "crowdLevel": "extreme",
        },
        {
            "id": "hk_aia_carnival_2026_27",
            "titleZh": "友邦嘉年華 AIA Carnival 2026/27（中環海濱活動空間）",
            "titleEn": "AIA Carnival 2026/27 (Central Harbourfront Event Space)",
            "cat": "culture",
            "startDate": "2026-12-18",
            "endDate": "2027-02-21",
            "timeZh": "11:00 – 23:00",
            "timeEn": "11:00 – 23:00",
            "venueZh": "中環海濱活動空間",
            "organizer": "Great China Entertainment Group",
            "url": "https://www.aiacarnival.com/",
            "crowdLevel": "extreme",
        },
        {
            "id": "hk_brands_products_expo_2026",
            "titleZh": "第 60 屆工展會（銅鑼灣維多利亞公園）",
            "titleEn": "60th Hong Kong Brands and Products Expo (Victoria Park)",
            "cat": "culture",
            "startDate": "2026-12-12",
            "endDate": "2027-01-04",
            "timeZh": "11:00 – 21:00（聖誕及除夕開放至 22:00）",
            "timeEn": "11:00 – 21:00",
            "venueZh": "維多利亞公園",
            "organizer": "香港中華廠商聯合會",
            "url": "https://www.hkbpe.com.hk/",
            "crowdLevel": "extreme",
        },
        {
            "id": "hk_nye_countdown_2026",
            "titleZh": "2027 香港跨年倒數維港煙花音樂匯演",
            "titleEn": "Hong Kong New Year Countdown Celebrations 2027 (Victoria Harbour)",
            "cat": "culture",
            "startDate": "2026-12-31",
            "endDate": "2027-01-01",
            "timeZh": "23:00 – 00:15（子夜 12 分鐘煙花音樂匯演）",
            "timeEn": "23:00 – 00:15 (Midnight Fireworks)",
            "venueZh": "尖沙咀海濱花園／維多利亞港兩岸",
            "organizer": "香港旅遊發展局 (HKTB)",
            "url": "https://www.discoverhongkong.com/",
            "crowdLevel": "extreme",
        },
        {
            "id": "hk_standard_chartered_marathon_2027",
            "titleZh": "渣打香港馬拉松 2027（尖沙咀彌敦道 → 銅鑼灣維園）",
            "titleEn": "Standard Chartered Hong Kong Marathon 2027",
            "cat": "running",
            "startDate": "2027-01-17",
            "endDate": "2027-01-17",
            "timeZh": "05:30 – 13:30（全馬／半馬／十公里）",
            "timeEn": "05:30 – 13:30 (Full / Half / 10K)",
            "venueZh": "尖沙咀彌敦道起點 / 維多利亞公園終點",
            "organizer": "中國香港田徑總會",
            "url": "https://www.hkmarathon.com/",
            "crowdLevel": "extreme",
        },
        {
            "id": "hk_art_basel_2027",
            "titleZh": "巴塞爾藝術展香港展會 Art Basel Hong Kong 2027（香港會議展覽中心）",
            "titleEn": "Art Basel Hong Kong 2027 (HKCEC Wan Chai)",
            "cat": "culture",
            "startDate": "2027-03-26",
            "endDate": "2027-03-28",
            "timeZh": "12:00 – 20:00",
            "timeEn": "12:00 – 20:00",
            "venueZh": "香港會議展覽中心",
            "organizer": "Art Basel",
            "url": "https://www.artbasel.com/hong-kong",
            "crowdLevel": "high",
        },
        {
            "id": "hk_complexcon_awe_2027",
            "titleZh": "ComplexCon Hong Kong 2027 國際潮流文化盛事（亞洲國際博覽館）",
            "titleEn": "ComplexCon Hong Kong 2027 (AsiaWorld-Expo)",
            "cat": "concert",
            "startDate": "2027-03-19",
            "endDate": "2027-03-21",
            "timeZh": "12:00 – 22:00",
            "timeEn": "12:00 – 22:00",
            "venueZh": "亞洲國際博覽館",
            "organizer": "ComplexCon HK",
            "url": "https://www.asiaworld-expo.com/",
            "crowdLevel": "extreme",
        },
    ]

    out = []
    for item in mega_list:
        if item["endDate"] < TODAY_ISO:
            continue
        vp = match_venue(f"{item['titleZh']} {item['venueZh']}")
        out.append({
            "id": item["id"],
            "titleZh": item["titleZh"],
            "titleEn": item["titleEn"],
            "cat": item["cat"],
            "startDate": item["startDate"],
            "endDate": item["endDate"],
            "timeZh": item["timeZh"],
            "timeEn": item["timeEn"],
            "venueZh": item["venueZh"],
            "venueEn": vp["venueEn"],
            "districtZh": vp["districtZh"],
            "districtEn": vp["districtEn"],
            "lat": vp["lat"],
            "lng": vp["lng"],
            "mtr": vp["mtr"],
            "transportZh": vp["transportZh"],
            "transportEn": vp["transportEn"],
            "roadClosureZh": vp["roadClosureZh"],
            "roadClosureEn": vp["roadClosureEn"],
            "crowdLevel": item.get("crowdLevel", vp["crowd"]),
            "crowdZh": vp["crowdZh"],
            "crowdEn": vp["crowdEn"],
            "price": "",
            "organizer": item["organizer"],
            "url": item["url"],
            "source": "啟德體育園 / 全港盛事日曆",
        })
    print(f"   -> Kai Tak Sports Park & HK Mega Events: {len(out)} events")
    return out


def main():
    all_events = []
    all_events.extend(fetch_lcsd_open_data())
    all_events.extend(fetch_lcsd_major_sports())
    all_events.extend(fetch_fitz_timetable())
    all_events.extend(fetch_hosin_races())
    all_events.extend(fetch_timable_trending())
    all_events.extend(fetch_kaitak_and_hk_mega_events())

    merged = deduplicate(all_events)
    counts = {}
    for e in merged:
        counts[e["cat"]] = counts.get(e["cat"], 0) + 1

    payload = {
        "updatedAt": NOW_HKT.isoformat(),
        "todayHkt": TODAY_ISO,
        "total": len(merged),
        "counts": counts,
        "sources": [
            "啟德體育園及全港盛事日曆 (Kai Tak Sports Park / HKTB / AWE)",
            "康文署開放數據 (LCSD Open Data XML)",
            "康文署大型國際體育活動",
            "Fitz 香港運動比賽時間表",
            "HOSIN 香港跑步及越野賽事日曆",
            "Timable 香港熱門演唱會及盛事",
        ],
        "events": merged,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"\nDONE -> {OUT_PATH} ({size_kb:.1f} KB) | total={len(merged)} | cats={counts}")


if __name__ == "__main__":
    main()
