#!/usr/bin/env python3
"""
Build Official Hong Kong Government Departments, Statutory Bodies & Public Organisations Dataset
-> public/data/hk-gov-orgs.json

Source: Lands Department Official iGeoCom Geo-Community Database (CLASS == 'GOV')
        enriched with official Hong Kong Government functions, opening hours, hotlines,
        and core headquarters records (CGO Tamar, IRD Kai Tak, Customs HQ, HKMA, SFC, etc.).
"""

import json
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "hk-gov-orgs.json"
IGEOCOM_ZIP = Path("/tmp/iGeoCom_GeoJSON.zip")
IGEOCOM_URL = "https://open.hkmapservice.gov.hk/open-data/iGeoCom_GeoJSON.zip"

# Exclude unmanned street post boxes (POB = 1,157 street pillar boxes) and border checkpoints already in border_ports
SKIP_TYPES = {"POB"}

# Map iGeoCom GOV TYPE -> 7 clean UI sub-categories
TYPE_TO_CAT = {
    "GOD": "dept",
    "GOF": "dept",
    "DLO": "dept",
    "MAP": "dept",
    "TAN": "dept",
    "DOF": "civic_service",
    "IDB": "civic_service",
    "IDP": "civic_service",
    "IDM": "civic_service",
    "IDR": "civic_service",
    "ICP": "civic_service",
    "TDT": "civic_service",
    "LRY": "civic_service",
    "LRE": "civic_service",
    "LJB": "civic_service",
    "ORG": "statutory",
    "ICA": "statutory",
    "JUD": "judiciary",
    "PSN": "disciplined",
    "RPT": "disciplined",
    "PPT": "disciplined",
    "FSN": "disciplined",
    "ABL": "disciplined",
    "CSD": "disciplined",
    "PSI": "disciplined",
    "POF": "post",
    "CST": "consulate",
    "CMS": "consulate",
}

# Default Function + Opening Hours + Fallback Hotline by iGeoCom TYPE
TYPE_DEFAULTS = {
    "GOD": {
        "funcZh": "香港特別行政區政府決策局／部門辦事處，負責制定及執行公共政策與行政服務。",
        "funcEn": "HKSAR Government policy bureau or department office administering public policy and services.",
        "hoursZh": "星期一至五 08:45–13:00、14:00–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–13:00, 14:00–17:30 (Closed on Public Holidays)",
        "tel": "1823",
    },
    "GOF": {
        "funcZh": "政府合署綜合辦公大樓，設有區內多個政府部門分處及公眾櫃位服務。",
        "funcEn": "Government Offices complex housing multiple district departmental branches and public counters.",
        "hoursZh": "星期一至五 09:00–17:00（各部門櫃位時間略有不同，公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–17:00 (Varies by department; closed on Public Holidays)",
        "tel": "1823",
    },
    "DLO": {
        "funcZh": "地政總署分區地政處，負責區內土地契約管理、短期租約、地界查詢及寮屋管制。",
        "funcEn": "District Lands Office (LandsD) handling land leases, short-term tenancies, boundaries & land control.",
        "hoursZh": "星期一至五 08:45–12:30、13:30–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–12:30, 13:30–17:30 (Closed on Public Holidays)",
        "tel": "2231 3294",
    },
    "MAP": {
        "funcZh": "地政總署測繪處地圖銷售處，提供官方香港地圖、航空照片及數碼地理數據訂購。",
        "funcEn": "LandsD Survey & Mapping Office Map Sales Counter for official maps, aerial photos & spatial data.",
        "hoursZh": "星期一至五 08:45–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:30 (Closed on Public Holidays)",
        "tel": "2231 3187",
    },
    "TAN": {
        "funcZh": "香港旅遊發展局旅客諮詢中心，提供旅遊地圖、景點資訊及盛事指南。",
        "funcEn": "HKTB Visitor Centre providing travel maps, attraction guides and event information.",
        "hoursZh": "每日 08:00–20:00（詳見各口岸／機場中心時間）",
        "hoursEn": "Daily 08:00–20:00 (Varies by port/terminal)",
        "tel": "2508 1234",
    },
    "DOF": {
        "funcZh": "民政事務處／民政諮詢中心，提供免費宣誓及聲明服務、政府表格派發、免費法律諮詢預約及區務查詢。",
        "funcEn": "Home Affairs Enquiry Centre providing free declaration/oath services, government forms, legal advice booking & district enquiries.",
        "hoursZh": "星期一至五 09:00–19:00（公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–19:00 (Closed on Public Holidays)",
        "tel": "2835 2500",
    },
    "IDB": {
        "funcZh": "入境事務處生死登記處，辦理出生登記、死亡登記及翻查／領取核證副本。",
        "funcEn": "Immigration Dept Births & Deaths Registry for birth/death registration and certified copies.",
        "hoursZh": "星期一至五 08:45–12:45、14:00–16:45；星期六 09:00–11:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–12:45, 14:00–16:45; Sat 09:00–11:30 (Closed on Public Holidays)",
        "tel": "2824 6111",
    },
    "IDP": {
        "funcZh": "入境事務處分區辦事處，辦理特區護照、回港證、簽證延期及旅行證件申請。",
        "funcEn": "Immigration Dept Branch Office handling HKSAR passports, re-entry permits & visa extensions.",
        "hoursZh": "星期一至五 09:00–16:30；星期六 09:00–12:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–16:30; Sat 09:00–12:30 (Closed on Public Holidays)",
        "tel": "2824 6111",
    },
    "IDM": {
        "funcZh": "入境事務處婚姻登記處，辦理擬結婚通知書遞交、婚禮主持及結婚證書翻查。",
        "funcEn": "Immigration Dept Marriage Registry for notices of intended marriage and civil ceremonies.",
        "hoursZh": "星期一至五 08:45–12:45、14:00–16:45；星期六 09:00–11:30（星期日及公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–12:45, 14:00–16:45; Sat 09:00–11:30",
        "tel": "2824 6111",
    },
    "IDR": {
        "funcZh": "入境事務處人事登記辦事處，辦理香港智能身份證申領、補領及換證事務。",
        "funcEn": "Immigration Dept Registration of Persons Office for HK Smart Identity Card applications & replacements.",
        "hoursZh": "星期一至五 08:45–16:30；星期六 09:00–11:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–16:30; Sat 09:00–11:30 (Closed on Public Holidays)",
        "tel": "2824 6111",
    },
    "ICP": {
        "funcZh": "入境事務處出入境管制站，辦理旅客及跨境車輛出入境清關檢查。",
        "funcEn": "Immigration Control Point handling passenger and cross-boundary immigration clearance.",
        "hoursZh": "依各口岸通關時間開放（部分口岸 24 小時通關）",
        "hoursEn": "Operates per control point hours (selected ports open 24h)",
        "tel": "2824 6111",
    },
    "TDT": {
        "funcZh": "運輸署牌照事務處，辦理駕駛執照、車輛牌照續期、過戶、國際駕駛許可證及過境車輛封閉道路通行許可證。",
        "funcEn": "Transport Dept Licensing Office for driving/vehicle licences, transfers & international driving permits.",
        "hoursZh": "星期一至五 09:00–17:00（午膳時間照常開放；星期六、日及公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–17:00 (Open during lunch; closed Sat, Sun & Public Holidays)",
        "tel": "2804 2600",
    },
    "LRY": {
        "funcZh": "運輸署駕駛考試中心／驗車中心，負責路試考核及車輛檢驗。",
        "funcEn": "Transport Dept Driving Test / Vehicle Examination Centre.",
        "hoursZh": "星期一至五 08:30–17:00（預約考試及驗車時段）",
        "hoursEn": "Mon–Fri 08:30–17:00 (By appointment)",
        "tel": "2804 2600",
    },
    "LRE": {
        "funcZh": "勞工處勞資關係科分區辦事處，提供《僱傭條例》諮詢、勞資糾紛調解及法定權益支援。",
        "funcEn": "Labour Relations Division office providing Employment Ordinance advice & conciliation services.",
        "hoursZh": "星期一至五 09:00–13:00、14:00–18:15（星期六、日及公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–13:00, 14:00–18:15 (Closed Sat, Sun & Public Holidays)",
        "tel": "2717 1771",
    },
    "LJB": {
        "funcZh": "勞工處就業中心，為求職者提供免費職業介紹、職位空缺查詢及就業輔導服務。",
        "funcEn": "Labour Dept Job Centre providing free employment matching, vacancy listings & career guidance.",
        "hoursZh": "星期一至五 09:00–17:30；星期六 09:00–12:00（公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–17:30; Sat 09:00–12:00 (Closed on Public Holidays)",
        "tel": "2717 1771",
    },
    "ORG": {
        "funcZh": "香港法定機構或公營機構，依法履行獨立監管、公共服務、申訴調查或專業發展職能。",
        "funcEn": "Hong Kong statutory body or public organisation performing independent regulatory, public or advisory functions.",
        "hoursZh": "星期一至五 09:00–17:30（公眾假期休息，詳見各機構官網）",
        "hoursEn": "Mon–Fri 09:00–17:30 (Closed on Public Holidays)",
        "tel": "1823",
    },
    "ICA": {
        "funcZh": "廉政公署分區辦事處，接受市民親身舉報貪污、提供防貪諮詢及推展社區倡廉教育。",
        "funcEn": "ICAC Regional Office receiving corruption reports, offering corruption prevention advice & community education.",
        "hoursZh": "星期一至五 09:00–19:00（24小時舉報熱線：2526 6366）",
        "hoursEn": "Mon–Fri 09:00–19:00 (24h Report Hotline: 2526 6366)",
        "tel": "2526 6366",
    },
    "JUD": {
        "funcZh": "香港特別行政區司法機構法院／審裁處，依法獨立審理民事、刑事案件及提供登記處與會計部服務。",
        "funcEn": "Hong Kong Judiciary Court / Tribunal hearing civil & criminal cases and providing registry services.",
        "hoursZh": "星期一至五 08:45–13:00、14:00–17:30（登記處；公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–13:00, 14:00–17:30 (Registry; closed on Public Holidays)",
        "tel": "2869 0869",
    },
    "PSN": {
        "funcZh": "香港警務處分區警署，提供 24 小時報案室服務、巡邏治安、遺失物品登記及緊急警務支援。",
        "funcEn": "Hong Kong Police Station with 24-hour Report Room for crime reports, policing & emergency assistance.",
        "hoursZh": "報案室 24 小時開放（緊急求助請致電 999）",
        "hoursEn": "Report Room open 24 Hours (Dial 999 for emergencies)",
        "tel": "999",
    },
    "RPT": {
        "funcZh": "香港警務處報案中心／警崗，接受市民報案及提供區內警務諮詢。",
        "funcEn": "Hong Kong Police Report Centre / Post for citizen reports and local police enquiries.",
        "hoursZh": "24 小時或依指定時段開放（緊急求助請致電 999）",
        "hoursEn": "Open 24h or designated hours (Dial 999 for emergencies)",
        "tel": "999",
    },
    "PPT": {
        "funcZh": "香港警務處行動基地／水警／交通總部設施，負責專項執法與緊急調度。",
        "funcEn": "Hong Kong Police operational base / Marine / Traffic facility.",
        "hoursZh": "24 小時執勤運作（緊急求助請致電 999）",
        "hoursEn": "24-hour operations (Dial 999 for emergencies)",
        "tel": "999",
    },
    "FSN": {
        "funcZh": "香港消防處消防局，提供 24 小時滅火、特別救援、防火安全及緊急應變服務。",
        "funcEn": "Hong Kong Fire Services Station providing 24-hour firefighting, rescue & emergency response.",
        "hoursZh": "24 小時緊急戒備（火警或緊急救援請致電 999）",
        "hoursEn": "24-hour emergency readiness (Dial 999 for fire/rescue)",
        "tel": "2723 8787",
    },
    "ABL": {
        "funcZh": "香港消防處救護站，提供 24 小時緊急院前救護車及醫療急救運送服務。",
        "funcEn": "Fire Services Dept Ambulance Depot providing 24-hour emergency pre-hospital ambulance services.",
        "hoursZh": "24 小時緊急戒備（緊急救護請致電 999）",
        "hoursEn": "24-hour emergency readiness (Dial 999 for ambulance)",
        "tel": "2735 3355",
    },
    "CSD": {
        "funcZh": "懲教署院所／更生事務中心，負責羈管、更生及探訪安排。",
        "funcEn": "Correctional Services Dept institution / rehabilitation facility.",
        "hoursZh": "探訪時間每日 09:00–17:00（視乎院所類別，詳見懲教署公布）",
        "hoursEn": "Visiting hours generally Daily 09:00–17:00 (Varies by institution)",
        "tel": "2511 3511",
    },
    "PSI": {
        "funcZh": "懲教署監獄／懲教院所設施。",
        "funcEn": "Correctional Services Dept prison / correctional institution.",
        "hoursZh": "探訪時間一般為每日 09:00–17:00（需預約或按規定登記）",
        "hoursEn": "Visiting hours generally Daily 09:00–17:00 (Subject to CSD rules)",
        "tel": "2511 3511",
    },
    "POF": {
        "funcZh": "香港郵政局，提供本地及國際郵件投寄、特快專遞、郵票集郵、繳付政府帳單及智郵站服務。",
        "funcEn": "Hongkong Post Office for local/international mail, Speedpost, philately & government bill payments.",
        "hoursZh": "星期一至五 09:30–17:00；星期六 09:30–13:00（主要郵局延長開放，公眾假期休息）",
        "hoursEn": "Mon–Fri 09:30–17:00; Sat 09:30–13:00 (Closed on Public Holidays)",
        "tel": "2921 2222",
    },
    "CST": {
        "funcZh": "駐香港特別行政區總領事館／名譽領事館，負責該國公民領事保護、護照換發及簽證申請事務。",
        "funcEn": "Consulate-General / Honorary Consulate in HKSAR handling citizen consular protection, passports & visas.",
        "hoursZh": "一般為星期一至五 09:00–12:30、14:00–17:00（建議先致電或於官網預約）",
        "hoursEn": "Generally Mon–Fri 09:00–12:30, 14:00–17:00 (Appointment recommended)",
        "tel": "",
    },
    "CMS": {
        "funcZh": "駐港官方商務／經濟貿易代表辦事處，促進雙邊經貿交流與商務查詢。",
        "funcEn": "Official Trade & Commercial Representative Office in Hong Kong.",
        "hoursZh": "星期一至五 09:00–17:30（建議先預約）",
        "hoursEn": "Mon–Fri 09:00–17:30 (Appointment recommended)",
        "tel": "",
    },
}

# Keyword-specific function overrides for major named HK departments & statutory bodies
NAME_FUNC_RULES = [
    ("稅務", "負責評稅及徵收薪俸稅、利得稅、物業稅、印花稅、商業登記及電子稅務查詢。", "Administers salaries/profits/property tax, stamp duty & business registration.", "星期一至五 08:15–12:30、13:30–17:30（公眾假期休息）", "Mon–Fri 08:15–12:30, 13:30–17:30", "187 8088"),
    ("海關", "負責出入境旅客及貨物清關、緝私、保障知識產權及消費者權益（商品說明條例）。", "Handles customs clearance, anti-smuggling, IP protection & consumer trade descriptions enforcement.", "星期一至五 08:45–17:45（24小時舉報熱線：2545 6182）", "Mon–Fri 08:45–17:45 (24h Hotline: 2545 6182)", "2815 7711"),
    ("房屋", "香港房屋委員會／房屋署，負責公共租住房屋申請、居屋資助出售單位及屋邨管理。", "Housing Authority / Housing Dept administering public rental housing, HOS flats & estate management.", "星期一至五 08:30–17:30（公眾假期休息）", "Mon–Fri 08:30–17:30", "2712 2712"),
    ("社會福利署", "負責綜合社會保障援助（綜援）、長者生活津貼、家庭及兒童福利與康復服務。", "Social Welfare Dept administering CSSA, Old Age Living Allowance, family & rehab support.", "星期一至五 08:45–13:00、14:00–18:00（24小時熱線：2343 2255）", "Mon–Fri 08:45–13:00, 14:00–18:00 (24h Hotline: 2343 2255)", "2343 2255"),
    ("食物環境", "食物環境衞生署（食環署），負責食物安全、食肆牌照、街市管理、環境潔淨及墳場火葬服務。", "FEHD overseeing food safety, restaurant licensing, public markets, environmental hygiene & cemeteries.", "星期一至五 08:45–13:00、14:00–17:30（24小時熱線：2868 0000）", "Mon–Fri 08:45–13:00, 14:00–17:30 (24h Hotline: 2868 0000)", "2868 0000"),
    ("水務署", "負責全港食水及沖廁水供應、水費帳戶查詢、水管維修及水務設施規管。", "Water Supplies Dept managing fresh/flushing water supply, billing & waterworks (24h Hotline: 2824 5000).", "星期一至五 09:00–17:30（24小時熱線：2824 5000）", "Mon–Fri 09:00–17:30 (24h Hotline: 2824 5000)", "2824 5000"),
    ("屋宇署", "負責私人樓宇建築圖則審批、樓宇安全檢驗、強制驗樓／驗窗計劃及僭建物執法。", "Buildings Dept regulating private building plans, structural safety, MBIS/MWIS & unauthorized works.", "星期一至五 08:30–17:30（舉報熱線：1823）", "Mon–Fri 08:30–17:30", "2626 1616"),
    ("土地註冊處", "負責全港物業業權契據註冊、土地查冊及業主立案法團登記名冊備存。", "Land Registry handling property deed registration, land searches & Owners' Corporation register.", "星期一至五 09:00–13:30、14:30–16:30（查冊服務）", "Mon–Fri 09:00–13:30, 14:30–16:30", "3105 0000"),
    ("公司註冊處", "負責香港本地及非香港公司註冊成立、周年申報表存檔及公眾查冊服務。", "Companies Registry administering company incorporation, annual returns & public registry searches.", "星期一至五 08:45–17:30（公眾查冊至 17:00）", "Mon–Fri 08:45–17:30", "2234 9933"),
    ("教育局", "負責香港幼稚園、中小學及高等教育政策、學校註冊、派位機制及學生資助。", "Education Bureau overseeing HK school policy, school places allocation & student financial aid.", "星期一至五 08:30–18:00（公眾假期休息）", "Mon–Fri 08:30–18:00", "2891 0088"),
    ("衞生署", "負責公共衞生政策、疾病防控、疫苗接種、中醫藥規管、母嬰健康院及藥物註冊。", "Dept of Health overseeing public health, disease control, clinics, vaccination & drug regulation.", "星期一至五 08:45–17:30（公眾假期休息）", "Mon–Fri 08:45–17:30", "2961 8989"),
    ("環境保護署", "負責空氣質素（AQHI）、廢物減量回收、噪音及水質污染管制與環境影響評估。", "EPD managing air quality (AQHI), waste reduction/recycling, noise/water control & EIA.", "星期一至五 09:00–17:00（污染投訴：2838 3111）", "Mon–Fri 09:00–17:00", "2838 3111"),
    ("康樂及文化事務署", "康文署，負責全港公園、泳池、體育館、運動場、圖書館、博物館及演藝場地管理。", "LCSD managing public parks, pools, sports centres, libraries, museums & performing arts venues.", "星期一至五 08:45–18:00（查詢熱線：2414 5555）", "Mon–Fri 08:45–18:00", "2414 5555"),
    ("漁農自然護理署", "漁護署，負責郊野公園及海岸公園管理、動植物檢疫、漁農業支援及自然保育。", "AFCD managing country/marine parks, animal quarantine, agriculture/fisheries & conservation.", "星期一至五 08:30–12:30、13:30–17:45（公眾假期休息）", "Mon–Fri 08:30–12:30, 13:30–17:45", "2708 8885"),
    ("海事處", "負責香港水域航運安全、船隻牌照、港口管制及避風塘管理。", "Marine Dept overseeing HK waters navigation safety, vessel licensing & port control.", "星期一至五 08:30–12:30、13:30–17:45", "Mon–Fri 08:30–12:30, 13:30–17:45", "2542 3711"),
    ("天文台", "香港天文台，提供 24 小時天氣預報、熱帶氣旋／暴雨／暑熱警告、地震及輻射監測。", "Hong Kong Observatory providing 24/7 weather forecasts, warnings, seismic & radiation monitoring.", "行政辦公 星期一至五 08:30–17:15（電話天氣查詢：1878 200）", "Admin Mon–Fri 08:30–17:15 (Dial-a-Weather: 1878 200)", "2926 8200"),
    ("法律援助署", "為符合經濟及案情審查的市民提供民事及刑事訴訟法律援助服務。", "Legal Aid Dept providing civil & criminal legal representation to eligible applicants.", "星期一至五 08:45–13:00、14:00–17:45", "Mon–Fri 08:45–13:00, 14:00–17:45", "2537 7677"),
    ("破產管理署", "負責破產及強制公司清盤個案管理、法定受託人及清盤人事務。", "Official Receiver's Office administering bankruptcy and compulsory winding-up cases.", "星期一至五 08:30–13:00、14:00–17:45", "Mon–Fri 08:30–13:00, 14:00–17:45", "2867 2448"),
    ("選舉事務處", "負責選民登記、區議會／立法會／行政長官選舉籌備及票站管理。", "Registration & Electoral Office administering voter registration & public elections.", "星期一至五 08:45–12:30、13:30–18:00", "Mon–Fri 08:45–12:30, 13:30–18:00", "2891 1001"),
    ("統計處", "政府統計處，負責人口普查、GDP、通脹（CPI）、失業率及貿易等官方統計。", "Census & Statistics Dept compiling population census, GDP, CPI, labour & trade statistics.", "星期一至五 08:45–12:30、13:30–18:00", "Mon–Fri 08:45–12:30, 13:30–18:00", "2582 4807"),
    ("金融管理局", "香港金管局（HKMA），負責維持港元匯率穩定、監管銀行體系、管理外匯基金及金融基建。", "HKMA maintaining HKD stability, banking supervision, Exchange Fund & financial infrastructure.", "星期一至五 09:00–17:30（公眾假期休息）", "Mon–Fri 09:00–17:30", "2878 8196"),
    ("證券及期貨", "證監會（SFC），負責監管香港證券及期貨市場運作、持牌機構及保障投資者。", "SFC regulating HK securities & futures markets, licensed intermediaries & investor protection.", "星期一至五 08:45–17:45（公眾假期休息）", "Mon–Fri 08:45–17:45", "2231 1222"),
    ("消費者委員會", "消委會，負責消費者投訴調解、產品安全及格價測試（《選擇》月刊）及權益倡議。", "Consumer Council handling consumer complaints, product tests & consumer rights advocacy.", "星期一至五 09:00–17:30（投訴熱線：2929 2222）", "Mon–Fri 09:00–17:30 (Hotline: 2929 2222)", "2929 2222"),
    ("申訴專員", "獨立調查市民對政府部門及指定公營機構行政失當之投訴。", "Office of The Ombudsman investigating complaints of maladministration against government/public bodies.", "星期一至五 08:45–17:30（公眾假期休息）", "Mon–Fri 08:45–17:30", "2629 0555"),
    ("平等機會委員會", "平機會（EOC），執行反歧視條例（性別、殘疾、家庭崗位、種族），處理投訴及調解。", "Equal Opportunities Commission enforcing HK anti-discrimination ordinances & conciliation.", "星期一至五 08:45–17:45（公眾假期休息）", "Mon–Fri 08:45–17:45", "2511 8211"),
    ("個人資料私隱", "私隱專員公署（PCPD），監察《個人資料（私隱）條例》遵守情況及處理私隱投訴與起底舉報。", "PCPD overseeing Personal Data (Privacy) Ordinance compliance, complaints & doxxing reports.", "星期一至五 08:45–17:45（公眾假期休息）", "Mon–Fri 08:45–17:45", "2827 2827"),
    ("醫院管理局", "醫管局（HA），管理全港公立醫院、專科門診及普通科門診醫療服務。", "Hospital Authority managing all HK public hospitals, specialist & general out-patient clinics.", "行政辦公 星期一至五 08:45–17:33（總部查詢：2300 6555）", "Admin Mon–Fri 08:45–17:33", "2300 6555"),
    ("市區重建局", "市建局（URA），負責舊區重建、樓宇復修資助（「招標妥」）及市區保育活化。", "Urban Renewal Authority handling redevelopment, building rehabilitation (Smart Tender) & preservation.", "星期一至五 08:45–12:30、13:30–18:00", "Mon–Fri 08:45–12:30, 13:30–18:00", "2588 2333"),
    ("強制性公積金", "積金局（MPFA），監管全港強積金制度、積金易平台及保障僱員退休供款權益。", "MPFA regulating HK's Mandatory Provident Fund system, eMPF & employee retirement contributions.", "星期一至五 08:45–17:45（熱線：2918 0102）", "Mon–Fri 08:45–17:45", "2918 0102"),
    ("大學教育資助", "教資會（UGC），向政府就香港八間資助大學撥款及高等教育發展提供獨立意見。", "UGC advising the HK Government on funding & strategic development of 8 UGC-funded universities.", "星期一至五 08:45–18:00", "Mon–Fri 08:45–18:00", "2524 3987"),
]

# Essential HK Government HQ & Core Statutory Bodies guaranteed to be present
CORE_HQ_SUPPLEMENTS = [
    {
        "id": "gov_hq_cgo",
        "zh": "香港特別行政區政府總部（添馬）",
        "en": "Central Government Offices (Tamar)",
        "cat": "dept",
        "type": "GOD",
        "dist": "中西區",
        "addrZh": "香港金鐘添美道2號政府總部",
        "addrEn": "Central Government Offices, 2 Tim Mei Avenue, Tamar, Admiralty, Hong Kong",
        "lat": 22.28065, "lng": 114.16565,
        "tel": "1823", "fax": "",
        "url": "https://www.gov.hk/tc/about/govdirectory/govchart/",
        "funcZh": "行政長官辦公室、政務司／財政司／律政司及主要決策局所在地，統籌全港施政與公共政策。",
        "funcEn": "Seat of the HKSAR Government Secretariat and policy bureaux coordinating territory-wide governance.",
        "hoursZh": "星期一至五 08:45–18:00（公眾假期休息；1823 政府熱線 24 小時運作）",
        "hoursEn": "Mon–Fri 08:45–18:00 (1823 Government Hotline operates 24/7)",
    },
    {
        "id": "gov_hq_ird",
        "zh": "稅務局（啟德稅務中心）",
        "en": "Inland Revenue Department (Inland Revenue Centre, Kai Tak)",
        "cat": "dept",
        "type": "GOD",
        "dist": "九龍城區",
        "addrZh": "九龍啟德協調道5號稅務中心",
        "addrEn": "Inland Revenue Centre, 5 Concorde Road, Kai Tak, Kowloon",
        "lat": 22.33168, "lng": 114.19795,
        "tel": "187 8088", "fax": "2877 1232",
        "url": "https://www.ird.gov.hk/",
        "funcZh": "負責全港薪俸稅、利得稅、物業稅評稅徵收、商業登記署及印花稅署櫃位服務。",
        "funcEn": "HKSAR Inland Revenue Dept headquarters handling salaries/profits/property tax, Business Registration & Stamp Office.",
        "hoursZh": "星期一至五 08:15–12:30、13:30–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:15–12:30, 13:30–17:30 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_immd",
        "zh": "入境事務處總部（將軍澳）",
        "en": "Immigration Department Headquarters (Tseung Kwan O)",
        "cat": "civic_service",
        "type": "IDP",
        "dist": "西貢區",
        "addrZh": "新界將軍澳寶邑路61號入境事務處總部",
        "addrEn": "Immigration Headquarters, 61 Po Yap Road, Tseung Kwan O, New Territories",
        "lat": 22.30715, "lng": 114.25495,
        "tel": "2824 6111", "fax": "2877 7711",
        "url": "https://www.immd.gov.hk/",
        "funcZh": "入境事務處新總部，一站式辦理特區護照、身份證、各類簽證、居留權、婚姻及出生登記。",
        "funcEn": "New Immigration Dept HQ providing one-stop passport, HKID, visa, right of abode, marriage & birth services.",
        "hoursZh": "星期一至五 08:45–16:30；星期六 09:00–11:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–16:30; Sat 09:00–11:30 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_hkma",
        "zh": "香港金融管理局 (HKMA)",
        "en": "Hong Kong Monetary Authority (HKMA)",
        "cat": "statutory",
        "type": "ORG",
        "dist": "中西區",
        "addrZh": "香港中環金融街8號國際金融中心二期55樓",
        "addrEn": "55/F, Two International Finance Centre, 8 Finance Street, Central, Hong Kong",
        "lat": 22.28552, "lng": 114.15922,
        "tel": "2878 8196", "fax": "2878 8197",
        "url": "https://www.hkma.gov.hk/",
        "funcZh": "香港中央銀行機構，負責維持聯繫匯率穩定、監管銀行體系、管理外匯基金及發展轉數快等金融基建。",
        "funcEn": "Hong Kong's central banking institution maintaining currency stability, banking supervision & Exchange Fund.",
        "hoursZh": "星期一至五 09:00–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 09:00–17:30 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_sfc",
        "zh": "證券及期貨事務監察委員會 (證監會 SFC)",
        "en": "Securities and Futures Commission (SFC)",
        "cat": "statutory",
        "type": "ORG",
        "dist": "東區",
        "addrZh": "香港鰂魚涌華蘭路18號港島東中心54樓",
        "addrEn": "54/F, One Island East, 18 Westlands Road, Quarry Bay, Hong Kong",
        "lat": 22.28622, "lng": 114.21330,
        "tel": "2231 1222", "fax": "2521 7836",
        "url": "https://www.sfc.hk/",
        "funcZh": "獨立法定機構，負責監管香港證券、期貨及虛擬資產交易平台運作與保障投資者權益。",
        "funcEn": "Independent statutory regulator overseeing HK's securities, futures & virtual asset markets.",
        "hoursZh": "星期一至五 08:45–17:45（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:45 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_cc",
        "zh": "消費者委員會 (消委會)",
        "en": "Consumer Council",
        "cat": "statutory",
        "type": "ORG",
        "dist": "東區",
        "addrZh": "香港北角渣華道191號嘉華國際中心22樓",
        "addrEn": "22/F, K. Wah Centre, 191 Java Road, North Point, Hong Kong",
        "lat": 22.29182, "lng": 114.20548,
        "tel": "2929 2222", "fax": "2856 3611",
        "url": "https://www.consumer.org.hk/",
        "funcZh": "法定消費者權益機構，提供消費投訴調解、產品安全檢測（《選擇》月刊）及消費者法律訴訟基金。",
        "funcEn": "Statutory consumer protection body offering complaint conciliation, product testing & consumer advocacy.",
        "hoursZh": "星期一至五 09:00–17:30（投訴熱線：2929 2222）",
        "hoursEn": "Mon–Fri 09:00–17:30 (Hotline: 2929 2222)",
    },
    {
        "id": "gov_hq_ombudsman",
        "zh": "申訴專員公署",
        "en": "Office of The Ombudsman, Hong Kong",
        "cat": "statutory",
        "type": "ORG",
        "dist": "中西區",
        "addrZh": "香港干諾道中168–200號信德中心招商局大廈30樓",
        "addrEn": "30/F, China Merchants Tower, Shun Tak Centre, 168-200 Connaught Road Central, Hong Kong",
        "lat": 22.28792, "lng": 114.15188,
        "tel": "2629 0555", "fax": "2882 8149",
        "url": "https://www.ombudsman.hk/",
        "funcZh": "獨立監察公營行政，受理及調查市民對政府部門及指定公營機構涉嫌行政失當的投訴。",
        "funcEn": "Independent watchdog investigating public complaints of maladministration against government/public bodies.",
        "hoursZh": "星期一至五 08:45–17:30（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:30 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_eoc",
        "zh": "平等機會委員會 (平機會 EOC)",
        "en": "Equal Opportunities Commission (EOC)",
        "cat": "statutory",
        "type": "ORG",
        "dist": "黃竹坑 / 南區",
        "addrZh": "香港黃竹坑香葉道41號16樓",
        "addrEn": "16/F, 41 Heung Yip Road, Wong Chuk Hang, Hong Kong",
        "lat": 22.24845, "lng": 114.16780,
        "tel": "2511 8211", "fax": "2511 8142",
        "url": "https://www.eoc.org.hk/",
        "funcZh": "法定機構，負責執行《性別》、《殘疾》、《家庭崗位》及《種族歧視條例》，處理歧視投訴及調解。",
        "funcEn": "Statutory body enforcing HK's four anti-discrimination ordinances, handling complaints & conciliation.",
        "hoursZh": "星期一至五 08:45–17:45（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:45 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_pcpd",
        "zh": "個人資料私隱專員公署 (PCPD)",
        "en": "Office of the Privacy Commissioner for Personal Data (PCPD)",
        "cat": "statutory",
        "type": "ORG",
        "dist": "灣仔區",
        "addrZh": "香港灣仔皇后大道東248號大新金融中心13樓1303室",
        "addrEn": "Unit 1303, 13/F, Dah Sing Financial Centre, 248 Queen's Road East, Wan Chai, Hong Kong",
        "lat": 22.27478, "lng": 114.17385,
        "tel": "2827 2827", "fax": "2877 7026",
        "url": "https://www.pcpd.org.hk/",
        "funcZh": "獨立監管機構，監察《個人資料（私隱）條例》遵守情況、處理私隱投訴及反「起底」執法。",
        "funcEn": "Independent regulator enforcing HK's Personal Data (Privacy) Ordinance and anti-doxxing laws.",
        "hoursZh": "星期一至五 08:45–17:45（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:45 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_mpfa",
        "zh": "強制性公積金計劃管理局 (積金局 MPFA)",
        "en": "Mandatory Provident Fund Schemes Authority (MPFA)",
        "cat": "statutory",
        "type": "ORG",
        "dist": "葵青區",
        "addrZh": "新界葵涌葵昌路51號九龍貿易中心1座8樓",
        "addrEn": "Level 8, Tower 1, Kowloon Commerce Centre, 51 Kwai Cheong Road, Kwai Chung, New Territories",
        "lat": 22.36125, "lng": 114.13290,
        "tel": "2918 0102", "fax": "2259 8806",
        "url": "https://www.mpfa.org.hk/",
        "funcZh": "法定監管機構，負責監管全港強積金受託人、推展積金易平台及追討拖欠供款。",
        "funcEn": "Statutory regulator supervising HK's MPF system, eMPF platform & employer contribution compliance.",
        "hoursZh": "星期一至五 08:45–17:45（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:45 (Closed on Public Holidays)",
    },
    {
        "id": "gov_hq_ha",
        "zh": "醫院管理局總辦事處 (醫管局 HA)",
        "en": "Hospital Authority Head Office",
        "cat": "statutory",
        "type": "ORG",
        "dist": "九龍城區",
        "addrZh": "九龍亞皆老街147B號醫院管理局大樓",
        "addrEn": "Hospital Authority Building, 147B Argyle Street, Kowloon",
        "lat": 22.32372, "lng": 114.18560,
        "tel": "2300 6555", "fax": "2890 7726",
        "url": "https://www.ha.org.hk/",
        "funcZh": "法定機構，統籌管理全港 43 間公立醫院及醫療機構、專科門診及普通科門診。",
        "funcEn": "Statutory body managing Hong Kong's 43 public hospitals, specialist & general out-patient clinics.",
        "hoursZh": "星期一至五 08:45–17:33（公眾假期休息）",
        "hoursEn": "Mon–Fri 08:45–17:33 (Closed on Public Holidays)",
    },
]


def ensure_igeocom():
    if IGEOCOM_ZIP.exists() and IGEOCOM_ZIP.stat().st_size > 1_000_000:
        return
    print("Downloading LandsD iGeoCom_GeoJSON.zip...")
    subprocess.check_call(["curl", "-4skL", "-o", str(IGEOCOM_ZIP), IGEOCOM_URL])


def clean_str(s):
    if not s:
        return ""
    s = str(s).replace("\xa0", " ").strip()
    return "" if s in ("N.A.", "N/A", "null", "None") else re.sub(r"\s+", " ", s)


def enrich_func_hours(zh: str, en: str, gtype: str, tel: str):
    d = TYPE_DEFAULTS.get(gtype, TYPE_DEFAULTS["GOD"])
    func_zh, func_en = d["funcZh"], d["funcEn"]
    hours_zh, hours_en = d["hoursZh"], d["hoursEn"]
    out_tel = tel or d["tel"]

    hay = f"{zh} {en}"
    for kw, fz, fe, hz, he, kw_tel in NAME_FUNC_RULES:
        if kw in hay:
            func_zh, func_en = fz, fe
            hours_zh, hours_en = hz, he
            if not out_tel:
                out_tel = kw_tel
            break
    return func_zh, func_en, hours_zh, hours_en, out_tel


def main():
    ensure_igeocom()
    with zipfile.ZipFile(IGEOCOM_ZIP) as zf:
        jname = [n for n in zf.namelist() if n.endswith(".json") or n.endswith(".geojson")][0]
        raw = json.loads(zf.read(jname))

    items = []
    seen = set()

    # Add guaranteed core headquarters first
    for hq in CORE_HQ_SUPPLEMENTS:
        key = (re.sub(r"\s+", "", hq["zh"]).lower()[:14], round(hq["lat"], 3), round(hq["lng"], 3))
        seen.add(key)
        items.append(hq)

    for feat in raw.get("features", []):
        p = feat.get("properties") or {}
        if p.get("CLASS") != "GOV":
            continue
        gtype = p.get("TYPE") or ""
        if gtype in SKIP_TYPES or gtype not in TYPE_TO_CAT:
            continue
        coords = (feat.get("geometry") or {}).get("coordinates")
        if not coords or len(coords) < 2:
            continue
        lng, lat = float(coords[0]), float(coords[1])
        if not (22.1 <= lat <= 22.6 and 113.8 <= lng <= 114.5):
            continue

        zh = clean_str(p.get("CHINESENAME"))
        en = clean_str(p.get("ENGLISHNAME"))
        if not zh and not en:
            continue
        zh = zh or en
        en = en or zh

        dedup = (re.sub(r"\s+", "", zh).lower()[:14], round(lat, 3), round(lng, 3))
        if dedup in seen:
            continue
        seen.add(dedup)

        tel = clean_str(p.get("TEL_NO"))
        fax = clean_str(p.get("FAX_NO"))
        url = clean_str(p.get("WEB_SITE"))
        addr_zh = clean_str(p.get("C_ADDRESS"))
        addr_en = clean_str(p.get("E_ADDRESS"))
        dist = clean_str(p.get("C_DISTRICT")) or clean_str(p.get("E_DISTRICT"))

        func_zh, func_en, hours_zh, hours_en, final_tel = enrich_func_hours(zh, en, gtype, tel)
        cat = TYPE_TO_CAT[gtype]

        rec = {
            "id": f"gov_{p.get('GEONAMEID') or len(items)}",
            "zh": zh,
            "en": en,
            "cat": cat,
            "type": gtype,
            "dist": dist,
            "addrZh": addr_zh,
            "addrEn": addr_en,
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "tel": final_tel,
            "funcZh": func_zh,
            "funcEn": func_en,
            "hoursZh": hours_zh,
            "hoursEn": hours_en,
        }
        if fax:
            rec["fax"] = fax
        if url:
            rec["url"] = url
        items.append(rec)

    # Sort by category priority then Chinese name
    cat_order = {"dept": 0, "civic_service": 1, "statutory": 2, "judiciary": 3, "disciplined": 4, "post": 5, "consulate": 6}
    items.sort(key=lambda x: (cat_order.get(x["cat"], 9), x["zh"]))

    counts = {}
    for it in items:
        counts[it["cat"]] = counts.get(it["cat"], 0) + 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"DONE -> {OUT_PATH} ({size_kb:.1f} KB) | total={len(items)} | cats={counts}")


if __name__ == "__main__":
    main()
