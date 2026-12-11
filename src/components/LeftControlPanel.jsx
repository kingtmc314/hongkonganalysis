import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudSun,
  Compass,
  Footprints,
  GraduationCap,
  HeartPulse,
  History,
  Layers,
  Leaf,
  Plane,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  TrainFront,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
import {
  BUILDING_CATS,
  COMMERCIAL_CATS,
  GOV_ORG_CATS,
  MALL_CATS,
  RELIGIOUS_CATS,
  RESTAURANT_CATS,
  SPORTS_FACILITY_CATS,
  WELFARE_CATS,
} from '../data/cityPlacesMeta';
import { EVENT_CATS } from '../data/eventsMeta';
import {
  ATTRACTION_CATS,
  BBQ_FILTER_OPTS,
  PROTECTED_AREA_CATS,
  isMultiSelected,
  toggleMultiFilter,
} from '../data/exploreMeta';
import { GREEN_CATS } from '../data/greenRecyclingMeta';
import { REGIONS } from '../data/hkData';
import { ALL_MTR_LINES, MTR_STATION_LIST } from '../data/mtrData';
import { ALL_LIGHT_RAIL_LINES } from '../data/lightRailMeta';
import { HK_TUNNELS_BRIDGES } from '../data/tunnelsBridgesData';
import { searchHkGovAddress } from '../services/cityLiveApi';
import { formatHaWait } from '../services/realtimeApi';
import { getClinicLiveStatus, getHktNow } from '../utils/clinicHours';
import { haversineKm } from '../utils/metrics';
import { METRICS, METRIC_GROUPS } from '../utils/metrics';

const TRUNK_ROUTE_META = [
  { num: 1, col: '#e11d48', zh: '香港仔 ↔ 沙田（紅隧/獅隧）', en: 'Aberdeen – Sha Tin (CHT/Lion Rock)' },
  { num: 2, col: '#2563eb', zh: '鰂魚涌 ↔ 馬料水（東隧/大老山）', en: 'Quarry Bay – Ma Liu Shui (EHC/Tate)' },
  { num: 3, col: '#16a34a', zh: '西營盤 ↔ 元朗（西隧/大欖）', en: 'Sai Ying Pun – Yuen Long (WHC/Tai Lam)' },
  { num: 4, col: '#ea580c', zh: '柴灣 ↔ 堅尼地城（中環灣仔繞道）', en: 'Chai Wan – Kennedy Town (CWB Bypass)' },
  { num: 5, col: '#7c3aed', zh: '牛頭角 ↔ 荃灣（啟德隧道/西九）', en: 'Ngau Tau Kok – Tsuen Wan' },
  { num: 6, col: '#0891b2', zh: '西九龍 ↔ 將軍澳（中九龍/將藍隧）', en: 'West Kln – TKO (CKR / TKO-LT)' },
  { num: 7, col: '#ca8a04', zh: '將軍澳 ↔ 葵涌（龍翔道/呈祥道）', en: 'TKO – Kwai Chung (Lung Cheung Rd)' },
  { num: 8, col: '#db2777', zh: '大嶼山機場 ↔ 沙田（青馬/尖山）', en: 'Lantau Airport – Sha Tin (Tsing Ma)' },
  { num: 9, col: '#4f46e5', zh: '新界環迴公路（荃灣/屯門/上水/沙田）', en: 'NT Circular (TW/TM/Sheung Shui/ST)' },
  { num: 10, col: '#0d9488', zh: '深圳灣口岸 ↔ 屯門藍地（港深西部）', en: 'Shenzhen Bay – Lam Tei' },
];

const HUB_TABS = [
  { id: 'transport', icon: TrainFront, color: '#0075c2', zh: '交通', en: 'Transit', keys: ['mtr', 'light_rail', 'tunnels_bridges', 'bus_stops', 'gmb_stops', 'live_vehicles', 'traffic_incidents', 'roadworks', 'trunk_routes', 'traffic_cctv', 'airport', 'border_ports', 'tram', 'ferry', 'carparks', 'ev_chargers', 'petrol_stations'] },
  { id: 'places', icon: Building2, color: '#4f46e5', zh: '城建/古蹟', en: 'Places/Heritage', keys: ['hk_geology_map', 'hk_history_timelapse', 'hk_geology_history', 'hk_attractions', 'events', 'gov_orgs', 'buildings', 'commercial_buildings', 'malls', 'restaurants', 'religious', 'welfare'] },
  { id: 'fitness', icon: Footprints, color: '#ea580c', zh: '郊野/運動', en: 'Nature/Sport', keys: ['protected_areas', 'hk_peaks', 'bbq_sites', 'sports_facilities', 'running_routes', 'toilets', 'supply_stations', 'water_free', 'water_paid', 'sports_grounds', 'fitness_247', 'sports_lockers'] },
  { id: 'schools', icon: GraduationCap, color: '#2563eb', zh: '學校', en: 'Schools', keys: ['schools'] },
  { id: 'medical', icon: HeartPulse, color: '#b91c1c', zh: '醫療', en: 'Medical', keys: ['hospitals', 'sopc_clinics', 'private_hospitals', 'clinics', 'aed', 'pharmacies'] },
  { id: 'civic', icon: Leaf, color: '#0d9468', zh: '新聞/民生', en: 'News/Civic', keys: ['live_news', 'live_wind_field', 'live_weather_radar', 'wind_sun_fengshui', 'weather', 'weather_cams', 'aqhi', 'water_suspensions', 'power_outages', 'green_stations', 'recycling', 'refuse_stations', 'banks', 'libraries', 'markets', 'post_offices', 'nature', 'subdistricts'] },
];

const HUB_LAYERS = {
  places: [
    { key: 'hk_geology_map', zh: '香港官方地質地圖 (CEDD 1:100,000 · 936岩層填海/斷層/礦場)', en: 'Official CEDD 1:100k Geological Map (936 Units/Faults)', dot: '#f97316' },
    { key: 'hk_history_timelapse', zh: '香港歷史今昔動畫地圖 (1841 開埠→1941 戰爭→2026 填海)', en: 'Animated HK History Map (1841–1941 War–2026)', dot: '#dc2626', live: true },
    { key: 'hk_geology_history', zh: '香港地質・古蹟文物與歷史地標 (40 · 地質公園/法定古蹟/年表)', en: 'HK Geology, Heritage Monuments & History (40)', dot: '#b45309' },
    { key: 'hk_attractions', zh: '全港特色景點（306 · 主題樂園/地標/博物館/觀景台/地質）', en: 'All HK Featured Attractions (306 · 7 Categories)', dot: '#2563eb' },
    { key: 'events', zh: '全港大型活動（啟德體育園／演唱會／跑賽／越野／體育）', en: 'HK Major Events (Kai Tak Sports Park / Concerts / Races)', dot: '#db2777', live: true },
    { key: 'gov_orgs', zh: '全港政府部門及公營機構 (999 · 7 類 · 電話/職能/時間)', en: 'HK Gov Depts & Public Bodies (999 · 7 Types)', dot: '#1e3a8a' },
    { key: 'buildings', zh: '全港樓宇大廈 (49,415 · 含業主立案法團)', en: 'All HK Buildings (49,415 · OC Status)', dot: '#4f46e5' },
    { key: 'commercial_buildings', zh: '全港商業大廈 / 寫字樓 (1,371 · 5 類)', en: 'Commercial & Office Towers (1,371)', dot: '#1d4ed8' },
    { key: 'malls', zh: '全港商場 (841 · 5 大分類)', en: 'Shopping Malls (841 · 5 Types)', dot: '#db2777' },
    { key: 'restaurants', zh: '全港持牌食肆 (9,115 · 食環署分類)', en: 'FEHD Licensed Restaurants (9,115)', dot: '#dc2626' },
    { key: 'religious', zh: '全港教會 / 教堂 / 廟宇宗教 (1,968)', en: 'Churches, Temples & Religious (1,968)', dot: '#7c3aed' },
    { key: 'welfare', zh: '全港社福 / 社工支援 / 社區中心 (1,394)', en: 'Social Welfare & Community (1,394)', dot: '#e11d48' },
  ],
  transport: [
    { key: 'mtr', zh: '港鐵全部 10 線 + 97 實時站', en: 'MTR All 10 Lines + 97 Live', dot: '#0075c2', live: true },
    { key: 'light_rail', zh: '輕鐵全部 11 線 + 68 實時站', en: 'Light Rail All 11 Lines + 68 Live', dot: '#d97706', live: true },
    { key: 'tunnels_bridges', zh: '隧道、大橋及公路實時路況 (66段 · 類 Google Maps 變色)', en: 'Tunnels, Bridges & Live Highway Flow (66 Segs)', dot: '#0f766e', live: true },
    { key: 'bus_stops', zh: '九巴/城巴/嶼巴/港鐵巴士 實時站 (5,572)', en: 'KMB · CTB · NLB · MTR Bus Live (5,572)', dot: '#dc2626', live: true },
    { key: 'gmb_stops', zh: '綠色專線小巴 實時站 (4,776)', en: 'Green Minibus Stops Live (4,776)', dot: '#059669', live: true },
    { key: 'live_vehicles', zh: '實時推算車輛位置 (跟隨交通圖層)', en: 'Live Vehicles (Follows Transit Layers)', dot: '#4f46e5', live: true },
    { key: 'traffic_incidents', zh: '交通意外及特別交通消息', en: 'Traffic Accidents & Special News', dot: '#ef4444', live: true },
    { key: 'roadworks', zh: '運輸署道路工程 / 封路維修', en: 'TD Roadworks & Lane Closures', dot: '#f59e0b', live: true },
    { key: 'trunk_routes', zh: '1–10號幹線路網底圖（按編號篩選）', en: 'Routes 1–10 Reference Network', dot: '#16a34a', live: true },
    { key: 'traffic_cctv', zh: '運輸署實時交通快拍 CCTV (1,013)', en: 'TD Live Traffic CCTV (1,013)', dot: '#0284c7', live: true },
    { key: 'border_ports', zh: '全港出入境口岸 實時輪候與人流 (12)', en: 'Border Control Points Live Flow (12)', dot: '#0f766e', live: true },
    { key: 'airport', zh: '香港國際機場 (實時航班 + 65巴士線)', en: 'HK Intl Airport (Live Flights + 65 Buses)', dot: '#0369a1', live: true },
    { key: 'carparks', zh: '實時停車場空位 (576+)', en: 'Live Carparks (576+)', dot: '#0ea5e9', live: true },
    { key: 'petrol_stations', zh: '全港油站 / LPG 加氣站 (211 · 消委會油價)', en: 'Petrol & LPG Stations (211 · Pump Prices)', dot: '#ea580c', live: true },
    { key: 'ev_chargers', zh: '全港電動車充電站 快/中充 (60 · 含收費)', en: 'EV Charging Stations (60 · Tariffs)', dot: '#10b981' },
    { key: 'tram', zh: '香港電車路線 + 115 站 ($3.3)', en: 'HK Tramways (6 Lines / $3.3)', dot: '#047857' },
    { key: 'ferry', zh: '渡輪航線 + 77 碼頭 (含船費)', en: 'Ferry Routes & 77 Piers (Fares)', dot: '#0284c7' },
  ],
  fitness: [
    { key: 'protected_areas', zh: '全港受保護範圍框線（郊野公園/地質公園/海岸/法定古蹟 · 228）', en: 'Protected Area Boundaries (Parks/Geopark/Monuments · 228)', dot: '#15803d' },
    { key: 'hk_peaks', zh: '全港主要山峰高度與難度 (75 座名峰)', en: 'All HK Mountain Peaks & Elevations (75)', dot: '#ea580c' },
    { key: 'bbq_sites', zh: '全港燒烤場位置及開放狀況 (198 · 漁護署/康文署)', en: 'All HK BBQ Sites & Live Status (198 · AFCD/LCSD)', dot: '#16a34a', live: true },
    { key: 'sports_facilities', zh: '全港所有運動設施及泳池 (1,929 · 7 類)', en: 'All HK Sports Facilities & Pools (1,929 · 7 Types)', dot: '#0284c7' },
    { key: 'running_routes', zh: '已選智能跑步 / 行山路線 (支援全段)', en: 'Selected Running / Hiking Trail', dot: '#ea580c' },
    { key: 'toilets', zh: '全港公廁 / 跑步洗手間 (1,621)', en: 'Public Toilets & Restrooms (1,621)', dot: '#0d9488' },
    { key: 'supply_stations', zh: '補給站 / 24h 便利店 (938)', en: 'Supply Stations & 24h Stores (938)', dot: '#d97706' },
    { key: 'water_free', zh: '免費飲水機 / 加水站 (353)', en: 'Free Water Stations (353)', dot: '#0284c7' },
    { key: 'water_paid', zh: '付款智能加水站 (16)', en: 'Paid Water Refill (16)', dot: '#4f46e5' },
    { key: 'fitness_247', zh: '24/7 Fitness 官方全港分店 (160)', en: '24/7 Fitness Official HK (160)', dot: '#111827' },
    { key: 'sports_grounds', zh: '田徑運動場 (26 · 康文署核實開放/保養/封閉)', en: 'Athletics Sports Grounds (26 · Verified LCSD)', dot: '#dc2626', live: true },
    { key: 'sports_lockers', zh: '運動用 Locker / 淋浴站 (71)', en: 'Sports Lockers & Showers (71)', dot: '#7c3aed' },
  ],
  medical: [
    { key: 'hospitals', zh: '公立醫院急症室實時輪候 (18)', en: 'Public Hospital A&E Live (18)', dot: '#b91c1c', live: true },
    { key: 'sopc_clinics', zh: '醫管局專科門診診所 (49 · 8大專科輪候)', en: 'HA Specialist Outpatient Clinics (49 · 8 Specs)', dot: '#0f766e', live: true },
    { key: 'private_hospitals', zh: '全港私家醫院 24h門診/急症 (13)', en: 'Private Hospitals 24h A&E/OPD (13)', dot: '#9333ea', live: true },
    { key: 'clinics', zh: '全港診所及普通科門診 (198)', en: 'Clinics & Out-Patient (198)', dot: '#16a34a', live: true },
    { key: 'aed', zh: 'AED 自動心臟除顫器 (210)', en: 'Public AED Defibrillators (210)', dot: '#ef4444' },
    { key: 'pharmacies', zh: '社區及 24 小時藥房 (98)', en: 'Community & 24h Pharmacies (98)', dot: '#059669' },
  ],
  civic: [
    { key: 'live_news', zh: '香港即時新聞及發生位置 (RTHK / 政府新聞)', en: 'HK Live News & Locations (RTHK / Gov)', dot: '#4f46e5', live: true },
    { key: 'live_wind_field', zh: '天文台 30 站實時風力場 (風向流場＋陣風)', en: 'HKO 30-Station Live Wind Field (Vectors + Gusts)', dot: '#0284c7', live: true },
    { key: 'live_weather_radar', zh: '實時天氣圖與多普勒降雨雷達動畫', en: 'Live Weather Map & Doppler Rain Radar', dot: '#4f46e5', live: true },
    { key: 'wind_sun_fengshui', zh: '實時太陽光照射位置・EMSD日照輻照與龍脈', en: 'Live Sunlight Beam, EMSD Solar & Dragon Veins', dot: '#d97706', live: true },
    { key: 'weather', zh: '天文台實時氣溫站 (25)', en: 'HKO Live Weather (25)', dot: '#0b5cab', live: true },
    { key: 'weather_cams', zh: '天文台實時天氣鏡頭 (13)', en: 'HKO Live Weather Webcams (13)', dot: '#0891b2', live: true },
    { key: 'aqhi', zh: '環保署實時空氣 AQHI (18)', en: 'EPD Live AQHI (18)', dot: '#10b981', live: true },
    { key: 'water_suspensions', zh: '水務署停水位置 (實時)', en: 'WSD Water Suspensions (Live)', dot: '#0284c7', live: true },
    { key: 'power_outages', zh: '停電 / 電力事故監察', en: 'Power Outage Monitor', dot: '#eab308', live: true },
    { key: 'green_stations', zh: '綠在區區 環保站/便利點/街站/智能箱 (1,152)', en: 'GREEN@COMMUNITY Stations/Stores/Booths (1,152)', dot: '#15803d', live: true },
    { key: 'recycling', zh: '社區回收點（NGO / 街角回收店 · 169 · 非垃圾站）', en: 'Community Recycling Points (NGO/Shop · 169)', dot: '#65a30d' },
    { key: 'refuse_stations', zh: '食環署垃圾收集站（垃圾站 · 587）', en: 'FEHD Refuse Collection Points (587)', dot: '#475569' },
    { key: 'banks', zh: '金管局全港銀行分行 (1,051)', en: 'All HKMA Bank Branches (1,051)', dot: '#b45309' },
    { key: 'libraries', zh: '公共圖書館 (101)', en: 'Public Libraries (101)', dot: '#7c3aed' },
    { key: 'markets', zh: '公眾街市及熟食中心 (160)', en: 'Public Markets (160)', dot: '#ea580c' },
    { key: 'post_offices', zh: '香港郵政局 (120)', en: 'Post Offices (120)', dot: '#059669' },
    { key: 'nature', zh: '郊野公園與泳灘 (107)', en: 'Country Parks & Beaches (107)', dot: '#15803d' },
    { key: 'subdistricts', zh: '54 分區社區節點', en: '54 Sub-District Nodes', dot: '#c2410c' },
  ],
};

export default function LeftControlPanel({
  lang,
  geoLevel,
  setGeoLevel,
  regionFilter,
  setRegionFilter,
  activeMetric,
  setActiveMetric,
  overlays,
  setOverlays,
  basemap,
  setBasemap,
  measureMode,
  setMeasureMode,
  allSearchableItems,
  schoolsData,
  schoolFilters,
  setSchoolFilters,
  supportData,
  liveData,
  userLocation,
  privateHospitalsData,
  clinicOpenOnly,
  setClinicOpenOnly,
  activeScenario,
  onSelectScenarioMode,
  onSelectEntity,
  onSelectMtrStation,
  onOpenRunningDrawer,
  onOpenAirportDrawer,
  onOpenBorderDrawer,
  onOpenRouteSearch,
  onOpenJourneyPlanner,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  onOpenEventsDrawer,
  onOpenAtlasDrawer,
  onOpenTunnelsDrawer,
  onOpenSopcDrawer,
  onOpenLifeMarketDrawer,
  onOpenEnvSimDrawer,
  onOpenPropertyInsightDrawer,
  onOpenChangelog,
  sopcData,
  protectedAreasGeo,
  protectedCatFilter,
  setProtectedCatFilter,
  peaksAttractionsData,
  attractionCatFilter,
  setAttractionCatFilter,
  bbqSitesData,
  bbqCatFilter,
  setBbqCatFilter,
  eventsData,
  eventCatFilter,
  setEventCatFilter,
  greenRecyclingData,
  greenCatFilter,
  setGreenCatFilter,
  greenTodayOnly,
  setGreenTodayOnly,
  selectedTrunkNums,
  onToggleTrunkNum,
  onSelectAllTrunks,
  selectedMtrLines,
  onToggleMtrLine,
  onSelectAllMtrLines,
  selectedLightRailLines,
  onToggleLightRailLine,
  onSelectAllLightRailLines,
  lightRailDir,
  setLightRailDir,
  cityPlacesData,
  cityPlaceFilters,
  setCityPlaceFilters,
  onEnsureCityPlacesLoaded,
  busStops,
  gmbStops,
  lightRailData,
  fitnessData,
  energyStations,
  borderData,
  airportData,
  activeHubOverride,
  onFocusPoi,
  sidebarOpen,
  onCloseSidebar,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [alsResults, setAlsResults] = useState([]);
  const [alsLoading, setAlsLoading] = useState(false);
  const [activeHub, setActiveHub] = useState('transport');
  const [mtrLinesOpen, setMtrLinesOpen] = useState(false);
  const [lrtLinesOpen, setLrtLinesOpen] = useState(false);
  const [medicalSubTab, setMedicalSubTab] = useState('clinics'); // 'clinics' | 'ae' | 'private'
  const [medicalQuery, setMedicalQuery] = useState('');
  const effectiveHub = activeHubOverride || activeHub;
  const [openSec, setOpenSec] = useState({
    metrics: false,
    basemap: false,
  });

  const toggleSec = (k) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));

  // Debounced live HK Government Address Lookup Service (ALS) search + lightweight city place preloading
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setAlsResults([]);
      setAlsLoading(false);
      return;
    }
    onEnsureCityPlacesLoaded?.(['gov_orgs', 'malls', 'commercial_buildings', 'religious', 'welfare']);
    let cancelled = false;
    setAlsLoading(true);
    const tid = setTimeout(async () => {
      const hits = await searchHkGovAddress(q, 8);
      if (!cancelled) {
        setAlsResults(hits);
        setAlsLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(tid);
    };
  }, [query, onEnsureCityPlacesLoaded]);

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results = [];

    // 1. MTR Stations
    MTR_STATION_LIST.filter(
      (st) =>
        st.name_en.toLowerCase().includes(q) ||
        st.name_zh.toLowerCase().includes(q) ||
        st.code.toLowerCase() === q
    )
      .slice(0, 4)
      .forEach((st) => results.push({ ...st, level: 'mtr' }));

    // 2. Regions / 18 Districts / 54 Sub-Districts / School Nets
    allSearchableItems
      .filter(
        (item) =>
          item.name_en.toLowerCase().includes(q) ||
          item.name_zh.toLowerCase().includes(q) ||
          (item.tag_en && item.tag_en.toLowerCase().includes(q)) ||
          (item.tag_zh && item.tag_zh.toLowerCase().includes(q)) ||
          (item.schoolNet && String(item.schoolNet).includes(q))
      )
      .slice(0, 4)
      .forEach((item) => results.push(item));

    // Helper to scan any POI array cleanly
    const scanPois = (arr, overlayKey, tagZh, tagEn, limit = 4) => {
      if (!arr?.length || q.length < 2) return;
      let count = 0;
      for (let i = 0; i < arr.length && count < limit; i++) {
        const it = arr[i];
        const zh = it.name_zh || it.zh || it.name || '';
        const en = it.name_en || it.en || it.apiName || '';
        const addr = it.addr || it.addrZh || '';
        const hay = `${zh} ${en} ${addr} ${it.ocNo || ''}`.toLowerCase();
        if (hay.includes(q)) {
          results.push({
            ...it,
            name_zh: zh || en,
            name_en: en || zh,
            level: 'poi',
            overlayKey,
            tagZh,
            tagEn,
            subInfo: addr || (it.oc === 1 ? '有業主立案法團' : ''),
          });
          count++;
        }
      }
    };

    // 2B. Major Events (Concerts, Road Running, Trail, Sports, Culture)
    if (eventsData?.events?.length && q.length >= 2) {
      let evCnt = 0;
      for (let i = 0; i < eventsData.events.length && evCnt < 5; i++) {
        const ev = eventsData.events[i];
        const hay = `${ev.titleZh || ''} ${ev.titleEn || ''} ${ev.venueZh || ''} ${ev.venueEn || ''} ${ev.districtZh || ''} ${ev.subTag || ''}`.toLowerCase();
        if (hay.includes(q)) {
          results.push({
            ...ev,
            name_zh: ev.titleZh,
            name_en: ev.titleEn || ev.titleZh,
            address_zh: ev.venueZh,
            address_en: ev.venueEn,
            level: 'poi',
            overlayKey: 'events',
            tagZh: `🎪 ${ev.startDate}`,
            tagEn: `🎪 ${ev.startDate}`,
            subInfo: isZh ? `${ev.venueZh} · ${ev.timeZh}` : `${ev.venueEn} · ${ev.timeEn}`,
          });
          evCnt++;
        }
      }
    }

    // 3. Gov Depts/Public Bodies, Malls, Commercial Buildings, Religious Places, Social Welfare, Sports Facilities, Buildings, Restaurants
    scanPois(peaksAttractionsData?.peaks, 'hk_peaks', '⛰️ 山峰', '⛰️ Peak', 4);
    scanPois(peaksAttractionsData?.attractions, 'hk_attractions', '🌟 景點', '🌟 Sight', 4);
    scanPois(bbqSitesData?.items, 'bbq_sites', '🔥 燒烤場', '🔥 BBQ', 4);
    if (protectedAreasGeo?.features?.length && q.length >= 2) {
      let paCnt = 0;
      for (let i = 0; i < protectedAreasGeo.features.length && paCnt < 4; i++) {
        const p = protectedAreasGeo.features[i].properties || {};
        const hay = `${p.zh || ''} ${p.en || ''} ${p.addrZh || ''}`.toLowerCase();
        if (hay.includes(q)) {
          const pm = PROTECTED_AREA_CATS[p.cat] || PROTECTED_AREA_CATS.country_park;
          results.push({
            ...p,
            name_zh: p.zh,
            name_en: p.en || p.zh,
            level: 'poi',
            overlayKey: 'protected_areas',
            tagZh: `${pm.emoji} ${pm.shortZh}`,
            tagEn: `${pm.emoji} ${pm.shortEn}`,
            subInfo: p.areaHa ? `${Number(p.areaHa).toLocaleString()} 公頃` : p.year || '',
          });
          paCnt++;
        }
      }
    }
    scanPois(HK_TUNNELS_BRIDGES, 'tunnels_bridges', '🌉 隧道/橋', '🌉 Tunnel/Bridge', 4);
    scanPois(cityPlacesData?.sports_facilities, 'sports_facilities', '🏊 運動設施', '🏊 Sports', 4);
    scanPois(greenRecyclingData?.green_items, 'green_stations', '🌿 綠在區區', '🌿 GREEN@', 4);
    scanPois(cityPlacesData?.gov_orgs, 'gov_orgs', '🏛️ 政府/機構', '🏛️ Gov', 4);
    scanPois(cityPlacesData?.malls, 'malls', '🛍️ 商場', '🛍️ Mall', 4);
    scanPois(cityPlacesData?.commercial_buildings, 'commercial_buildings', '🏢 商廈', '🏢 Office', 4);
    scanPois(cityPlacesData?.buildings, 'buildings', '🏘️ 樓宇', '🏘️ Bldg', 4);
    scanPois(cityPlacesData?.restaurants, 'restaurants', '🍜 食肆', '🍜 Dining', 4);
    scanPois(cityPlacesData?.religious, 'religious', '⛪ 宗教', '⛪ Faith', 3);
    scanPois(cityPlacesData?.welfare, 'welfare', '🤝 社福', '🤝 Welfare', 3);

    // 4. Hospitals, SOPC Clinics, Private Hospitals, Clinics, Schools, Sports Grounds, Fitness, Transit Stops, Ports, Energy
    scanPois(liveData?.hospitals, 'hospitals', '🏥 公院', '🏥 A&E', 2);
    scanPois(sopcData?.clinics, 'sopc_clinics', '🩺 專科門診', '🩺 SOPC', 3);
    scanPois(privateHospitalsData, 'private_hospitals', '🏥 私院', '🏥 Priv', 2);
    scanPois(supportData?.clinics, 'clinics', '🩺 診所', '🩺 Clinic', 2);
    scanPois(schoolsData, 'schools', '🏫 學校', '🏫 School', 3);
    scanPois(fitnessData?.sports_grounds, 'sports_grounds', '🏟️ 運動場', '🏟️ Track', 2);
    scanPois(fitnessData?.fitness_247, 'fitness_247', '🏋️ 24/7', '🏋️ Gym', 2);
    scanPois(lightRailData?.stations, 'light_rail', '🚊 輕鐵', '🚊 LRT', 2);
    scanPois(busStops, 'bus_stops', '🚌 巴士站', '🚌 Bus', 3);
    scanPois(gmbStops, 'gmb_stops', '🚐 小巴站', '🚐 GMB', 2);
    scanPois(borderData?.controlPoints, 'border_ports', '🛂 口岸', '🛂 Border', 2);
    scanPois(airportData?.facilities, 'airport', '✈️ 機場', '✈️ HKIA', 2);
    scanPois(energyStations?.petrol_stations, 'petrol_stations', '⛽ 油站', '⛽ Fuel', 2);
    scanPois(energyStations?.ev_chargers, 'ev_chargers', '⚡ 充電站', '⚡ EV', 2);

    // 5. Live HK Gov ALS Address Lookup results (covers EVERY address/building/street in HK)
    alsResults.forEach((a) => {
      const dup = results.some(
        (r) =>
          r.lat != null &&
          Math.abs(r.lat - a.lat) < 0.0005 &&
          Math.abs(r.lng - a.lng) < 0.0005 &&
          (r.name_zh || '').toLowerCase() === (a.zh || '').toLowerCase()
      );
      if (!dup) {
        results.push({
          ...a,
          name_zh: a.zh,
          name_en: a.en,
          level: 'poi',
          overlayKey: 'als_place',
          tagZh: '📍 政府地址',
          tagEn: '📍 HK Gov ALS',
          subInfo: isZh ? a.addrZh : a.addrEn,
        });
      }
    });

    return results.slice(0, 22);
  }, [
    query,
    allSearchableItems,
    eventsData,
    peaksAttractionsData,
    bbqSitesData,
    protectedAreasGeo,
    cityPlacesData,
    greenRecyclingData,
    sopcData,
    liveData,
    privateHospitalsData,
    supportData,
    schoolsData,
    fitnessData,
    lightRailData,
    busStops,
    gmbStops,
    borderData,
    airportData,
    energyStations,
    alsResults,
    isZh,
  ]);

  const filteredSchoolPreview = useMemo(() => {
    if (!schoolsData?.length || activeHub !== 'schools') return [];
    const q = (schoolFilters?.query || '').trim().toLowerCase();
    return schoolsData
      .filter((s) => {
        if (schoolFilters.level !== 'all' && s.lvl !== schoolFilters.level) return false;
        if (schoolFilters.finance !== 'all' && s.fin !== schoolFilters.finance) return false;
        if (q) {
          return (
            s.zh.toLowerCase().includes(q) ||
            s.en.toLowerCase().includes(q) ||
            (s.net && s.net.toLowerCase().includes(q)) ||
            (s.addr && s.addr.toLowerCase().includes(q))
          );
        }
        return true;
      });
  }, [schoolsData, schoolFilters, activeHub]);

  const annotatedClinics = useMemo(() => {
    const list = supportData?.clinics || [];
    const pt = userLocation ? [userLocation.lat, userLocation.lng] : null;
    return list.map((c) => ({
      ...c,
      liveSt: getClinicLiveStatus(c, lang),
      distKm: pt ? haversineKm(pt, [c.lat, c.lng]) : null,
    }));
  }, [supportData, lang, userLocation]);

  const openClinicCount = useMemo(
    () => annotatedClinics.filter((c) => c.liveSt.isOpen).length,
    [annotatedClinics]
  );

  const filteredClinics = useMemo(() => {
    const q = medicalQuery.trim().toLowerCase();
    return annotatedClinics
      .filter((c) => {
        if (clinicOpenOnly && !c.liveSt.isOpen) return false;
        if (q) {
          const hay = `${c.name_zh || ''} ${c.name_en || ''} ${c.type || ''} ${c.district || ''}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.liveSt.isOpen !== b.liveSt.isOpen) return a.liveSt.isOpen ? -1 : 1;
        if (a.distKm != null && b.distKm != null) return a.distKm - b.distKm;
        return (a.name_zh || '').localeCompare(b.name_zh || '');
      });
  }, [annotatedClinics, clinicOpenOnly, medicalQuery]);

  const sortedAeHospitals = useMemo(() => {
    const list = liveData?.hospitals || [];
    const pt = userLocation ? [userLocation.lat, userLocation.lng] : null;
    const q = medicalQuery.trim().toLowerCase();
    const parseHrs = (s) => {
      if (!s) return 99;
      const m = String(s).match(/([\d.]+)/);
      return m ? Number(m[1]) : 99;
    };
    return list
      .map((h) => ({
        ...h,
        waitNum: parseHrs(h.t45p50),
        distKm: pt ? haversineKm(pt, [h.lat, h.lng]) : null,
      }))
      .filter((h) => !q || `${h.name_zh || ''} ${h.apiName || ''}`.toLowerCase().includes(q))
      .sort((a, b) => a.waitNum - b.waitNum || (a.distKm ?? 99) - (b.distKm ?? 99));
  }, [liveData, userLocation, medicalQuery]);

  const sortedPrivateHospitals = useMemo(() => {
    const list = privateHospitalsData || [];
    const pt = userLocation ? [userLocation.lat, userLocation.lng] : null;
    const q = medicalQuery.trim().toLowerCase();
    return list
      .map((h) => ({
        ...h,
        distKm: pt ? haversineKm(pt, [h.lat, h.lng]) : null,
      }))
      .filter((h) => !q || `${h.zh || ''} ${h.en || ''} ${h.addrZh || ''}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.has24h !== b.has24h) return a.has24h ? -1 : 1;
        if (a.distKm != null && b.distKm != null) return a.distKm - b.distKm;
        return 0;
      });
  }, [privateHospitalsData, userLocation, medicalQuery]);

  const hktNow = getHktNow();

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  const handleResetOverlays = () => {
    setOverlays((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, false])));
  };

  const levelLabels = {
    mtr: isZh ? '🚇 港鐵站' : '🚇 MTR',
    region: isZh ? '區域' : 'Region',
    district: isZh ? '18區' : 'District',
    subdistrict: isZh ? '分區' : 'Sub-Dist',
  };

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      {/* Universal Quick Search */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>
            {isZh
              ? '全港萬能搜尋 (地址 / 樓宇 / 商場 / 食肆 / 車站 / 設施)'
              : 'Universal HK Search (Places · Buildings · ALS)'}
          </span>
        </div>
        <div className="search-wrap">
          <Search size={14} className="search-icon" />
          <input
            id="input-search-location"
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isZh
                ? '輸入任何大廈、商場、食肆、教會、社福、車站、地址…'
                : 'Search any HK building, mall, dining, church, address…'
            }
          />
        </div>
        {(searchMatches.length > 0 || alsLoading) && (
          <div className="search-results" style={{ maxHeight: 300, overflowY: 'auto' }}>
            {searchMatches.map((item, idx) => (
              <button
                key={`${item.level}-${item.overlayKey || ''}-${item.id || item.code || idx}`}
                className="search-result-row"
                onClick={() => {
                  if (item.level === 'mtr') {
                    onSelectMtrStation(item.code);
                  } else if (item.level === 'poi' && Number.isFinite(item.lat) && Number.isFinite(item.lng)) {
                    onFocusPoi?.(item.lat, item.lng, item.overlayKey, item);
                  } else {
                    onSelectEntity(item);
                  }
                  setQuery('');
                  onCloseSidebar();
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {isZh ? item.name_zh : item.name_en}
                    {item.level === 'mtr' ? (isZh ? '站' : ' Stn') : ''}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.level === 'poi'
                      ? (item.subInfo || (isZh ? item.name_en : item.name_zh))
                      : (isZh ? item.name_en : item.name_zh)}
                    {item.schoolNet ? ` · ${isZh ? '校網' : 'Net'} ${item.schoolNet}` : ''}
                    {item.level === 'mtr'
                      ? ` · ${item.lines.map((l) => (isZh ? l.name_zh : l.code)).join('/')}`
                      : ''}
                  </div>
                </div>
                <span className="search-tag" style={{ flexShrink: 0 }}>
                  {item.level === 'poi' ? (isZh ? item.tagZh : item.tagEn) : levelLabels[item.level]}
                </span>
              </button>
            ))}
            {alsLoading && (
              <div style={{ padding: '6px 10px', fontSize: 11, color: '#0284c7', textAlign: 'center' }}>
                🔄 {isZh ? '正在同步政府地址資料庫 (ALS)…' : 'Searching HK Gov ALS…'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scenario Mode Presets Strip (Single-Select · Tap Again to Close) */}
      {onSelectScenarioMode && (
        <div className="sidebar-section">
          <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{isZh ? '快捷情境模式 (單選 · 再點即關)' : 'Quick Scenarios (Tap again to close)'}</span>
            {activeLayerCount > 0 && (
              <button
                type="button"
                onClick={() => onSelectScenarioMode('clear')}
                style={{
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#b91c1c',
                  borderRadius: 999,
                  padding: '1px 7px',
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                🧹 {isZh ? '清空圖層' : 'Clear All'}
              </button>
            )}
          </div>
          <div className="scenario-strip">
            {[
              { id: 'overview', zh: '🗺️ 總覽', en: '🗺️ Overview' },
              { id: 'transit', zh: '🚆 交通實時', en: '🚆 Transit' },
              { id: 'weather', zh: '🌦️ 天氣預報', en: '🌦️ Weather' },
              { id: 'alerts', zh: '🚨 意外/停水電', en: '🚨 Alerts' },
              { id: 'medical', zh: '🏥 醫療急症', en: '🏥 Medical' },
              { id: 'energy', zh: '⛽ 油站/充電', en: '⛽ Energy' },
              { id: 'borders', zh: '🛂 口岸機場', en: '🛂 Borders' },
            ].map((sc) => {
              const isAct = activeScenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  className={`scenario-chip ${isAct ? 'active' : ''}`}
                  title={isAct ? (isZh ? '再按一下即可關閉此模式' : 'Tap again to turn off') : undefined}
                  onClick={() => {
                    onSelectScenarioMode(sc.id);
                    if (!isAct) onCloseSidebar();
                  }}
                >
                  {isZh ? sc.zh : sc.en}{isAct ? ' ✕' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Geographic Granularity: Regional + 18 Districts + 54 Sub-Districts */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '地圖分層 (區域 / 18區 / 分區)' : 'Geographic Level'}</span>
        </div>
        <div className="segmented-control">
          <button
            id="level-region"
            className={`seg-btn ${geoLevel === 'region' ? 'active' : ''}`}
            onClick={() => setGeoLevel('region')}
          >
            {isZh ? '三大區域' : 'Regional'}
          </button>
          <button
            id="level-district"
            className={`seg-btn ${geoLevel === 'district' ? 'active' : ''}`}
            onClick={() => setGeoLevel('district')}
          >
            {isZh ? '十八區' : '18 Districts'}
          </button>
          <button
            id="level-subdistrict"
            className={`seg-btn ${geoLevel === 'subdistrict' ? 'active' : ''}`}
            onClick={() => setGeoLevel('subdistrict')}
          >
            {isZh ? '54 分區' : 'Sub-Districts'}
          </button>
        </div>

        <div className="region-pills">
          <button
            className={`pill-btn ${regionFilter === 'all' ? 'active' : ''}`}
            onClick={() => setRegionFilter('all')}
          >
            {isZh ? '全港' : 'All HK'}
          </button>
          {REGIONS.map((r) => (
            <button
              key={r.id}
              className={`pill-btn ${regionFilter === r.id ? 'active' : ''}`}
              onClick={() => setRegionFilter(r.id)}
            >
              <span
                className="region-swatch"
                style={{
                  background: regionFilter === r.id ? '#ffffff' : r.color,
                }}
              />
              {isZh ? r.short_zh : r.short_en}
            </button>
          ))}
        </div>
      </div>

      {/* === UPGRADED 5-CATEGORY DEDICATED SUB-INTERFACES === */}
      <div className="sidebar-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="section-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Activity size={13} />
            <span>
              {isZh
                ? `分類專區圖層 (${activeLayerCount} 已開)`
                : `Category Hubs (${activeLayerCount} on)`}
            </span>
          </div>
          {activeLayerCount > 0 && (
            <button
              className="btn btn-sm"
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={handleResetOverlays}
              title={isZh ? '一鍵清空所有地圖圖層' : 'Clear all map overlays'}
            >
              <RotateCcw size={11} />
              <span>{isZh ? '清空圖層' : 'Clear'}</span>
            </button>
          )}
        </div>

        {/* 6 Category Hub Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 10 }}>
          {HUB_TABS.map((h) => {
            const Icon = h.icon;
            const onCount = h.keys.filter((k) => overlays[k]).length;
            const isAct = activeHub === h.id;
            return (
              <button
                key={h.id}
                onClick={() => {
                  setActiveHub(h.id);
                  if (h.id === 'schools' && !overlays.schools) {
                    setOverlays((p) => ({ ...p, schools: true }));
                  }
                  if (h.id === 'medical' && !overlays.clinics) {
                    setOverlays((p) => ({ ...p, clinics: true }));
                  }
                }}
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  padding: '7px 2px',
                  borderRadius: 8,
                  border: isAct ? `1.5px solid ${h.color}` : '1px solid var(--border-light)',
                  background: isAct ? `${h.color}14` : 'var(--bg-subtle)',
                  color: isAct ? h.color : 'var(--text-secondary)',
                  fontWeight: isAct ? 700 : 600,
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} />
                <span>{isZh ? h.zh : h.en}</span>
                {onCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 2,
                      right: 3,
                      background: h.color,
                      color: '#fff',
                      fontSize: 9,
                      lineHeight: '13px',
                      minWidth: 13,
                      padding: '0 3px',
                      borderRadius: 999,
                      fontWeight: 700,
                    }}
                  >
                    {onCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* --- SUB-INTERFACE 1: SCHOOLS & SCHOOL NETS (2,495 SCHOOLS) --- */}
        {activeHub === 'schools' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="toggle-row" style={{ padding: '6px 8px', background: 'var(--bg-subtle)', borderRadius: 8, fontSize: 12.5, fontWeight: 700 }}>
              <span className="toggle-left">
                <span className="region-swatch" style={{ background: '#2563eb', width: 9, height: 9 }} />
                <span>{isZh ? '顯示全港學校地圖 (2,495 間)' : 'Show All HK Schools (2,495)'}</span>
              </span>
              <input
                type="checkbox"
                checked={!!overlays.schools}
                onChange={() => toggleOverlay('schools')}
              />
            </label>

            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                {isZh ? '學級分類 (大 / 中 / 小 / 幼 / HD)' : 'School Level'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {[
                  { id: 'all', zh: '全部', en: 'All' },
                  { id: 'uni', zh: '大學/HD (27)', en: 'Uni/HD' },
                  { id: 'sec', zh: '中學 (575)', en: 'Sec' },
                  { id: 'pri', zh: '小學 (685)', en: 'Pri' },
                  { id: 'kg', zh: '幼稚園 (1,208)', en: 'KG' },
                ].map((lv) => (
                  <button
                    key={lv.id}
                    className={`pill-btn ${schoolFilters.level === lv.id ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '3px 7px' }}
                    onClick={() => setSchoolFilters((p) => ({ ...p, level: lv.id }))}
                  >
                    {isZh ? lv.zh : lv.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                {isZh ? '資助種類 (官立 / 資助 / 直資 / 私立)' : 'Finance Type'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {[
                  { id: 'all', zh: '全部', en: 'All' },
                  { id: 'gov', zh: '官立', en: 'Gov' },
                  { id: 'aid', zh: '資助/津貼', en: 'Aided' },
                  { id: 'dss', zh: '直資', en: 'DSS' },
                  { id: 'pri', zh: '私立/國際', en: 'Private/Intl' },
                  { id: 'pub', zh: '資助大學/IVE', en: 'Public Uni/IVE' },
                ].map((fn) => (
                  <button
                    key={fn.id}
                    className={`pill-btn ${schoolFilters.finance === fn.id ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '3px 7px' }}
                    onClick={() => setSchoolFilters((p) => ({ ...p, finance: fn.id }))}
                  >
                    {isZh ? fn.zh : fn.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="search-wrap">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="search-input"
                style={{ fontSize: 12, paddingTop: 6, paddingBottom: 6 }}
                value={schoolFilters.query}
                onChange={(e) => setSchoolFilters((p) => ({ ...p, query: e.target.value }))}
                placeholder={isZh ? '搜尋校名、校網(如34/41/11)、IVE…' : 'Search school name, net (11/34/41)…'}
              />
            </div>

            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {isZh
                ? `符合條件：${filteredSchoolPreview.length.toLocaleString()} 間學校`
                : `Matching: ${filteredSchoolPreview.length.toLocaleString()} schools`}
            </div>

            {filteredSchoolPreview.length > 0 && (
              <div style={{ maxHeight: 190, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {filteredSchoolPreview.slice(0, 15).map((s, idx) => (
                  <button
                    key={`${s.zh}-${idx}`}
                    className="child-row"
                    style={{ padding: '6px 8px' }}
                    onClick={() => {
                      onFocusPoi(s.lat, s.lng, 'schools', s);
                      onCloseSidebar();
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {isZh ? s.zh : s.en}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        {s.cat} {s.net ? `· ${isZh ? '校網' : 'Net'} ${s.net}` : ''} {s.g ? `· ${s.g}` : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- SUB-INTERFACE 2: MEDICAL & LIVE CLINIC HOURS --- */}
        {activeHub === 'medical' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {onOpenSopcDrawer && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  background: '#f0fdfa',
                  borderColor: '#0f766e',
                  color: '#0f766e',
                  fontWeight: 800,
                  fontSize: 11.8,
                  padding: '6px 8px',
                }}
                onClick={() => {
                  onOpenSopcDrawer('med', 'all');
                  onCloseSidebar();
                }}
              >
                <span>🩺</span>
                <span>{isZh ? '醫院專科輪候時間（8 大專科 · 7 聯網對比）' : 'HA Specialist Waiting Times (8 Specs · 7 Clusters)'}</span>
              </button>
            )}
            {HUB_LAYERS.medical.map((item) => (
              <label key={item.key} className="toggle-row" style={{ padding: '6px 6px', fontSize: 12, background: 'var(--bg-subtle)', borderRadius: 7 }}>
                <span className="toggle-left">
                  <span className="region-swatch" style={{ background: item.dot, width: 8, height: 8 }} />
                  <span>{isZh ? item.zh : item.en}</span>
                  {item.live && <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>}
                </span>
                <input
                  type="checkbox"
                  checked={!!overlays[item.key]}
                  onChange={() => toggleOverlay(item.key)}
                />
              </label>
            ))}

            <div
              className="stat-card"
              style={{
                padding: '8px 10px',
                background: 'var(--live-green-bg)',
                borderColor: '#16a34a',
                fontSize: 11.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#166534' }}>
                  <Clock size={12} />
                  {isZh ? `香港時間 ${hktNow.timeStr}` : `HKT ${hktNow.timeStr}`}
                </span>
                <span className="num" style={{ fontWeight: 700, color: '#15803d' }}>
                  {isZh ? `🟢 ${openClinicCount} 間現正開診` : `🟢 ${openClinicCount} Open Now`}
                </span>
              </div>
              <label className="toggle-row" style={{ padding: 0, fontSize: 12, fontWeight: 600, color: '#14532d' }}>
                <span>{isZh ? '只顯示「現正開診」可即時睇嘅診所' : 'Show Open-Now Clinics Only'}</span>
                <input
                  type="checkbox"
                  checked={clinicOpenOnly}
                  onChange={(e) => {
                    setClinicOpenOnly(e.target.checked);
                    setMedicalSubTab('clinics');
                    if (!overlays.clinics) setOverlays((p) => ({ ...p, clinics: true }));
                  }}
                />
              </label>
            </div>

            {/* Instant "See a Doctor Now" Live Directory (Always Visible Immediately) */}
            <div className="ui-card" style={{ padding: '8px 9px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 6 }}>
                {[
                  { id: 'clinics', zh: `🩺 診所 (${filteredClinics.length})`, en: `🩺 Clinics (${filteredClinics.length})`, col: '#16a34a' },
                  { id: 'ae', zh: `🏥 急症 (${sortedAeHospitals.length})`, en: `🏥 A&E (${sortedAeHospitals.length})`, col: '#b91c1c' },
                  { id: 'private', zh: `🟣 私院 (${sortedPrivateHospitals.length})`, en: `🟣 Private (${sortedPrivateHospitals.length})`, col: '#7e22ce' },
                ].map((t) => {
                  const active = medicalSubTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setMedicalSubTab(t.id);
                        if (t.id === 'clinics' && !overlays.clinics) setOverlays((p) => ({ ...p, clinics: true }));
                        if (t.id === 'ae' && !overlays.hospitals) setOverlays((p) => ({ ...p, hospitals: true }));
                        if (t.id === 'private' && !overlays.private_hospitals) setOverlays((p) => ({ ...p, private_hospitals: true }));
                      }}
                      style={{
                        padding: '4px 3px',
                        borderRadius: 6,
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: active ? `1.5px solid ${t.col}` : '1px solid var(--border-subtle)',
                        background: active ? `${t.col}14` : 'var(--bg-surface)',
                        color: active ? t.col : 'var(--text-secondary)',
                      }}
                    >
                      {isZh ? t.zh : t.en}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={medicalQuery}
                onChange={(e) => setMedicalQuery(e.target.value)}
                placeholder={isZh ? '搜尋診所、醫院、地區…' : 'Search clinic, hospital, area…'}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  fontSize: 11.5,
                  marginBottom: 6,
                  boxSizing: 'border-box',
                }}
              />

              {/* Tab 1: Open-Now / All Clinics */}
              {medicalSubTab === 'clinics' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 240, overflowY: 'auto' }}>
                  {filteredClinics.length === 0 ? (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '10px 4px' }}>
                      {isZh ? '暫時沒有符合條件嘅開診診所，可改睇「公立急症」或「24h 私家醫院」' : 'No matching open clinics right now — try A&E or 24h Private Hospitals'}
                    </div>
                  ) : (
                    filteredClinics.slice(0, 30).map((c, idx) => (
                      <button
                        key={`${c.name_zh}-${idx}`}
                        type="button"
                        onClick={() => {
                          onFocusPoi(c.lat, c.lng, 'clinics', c);
                          onCloseSidebar();
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '6px 7px',
                          borderRadius: 7,
                          border: `1px solid ${c.liveSt.isOpen ? '#bbf7d0' : 'var(--border-subtle)'}`,
                          background: c.liveSt.isOpen ? '#f0fdf4' : 'var(--bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isZh ? c.name_zh : c.name_en}
                          </span>
                          <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 5px', borderRadius: 999, background: c.liveSt.bg, color: c.liveSt.color, flexShrink: 0 }}>
                            {c.liveSt.badge}
                          </span>
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.liveSt.hours}
                          </span>
                          {c.distKm != null && (
                            <span className="num" style={{ fontWeight: 700, color: '#16a34a', flexShrink: 0 }}>
                              {c.distKm < 1 ? `${Math.round(c.distKm * 1000)}m` : `${c.distKm.toFixed(1)}km`}
                            </span>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Tab 2: Live HA Public Hospital A&E Wait Times */}
              {medicalSubTab === 'ae' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 240, overflowY: 'auto' }}>
                  {sortedAeHospitals.map((h) => {
                    const waitCol = h.waitNum <= 2 ? '#15803d' : h.waitNum <= 4 ? '#d97706' : '#dc2626';
                    return (
                      <button
                        key={h.apiName}
                        type="button"
                        onClick={() => {
                          onFocusPoi(h.lat, h.lng, 'hospitals', h);
                          onCloseSidebar();
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '6px 7px',
                          borderRadius: 7,
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {isZh ? h.name_zh : h.apiName}
                          </span>
                          {h.distKm != null && (
                            <span className="num" style={{ fontSize: 10, fontWeight: 700, color: '#b91c1c', flexShrink: 0 }}>
                              {h.distKm < 1 ? `${Math.round(h.distKm * 1000)}m` : `${h.distKm.toFixed(1)}km`}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 4, fontSize: 9.8 }}>
                          <span style={{ background: '#fef2f2', color: '#991b1b', padding: '1px 4px', borderRadius: 4 }}>
                            🔴 {isZh ? '危殆' : 'T1'}: <strong>{formatHaWait(h.t1wt, lang)}</strong>
                          </span>
                          <span style={{ background: '#fff7ed', color: '#9a3412', padding: '1px 4px', borderRadius: 4 }}>
                            🟠 {isZh ? '危急' : 'T2'}: <strong>{formatHaWait(h.t2wt, lang)}</strong>
                          </span>
                          <span style={{ background: '#fefce8', color: '#92400e', padding: '1px 4px', borderRadius: 4 }}>
                            🟡 {isZh ? '緊急' : 'T3'}: <strong>{formatHaWait(h.t3p50, lang)}</strong>{h.t3p95 ? ` (95% ${formatHaWait(h.t3p95, lang)})` : ''}
                          </span>
                          <span style={{ background: '#f0f9ff', color: waitCol, padding: '1px 4px', borderRadius: 4 }}>
                            🔵 {isZh ? '次/非急' : 'T4/5'}: <strong>{formatHaWait(h.t45p50, lang)}</strong>{h.t45p95 ? ` (95% ${formatHaWait(h.t45p95, lang)})` : ''}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tab 3: All 13 Licensed Private Hospitals */}
              {medicalSubTab === 'private' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 240, overflowY: 'auto' }}>
                  {sortedPrivateHospitals.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        onFocusPoi(h.lat, h.lng, 'private_hospitals', h);
                        onCloseSidebar();
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '6px 7px',
                        borderRadius: 7,
                        border: '1px solid #e9d5ff',
                        background: '#ffffff',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#1e1b4b' }}>
                          {isZh ? h.zh : h.en}
                        </span>
                        <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 5px', borderRadius: 999, background: h.has24h ? '#dcfce7' : '#fef3c7', color: h.has24h ? '#15803d' : '#b45309', flexShrink: 0 }}>
                          {h.has24h ? '24h' : isZh ? '門診' : 'OPD'}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 1, display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          📞 {h.phone} · {isZh ? h.feeZh.split('·')[0] : h.feeEn.split('·')[0]}
                        </span>
                        {h.distKm != null && (
                          <span className="num" style={{ fontWeight: 700, color: '#7e22ce', flexShrink: 0 }}>
                            {h.distKm < 1 ? `${Math.round(h.distKm * 1000)}m` : `${h.distKm.toFixed(1)}km`}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- SUB-INTERFACES 3, 4, 5: TRANSPORT / FITNESS / CIVIC --- */}
        {activeHub !== 'schools' && activeHub !== 'medical' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {activeHub === 'transport' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                {onOpenRouteSearch && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5 }}
                    onClick={() => {
                      onOpenRouteSearch();
                      onCloseSidebar();
                    }}
                  >
                    <Search size={12} />
                    <span>{isZh ? '搜尋全港路線' : 'Route Search'}</span>
                  </button>
                )}
                {onOpenJourneyPlanner && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5, background: '#ecfdf5', borderColor: '#6ee7b7', color: '#047857', fontWeight: 700 }}
                    onClick={() => {
                      onOpenJourneyPlanner();
                      onCloseSidebar();
                    }}
                  >
                    <Compass size={12} />
                    <span>{isZh ? '車程/步行/車資' : 'Journey & Fare'}</span>
                  </button>
                )}
                {onOpenAirportDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5, borderColor: '#0369a1', color: '#0369a1', fontWeight: 700 }}
                    onClick={() => {
                      onOpenAirportDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <Plane size={12} />
                    <span>{isZh ? '機場航班/巴士' : 'Airport Hub'}</span>
                  </button>
                )}
                {onOpenBorderDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5, borderColor: '#0f766e', color: '#0f766e', fontWeight: 700 }}
                    onClick={() => {
                      onOpenBorderDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <ShieldCheck size={12} />
                    <span>{isZh ? '口岸實時人流' : 'Border Live'}</span>
                  </button>
                )}
                {onOpenTunnelsDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ gridColumn: '1 / -1', justifyContent: 'center', padding: '5px 6px', fontSize: 11.5, background: '#f0fdfa', borderColor: '#0f766e', color: '#0f766e', fontWeight: 800 }}
                    onClick={() => {
                      onOpenTunnelsDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <span>🌉</span>
                    <span>{isZh ? '隧道、大橋及公路幹線實時路況 (66段)' : 'Tunnels, Bridges & Highways Live (66)'}</span>
                  </button>
                )}
              </div>
            )}

            {activeHub === 'civic' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                {onOpenWeatherDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5 }}
                    onClick={() => {
                      onOpenWeatherDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <CloudSun size={12} />
                    <span>{isZh ? '9天預報/鏡頭' : 'Weather/Cams'}</span>
                  </button>
                )}
                {onOpenAlertsDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.5, background: '#fef2f2', borderColor: '#fca5a5', color: '#dc2626', fontWeight: 700 }}
                    onClick={() => {
                      onOpenAlertsDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <AlertTriangle size={12} />
                    <span>{isZh ? '意外/停水電' : 'City Alerts'}</span>
                  </button>
                )}
                {onOpenLifeMarketDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.2, background: '#f0fdfa', borderColor: '#5eead4', color: '#0f766e', fontWeight: 700 }}
                    onClick={() => {
                      onOpenLifeMarketDrawer('markets');
                      onCloseSidebar();
                    }}
                  >
                    <span>📈</span>
                    <span>{isZh ? '股市/CPI/新舊曆' : 'Stocks/CPI'}</span>
                  </button>
                )}
                {onOpenEnvSimDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', padding: '5px 6px', fontSize: 11.2, background: '#fffbeb', borderColor: '#fcd34d', color: '#b45309', fontWeight: 700 }}
                    onClick={() => {
                      onOpenEnvSimDrawer();
                      onCloseSidebar();
                    }}
                  >
                    <span>🧭</span>
                    <span>{isZh ? '日照/風向/風水' : 'Sun/Wind/FS'}</span>
                  </button>
                )}
              </div>
            )}

            {activeHub === 'places' && onOpenAtlasDrawer && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  marginBottom: 4,
                  background: '#fffbeb',
                  borderColor: '#f59e0b',
                  color: '#92400e',
                  fontWeight: 800,
                }}
                onClick={() => {
                  onOpenAtlasDrawer();
                  onCloseSidebar();
                }}
              >
                <BookOpen size={13} />
                <span>
                  {isZh
                    ? '香港簡介・地質・古蹟文物與歷史年表 (40)'
                    : 'HK Overview, Geology, Heritage & History (40)'}
                </span>
              </button>
            )}
            {activeHub === 'places' && onOpenPropertyInsightDrawer && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  marginBottom: 4,
                  background: '#eff6ff',
                  borderColor: '#3b82f6',
                  color: '#1d4ed8',
                  fontWeight: 800,
                }}
                onClick={() => {
                  onOpenPropertyInsightDrawer('sunlight');
                  onCloseSidebar();
                }}
              >
                <span>🏢</span>
                <span>
                  {isZh
                    ? '睇樓逐層日照 · 落訂前查核 · 居屋價'
                    : 'Unit Sunlight · Address Check · HOS Prices'}
                </span>
              </button>
            )}

            {activeHub === 'places' && onOpenEventsDrawer && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  marginBottom: 2,
                  background: '#fdf2f8',
                  borderColor: '#f472b6',
                  color: '#be185d',
                  fontWeight: 800,
                }}
                onClick={() => {
                  onOpenEventsDrawer();
                  onCloseSidebar();
                }}
              >
                <span>🎪</span>
                <span>
                  {isZh
                    ? `打開全港大型活動時間表（當刻至未來 ${eventsData?.total || 0} 項）`
                    : `Open HK Major Events Schedule (${eventsData?.total || 0})`}
                </span>
              </button>
            )}

            {activeHub === 'fitness' && (
              <button
                className="btn btn-sm btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginBottom: 2 }}
                onClick={() => {
                  onOpenRunningDrawer();
                  onCloseSidebar();
                }}
              >
                <Footprints size={13} />
                <span>{isZh ? '打開智能跑步與行山徑專頁 (74 條)' : 'Open Smart Running & Hiking Hub'}</span>
              </button>
            )}

            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-light)',
                borderRadius: 8,
                padding: '4px 6px',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {(HUB_LAYERS[activeHub] || []).map((item) => (
                <div key={item.key}>
                  <label className="toggle-row" style={{ padding: '5px 4px', fontSize: 12 }}>
                    <span className="toggle-left">
                      <span className="region-swatch" style={{ background: item.dot, width: 8, height: 8 }} />
                      <span>{isZh ? item.zh : item.en}</span>
                      {item.live && <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>}
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        item.key === 'subdistricts'
                          ? overlays.subdistricts || geoLevel === 'subdistrict'
                          : !!overlays[item.key]
                      }
                      disabled={item.key === 'subdistricts' && geoLevel === 'subdistrict'}
                      onChange={() => toggleOverlay(item.key)}
                    />
                  </label>

                  {/* On-Demand Collapsible MTR 10 Lines Sub-Panel */}
                  {item.key === 'mtr' && overlays.mtr && (() => {
                    const totalLines = ALL_MTR_LINES.length;
                    const selCount = selectedMtrLines?.length || totalLines;
                    const isAll = selCount === totalLines;
                    const singleLine = selCount === 1 ? ALL_MTR_LINES.find((x) => x.code === selectedMtrLines[0]) : null;
                    const summaryText = isAll
                      ? (isZh ? `全部 ${totalLines} 線` : `All ${totalLines}`)
                      : singleLine
                      ? (isZh ? singleLine.name_zh : singleLine.code)
                      : (isZh ? `已選 ${selCount}/${totalLines} 線` : `${selCount}/${totalLines} lines`);
                    return (
                      <div
                        style={{
                          margin: '3px 2px 6px',
                          borderRadius: 9,
                          border: '1px solid var(--border-subtle)',
                          background: '#f8fafc',
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setMtrLinesOpen((v) => !v)}
                          aria-expanded={mtrLinesOpen}
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 8px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span>🚇 {isZh ? '鐵路線篩選' : 'MTR Line Filter'}</span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: 999,
                                background: singleLine ? `${singleLine.color}1f` : isAll ? '#e2e8f0' : '#dbeafe',
                                color: singleLine ? singleLine.color : isAll ? '#334155' : '#1d4ed8',
                              }}
                            >
                              {summaryText}
                            </span>
                          </span>
                          <span style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>
                            {mtrLinesOpen ? (isZh ? '收起 ▴' : 'Hide ▴') : (isZh ? '揀線 ▾' : 'Select ▾')}
                          </span>
                        </button>

                        {mtrLinesOpen && (
                          <div style={{ padding: '0 8px 8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                              <span style={{ fontSize: 10, color: '#64748b' }}>
                                {isZh ? '點擊單獨查看；再按可複選' : 'Click to isolate or multi-select'}
                              </span>
                              <button
                                type="button"
                                className={`chip-pill ${isAll ? 'active' : ''}`}
                                style={{ padding: '1px 7px', fontSize: 10 }}
                                onClick={() => onSelectAllMtrLines?.()}
                              >
                                {isZh ? `全部 ${totalLines} 線` : `All ${totalLines}`}
                              </button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 }}>
                              {ALL_MTR_LINES.map((line) => {
                                const isSelected = !selectedMtrLines?.length || selectedMtrLines.includes(line.code);
                                return (
                                  <button
                                    key={line.code}
                                    type="button"
                                    onClick={() => onToggleMtrLine?.(line.code)}
                                    title={isZh ? `${line.name_zh}（點擊單獨查看；再按可複選）` : `${line.name_en} (Click to toggle)`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 5,
                                      padding: '4px 6px',
                                      borderRadius: 7,
                                      border: `1.5px solid ${isSelected ? line.color : '#e2e8f0'}`,
                                      background: isSelected ? `${line.color}16` : '#ffffff',
                                      color: isSelected ? '#0f172a' : '#94a3b8',
                                      fontSize: 10.5,
                                      fontWeight: isSelected ? 800 : 600,
                                      cursor: 'pointer',
                                      textAlign: 'left',
                                      opacity: isSelected ? 1 : 0.65,
                                    }}
                                  >
                                    <span
                                      style={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: 999,
                                        background: line.color,
                                        flexShrink: 0,
                                        opacity: isSelected ? 1 : 0.4,
                                      }}
                                    />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {isZh ? line.name_zh : `${line.code} · ${(line.name_en || line.code).replace(' Line', '')}`}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {singleLine && (
                              <div style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 600, marginTop: 5 }}>
                                📍 {isZh ? `僅顯示：${singleLine.name_zh}（${singleLine.stations.length} 站）` : `Showing: ${singleLine.name_en} (${singleLine.stations.length} stns)`}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Collapsible Light Rail 11-Line Exclusive-Color Picker */}
                  {item.key === 'light_rail' && overlays.light_rail && (() => {
                    const activeList = selectedLightRailLines?.length
                      ? selectedLightRailLines
                      : ALL_LIGHT_RAIL_LINES.map((l) => l.code);
                    const allSelected = activeList.length === ALL_LIGHT_RAIL_LINES.length;
                    const singleLine =
                      activeList.length === 1
                        ? ALL_LIGHT_RAIL_LINES.find((l) => l.code === activeList[0])
                        : null;
                    return (
                      <div
                        style={{
                          margin: '2px 2px 6px',
                          borderRadius: 9,
                          border: '1px solid #fde68a',
                          background: '#fffbeb',
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setLrtLinesOpen((v) => !v)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            padding: '6px 8px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ fontSize: 10.8, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span>🚊</span>
                            <span>
                              {isZh
                                ? (allSelected
                                    ? '選擇輕鐵路線（11 線分色 · 可多選）'
                                    : singleLine
                                      ? `已選：${singleLine.zh}`
                                      : `已選 ${activeList.length}/11 條輕鐵路線`)
                                : (allSelected
                                    ? 'Select Light Rail Routes (11 Colors)'
                                    : singleLine
                                      ? `Selected: ${singleLine.en}`
                                      : `${activeList.length}/11 LRT Routes`)}
                            </span>
                          </span>
                          {lrtLinesOpen ? <ChevronUp size={13} color="#b45309" /> : <ChevronDown size={13} color="#b45309" />}
                        </button>
                        {lrtLinesOpen && (
                          <div style={{ padding: '0 8px 8px', borderTop: '1px solid #fde68a' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 5px' }}>
                              <span style={{ fontSize: 10, color: '#78350f', fontWeight: 600 }}>
                                {isZh ? '每線專屬官方顏色 · 點擊單選／複選' : 'Official exclusive color per route'}
                              </span>
                              {!allSelected && (
                                <button
                                  type="button"
                                  className="chip-pill"
                                  style={{ padding: '1px 7px', fontSize: 10 }}
                                  onClick={() => onSelectAllLightRailLines?.()}
                                >
                                  {isZh ? '全部 11 線' : 'All 11'}
                                </button>
                              )}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                              {ALL_LIGHT_RAIL_LINES.map((line) => {
                                const isSelected = activeList.includes(line.code);
                                return (
                                  <button
                                    key={line.code}
                                    type="button"
                                    onClick={() => onToggleLightRailLine?.(line.code)}
                                    title={isZh ? `${line.zh}（點擊單獨查看；再按可複選）` : `${line.en} (Click to toggle)`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 5,
                                      padding: '4px 6px',
                                      borderRadius: 7,
                                      border: `1.5px solid ${isSelected ? line.color : '#e2e8f0'}`,
                                      background: isSelected ? `${line.color}18` : '#ffffff',
                                      color: isSelected ? '#0f172a' : '#94a3b8',
                                      fontSize: 10.2,
                                      fontWeight: isSelected ? 800 : 600,
                                      cursor: 'pointer',
                                      textAlign: 'left',
                                      opacity: isSelected ? 1 : 0.65,
                                    }}
                                  >
                                    <span
                                      style={{
                                        width: 9,
                                        height: 9,
                                        borderRadius: 999,
                                        background: line.color,
                                        flexShrink: 0,
                                        opacity: isSelected ? 1 : 0.4,
                                      }}
                                    />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {isZh ? line.zh : line.en}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {singleLine && !singleLine.circular && (
                              <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #fcd34d' }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>
                                  🧭 {isZh ? `選擇 ${singleLine.code} 行車方向（地圖顯示箭嘴及該方向途經站點）` : `Select ${singleLine.code} Direction`}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  {[
                                    { key: 'both', zh: '雙向全線', en: 'Both Ways' },
                                    { key: '1', zh: `→ ${singleLine.dir1Zh}`, en: `→ ${singleLine.dir1En}` },
                                    { key: '2', zh: `→ ${singleLine.dir2Zh}`, en: `→ ${singleLine.dir2En}` },
                                  ].map((opt) => {
                                    const act = (lightRailDir || 'both') === opt.key;
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => setLightRailDir?.(opt.key)}
                                        style={{
                                          padding: '2px 7px',
                                          borderRadius: 999,
                                          fontSize: 10,
                                          fontWeight: act ? 800 : 600,
                                          border: `1.5px solid ${act ? singleLine.color : '#fcd34d'}`,
                                          background: act ? singleLine.color : '#ffffff',
                                          color: act ? '#ffffff' : '#334155',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {isZh ? opt.zh : opt.en}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            {singleLine && singleLine.circular && (
                              <div style={{ marginTop: 5, fontSize: 10.2, fontWeight: 700, color: singleLine.color }}>
                                🧭 {isZh ? `循環線方向：${singleLine.dir1Zh}（地圖已標示行車箭嘴）` : `Circular direction: ${singleLine.dir1En}`}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Inline Category Filter for Major Events (Multi-Select) */}
                  {item.key === 'events' && overlays.events && (
                    <div
                      style={{
                        margin: '2px 2px 6px',
                        padding: '6px 7px',
                        borderRadius: 8,
                        border: '1px solid #fbcfe8',
                        background: '#fdf2f8',
                      }}
                    >
                      <div style={{ fontSize: 10.2, fontWeight: 700, color: '#be185d', marginBottom: 4 }}>
                        🎪 {isZh ? '活動類別篩選（可多選 · 即時同步）' : 'Event Category Filter (Multi-select)'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3.5 }}>
                        <button
                          type="button"
                          onClick={() => setEventCatFilter?.([])}
                          className={`chip-pill ${isMultiSelected(eventCatFilter, 'all') ? 'active' : ''}`}
                          style={{ padding: '1px 6px', fontSize: 10 }}
                        >
                          {isZh ? `全部 (${eventsData?.total || 0})` : `All (${eventsData?.total || 0})`}
                        </button>
                        {Object.entries(EVENT_CATS).map(([ck, cm]) => {
                          const active = isMultiSelected(eventCatFilter, ck);
                          const cnt = eventsData?.counts?.[ck] || 0;
                          return (
                            <button
                              key={ck}
                              type="button"
                              onClick={() => setEventCatFilter?.((p) => toggleMultiFilter(p, ck))}
                              style={{
                                padding: '1px 6px',
                                borderRadius: 999,
                                fontSize: 10,
                                fontWeight: active ? 800 : 600,
                                border: `1px solid ${active ? cm.color : '#fbcfe8'}`,
                                background: active ? cm.color : '#ffffff',
                                color: active ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {cm.icon} {isZh ? cm.zh : cm.en} ({cnt})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Category Filter for Protected Areas Polygon Frames (Multi-Select) */}
                  {item.key === 'protected_areas' && overlays.protected_areas && (
                    <div
                      style={{
                        margin: '2px 2px 6px',
                        padding: '6px 7px',
                        borderRadius: 8,
                        border: '1px solid #bbf7d0',
                        background: '#f0fdf4',
                      }}
                    >
                      <div style={{ fontSize: 10.2, fontWeight: 700, color: '#15803d', marginBottom: 4 }}>
                        🗺️ {isZh ? '受保護範圍框線分類（可多選）' : 'Protected Area Filter (Multi-select)'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3.5 }}>
                        <button
                          type="button"
                          onClick={() => setProtectedCatFilter?.([])}
                          className={`chip-pill ${isMultiSelected(protectedCatFilter, 'all') ? 'active' : ''}`}
                          style={{ padding: '1px 6px', fontSize: 10 }}
                        >
                          {isZh ? `全部 (${protectedAreasGeo?.features?.length || 228})` : `All (${protectedAreasGeo?.features?.length || 228})`}
                        </button>
                        {Object.entries(PROTECTED_AREA_CATS).map(([ck, cm]) => {
                          const active = isMultiSelected(protectedCatFilter, ck);
                          return (
                            <button
                              key={ck}
                              type="button"
                              onClick={() => setProtectedCatFilter?.((p) => toggleMultiFilter(p, ck))}
                              style={{
                                padding: '1px 6px',
                                borderRadius: 999,
                                fontSize: 10,
                                fontWeight: active ? 800 : 600,
                                border: `1px solid ${active ? cm.color : '#cbd5e1'}`,
                                background: active ? cm.color : '#ffffff',
                                color: active ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {cm.emoji} {isZh ? cm.zh : cm.en}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Category Filter for HK Featured Attractions (Multi-Select) */}
                  {item.key === 'hk_attractions' && overlays.hk_attractions && (
                    <div
                      style={{
                        margin: '2px 2px 6px',
                        padding: '6px 7px',
                        borderRadius: 8,
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                      }}
                    >
                      <div style={{ fontSize: 10.2, fontWeight: 700, color: '#1d4ed8', marginBottom: 4 }}>
                        🌟 {isZh ? '特色景點分類（可多選 · 即時篩選）' : 'Featured Attractions (Multi-select)'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3.5 }}>
                        <button
                          type="button"
                          onClick={() => setAttractionCatFilter?.([])}
                          className={`chip-pill ${isMultiSelected(attractionCatFilter, 'all') ? 'active' : ''}`}
                          style={{ padding: '1px 6px', fontSize: 10 }}
                        >
                          {isZh ? `全部 (${peaksAttractionsData?.attractionsCount || 306})` : `All (${peaksAttractionsData?.attractionsCount || 306})`}
                        </button>
                        {Object.entries(ATTRACTION_CATS).map(([ck, cm]) => {
                          const active = isMultiSelected(attractionCatFilter, ck);
                          const cnt = peaksAttractionsData?.attractionCounts?.[ck] || 0;
                          return (
                            <button
                              key={ck}
                              type="button"
                              onClick={() => setAttractionCatFilter?.((p) => toggleMultiFilter(p, ck))}
                              style={{
                                padding: '1px 6px',
                                borderRadius: 999,
                                fontSize: 10,
                                fontWeight: active ? 800 : 600,
                                border: `1px solid ${active ? cm.color : '#bfdbfe'}`,
                                background: active ? cm.color : '#ffffff',
                                color: active ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {cm.emoji} {isZh ? cm.zh : cm.en} ({cnt})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Status & Operator Filter for HK BBQ Sites (Multi-Select) */}
                  {item.key === 'bbq_sites' && overlays.bbq_sites && (
                    <div
                      style={{
                        margin: '2px 2px 6px',
                        padding: '6px 7px',
                        borderRadius: 8,
                        border: '1px solid #fed7aa',
                        background: '#fff7ed',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 10.2, fontWeight: 700, color: '#c2410c' }}>
                          🔥 {isZh ? '燒烤場篩選（可多選）' : 'BBQ Filter (Multi-select)'}
                        </span>
                        {bbqSitesData?.counts && (
                          <span className="num" style={{ fontSize: 9.5, color: '#15803d', fontWeight: 700 }}>
                            🟢 {bbqSitesData.counts.open} · 🔴 {bbqSitesData.counts.closed}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3.5 }}>
                        {BBQ_FILTER_OPTS.map((opt) => {
                          const active = isMultiSelected(bbqCatFilter, opt.key);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                setBbqCatFilter?.((p) => (opt.key === 'all' ? [] : toggleMultiFilter(p, opt.key)))
                              }
                              style={{
                                padding: '1px 6px',
                                borderRadius: 999,
                                fontSize: 10,
                                fontWeight: active ? 800 : 600,
                                border: `1px solid ${active ? opt.color : '#fdba74'}`,
                                background: active ? opt.color : '#ffffff',
                                color: active ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {isZh ? opt.zh : opt.en}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Sub-Category & OC Filters for 8 City Places, Gov & Sports Facilities Layers (Multi-Select) */}
                  {['gov_orgs', 'buildings', 'commercial_buildings', 'malls', 'restaurants', 'religious', 'welfare', 'sports_facilities'].includes(item.key) && overlays[item.key] && (() => {
                    const cfgMap = {
                      gov_orgs: { field: 'govOrgsCat', cats: GOV_ORG_CATS, titleZh: '政府部門／公營機構分類（可多選）', titleEn: 'Gov / Public Body (Multi-select)' },
                      buildings: { field: 'buildingsCat', cats: BUILDING_CATS, titleZh: '樓宇類型細分（可多選）', titleEn: 'Building Type (Multi-select)', hasOc: true },
                      commercial_buildings: { field: 'commercialCat', cats: COMMERCIAL_CATS, titleZh: '商業大廈分類（可多選）', titleEn: 'Commercial Type (Multi-select)' },
                      malls: { field: 'mallsCat', cats: MALL_CATS, titleZh: '商場分類（可多選）', titleEn: 'Mall Category (Multi-select)' },
                      restaurants: { field: 'restaurantsCat', cats: RESTAURANT_CATS, titleZh: '食肆分類 (食環署 · 可多選)', titleEn: 'Dining Category (Multi-select)' },
                      religious: { field: 'religiousCat', cats: RELIGIOUS_CATS, titleZh: '宗教場所分類（可多選）', titleEn: 'Religious Category (Multi-select)' },
                      welfare: { field: 'welfareCat', cats: WELFARE_CATS, titleZh: '社福設施分類（可多選）', titleEn: 'Social Welfare (Multi-select)' },
                      sports_facilities: { field: 'sportsFacCat', cats: SPORTS_FACILITY_CATS, titleZh: '全港運動設施及泳池分類（可多選）', titleEn: 'Sports Facilities & Pools (Multi-select)' },
                    };
                    const cfg = cfgMap[item.key];
                    const curCat = cityPlaceFilters?.[cfg.field] || 'all';
                    const curOc = cityPlaceFilters?.buildingsOc || 'all';
                    const loadedList = cityPlacesData?.[item.key];
                    return (
                      <div
                        style={{
                          margin: '3px 2px 6px',
                          padding: '7px 8px',
                          borderRadius: 9,
                          border: '1px solid var(--border-subtle)',
                          background: '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f172a' }}>
                            {isZh ? cfg.titleZh : cfg.titleEn}
                          </span>
                          <span className="num" style={{ fontSize: 9.5, color: '#64748b' }}>
                            {loadedList ? `${loadedList.length.toLocaleString()}` : (isZh ? '載入中…' : 'Loading…')}
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          <button
                            type="button"
                            className={`chip-pill ${isMultiSelected(curCat, 'all') ? 'active' : ''}`}
                            style={{ padding: '2px 7px', fontSize: 10 }}
                            onClick={() => setCityPlaceFilters?.((p) => ({ ...p, [cfg.field]: [] }))}
                          >
                            {isZh ? '全部' : 'All'}
                          </button>
                          {Object.entries(cfg.cats).map(([ck, meta]) => {
                            const active = isMultiSelected(curCat, ck);
                            return (
                              <button
                                key={ck}
                                type="button"
                                onClick={() => setCityPlaceFilters?.((p) => ({ ...p, [cfg.field]: toggleMultiFilter(p[cfg.field], ck) }))}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  border: `1.5px solid ${active ? meta.color : '#cbd5e1'}`,
                                  background: active ? meta.color : '#ffffff',
                                  color: active ? '#ffffff' : '#334155',
                                  fontSize: 10,
                                  fontWeight: active ? 800 : 600,
                                  cursor: 'pointer',
                                }}
                              >
                                <span>{meta.emoji}</span>
                                <span>{isZh ? meta.zh : meta.en}</span>
                              </button>
                            );
                          })}
                        </div>
                        {cfg.hasOc && (
                          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #cbd5e1' }}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                              🏛️ {isZh ? '業主立案法團 (OC) 狀態篩選' : 'Owners\' Corporation (OC) Filter'}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {[
                                { id: 'all', zh: '全部', en: 'All' },
                                { id: '1', zh: '✅ 有法團', en: '✅ Has OC' },
                                { id: '2', zh: '🟡 有業委會', en: '🟡 OComm' },
                                { id: '0', zh: '⚪ 未見法團', en: '⚪ No OC' },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className={`chip-pill ${curOc === opt.id ? 'active' : ''}`}
                                  style={{ padding: '2px 7px', fontSize: 10 }}
                                  onClick={() => setCityPlaceFilters?.((p) => ({ ...p, buildingsOc: opt.id }))}
                                >
                                  {isZh ? opt.zh : opt.en}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Inline GREEN@COMMUNITY 4-Type & Open-Today Street Booths Filter */}
                  {item.key === 'green_stations' && overlays.green_stations && (
                    <div
                      style={{
                        margin: '3px 2px 6px',
                        padding: '7px 8px',
                        borderRadius: 9,
                        border: '1px solid #bbf7d0',
                        background: '#f0fdf4',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 800, color: '#15803d' }}>
                          🌿 {isZh ? '綠在區區細分（環保署官方 · 可多選）' : 'GREEN@COMMUNITY Types (Multi-select)'}
                        </span>
                        <span className="num" style={{ fontSize: 9.5, color: '#166534' }}>
                          {greenRecyclingData?.green_items ? `${greenRecyclingData.green_items.length.toLocaleString()}` : (isZh ? '載入中…' : 'Loading…')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        <button
                          type="button"
                          className={`chip-pill ${isMultiSelected(greenCatFilter, 'all') ? 'active' : ''}`}
                          style={{ padding: '2px 7px', fontSize: 10 }}
                          onClick={() => setGreenCatFilter?.([])}
                        >
                          {isZh ? '全部 4 類' : 'All 4 Types'}
                        </button>
                        {Object.entries(GREEN_CATS).map(([ck, meta]) => {
                          const active = isMultiSelected(greenCatFilter, ck);
                          const cnt = greenRecyclingData?.counts?.[ck];
                          return (
                            <button
                              key={ck}
                              type="button"
                              onClick={() => setGreenCatFilter?.((p) => toggleMultiFilter(p, ck))}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '2px 7px',
                                borderRadius: 999,
                                border: `1.5px solid ${active ? meta.color : '#bbf7d0'}`,
                                background: active ? meta.color : '#ffffff',
                                color: active ? '#ffffff' : '#14532d',
                                fontSize: 10,
                                fontWeight: active ? 800 : 600,
                                cursor: 'pointer',
                              }}
                            >
                              <span>{meta.emoji}</span>
                              <span>{isZh ? meta.zh : meta.en}{cnt != null ? ` (${cnt})` : ''}</span>
                            </button>
                          );
                        })}
                      </div>
                      <label
                        className="toggle-row"
                        style={{
                          marginTop: 6,
                          padding: '5px 7px',
                          borderRadius: 7,
                          background: greenTodayOnly ? '#fef3c7' : '#ffffff',
                          border: `1px solid ${greenTodayOnly ? '#f59e0b' : '#bbf7d0'}`,
                          fontSize: 11,
                          fontWeight: 700,
                          color: greenTodayOnly ? '#92400e' : '#14532d',
                        }}
                      >
                        <span>🔥 {isZh ? '只顯示「今日可以回收」的街站' : 'Show "Open Today" Street Booths Only'}</span>
                        <input
                          type="checkbox"
                          checked={!!greenTodayOnly}
                          onChange={(e) => {
                            setGreenTodayOnly?.(e.target.checked);
                            if (e.target.checked && greenCatFilter !== 'spot') {
                              setGreenCatFilter?.('spot');
                            }
                          }}
                        />
                      </label>
                    </div>
                  )}

                  {/* Selectable Trunk Routes 1–10 Sub-Panel */}
                  {item.key === 'trunk_routes' && overlays.trunk_routes && (
                    <div
                      style={{
                        margin: '3px 2px 6px',
                        padding: '7px 8px',
                        borderRadius: 8,
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#0f172a' }}>
                          🛣️ {isZh ? '選擇顯示幹線（單條 / 多條 / 全部）' : 'Select Trunk Routes (1–10 or All)'}
                        </span>
                        <button
                          type="button"
                          className={`chip-pill ${(selectedTrunkNums?.length || 10) === 10 ? 'active' : ''}`}
                          style={{ padding: '1px 7px', fontSize: 10 }}
                          onClick={() => onSelectAllTrunks?.()}
                        >
                          {isZh ? '全部 1–10' : 'All 1–10'}
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
                        {TRUNK_ROUTE_META.map((tr) => {
                          const isSelected = (selectedTrunkNums || []).includes(tr.num);
                          return (
                            <button
                              key={tr.num}
                              type="button"
                              title={isZh ? `${tr.num}號幹線：${tr.zh}` : `Route ${tr.num}: ${tr.en}`}
                              onClick={() => onToggleTrunkNum?.(tr.num)}
                              style={{
                                padding: '3px 0',
                                borderRadius: 6,
                                border: `1.8px solid ${isSelected ? tr.col : '#cbd5e1'}`,
                                background: isSelected ? tr.col : '#f8fafc',
                                color: isSelected ? '#ffffff' : '#94a3b8',
                                fontWeight: 900,
                                fontSize: 11.5,
                                cursor: 'pointer',
                                boxShadow: isSelected ? `0 1px 4px ${tr.col}55` : 'none',
                              }}
                            >
                              {tr.num}號
                            </button>
                          );
                        })}
                      </div>

                      {selectedTrunkNums?.length === 1 && (
                        <div style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 600, marginTop: 5 }}>
                          📍 {(() => {
                            const m = TRUNK_ROUTE_META.find((x) => x.num === selectedTrunkNums[0]);
                            return m ? (isZh ? `${m.num}號幹線：${m.zh}` : `Route ${m.num}: ${m.en}`) : '';
                          })()}
                        </div>
                      )}
                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                        {isZh
                          ? '提示：點擊幹線編號可單獨聚焦或組合多條幹線，點「全部 1–10」恢復全顯'
                          : 'Tip: Tap route numbers to solo/combine routes, or All 1–10 to show all'}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Choropleth Metrics & District Color Layer Section */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('metrics')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Layers size={13} />
            {isZh ? '顏色圖層與色階指標 (可選無色 / 分區色統 / 22項)' : 'Color Layer & Choropleth (None / District / 22)'}
          </span>
          {openSec.metrics ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.metrics && (
          <div style={{ marginTop: 8 }}>
            <div className="metric-group">
              <div className="metric-group-label">
                {isZh ? '🎨 快捷顏色模式（自由切換）' : '🎨 Quick Color Modes'}
              </div>
              <div className="metric-list">
                <button
                  type="button"
                  className={`metric-btn ${activeMetric === 'none' ? 'active' : ''}`}
                  onClick={() => setActiveMetric('none')}
                >
                  <span>🚫 {isZh ? '無顏色填滿（純淨底圖）' : 'No Fill (Clean Basemap)'}</span>
                </button>
                <button
                  type="button"
                  className={`metric-btn ${activeMetric === 'district_colors' ? 'active' : ''}`}
                  onClick={() => setActiveMetric('district_colors')}
                >
                  <span>🎨 {isZh ? '18 區分區色統（每區專屬顏色）' : '18-District Distinct Palette'}</span>
                </button>
              </div>
            </div>
            {METRIC_GROUPS.map((grp) => (
              <div key={grp.id} className="metric-group">
                <div className="metric-group-label">
                  {isZh ? grp.label_zh : grp.label_en}
                </div>
                <div className="metric-list">
                  {METRICS.filter((m) => m.group === grp.id).map((m) => (
                    <button
                      key={m.key}
                      id={`metric-${m.key}`}
                      className={`metric-btn ${activeMetric === m.key ? 'active' : ''}`}
                      onClick={() => setActiveMetric(m.key)}
                    >
                      <span>{isZh ? m.label_zh : m.label_en}</span>
                      {m.isLive && (
                        <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Basemap & Distance Tool */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('basemap')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Building2 size={13} />
            {isZh ? '官方地圖底圖與測距工具' : 'Basemap & Measure Tool'}
          </span>
          {openSec.basemap ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.basemap && (
          <div style={{ marginTop: 8 }}>
            <div className="basemap-grid">
              {[
                { id: 'hk_topo', en: 'HK LandsD Topo', zh: '地政總署地圖' },
                { id: 'hk_imagery', en: 'HK Aerial', zh: '地政總署航拍' },
                { id: 'light', en: 'Carto Light', zh: '簡潔淺色' },
                { id: 'osm', en: 'OpenStreetMap', zh: 'OSM 街道' },
                { id: 'dark', en: 'Dark Slate', zh: '深色夜視' },
              ].map((bm) => (
                <button
                  key={bm.id}
                  className={`btn btn-sm ${basemap === bm.id ? 'btn-active' : ''}`}
                  onClick={() => setBasemap(bm.id)}
                  style={{ justifyContent: 'center' }}
                >
                  {isZh ? bm.zh : bm.en}
                </button>
              ))}
            </div>
            <button
              id="btn-measure-tool"
              className={`btn btn-sm ${measureMode ? 'btn-active' : ''}`}
              onClick={() => setMeasureMode((v) => !v)}
              style={{ width: '100%', marginTop: 10, justifyContent: 'center' }}
            >
              <Ruler size={14} />
              <span>
                {measureMode
                  ? isZh
                    ? '退出距離測量模式'
                    : 'Exit Distance Ruler'
                  : isZh
                  ? '地圖距離測量工具 (InfoMap)'
                  : 'Measure Distance on Map'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Footer: Version History & User Guide */}
      {onOpenChangelog && (
        <div
          className="sidebar-section"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, background: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            className="btn btn-sm"
            style={{ justifyContent: 'center', fontSize: 11.5 }}
            onClick={() => {
              onOpenChangelog('changelog');
              onCloseSidebar();
            }}
          >
            <History size={13} color="#0b5cab" />
            <span>{isZh ? `版本歷程 (${APP_VERSION})` : `Changelog (${APP_VERSION})`}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ justifyContent: 'center', fontSize: 11.5 }}
            onClick={() => {
              onOpenChangelog('guide');
              onCloseSidebar();
            }}
          >
            <BookOpen size={13} color="#0284c7" />
            <span>{isZh ? '使用說明書' : 'User Guide'}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
