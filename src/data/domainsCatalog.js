import {
  CloudSun,
  HeartPulse,
  Landmark,
  Leaf,
  Mountain,
  Newspaper,
  TrainFront,
  TrendingUp,
} from 'lucide-react';

/**
 * Unified 8-Domain Information Architecture for 港脈通 (HK Pulse)
 * Single source of truth consumed by CivicHubView (Visual Launcher) and LeftControlPanel (Map Layer Studio).
 * Every existing map overlay (65+) and interactive drawer/view (20+) is cleanly organized with zero data loss.
 */
export const CIVIC_DOMAINS = [
  {
    id: 'transit',
    icon: TrainFront,
    color: '#0284c7',
    bgTint: '#f0f9ff',
    zh: '交通出行',
    shortZh: '交通',
    en: 'Transit & Roads',
    shortEn: 'Transit',
    descZh: '港鐵・輕鐵・巴士小巴・路況收費・口岸航班',
    descEn: 'MTR, Light Rail, Bus/GMB, Traffic Flow, Borders & Flights',
    tools: [
      { id: 'pulse_city', zh: '城市脈搏（行駛班次）', en: 'Live Bus Pulse', subZh: '自選8線實時架數與推算位置', subEn: 'Monitor 8 routes live', badge: 'LIVE' },
      { id: 'pulse_mtr', zh: '港鐵實況（列車位置）', en: 'MTR Live Trains', subZh: '10線實時列車示意圖與總數', subEn: '10-line live schematic', badge: '10線' },
      { id: 'pulse_board', zh: '車站顯示屏 (LED)', en: 'Station LED Board', subZh: '附近500m／任意站實時大牌', subEn: 'Live concourse board', badge: 'LIVE' },
      { id: 'route', zh: '全港路線搜尋', en: 'All Routes', subZh: '2,296+ 巴鐵渡輪＋行駛架數', subEn: '2,296+ live routes' },
      { id: 'journey', zh: '車程與車資規劃', en: 'Journey & Fare', subZh: '點對點多模式轉乘', subEn: 'Multimodal planner' },
      { id: 'transfer', zh: '21 大轉乘看板', en: 'Transfer Board', subZh: '港鐵＋輕鐵同步發車', subEn: '21 live hubs' },
      { id: 'tunnels', zh: '隧道大橋與幹線', en: 'Tunnels & Roads', subZh: '66段實時路況及收費', subEn: '66 live segments', badge: '66' },
      { id: 'border', zh: '12 口岸實時人流', en: 'Border Ports', subZh: '入境處輪候與客流', subEn: '12 checkpoints' },
      { id: 'airport', zh: '香港機場航班', en: 'HKIA Flights', subZh: '實時抵離港＋65線巴士', subEn: 'Live flights & buses' },
      { id: 'guide_directory', zh: '路線目錄（按營辦商/地區）', en: 'Route Directory', subZh: '2,296 路線方向・按區瀏覽', subEn: 'Browse by operator & area' },
      { id: 'guide_changes', zh: '路線改動與交通安排', en: 'Route Changes', subZh: '新增/取消路線・政府公告', subEn: 'New/withdrawn + notices', badge: 'NEW' },
      { id: 'guide_report', zh: '交通月報（運輸署）', en: 'Monthly Transport Digest', subZh: '乘客量・隧道車流・意外', subEn: 'Patronage, tunnels, accidents' },
      { id: 'guide_landmarks', zh: '點去？地標交通指南', en: 'Landmark: Get There', subZh: '最近港鐵・巴士實時・規劃', subEn: 'Nearest MTR & live buses' },
      { id: 'future_infra_all', zh: '規劃及興建中鐵路／道路', en: 'Planned & U/C Rail & Roads', subZh: '4大分類・54項淺灰虛線圖層', subEn: '4 categories · 54 dashed corridors', badge: '4類' },
    ],
    groups: [
      {
        id: 'rail',
        zh: '鐵路網絡',
        en: 'Rail Network',
        layers: [
          { key: 'mtr', zh: '港鐵全線', en: 'MTR All Lines', count: '10線 · 97站', dot: '#0075c2', live: true },
          { key: 'light_rail', zh: '新界輕鐵', en: 'Light Rail', count: '11線 · 68站', dot: '#d97706', live: true },
          { key: 'tram', zh: '香港電車', en: 'HK Tramways', count: '6線 · 115站', dot: '#047857' },
        ],
      },
      {
        id: 'future_infra',
        zh: '規劃及興建中鐵路與道路（4類・淺灰虛線）',
        en: 'Planned & Under-Construction Rail & Roads (4)',
        layers: [
          { key: 'rail_construction', zh: '興建中鐵路', en: 'Railways Under Construction', count: '8項', dot: '#94a3b8', dashed: true },
          { key: 'rail_planned', zh: '規劃中鐵路及集體運輸', en: 'Planned Railways & SGMTS', count: '18項', dot: '#aeb7c4', dashed: true },
          { key: 'road_construction', zh: '興建中道路', en: 'Roads Under Construction', count: '12項', dot: '#9ca3af', dashed: true },
          { key: 'road_planned', zh: '規劃中道路', en: 'Planned Major Roads', count: '16項', dot: '#b8c0cc', dashed: true },
        ],
      },
      {
        id: 'surface',
        zh: '巴士・小巴・渡輪・實時定位',
        en: 'Bus, Minibus, Ferry & Live GPS',
        layers: [
          { key: 'live_vehicles', zh: '實時車輛定位', en: 'Live Transit Vehicles', count: '隨交通圖層', dot: '#4f46e5', live: true },
          { key: 'bus_stops', zh: '專利巴士站', en: 'KMB/CTB/NLB/MTR Bus', count: '5,572站', dot: '#dc2626', live: true },
          { key: 'gmb_stops', zh: '綠色專線小巴', en: 'Green Minibus Stops', count: '4,776站', dot: '#059669', live: true },
          { key: 'ferry', zh: '渡輪航線與碼頭', en: 'Ferry Routes & Piers', count: '77碼頭', dot: '#0284c7' },
        ],
      },
      {
        id: 'driving',
        zh: '駕車・路況・泊車充電',
        en: 'Driving, Traffic & Parking',
        layers: [
          { key: 'tunnels_bridges', zh: '隧道與公路實時路況', en: 'Live Highway Flow', count: '66段變色', dot: '#0f766e', live: true },
          { key: 'trunk_routes', zh: '1–10 號公路幹線', en: 'Trunk Routes 1–10', count: '可獨立篩選', dot: '#16a34a' },
          { key: 'traffic_incidents', zh: '交通意外快訊', en: 'Traffic Accidents', count: '實時定位', dot: '#ef4444', live: true },
          { key: 'roadworks', zh: '道路工程與封路', en: 'Roadworks & Closures', count: '運輸署', dot: '#f59e0b', live: true },
          { key: 'traffic_cctv', zh: '實時交通快拍鏡頭', en: 'Traffic CCTV Cams', count: '1,013鏡', dot: '#0284c7', live: true },
          { key: 'carparks', zh: '實時停車場空位', en: 'Live Carpark Vacancies', count: '576+場', dot: '#0ea5e9', live: true },
          { key: 'petrol_stations', zh: '油站與 LPG 牌價', en: 'Petrol & LPG Stations', count: '211站', dot: '#ea580c', live: true },
          { key: 'ev_chargers', zh: '電動車充電站', en: 'EV Charging Stations', count: '60站', dot: '#10b981' },
        ],
      },
      {
        id: 'crossborder',
        zh: '機場與跨境口岸',
        en: 'Airport & Border Control',
        layers: [
          { key: 'border_ports', zh: '出入境管制站', en: 'Border Control Points', count: '12口岸', dot: '#0f766e', live: true },
          { key: 'airport', zh: '香港國際機場設施', en: 'HK Intl Airport Hub', count: '航班+巴士', dot: '#0369a1', live: true },
        ],
      },
    ],
  },

  {
    id: 'weather',
    icon: CloudSun,
    color: '#0891b2',
    bgTint: '#ecfeff',
    zh: '天氣天文',
    shortZh: '天氣',
    en: 'Weather & Solar',
    shortEn: 'Weather',
    descZh: 'Windy風場・雷達・9天預報・太陽能日照・風水',
    descEn: 'Windy Particle Field, Radar, 9-Day Forecast, Solar & Feng Shui',
    tools: [
      { id: 'weather', zh: '9 天預報與警告', en: '9-Day Forecast', subZh: '天文台警告・潮汐・鏡頭', subEn: 'HKO warnings & cams', badge: 'LIVE' },
      { id: 'envsim', zh: 'EMSD 太陽能與風水', en: 'Solar & Feng Shui', subZh: '天台估算・日照陰影・流年', subEn: 'Rooftop PV & solar sim' },
    ],
    groups: [
      {
        id: 'dynamic_weather',
        zh: '動態氣象場與日照模擬',
        en: 'Live Weather Fields & Solar',
        layers: [
          { key: 'live_wind_field', zh: 'Windy 實時風力與全氣象場', en: 'Windy Live Wind & Weather', count: '風/溫/濕/壓', dot: '#0284c7', live: true },
          { key: 'live_weather_radar', zh: '多普勒降雨雷達動畫', en: 'Doppler Rain Radar', count: '實測+預報', dot: '#4f46e5', live: true },
          { key: 'wind_sun_fengshui', zh: '實時陽光覆蓋・山體陰影與龍脈', en: 'Sunlight Coverage & Shadows', count: '8山體投影', dot: '#d97706', live: true },
        ],
      },
      {
        id: 'hko_stations',
        zh: '官方監測站與鏡頭',
        en: 'HKO & EPD Monitoring Stations',
        layers: [
          { key: 'weather', zh: '天文台實時氣溫站', en: 'HKO Temperature Stations', count: '25站', dot: '#0b5cab', live: true },
          { key: 'weather_cams', zh: '天文台實時天氣鏡頭', en: 'HKO Weather Webcams', count: '13鏡', dot: '#0891b2', live: true },
          { key: 'aqhi', zh: '環保署空氣質素 AQHI', en: 'EPD Air Quality AQHI', count: '18站', dot: '#10b981', live: true },
        ],
      },
    ],
  },

  {
    id: 'news',
    icon: Newspaper,
    color: '#dc2626',
    bgTint: '#fef2f2',
    zh: '新聞突發',
    shortZh: '新聞',
    en: 'News & Alerts',
    shortEn: 'News',
    descZh: 'RTHK與政府即時港聞定位・停水・停電・意外',
    descEn: 'Live HK News Map, Accidents, Water & Power Alerts',
    tools: [
      { id: 'alerts_news', zh: '即時香港新聞', en: 'Live HK News', subZh: 'RTHK / 政府新聞地圖定位', subEn: 'Geocoded live feed', badge: 'LIVE' },
      { id: 'alerts_incidents', zh: '全港突發事故中心', en: 'City Alerts Center', subZh: '意外・道路維修・停水電', subEn: 'Traffic, water & power', badge: 'LIVE' },
      { id: 'pulse_stats', zh: '出門指數與求助報位', en: 'Commute Index & SOS', subZh: '1–10評分・最近街燈・999/992', subEn: 'Score & lamppost SOS', badge: 'SOS' },
    ],
    groups: [
      {
        id: 'news_alerts',
        zh: '即時新聞與公用事故圖層',
        en: 'Live News & Utility Outages',
        layers: [
          { key: 'live_news', zh: '香港即時新聞發生位置', en: 'Geocoded HK Live News', count: 'RTHK/政府', dot: '#4f46e5', live: true },
          { key: 'water_suspensions', zh: '水務署實時停水位置', en: 'WSD Water Suspensions', count: '實時', dot: '#0284c7', live: true },
          { key: 'power_outages', zh: '電力事故與停電監察', en: 'Power Outage Monitor', count: '實時', dot: '#eab308', live: true },
          { key: 'traffic_incidents', zh: '交通意外及特別消息', en: 'Traffic Accidents & News', count: '實時', dot: '#ef4444', live: true },
        ],
      },
    ],
  },

  {
    id: 'medical',
    icon: HeartPulse,
    color: '#e11d48',
    bgTint: '#fff1f2',
    zh: '醫療健康',
    shortZh: '醫療',
    en: 'Healthcare',
    shortEn: 'Medical',
    descZh: '公院急症實時輪候・13私院手術比價・8大專科・夜診',
    descEn: 'Live A&E Waits, 13 Private Hospital Fees, HA SOPC & Clinics',
    tools: [
      { id: 'sopc_price', zh: '私院 vs 公立手術收費', en: 'Surgery Fee Compare', subZh: '13間私家醫院＋公立排期', subEn: '13 private vs HA', badge: '13院' },
      { id: 'sopc_wait', zh: '醫管局專科門診輪候', en: 'HA Specialist Waits', subZh: '8大專科・7聯網對比', subEn: '8 specs · 7 clusters' },
    ],
    groups: [
      {
        id: 'hospitals_grp',
        zh: '公立・私家醫院與專科',
        en: 'Hospitals & Specialists',
        layers: [
          { key: 'hospitals', zh: '公立醫院急症室輪候', en: 'Public A&E Live Wait', count: '18院', dot: '#b91c1c', live: true },
          { key: 'private_hospitals', zh: '私家醫院 24h 門診/急症', en: 'Private Hospitals 24h', count: '13院', dot: '#9333ea', live: true },
          { key: 'sopc_clinics', zh: '醫管局專科門診診所', en: 'HA SOPC Clinics', count: '49間', dot: '#0f766e', live: true },
        ],
      },
      {
        id: 'community_med',
        zh: '診所・AED・藥房',
        en: 'Clinics, AED & Pharmacies',
        layers: [
          { key: 'clinics', zh: '普通科門診及夜診診所', en: 'Clinics & Night OPD', count: '198間', dot: '#16a34a', live: true },
          { key: 'aed', zh: 'AED 自動心臟除顫器', en: 'Public AEDs', count: '210部', dot: '#ef4444' },
          { key: 'pharmacies', zh: '社區及 24 小時藥房', en: 'Community & 24h Pharmacies', count: '98間', dot: '#059669' },
        ],
      },
    ],
  },

  {
    id: 'economy',
    icon: TrendingUp,
    color: '#059669',
    bgTint: '#ecfdf5',
    zh: '財經樓市',
    shortZh: '財經',
    en: 'Markets & Property',
    shortEn: 'Finance',
    descZh: '港美中股市圖表・CPI物價按揭・睇樓日照・落訂查核・居屋',
    descEn: 'Stocks & Charts, CPI/Mortgage, Unit Sunlight, Address Check & HOS',
    tools: [
      { id: 'lifemarket_markets', zh: '港美中股市與技術圖', en: 'Stocks & Tech Charts', subZh: '輸入股號查MA/RSI圖表', subEn: 'HK/US/CN + ticker search', badge: 'LIVE' },
      { id: 'lifemarket_cpi', zh: 'CPI 物價・按揭與水電', en: 'CPI, Mortgage & Bills', subZh: '18區日用品格價・P/H按', subEn: '18-district goods & tariffs' },
      { id: 'property_sunlight', zh: '睇樓逐層日照與西斜', en: 'Unit Floor Sunlight', subZh: '輸入樓層座向即算日照', subEn: 'Floor & west-sun report' },
      { id: 'property_check', zh: '落訂前地址查核對比', en: 'Pre-Purchase Check', subZh: '凶宅風險・三廈橫向對比', subEn: '3-building due diligence' },
      { id: 'property_hos', zh: '居屋 / 綠置居價單', en: 'HOS / GSH Prices', subZh: '2019–2024 歷年呎價表', subEn: '2019–2024 price explorer' },
    ],
    groups: [
      {
        id: 'property_biz',
        zh: '全港樓宇・商廈與金融',
        en: 'Buildings, Offices & Banking',
        layers: [
          { key: 'buildings', zh: '全港樓宇大廈及法團', en: 'All HK Buildings & OC', count: '49,415座', dot: '#4f46e5' },
          { key: 'commercial_buildings', zh: '商業大廈及寫字樓', en: 'Commercial & Office Towers', count: '1,371座', dot: '#1d4ed8' },
          { key: 'banks', zh: '金管局全港銀行分行', en: 'HKMA Bank Branches', count: '1,051間', dot: '#b45309' },
        ],
      },
    ],
  },

  {
    id: 'living',
    icon: Leaf,
    color: '#16a34a',
    bgTint: '#f0fdf4',
    zh: '社區生活',
    shortZh: '生活',
    en: 'Daily Living & Green',
    shortEn: 'Living',
    descZh: '餐廳排隊・新舊曆・綠在區區2026・街市・政府與社福',
    descEn: 'Dining Queues, Lunar Calendar, GREEN@COMMUNITY, Markets & Civic',
    tools: [
      { id: 'lifemarket_dining', zh: '餐廳排隊等候實況', en: 'Dining Queue Tracker', subZh: '熱門食府實時等位估算', subEn: 'Live restaurant waits' },
      { id: 'lifemarket_calendar', zh: '新曆・農曆・節氣假期', en: 'Lunar & HK Holidays', subZh: '每日宜忌・香港公眾假期', subEn: 'Calendar & public holidays' },
      { id: 'nearby', zh: '我的位置與附近雷達', en: 'Near Me Live Radar', subZh: '一鍵定位搜尋周邊設施', subEn: 'GPS nearby hub', badge: 'GPS' },
    ],
    groups: [
      {
        id: 'dining_shop',
        zh: '飲食與購物商區',
        en: 'Dining & Shopping',
        layers: [
          { key: 'restaurants', zh: '持牌食肆（食環署）', en: 'FEHD Licensed Restaurants', count: '9,115間', dot: '#dc2626' },
          { key: 'malls', zh: '全港商場分佈', en: 'Shopping Malls', count: '841座', dot: '#db2777' },
          { key: 'markets', zh: '公眾街市及熟食中心', en: 'Public Markets & Cooked Food', count: '160個', dot: '#ea580c' },
        ],
      },
      {
        id: 'green_eco',
        zh: '環保回收與清潔',
        en: 'Recycling & Green Network',
        layers: [
          { key: 'green_stations', zh: '綠在區區（2026 實時同步）', en: 'GREEN@COMMUNITY 2026', count: '環保站/店/街站', dot: '#15803d', live: true },
          { key: 'recycling', zh: '社區回收點（NGO/街角）', en: 'Community Recycling', count: '169點', dot: '#65a30d' },
          { key: 'refuse_stations', zh: '食環署垃圾收集站', en: 'FEHD Refuse Stations', count: '587站', dot: '#475569' },
        ],
      },
      {
        id: 'civic_public',
        zh: '政府・圖書館・郵政・社福・宗教',
        en: 'Public & Community Services',
        layers: [
          { key: 'gov_orgs', zh: '政府部門及公營機構', en: 'Gov Depts & Public Bodies', count: '999個', dot: '#1e3a8a' },
          { key: 'libraries', zh: '公共圖書館', en: 'Public Libraries', count: '101間', dot: '#7c3aed' },
          { key: 'post_offices', zh: '香港郵政局', en: 'Hongkong Post Offices', count: '120間', dot: '#059669' },
          { key: 'welfare', zh: '社福支援與社區中心', en: 'Social Welfare & Centres', count: '1,394個', dot: '#e11d48' },
          { key: 'religious', zh: '教會・教堂與廟宇', en: 'Churches & Temples', count: '1,968處', dot: '#7c3aed' },
        ],
      },
    ],
  },

  {
    id: 'outdoors',
    icon: Mountain,
    color: '#ea580c',
    bgTint: '#fff7ed',
    zh: '郊野文娛',
    shortZh: '郊野',
    en: 'Outdoors & Events',
    shortEn: 'Outdoors',
    descZh: '啟德體育園盛事・74條跑步與行山徑・山峰・燒烤・泳池',
    descEn: 'Mega Events, 74 Running/Hiking Trails, Peaks, BBQ & Sports',
    tools: [
      { id: 'events', zh: '全港大型活動時間表', en: 'HK Major Events', subZh: '啟德體育園・演唱會・跑賽', subEn: 'Kai Tak, concerts & races', badge: 'LIVE' },
      { id: 'running', zh: '智能跑步與行山徑專頁', en: 'Running & Hiking Hub', subZh: '74條路線・坡度與補給', subEn: '74 trails & runner kit' },
    ],
    groups: [
      {
        id: 'events_nature',
        zh: '盛事・景點・山峰與燒烤',
        en: 'Events, Attractions & Nature',
        layers: [
          { key: 'events', zh: '全港大型活動分佈', en: 'HK Major Events Map', count: '459+項', dot: '#db2777', live: true },
          { key: 'hk_attractions', zh: '全港特色景點', en: 'Featured Attractions', count: '306處', dot: '#2563eb' },
          { key: 'hk_peaks', zh: '香港主要山峰高度', en: 'Mountain Peaks & Height', count: '75座', dot: '#ea580c' },
          { key: 'protected_areas', zh: '郊野/地質/海岸保護框線', en: 'Protected Area Boundaries', count: '228幅', dot: '#15803d' },
          { key: 'nature', zh: '郊野公園與泳灘', en: 'Country Parks & Beaches', count: '107處', dot: '#15803d' },
          { key: 'bbq_sites', zh: '燒烤場及開放狀況', en: 'BBQ Sites Live Status', count: '198場', dot: '#16a34a', live: true },
        ],
      },
      {
        id: 'sports_kit',
        zh: '運動場地・泳池與跑步補給',
        en: 'Sports Venues & Runner Support',
        layers: [
          { key: 'running_routes', zh: '已選跑步 / 行山路線', en: 'Selected Run/Hike Trail', count: '全段導航', dot: '#ea580c' },
          { key: 'sports_facilities', zh: '康文運動設施及泳池', en: 'Sports Facilities & Pools', count: '1,929項', dot: '#0284c7' },
          { key: 'sports_grounds', zh: '田徑運動場開放狀況', en: 'Athletics Grounds Status', count: '26場', dot: '#dc2626', live: true },
          { key: 'fitness_247', zh: '24/7 Fitness 全港分店', en: '24/7 Fitness Branches', count: '160間', dot: '#111827' },
          { key: 'sports_lockers', zh: '運動 Locker / 淋浴站', en: 'Lockers & Showers', count: '71處', dot: '#7c3aed' },
          { key: 'toilets', zh: '全港公廁與洗手間', en: 'Public Toilets', count: '1,621個', dot: '#0d9488' },
          { key: 'supply_stations', zh: '補給站與 24h 便利店', en: '24h Supply Stores', count: '938間', dot: '#d97706' },
          { key: 'water_free', zh: '免費飲水機與加水站', en: 'Free Water Stations', count: '353部', dot: '#0284c7' },
          { key: 'water_paid', zh: '付款智能加水站', en: 'Paid Smart Water Refill', count: '16部', dot: '#4f46e5' },
        ],
      },
    ],
  },

  {
    id: 'heritage_edu',
    icon: Landmark,
    color: '#2563eb',
    bgTint: '#eff6ff',
    zh: '歷史校網',
    shortZh: '歷史校網',
    en: 'Heritage, Schools & Data',
    shortEn: 'Heritage',
    descZh: '官方地質圖・1841歷史動畫・2,495校網・18區數據分析',
    descEn: 'CEDD Geology, 1841–2026 History, 2,495 Schools & 18-District Stats',
    tools: [
      { id: 'atlas', zh: '香港簡介・地質與古蹟年表', en: 'HK Atlas & Heritage', subZh: '地質公園・法定古蹟・40地標', subEn: '40 geology & heritage sites' },
      { id: 'guide_districts', zh: '十八區交通與民生概覽', en: '18 District Profiles', subZh: '港鐵站・巴士站・地標・實況', subEn: 'Stations, stops & landmarks' },
      { id: 'view_analytics', zh: '18 區 / 54 分區數據排名', en: 'District Rankings', subZh: '人口・收入・樓價・民生圖表', subEn: 'Territory analytics & charts' },
      { id: 'view_compare', zh: '多區多維度對比', en: 'Multi-District Compare', subZh: '最多 4 區並排指標比較', subEn: 'Compare up to 4 areas' },
      { id: 'view_finder', zh: '智能理想選區配對', en: 'Smart District Finder', subZh: '按預算・校網・交通自動推薦', subEn: 'Weighted area recommender' },
    ],
    groups: [
      {
        id: 'geo_hist',
        zh: '香港地質與歷史變遷',
        en: 'Geology & Historical Evolution',
        layers: [
          { key: 'hk_geology_map', zh: '香港官方地質地圖 (CEDD)', en: 'Official CEDD Geology Map', count: '936岩層/斷層', dot: '#f97316' },
          { key: 'hk_history_timelapse', zh: '香港歷史今昔動畫 (1841–2026)', en: 'HK History Timelapse Map', count: '開埠→戰爭→填海', dot: '#dc2626', live: true },
          { key: 'hk_geology_history', zh: '地質・古蹟文物與歷史地標', en: 'Geology & Heritage Landmarks', count: '40地標', dot: '#b45309' },
        ],
      },
      {
        id: 'edu_districts',
        zh: '教育校網與分區節點',
        en: 'Education & Sub-Districts',
        layers: [
          { key: 'schools', zh: '全港大中小幼學校與校網', en: 'All HK Schools & Nets', count: '2,495間', dot: '#2563eb' },
          { key: 'subdistricts', zh: '54 分區社區節點', en: '54 Sub-District Nodes', count: '54分區', dot: '#c2410c' },
        ],
      },
    ],
  },
];

// Flat lookup map: overlayKey -> layer meta (used for Active Layers pill strip & search)
export const LAYER_META_BY_KEY = (() => {
  const map = {};
  CIVIC_DOMAINS.forEach((d) => {
    d.groups.forEach((g) => {
      g.layers.forEach((l) => {
        if (!map[l.key]) {
          map[l.key] = { ...l, domainId: d.id, domainColor: d.color, domainZh: d.shortZh, domainEn: d.shortEn };
        }
      });
    });
  });
  return map;
})();

export function getDomainLayerKeys(domain) {
  const set = new Set();
  domain.groups.forEach((g) => g.layers.forEach((l) => set.add(l.key)));
  return Array.from(set);
}

export const QUICK_SCENARIOS = [
  { id: 'overview', zh: '精選總覽', en: 'Overview', color: '#0c5496' },
  { id: 'transit', zh: '實時通勤', en: 'Commute', color: '#0284c7' },
  { id: 'weather', zh: '風場天氣', en: 'Weather', color: '#0891b2' },
  { id: 'alerts', zh: '突發新聞', en: 'Alerts', color: '#dc2626' },
  { id: 'medical', zh: '即時睇醫生', en: 'Medical', color: '#e11d48' },
  { id: 'energy', zh: '泊車油電', en: 'Drive/EV', color: '#ea580c' },
  { id: 'borders', zh: '北上機場', en: 'Borders', color: '#0f766e' },
  { id: 'heritage', zh: '地質歷史', en: 'Heritage', color: '#b45309' },
];
