import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  TrainFront,
  X,
} from 'lucide-react';
import { BUILDING_OC_META, CITY_PLACE_LAYER_CATS } from '../data/cityPlacesMeta';
import LiveVehicleTripCard from './LiveVehicleTripCard';
import {
  CROWD_LEVEL_META,
  EVENT_CATS,
  findEventsForPlace,
  formatEventDateRange,
  getEventTimingStatus,
  matchEventLiveTraffic,
} from '../data/eventsMeta';
import {
  GREEN_CATS,
  getGreenNextRecyclingStatus,
  getRecyclingTipsForItems,
} from '../data/greenRecyclingMeta';
import {
  TUNNEL_BRIDGE_CATS,
  computeLiveToll,
  evaluateTunnelBridgeLive,
} from '../data/tunnelsBridgesData';
import {
  ATTRACTION_CATS,
  PROTECTED_AREA_CATS,
  getPeakElevationMeta,
} from '../data/exploreMeta';
import { DISTRICT_BY_ID } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { formatHaWait } from '../services/realtimeApi';
import { getClinicLiveStatus, getFacilityOpenStatus } from '../utils/clinicHours';
import {
  BUS_OP_META,
  classifyDestinationArea,
  fetchBusStopLiveEtas,
  fetchGmbStopLiveEtas,
  fetchLightRailLiveEtas,
  formatBearingDir,
  getFerryServiceSummary,
  getTramServiceSummary,
} from '../utils/liveTransportApi';
import { getAqhiBadgeStyle, haversineKm } from '../utils/metrics';
import {
  getBusRouteFare,
  getFerryFare,
  LIGHT_RAIL_FARE,
  TRAM_FARE,
} from '../utils/transportFares';
import { getQueueBadge } from './BorderDrawer';
import { HOSPITAL_TO_CLUSTER } from './SopcWaitingDrawer';
import StationNearbyHub from './StationNearbyHub';

export const CATEGORY_META = {
  bus_stops: { emoji: '🚌', zh: '巴士站', en: 'Bus Stop', color: '#dc2626' },
  gmb_stops: { emoji: '🚐', zh: '綠色專線小巴站', en: 'Green Minibus Stop', color: '#059669' },
  light_rail: { emoji: '🚊', zh: '輕鐵站', en: 'Light Rail', color: '#d97706' },
  tram: { emoji: '🚃', zh: '電車站', en: 'Tram Stop', color: '#047857' },
  ferry: { emoji: '⛴️', zh: '渡輪碼頭', en: 'Ferry Pier', color: '#0284c7' },
  carparks: { emoji: '🅿️', zh: '實時空位停車場', en: 'Live Carpark', color: '#0284c7' },
  traffic_cctv: { emoji: '📹', zh: '運輸署實時交通快拍', en: 'Live Traffic CCTV', color: '#0284c7' },
  ev_chargers: { emoji: '⚡', zh: '電動車充電站', en: 'EV Charger', color: '#10b981' },
  petrol_stations: { emoji: '⛽', zh: '油站 / LPG 加氣站', en: 'Petrol / LPG Station', color: '#ea580c' },
  traffic_incidents: { emoji: '🚨', zh: '特別交通消息 / 意外', en: 'Traffic Incident / News', color: '#dc2626' },
  roadworks: { emoji: '🚧', zh: '道路工程 / 封路維修', en: 'TD Roadworks', color: '#d97706' },
  water_suspensions: { emoji: '🚰', zh: '水務署暫停供水通知', en: 'WSD Water Suspension', color: '#0284c7' },
  power_outages: { emoji: '⚡', zh: '電力供應事故警報', en: 'Power Outage Alert', color: '#ca8a04' },
  weather_cams: { emoji: '📷', zh: '天文台實時天氣鏡頭', en: 'HKO Live Weather Cam', color: '#0891b2' },
  hospitals: { emoji: '🏥', zh: '公立醫院急症室', en: 'Public Hospital A&E', color: '#b91c1c' },
  sopc_clinics: { emoji: '🩺', zh: '醫管局專科門診診所', en: 'HA Specialist Outpatient Clinic', color: '#0f766e' },
  private_hospitals: { emoji: '🏥', zh: '私家醫院', en: 'Private Hospital', color: '#7e22ce' },
  clinics: { emoji: '🩺', zh: '診所 / 門診', en: 'Clinic', color: '#16a34a' },
  aed: { emoji: '🫀', zh: 'AED 自動心臟除顫器', en: 'Public AED', color: '#ef4444' },
  pharmacies: { emoji: '💊', zh: '社區 / 24小時藥房', en: 'Pharmacy', color: '#059669' },
  schools: { emoji: '🏫', zh: '學校', en: 'School', color: '#4f46e5' },
  toilets: { emoji: '🚻', zh: '公廁 / 洗手間', en: 'Public Restroom', color: '#0d9488' },
  water_free: { emoji: '💧', zh: '免費飲水機 / 加水站', en: 'Free Water Station', color: '#0284c7' },
  water_paid: { emoji: '💧', zh: '智能加水站 (付款)', en: 'Paid Water Station', color: '#4f46e5' },
  supply_stations: { emoji: '🥤', zh: '補給站 / 便利店', en: 'Supply / 24h Store', color: '#d97706' },
  sports_lockers: { emoji: '🔐', zh: '運動儲物櫃 / 淋浴', en: 'Sports Locker', color: '#7c3aed' },
  sports_grounds: { emoji: '🏟️', zh: '田徑運動場', en: 'Sports Ground', color: '#dc2626' },
  sports: { emoji: '🏢', zh: '康文署體育館', en: 'Sports Centre', color: '#0891b2' },
  fitness_247: { emoji: '🏋️', zh: '24/7 Fitness', en: '24/7 Fitness', color: '#111827' },
  banks: { emoji: '🏦', zh: '銀行分行 (HKMA)', en: 'Bank Branch', color: '#b45309' },
  green_stations: { emoji: '♻️', zh: '綠在區區回收站', en: 'GREEN@COMMUNITY', color: '#16a34a' },
  recycling: { emoji: '♻️', zh: '社區回收點', en: 'Recycling Point', color: '#15803d' },
  libraries: { emoji: '📚', zh: '公共圖書館', en: 'Public Library', color: '#7c3aed' },
  markets: { emoji: '🥬', zh: '公眾街市', en: 'Public Market', color: '#ea580c' },
  post_offices: { emoji: '📮', zh: '郵政局', en: 'Post Office', color: '#0284c7' },
  nature: { emoji: '🌳', zh: '公園 / 郊野設施', en: 'Park / Nature', color: '#16a34a' },
  border_ports: { emoji: '🛂', zh: '出入境管制站', en: 'Control Point', color: '#0369a1' },
  airport: { emoji: '✈️', zh: '香港國際機場設施', en: 'HKIA Facility', color: '#0b5cab' },
  weather: { emoji: '🌡️', zh: '天文台自動氣象站', en: 'HKO Weather Station', color: '#0284c7' },
  aqhi: { emoji: '💨', zh: '環保署空氣質素監測站', en: 'EPD AQHI Station', color: '#0d9488' },
  trunk_routes: { emoji: '🛣️', zh: '香港策略性幹道', en: 'HK Trunk Route', color: '#0b5cab' },
  buildings: { emoji: '🏘️', zh: '香港樓宇大廈', en: 'HK Building', color: '#4f46e5' },
  commercial_buildings: { emoji: '🏢', zh: '商業大廈 / 寫字樓', en: 'Commercial / Office Building', color: '#1d4ed8' },
  malls: { emoji: '🛍️', zh: '購物商場', en: 'Shopping Mall', color: '#db2777' },
  restaurants: { emoji: '🍜', zh: '持牌食肆 (食環署)', en: 'Licensed Restaurant (FEHD)', color: '#dc2626' },
  religious: { emoji: '⛪', zh: '教會 / 教堂 / 宗教地方', en: 'Church / Religious Place', color: '#7c3aed' },
  welfare: { emoji: '🤝', zh: '社福設施 / 社工支援', en: 'Social Welfare Facility', color: '#e11d48' },
  gov_orgs: { emoji: '🏛️', zh: '政府部門 / 公營機構', en: 'HK Gov Dept / Public Body', color: '#1e3a8a' },
  als_place: { emoji: '📍', zh: '香港政府地址 (ALS)', en: 'HK Gov Address (ALS)', color: '#0b5cab' },
  events: { emoji: '🎪', zh: '全港大型活動 / 盛事', en: 'HK Major Event', color: '#db2777' },
  tunnels_bridges: { emoji: '🌉', zh: '隧道 / 行車大橋', en: 'Tunnel / Road Bridge', color: '#0b5cab' },
  sports_facilities: { emoji: '🏊', zh: '全港運動設施 / 泳池', en: 'HK Sports Facility / Pool', color: '#0284c7' },
  refuse_stations: { emoji: '🗑️', zh: '食環署垃圾收集站 (垃圾站)', en: 'FEHD Refuse Collection Point', color: '#475569' },
  protected_areas: { emoji: '🗺️', zh: '受保護範圍 / 地質公園 / 法定古蹟', en: 'Protected Area / Geopark / Monument', color: '#15803d' },
  hk_peaks: { emoji: '⛰️', zh: '香港山峰', en: 'HK Mountain Peak', color: '#ea580c' },
  hk_attractions: { emoji: '🌟', zh: '香港特色景點', en: 'HK Featured Attraction', color: '#2563eb' },
  bbq_sites: { emoji: '🔥', zh: '香港燒烤場（實時開放狀況）', en: 'HK BBQ Site (Live Status)', color: '#ea580c' },
  rail_construction: { emoji: '🚇', zh: '興建中鐵路', en: 'Railway Under Construction', color: '#64748b' },
  rail_planned: { emoji: '🚈', zh: '規劃中鐵路及集體運輸', en: 'Planned Railway / SGMTS', color: '#94a3b8' },
  road_construction: { emoji: '🚧', zh: '興建中道路', en: 'Road Under Construction', color: '#6b7280' },
  road_planned: { emoji: '🛣️', zh: '規劃中道路', en: 'Planned Major Road', color: '#9ca3af' },
  live_vehicles: { emoji: '🚌', zh: '實時行駛班次詳情', en: 'Live Transit Trip Detail', color: '#4f46e5' },
};

function formatDist(km) {
  if (km == null || Number.isNaN(km)) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

export default function PoiDetailDrawer({
  lang,
  poi,
  userLocation,
  districts,
  subdistricts,
  fuelPrices,
  busStops,
  gmbStops,
  fitnessData,
  liveData,
  weatherCams,
  supportData,
  carparks,
  eventsData,
  trafficData,
  sopcData,
  hasReturnDrawer,
  onSelectMtrStation,
  onInspectRoute,
  onFocusPoi,
  onOpenSopcDrawer,
  onEnableNearbyOverlays,
  onSimulateLocation,
  onPlanJourneyTo,
  onRecenter,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [busLive, setBusLive] = useState({ loading: false, cards: [], inactiveRoutes: [], updatedAt: '' });
  const [busAreaFilter, setBusAreaFilter] = useState('all');
  const [gmbLive, setGmbLive] = useState({ loading: false, cards: [], updatedAt: '' });
  const [lrtLive, setLrtLive] = useState({ loading: false, trains: [], updatedAt: '' });
  const [cctvTick, setCctvTick] = useState(0);
  const [sopcSpecFilter, setSopcSpecFilter] = useState('all');
  const [selectedAhId, setSelectedAhId] = useState(null);

  const key = poi?.overlayKey || 'poi';
  const isTransitStop = ['bus_stops', 'gmb_stops', 'light_rail', 'tram', 'ferry'].includes(key);
  const meta = CATEGORY_META[key] || { emoji: '📍', zh: '地點詳情', en: 'Location Details', color: '#0b5cab' };

  const lat = Number(poi?.lat);
  const lng = Number(poi?.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const titleZh = poi?.name_zh || poi?.zh || poi?.name || poi?.title_zh || poi?.apiName || poi?.place || poi?.station || '';
  const titleEn = poi?.name_en || poi?.en || poi?.name || poi?.title_en || poi?.apiName || poi?.place || poi?.station || titleZh;
  const primaryTitle = isZh ? titleZh || titleEn : titleEn || titleZh;
  const secondaryTitle = isZh ? (titleEn !== titleZh ? titleEn : '') : (titleZh !== titleEn ? titleZh : '');

  const inspectRouteFromStop = (payload) => {
    if (!onInspectRoute || !payload?.route) return;
    const stopIds = new Set();
    if (poi?.id != null) stopIds.add(String(poi.id));
    if (poi?.code != null) stopIds.add(String(poi.code));
    (poi?.subStops || []).forEach((s) => {
      if (s?.id != null) stopIds.add(String(s.id));
      (s?.mtrStops || []).forEach((ms) => {
        if (ms?.id != null) stopIds.add(String(ms.id));
      });
    });
    onInspectRoute({
      ...payload,
      stopId: payload.stopId ?? (poi?.id != null ? String(poi.id) : undefined),
      stopIds: Array.from(stopIds),
      stopName: primaryTitle,
      returnContext: {
        type: 'poi',
        poi,
        label: primaryTitle,
      },
    });
  };

  // Distance from user location
  const userDistKm = useMemo(() => {
    if (!hasCoords || !userLocation) return null;
    return haversineKm([userLocation.lat, userLocation.lng], [lat, lng]);
  }, [hasCoords, userLocation, lat, lng]);

  // Nearest Sub-District, District & MTR Station
  const geoContext = useMemo(() => {
    if (!hasCoords) return null;
    const pt = [lat, lng];
    const nearestSub = (subdistricts || [])
      .map((s) => ({ ...s, distKm: haversineKm(pt, [s.lat, s.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0];
    const nearestDistrict =
      (poi?.districtId && DISTRICT_BY_ID[poi.districtId]) ||
      (nearestSub && (districts || []).find((d) => d.id === nearestSub.districtId)) ||
      (districts || [])
        .map((d) => ({ ...d, distKm: haversineKm(pt, d.center) }))
        .sort((a, b) => a.distKm - b.distKm)[0];
    const nearestMtr = MTR_STATION_LIST.map((m) => ({
      ...m,
      distKm: haversineKm(pt, [m.lat, m.lng]),
    })).sort((a, b) => a.distKm - b.distKm)[0];
    return { nearestSub, nearestDistrict, nearestMtr };
  }, [hasCoords, lat, lng, subdistricts, districts, poi?.districtId]);

  const sportsWeather = useMemo(() => {
    if (key !== 'sports_grounds' || !hasCoords) return null;
    const pt = [lat, lng];
    const nearestTemp = (liveData?.weatherStations || [])
      .filter((s) => s.temp != null && Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .map((s) => ({ ...s, distKm: haversineKm(pt, [s.lat, s.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0] || null;
    const nearestAqhi = (liveData?.aqhiStations || [])
      .filter((s) => s.aqhi != null && Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .map((s) => ({ ...s, distKm: haversineKm(pt, [s.lat, s.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0] || null;
    const nearestCam = (weatherCams || [])
      .filter((c) => c.url && Number.isFinite(c.lat) && Number.isFinite(c.lng))
      .map((c) => ({ ...c, distKm: haversineKm(pt, [c.lat, c.lng]) }))
      .filter((c) => c.distKm <= 8)
      .sort((a, b) => a.distKm - b.distKm)[0] || null;
    const warnings = liveData?.warnings || [];
    const humidity = liveData?.humidity ?? null;
    const uvIndex = liveData?.uvIndex ?? null;
    const outlook = isZh
      ? (liveData?.localForecast?.zh?.forecastDesc || liveData?.localForecast?.zh?.generalSituation || '')
      : (liveData?.localForecast?.en?.forecastDesc || liveData?.localForecast?.en?.generalSituation || '');

    const hasSevereWarn = warnings.some((w) =>
      /rain|storm|thunder|typhoon|signal|cyclone|amber|red|black|暴雨|雷暴|熱帶氣旋|強風/i.test(`${w.name || ''} ${w.type || ''}`)
    );
    let suitability;
    if (hasSevereWarn) {
      suitability = {
        bg: '#fef2f2',
        border: '#fca5a5',
        color: '#b91c1c',
        zh: '⚠️ 現正生效惡劣天氣警告（建議留意田徑場開放狀況）',
        en: '⚠️ Active Weather Warning — Check Track Safety',
      };
    } else if ((nearestAqhi?.aqhi ?? 0) >= 8) {
      suitability = {
        bg: '#fff7ed',
        border: '#fdba74',
        color: '#c2410c',
        zh: '😷 空氣健康風險甚高（建議減低劇烈長跑強度）',
        en: '😷 High AQHI Risk — Reduce Intense Effort',
      };
    } else if ((nearestTemp?.temp ?? 0) >= 31 || ((nearestTemp?.temp ?? 0) >= 28 && (humidity ?? 0) >= 82)) {
      suitability = {
        bg: '#fef3c7',
        border: '#fcd34d',
        color: '#b45309',
        zh: '💧 氣溫 / 濕度偏高（田徑場練跑請加強補水及防曬）',
        en: '💧 Hot & Humid — Hydrate & Pace Safely',
      };
    } else if ((nearestTemp?.temp ?? 20) <= 12) {
      suitability = {
        bg: '#eff6ff',
        border: '#93c5fd',
        color: '#1d4ed8',
        zh: '🧥 天氣偏涼（落場跑步前宜充分熱身）',
        en: '🧥 Cool Weather — Extra Warm-up Advised',
      };
    } else {
      suitability = {
        bg: '#f0fdf4',
        border: '#86efac',
        color: '#15803d',
        zh: '✅ 適宜田徑場練跑及戶外運動',
        en: '✅ Good Conditions for Track Training',
      };
    }

    return {
      nearestTemp,
      nearestAqhi,
      nearestCam,
      warnings,
      humidity,
      uvIndex,
      outlook,
      suitability,
      updatedAt: liveData?.hkoUpdateTime || null,
    };
  }, [key, hasCoords, lat, lng, liveData, weatherCams, isZh]);

  // Open / Maintenance status
  const openStatus = useMemo(() => {
    if (!poi) return null;
    if (key === 'clinics') return getClinicLiveStatus(poi, lang);
    if (
      [
        'bus_stops',
        'gmb_stops',
        'light_rail',
        'tram',
        'ferry',
        'traffic_cctv',
        'weather',
        'aqhi',
        'trunk_routes',
        'border_ports',
        'petrol_stations',
        'traffic_incidents',
        'roadworks',
        'water_suspensions',
        'power_outages',
        'weather_cams',
        'buildings',
        'commercial_buildings',
        'als_place',
        'gov_orgs',
        'sports_facilities',
        'events',
        'tunnels_bridges',
        'green_stations',
        'recycling',
        'refuse_stations',
        'sopc_clinics',
        'protected_areas',
        'hk_peaks',
        'hk_attractions',
        'bbq_sites',
        'rail_construction',
        'rail_planned',
        'road_construction',
        'road_planned',
      ].includes(key)
    ) {
      return null;
    }
    return getFacilityOpenStatus(key, poi, lang);
  }, [poi, key, lang]);

  // Fetch live Bus ETAs if this POI is a bus stop
  const loadBusEtas = useCallback(async () => {
    if (key !== 'bus_stops' || !poi?.id) return;
    setBusLive((p) => ({ ...p, loading: true }));
    const res = await fetchBusStopLiveEtas(poi, lang);
    const nowStr = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Hong_Kong',
    });
    setBusLive({ loading: false, cards: res.cards, inactiveRoutes: res.inactiveRoutes, updatedAt: nowStr });
  }, [key, poi, lang]);

  // Fetch live GMB ETAs if this POI is a Green Minibus stop
  const loadGmbEtas = useCallback(async () => {
    if (key !== 'gmb_stops' || !poi?.id) return;
    setGmbLive((p) => ({ ...p, loading: true }));
    const res = await fetchGmbStopLiveEtas(poi, lang);
    const nowStr = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Hong_Kong',
    });
    setGmbLive({ loading: false, cards: res.cards, updatedAt: nowStr });
  }, [key, poi, lang]);

  // Fetch live Light Rail ETAs if this POI is a Light Rail stop
  const loadLrtEtas = useCallback(async () => {
    if (key !== 'light_rail' || !poi?.id) return;
    setLrtLive((p) => ({ ...p, loading: true }));
    const trains = await fetchLightRailLiveEtas(poi.id);
    const nowStr = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Hong_Kong',
    });
    setLrtLive({ loading: false, trains, updatedAt: nowStr });
  }, [key, poi?.id]);

  useEffect(() => {
    setBusAreaFilter('all');
    if (key === 'bus_stops') {
      loadBusEtas();
      const t = setInterval(loadBusEtas, 30000);
      return () => clearInterval(t);
    }
    if (key === 'gmb_stops') {
      loadGmbEtas();
      const t = setInterval(loadGmbEtas, 20000);
      return () => clearInterval(t);
    }
    if (key === 'light_rail') {
      loadLrtEtas();
      const t = setInterval(loadLrtEtas, 20000);
      return () => clearInterval(t);
    }
  }, [key, poi?.id, loadBusEtas, loadGmbEtas, loadLrtEtas]);

  if (!poi) return null;

  // Build structured detail rows from whatever metadata the POI carries
  const detailRows = [];
  const pushRow = (labelZh, labelEn, val) => {
    if (val != null && String(val).trim() !== '') {
      detailRows.push({ label: isZh ? labelZh : labelEn, value: String(val) });
    }
  };

  pushRow('地址', 'Address', isZh ? (poi.addrZh || poi.addr || poi.address_zh || poi.address) : (poi.addrEn || poi.addr || poi.address_en || poi.address));
  pushRow('電話', 'Phone', poi.phone || poi.tel);
  pushRow('收費 / 費用', 'Fee', isZh ? (poi.feeZh || poi.fee) : (poi.feeEn || poi.fee));
  pushRow('銀行 / 機構', 'Bank / Org', poi.bank || poi.brand || poi.operator || poi.org);
  pushRow('類別 / 詳情', 'Details', isZh ? (poi.sub_zh || poi.sub || poi.type_zh || poi.type) : (poi.sub_en || poi.sub || poi.type_en || poi.type));
  pushRow('跑道 / 設施', 'Track / Facilities', poi.track || poi.facilities);
  pushRow('開放 / 存取', 'Access', poi.access || (isZh ? poi.hoursZh : poi.hoursEn));
  pushRow('校網 / 資助類別', 'School Info', poi.level || poi.fin ? [poi.level, poi.fin, poi.gender, poi.rel, poi.net ? `${poi.net}校網` : ''].filter(Boolean).join(' · ') : '');
  pushRow('區域 / 路段', 'Region / Road', poi.reg || poi.district || (geoContext?.nearestDistrict ? `${isZh ? geoContext.nearestDistrict.name_zh : geoContext.nearestDistrict.name_en}${geoContext.nearestSub ? ` · ${isZh ? geoContext.nearestSub.name_zh : geoContext.nearestSub.name_en}` : ''}` : ''));
  if (poi.desc_zh || poi.desc_en || poi.notes) {
    pushRow('備註', 'Notes', isZh ? (poi.desc_zh || poi.notes) : (poi.desc_en || poi.notes));
  }

  const phoneRaw = (poi.phone || poi.tel || '').replace(/[^\d+]/g, '');
  const webUrl = poi.url || poi.website || '';
  const gmapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    : '';
  const walkMins = userDistKm != null ? Math.max(1, Math.round((userDistKm * 1000) / 75)) : null;

  return (
    <aside className="inspector" aria-label="Detailed POI Information Card">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: meta.color, fontWeight: 700 }}>
            <span>{meta.emoji}</span>
            <span>{isZh ? meta.zh : meta.en}</span>
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {hasReturnDrawer && (
              <button
                className="btn btn-sm"
                onClick={onClose}
                style={{ padding: '2px 7px', fontSize: 11 }}
              >
                <ArrowLeft size={12} />
                <span>{isZh ? '返回' : 'Back'}</span>
              </button>
            )}
            <button
              className="btn btn-sm"
              onClick={onClose}
              style={{ padding: '2px 5px' }}
              aria-label="Close detail card"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="inspector-title-row" style={{ alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 className="inspector-title" style={{ fontSize: 16, lineHeight: 1.3 }}>
              {primaryTitle}
            </h2>
            {secondaryTitle && (
              <div className="inspector-subtitle" style={{ marginTop: 2 }}>
                {secondaryTitle}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {openStatus && (
                <span
                  style={{
                    background: openStatus.bg,
                    color: openStatus.color,
                    fontWeight: 700,
                    fontSize: 10.5,
                    padding: '1px 7px',
                    borderRadius: 999,
                  }}
                >
                  {openStatus.badge}
                </span>
              )}
              {userDistKm != null && (
                <span
                  className="num"
                  style={{
                    background: 'var(--bg-active)',
                    color: 'var(--accent-primary)',
                    fontWeight: 700,
                    fontSize: 10.5,
                    padding: '1px 7px',
                    borderRadius: 999,
                  }}
                >
                  📍 {formatDist(userDistKm)} · {isZh ? `步程約 ${walkMins} 分鐘` : `~${walkMins} min walk`}
                </span>
              )}
              {hasCoords && (
                <span className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        {hasCoords && (
          <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-primary"
              style={{ textDecoration: 'none', fontSize: 11 }}
            >
              <Navigation size={12} />
              <span>{isZh ? 'Google Maps 導航' : 'Directions'}</span>
            </a>
            {onPlanJourneyTo && (
              <button
                className="btn btn-sm"
                onClick={() => onPlanJourneyTo({ lat, lng, zh: titleZh || primaryTitle, en: titleEn || primaryTitle })}
                style={{ fontSize: 11, background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0', fontWeight: 700 }}
              >
                <span>🧭 {isZh ? '計算車程/車資' : 'Journey & Fare'}</span>
              </button>
            )}
            {onSimulateLocation && (
              <button
                className="btn btn-sm"
                onClick={() => onSimulateLocation(lat, lng)}
                style={{ fontSize: 11 }}
              >
                <MapPin size={12} />
                <span>{isZh ? '查看此處周邊' : 'Explore Nearby'}</span>
              </button>
            )}
            {onRecenter && (
              <button
                className="btn btn-sm"
                onClick={() => onRecenter(lat, lng)}
                style={{ fontSize: 11 }}
              >
                <span>{isZh ? '地圖置中' : 'Center'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="inspector-body">
        {key === 'live_vehicles' && (
          <LiveVehicleTripCard
            poi={poi}
            isZh={isZh}
            busStops={busStops}
            gmbStops={gmbStops}
            onSelectRoute={onInspectRoute}
          />
        )}
        {/* Operating Hours / Maintenance Banner */}
        {openStatus?.hours && (
          <div
            className="stat-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: openStatus.bg,
              borderColor: openStatus.color,
              fontSize: 11.5,
              color: openStatus.color,
            }}
          >
            <Clock size={14} style={{ flexShrink: 0 }} />
            <div>
              <strong>{openStatus.badge}</strong> · {openStatus.hours}
            </div>
          </div>
        )}

        {/* 0-SG. VERIFIED OFFICIAL SPORTS GROUND SPECS, HOURS & MAINTENANCE */}
        {key === 'sports_grounds' && (
          <div className="stat-card" style={{ borderColor: '#dc2626', background: '#fff7f7', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#dc2626', color: '#ffffff' }}>
                🏃 {isZh ? (poi.track || '400m 跑道') : (poi.track_en || poi.track || '400m Track')}
              </span>
              {poi.operator && (
                <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ffffff', border: '1px solid #fecaca', color: '#991b1b' }}>
                  {poi.operator === 'KTSP' ? (isZh ? '啟德體育園' : 'Kai Tak Sports Park') : (isZh ? '康文署官方核實' : 'Official LCSD')}
                </span>
              )}
              {poi.floodlight === false && (
                <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>
                  ☀️ {isZh ? '無晚間照明（傍晚關閉）' : 'No Floodlights (Closes Dusk)'}
                </span>
              )}
            </div>
            <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.2, lineHeight: 1.5, color: '#1e293b', display: 'flex', flexDirection: 'column', gap: 3 }}>
              {poi.hours_zh && (
                <div><strong>🕒 {isZh ? '官方開放時間：' : 'Official Hours: '}</strong>{isZh ? poi.hours_zh : (poi.hours_en || poi.hours_zh)}</div>
              )}
              {poi.maint_zh && (
                <div><strong>🔧 {isZh ? '定期保養日：' : 'Maintenance Day: '}</strong>{isZh ? poi.maint_zh : (poi.maint_en || poi.maint_zh)}</div>
              )}
              {poi.phone && (
                <div>
                  <strong>📞 {isZh ? '場地電話：' : 'Phone: '}</strong>
                  <a href={`tel:${String(poi.phone).split('/')[0].replace(/[^0-9+]/g, '')}`} style={{ color: '#0b5cab', fontWeight: 800, textDecoration: 'none' }}>
                    {poi.phone}
                  </a>
                </div>
              )}
              {poi.facilities_zh && (
                <div style={{ color: '#475569', fontSize: 10.6, marginTop: 2 }}>
                  <strong>🏟️ {isZh ? '設施：' : 'Facilities: '}</strong>{poi.facilities_zh}
                </div>
              )}
            </div>
            {poi.url && (
              <a
                href={poi.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
                style={{ justifyContent: 'center', background: '#dc2626', borderColor: '#dc2626', color: '#ffffff', fontWeight: 800, textDecoration: 'none' }}
              >
                <ExternalLink size={12} />
                <span>{isZh ? '查閱官方每月緩步跑開放時間表' : 'View Official Monthly Jogging Schedule'}</span>
              </a>
            )}
          </div>
        )}

        {/* 0. LIVE SPORTS GROUND WEATHER & TRACK CONDITIONS */}
        {key === 'sports_grounds' && sportsWeather && (() => {
          const aqhiSt = sportsWeather.nearestAqhi ? getAqhiBadgeStyle(sportsWeather.nearestAqhi.aqhi) : null;
          return (
            <div
              className="stat-card"
              style={{
                background: 'linear-gradient(135deg, #f0f9ff 0%, #ffffff 55%, #ecfdf5 100%)',
                borderColor: '#7dd3fc',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#0369a1' }}>
                  🌤️ {isZh ? '運動場實時天氣與跑場狀況' : 'Live Track Weather & Conditions'}
                </span>
                {sportsWeather.updatedAt && (
                  <span className="num" style={{ fontSize: 9.5, color: '#64748b' }}>
                    HKO · {String(sportsWeather.updatedAt).slice(11, 16) || String(sportsWeather.updatedAt).slice(0, 16)}
                  </span>
                )}
              </div>

              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  background: sportsWeather.suitability.bg,
                  border: `1px solid ${sportsWeather.suitability.border}`,
                  color: sportsWeather.suitability.color,
                  fontSize: 11.5,
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                {isZh ? sportsWeather.suitability.zh : sportsWeather.suitability.en}
              </div>

              {sportsWeather.warnings.length > 0 && (
                <div
                  style={{
                    padding: '5px 8px',
                    borderRadius: 7,
                    background: '#fffbeb',
                    border: '1px solid #fcd34d',
                    color: '#92400e',
                    fontSize: 11,
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  ⚠️ {sportsWeather.warnings.map((w) => w.name || w.code).filter(Boolean).join(' · ')}
                </div>
              )}

              {sportsWeather.nearestTemp || sportsWeather.nearestAqhi ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))', gap: 6 }}>
                  <div style={{ padding: '6px 7px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 10, color: '#64748b' }}>🌡️ {isZh ? '最近氣溫站' : 'Nearest Temp'}</div>
                    <div className="num" style={{ fontSize: 16, fontWeight: 800, color: '#0284c7', marginTop: 1 }}>
                      {sportsWeather.nearestTemp?.temp != null ? `${sportsWeather.nearestTemp.temp}°C` : '—'}
                    </div>
                    <div style={{ fontSize: 9.5, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {sportsWeather.nearestTemp
                        ? `${isZh ? sportsWeather.nearestTemp.name_zh : sportsWeather.nearestTemp.place} (${sportsWeather.nearestTemp.distKm.toFixed(1)} km)`
                        : (isZh ? '暫無測站' : 'N/A')}
                    </div>
                  </div>

                  <div style={{ padding: '6px 7px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 10, color: '#64748b' }}>💧 {isZh ? '濕度 / 紫外線' : 'RH / UV Index'}</div>
                    <div className="num" style={{ fontSize: 15, fontWeight: 800, color: '#0f766e', marginTop: 1 }}>
                      {sportsWeather.humidity != null ? `${sportsWeather.humidity}%` : '—'}
                    </div>
                    <div className="num" style={{ fontSize: 9.5, color: '#475569' }}>
                      {isZh ? '紫外線 UV：' : 'UV: '}
                      <strong>{sportsWeather.uvIndex != null ? sportsWeather.uvIndex : '—'}</strong>
                    </div>
                  </div>

                  <div style={{ padding: '6px 7px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 10, color: '#64748b' }}>💨 {isZh ? '空氣 AQHI' : 'Air AQHI'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <span
                        className="num"
                        style={{
                          background: aqhiSt?.bg || '#e2e8f0',
                          color: aqhiSt?.color || '#334155',
                          borderRadius: 6,
                          padding: '1px 6px',
                          fontSize: 13,
                          fontWeight: 800,
                        }}
                      >
                        {sportsWeather.nearestAqhi?.aqhi ?? '—'}
                      </span>
                      {aqhiSt && (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#334155' }}>
                          {isZh ? aqhiSt.label_zh : aqhiSt.label_en}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 9.5, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 1 }}>
                      {sportsWeather.nearestAqhi
                        ? `${isZh ? sportsWeather.nearestAqhi.name_zh : sportsWeather.nearestAqhi.station} (${sportsWeather.nearestAqhi.distKm.toFixed(1)} km)`
                        : (isZh ? '暫無測站' : 'N/A')}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 11, color: '#64748b', padding: '4px 0' }}>
                  🔄 {isZh ? '正在同步天文台及環保署實時氣象資料…' : 'Syncing live HKO & EPD weather telemetry…'}
                </div>
              )}

              {sportsWeather.outlook && (
                <div style={{ fontSize: 10.5, color: '#334155', lineHeight: 1.45, marginTop: 8, paddingTop: 6, borderTop: '1px dashed #cbd5e1' }}>
                  <strong>{isZh ? '本港天氣：' : 'Forecast: '}</strong>
                  {sportsWeather.outlook}
                </div>
              )}

              {sportsWeather.nearestCam && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0369a1' }}>
                      📷 {isZh ? '附近天文台實時鏡頭：' : 'Nearby Weather Cam: '}
                      {isZh ? sportsWeather.nearestCam.zh : sportsWeather.nearestCam.en} ({sportsWeather.nearestCam.distKm.toFixed(1)} km)
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setCctvTick((t) => t + 1)}
                      style={{ padding: '1px 6px', fontSize: 9.5 }}
                    >
                      <RefreshCw size={9} />
                      <span>{isZh ? '更新' : 'Refresh'}</span>
                    </button>
                  </div>
                  <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #cbd5e1', background: '#0f172a' }}>
                    <img
                      src={`${sportsWeather.nearestCam.url}?t=${cctvTick}`}
                      alt={sportsWeather.nearestCam.en || sportsWeather.nearestCam.zh}
                      style={{ width: '100%', display: 'block', maxHeight: 145, objectFit: 'cover' }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* 0B. HK CITY PLACES (BUILDINGS w/ OC, COMMERCIAL, MALLS, FEHD RESTAURANTS, RELIGIOUS, WELFARE, GOV ORGS, SPORTS FACILITIES) */}
        {['buildings', 'commercial_buildings', 'malls', 'restaurants', 'religious', 'welfare', 'gov_orgs', 'sports_facilities'].includes(key) && (() => {
          const catMap = CITY_PLACE_LAYER_CATS[key] || {};
          const catInfo = catMap[poi.cat];
          const ocMeta =
            key === 'buildings' || key === 'commercial_buildings'
              ? (BUILDING_OC_META[poi.oc ?? 0] || BUILDING_OC_META[0])
              : null;
          return (
            <div
              className="stat-card"
              style={{
                borderColor: catInfo?.color ? `${catInfo.color}66` : 'var(--border-subtle)',
                background: '#f8fafc',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                {catInfo && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: catInfo.color,
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {catInfo.emoji} {isZh ? catInfo.zh : catInfo.en}
                  </span>
                )}
                {poi.st && (
                  <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#334155' }}>
                    {isZh ? `樓高約 ${poi.st} 層` : `${poi.st} Storeys`}
                  </span>
                )}
                {key === 'gov_orgs' && poi.dist && (
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: '#475569' }}>
                    📍 {poi.dist}
                  </span>
                )}
              </div>

              {ocMeta && (
                <div
                  style={{
                    padding: '6px 9px',
                    borderRadius: 8,
                    background: ocMeta.bg,
                    border: `1px solid ${ocMeta.border}`,
                    color: ocMeta.color,
                    fontSize: 11.5,
                    fontWeight: 800,
                    marginBottom: 6,
                  }}
                >
                  <div>{isZh ? ocMeta.zh : ocMeta.en}</div>
                  {poi.ocNo && (
                    <div className="num" style={{ fontSize: 10.5, fontWeight: 600, marginTop: 2 }}>
                      {isZh ? `土地註冊處法團編號：${poi.ocNo}` : `Land Registry OC No.: ${poi.ocNo}`}
                    </div>
                  )}
                </div>
              )}

              {key === 'restaurants' && poi.lic && (
                <div
                  style={{
                    padding: '6px 9px',
                    borderRadius: 8,
                    background: '#f0fdfa',
                    border: '1px solid #99f6e4',
                    color: '#0f766e',
                    fontSize: 11,
                    marginBottom: 6,
                  }}
                >
                  <div style={{ fontWeight: 800 }}>
                    🧾 {poi.lt === 'RR'
                      ? (isZh ? '食環署持牌小食食肆 (RR)' : 'FEHD Light Refreshment (RR)')
                      : poi.lt === 'MR'
                      ? (isZh ? '食環署持牌水上食肆 (MR)' : 'FEHD Marine Restaurant (MR)')
                      : (isZh ? '食環署持牌普通食肆 (RL)' : 'FEHD General Restaurant (RL)')}
                  </div>
                  <div className="num" style={{ fontSize: 10.5, marginTop: 2 }}>
                    {isZh ? `牌照編號：${poi.lic}` : `Licence #: ${poi.lic}`}
                    {poi.exp ? ` · ${isZh ? '有效期至' : 'Exp.'} ${poi.exp}` : ''}
                  </div>
                </div>
              )}

              {(key === 'gov_orgs' || key === 'sports_facilities') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 6 }}>
                  {(poi.funcZh || poi.funcEn) && (
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '7px 9px', fontSize: 11.4, lineHeight: 1.48, color: '#1e3a8a' }}>
                      <div style={{ fontWeight: 800, marginBottom: 2 }}>📋 {isZh ? '主要職能 / 服務範圍' : 'Core Functions & Services'}</div>
                      <div>{isZh ? poi.funcZh : poi.funcEn || poi.funcZh}</div>
                    </div>
                  )}
                  {(poi.hoursZh || poi.hoursEn) && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '7px 9px', fontSize: 11.3, lineHeight: 1.45, color: '#166534' }}>
                      <div style={{ fontWeight: 800, marginBottom: 2 }}>⏰ {isZh ? '開放 / 辦公時間' : 'Opening / Office Hours'}</div>
                      <div>{isZh ? poi.hoursZh : poi.hoursEn || poi.hoursZh}</div>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.3 }}>
                    {(poi.addrZh || poi.addrEn) && (
                      <div>
                        <strong>📍 {isZh ? '地址：' : 'Address: '}</strong>
                        {isZh ? (poi.addrZh || poi.addrEn) : (poi.addrEn || poi.addrZh)}
                      </div>
                    )}
                    {poi.tel && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <strong>📞 {isZh ? '查詢電話：' : 'Tel: '}</strong>
                        <a href={`tel:${String(poi.tel).replace(/[^0-9+]/g, '')}`} style={{ color: '#0b5cab', fontWeight: 800, textDecoration: 'none' }}>
                          {poi.tel}
                        </a>
                        {poi.fax && (
                          <span style={{ color: '#64748b', fontSize: 10.5 }}>
                            · {isZh ? '傳真：' : 'Fax: '}{poi.fax}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {poi.url && (
                    <a
                      href={poi.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm"
                      style={{ justifyContent: 'center', background: key === 'sports_facilities' ? '#0284c7' : '#1e3a8a', color: '#ffffff', borderColor: key === 'sports_facilities' ? '#0284c7' : '#1e3a8a', textDecoration: 'none', fontWeight: 700 }}
                    >
                      <ExternalLink size={12} />
                      <span>{key === 'sports_facilities' ? (isZh ? '開啟康文署／場地官方網頁' : 'Open Venue Website') : (isZh ? '開啟部門 / 機構官方網頁' : 'Open Official Website')}</span>
                    </a>
                  )}
                </div>
              )}

              <div style={{ fontSize: 10, color: '#64748b' }}>
                {key === 'buildings' || key === 'commercial_buildings'
                  ? (isZh ? '資料來源：地政總署樓宇數據、土地註冊處法團名冊及民政事務總署' : 'Source: LandsD Buildings, Land Registry OC Index & HAD')
                  : key === 'restaurants'
                  ? (isZh ? '資料來源：食物環境衞生署 (FEHD) 持牌食肆開放數據' : 'Source: FEHD Licensed Restaurants Open Data')
                  : key === 'gov_orgs'
                  ? (isZh ? '資料來源：地政總署 iGeoCom 官方政府及公營機構名錄' : 'Source: LandsD Official iGeoCom HK Gov & Public Bodies Directory')
                  : (isZh ? '資料來源：地政總署 iGeoCom 官方地理社區資料庫' : 'Source: LandsD Official iGeoCom Geo-Community DB')}
              </div>
            </div>
          );
        })()}

        {/* 0C. MAJOR EVENT FULL DETAILS (when clicking an event marker or event card) */}
        {key === 'events' && (() => {
          const cMeta = EVENT_CATS[poi.cat] || EVENT_CATS.culture;
          const tSt = getEventTimingStatus(poi);
          const crowd = CROWD_LEVEL_META[poi.crowdLevel] || CROWD_LEVEL_META.medium;
          const liveTraffic = matchEventLiveTraffic(poi, trafficData);
          const sameVenueOthers = findEventsForPlace(poi, eventsData?.events || [], 0.25).slice(0, 8);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                className="stat-card"
                style={{
                  borderColor: cMeta.border,
                  background: cMeta.bg,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: cMeta.color, color: '#fff' }}>
                    {cMeta.icon} {isZh ? cMeta.zh : cMeta.en}
                  </span>
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: tSt.bg, color: tSt.color }}>
                    {isZh ? tSt.zh : tSt.en}
                  </span>
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: crowd.bg, color: crowd.color, border: `1px solid ${crowd.border}` }}>
                    {crowd.icon} {isZh ? crowd.zh : crowd.en}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 5, background: '#fff', borderRadius: 8, padding: '8px 9px', border: '1px solid var(--border-subtle)', fontSize: 11.5 }}>
                  <div><strong>📅 {isZh ? '日期：' : 'Date: '}</strong>{formatEventDateRange(poi, lang)}</div>
                  <div><strong>⏰ {isZh ? '時間：' : 'Time: '}</strong>{isZh ? poi.timeZh : poi.timeEn || poi.timeZh}</div>
                  <div>
                    <strong>📍 {isZh ? '地點：' : 'Venue: '}</strong>
                    {isZh ? poi.venueZh : poi.venueEn || poi.venueZh}
                    {poi.districtZh ? ` (${isZh ? poi.districtZh : poi.districtEn})` : ''}
                  </div>
                  {poi.subTag && <div><strong>🏷️ {isZh ? '組別／標籤：' : 'Details: '}</strong>{poi.subTag}</div>}
                  {poi.price && <div><strong>🎟️ {isZh ? '票價／距離：' : 'Fee / Distance: '}</strong>{poi.price}</div>}
                  {poi.organizer && <div><strong>🏛️ {isZh ? '主辦／來源：' : 'Organizer: '}</strong>{poi.organizer}</div>}
                </div>

                <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, padding: '7px 9px', fontSize: 11.3, lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 800, color: '#0369a1', marginBottom: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>🚇 {isZh ? '公共交通及散場安排' : 'Public Transport & Dispersal'}</span>
                    {poi.mtr && onSelectMtrStation && (
                      <button type="button" className="btn btn-sm" onClick={() => onSelectMtrStation(poi.mtr)} style={{ fontSize: 10, padding: '1px 6px' }}>
                        {isZh ? '查看港鐵實時班次' : 'Live MTR'}
                      </button>
                    )}
                  </div>
                  <div style={{ color: '#0c4a6e' }}>{isZh ? poi.transportZh : poi.transportEn}</div>
                </div>

                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '7px 9px', fontSize: 11.3, lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 800, color: '#b45309', marginBottom: 3 }}>🚧 {isZh ? '封路及特別交通措施' : 'Road Closures & Traffic Impact'}</div>
                  <div style={{ color: '#78350f' }}>{isZh ? poi.roadClosureZh : poi.roadClosureEn}</div>
                  {liveTraffic.length > 0 && (
                    <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed #fcd34d', color: '#991b1b', fontSize: 10.8 }}>
                      <strong>🚨 {isZh ? '運輸署實時周邊交通／封路消息：' : 'Live TD Nearby Alerts:'}</strong>
                      {liveTraffic.map((lt, idx) => (
                        <div key={idx} style={{ marginTop: 2 }}>• {isZh ? lt.textZh : lt.textEn || lt.textZh}</div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: crowd.bg, border: `1px solid ${crowd.border}`, borderRadius: 8, padding: '7px 9px', fontSize: 11.3, lineHeight: 1.45, color: crowd.color }}>
                  <div style={{ fontWeight: 800, marginBottom: 2 }}>{crowd.icon} {isZh ? `人流預測（${crowd.zh}）` : `Crowd Advisory (${crowd.en})`}</div>
                  <div>{isZh ? poi.crowdZh : poi.crowdEn}</div>
                </div>

                {poi.url && (
                  <a
                    href={poi.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                    style={{ justifyContent: 'center', background: '#0f172a', color: '#fff', borderColor: '#0f172a', textDecoration: 'none', fontWeight: 700 }}
                  >
                    <ExternalLink size={12} />
                    <span>{isZh ? '開啟官方活動詳情 / 購票網頁' : 'Open Official Event / Ticket Page'}</span>
                  </a>
                )}
              </div>

              {sameVenueOthers.length > 0 && (
                <div className="stat-card" style={{ borderColor: '#fbcfe8', background: '#fdf2f8' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#be185d', marginBottom: 6 }}>
                    🎪 {isZh ? `此場地其他即將舉行活動 (${sameVenueOthers.length} 項)` : `Other Upcoming Events Here (${sameVenueOthers.length})`}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {sameVenueOthers.map((ov) => {
                      const oc = EVENT_CATS[ov.cat] || EVENT_CATS.culture;
                      const ost = getEventTimingStatus(ov);
                      return (
                        <button
                          key={ov.id}
                          type="button"
                          onClick={() =>
                            onFocusPoi?.(ov.lat, ov.lng, 'events', {
                              ...ov,
                              name_zh: ov.titleZh,
                              name_en: ov.titleEn,
                              address_zh: ov.venueZh,
                              address_en: ov.venueEn,
                            })
                          }
                          style={{
                            textAlign: 'left',
                            padding: '6px 8px',
                            borderRadius: 7,
                            border: '1px solid #fbcfe8',
                            background: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 10, marginBottom: 2 }}>
                            <span style={{ fontWeight: 800, color: oc.color }}>{oc.icon} {formatEventDateRange(ov, lang)}</span>
                            <span style={{ fontWeight: 700, color: ost.color }}>{isZh ? ost.zh : ost.en}</span>
                          </div>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a' }}>{isZh ? ov.titleZh : ov.titleEn}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* 0D. VENUE-HOSTED EVENTS (Automatically show upcoming events at ANY venue/place clicked on the map!) */}
        {key !== 'events' && (() => {
          const hostedEvents = findEventsForPlace(poi, eventsData?.events || [], 0.35);
          if (!hostedEvents.length) return null;
          return (
            <div className="stat-card" style={{ borderColor: '#f472b6', background: '#fdf2f8' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11.8, fontWeight: 800, color: '#be185d' }}>
                  🎪 {isZh ? `此地點近期及未來大型活動 (${hostedEvents.length} 項)` : `Upcoming Major Events Here (${hostedEvents.length})`}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {hostedEvents.slice(0, 6).map((ev) => {
                  const cMeta = EVENT_CATS[ev.cat] || EVENT_CATS.culture;
                  const tSt = getEventTimingStatus(ev);
                  const crowd = CROWD_LEVEL_META[ev.crowdLevel] || CROWD_LEVEL_META.medium;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() =>
                        onFocusPoi?.(ev.lat, ev.lng, 'events', {
                          ...ev,
                          name_zh: ev.titleZh,
                          name_en: ev.titleEn,
                          address_zh: ev.venueZh,
                          address_en: ev.venueEn,
                        })
                      }
                      style={{
                        textAlign: 'left',
                        padding: '7px 8px',
                        borderRadius: 8,
                        border: `1px solid ${cMeta.border}`,
                        background: '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 10, fontWeight: 800, color: cMeta.color }}>
                          {cMeta.icon} {formatEventDateRange(ev, lang)} · {isZh ? ev.timeZh : ev.timeEn}
                        </span>
                        <span style={{ fontSize: 9.8, fontWeight: 800, padding: '1px 5px', borderRadius: 999, background: tSt.bg, color: tSt.color }}>
                          {isZh ? tSt.zh : tSt.en}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                        {isZh ? ev.titleZh : ev.titleEn}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#475569', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span>{crowd.icon} {isZh ? crowd.zh : crowd.en} · {isZh ? '點擊查看交通/封路/人流 →' : 'Tap for transit & closures →'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {hostedEvents.length > 6 && (
                <div style={{ fontSize: 10.5, color: '#9d174d', marginTop: 5, textAlign: 'center', fontWeight: 600 }}>
                  {isZh ? `尚有 ${hostedEvents.length - 6} 項未來活動，請於頂部「🎪 盛事活動」查看全部` : `+${hostedEvents.length - 6} more upcoming events in Major Events drawer`}
                </div>
              )}
            </div>
          );
        })()}

        {/* 0D-2. PLANNED & UNDER-CONSTRUCTION RAILWAYS AND MAJOR ROADS (4 CATEGORIES) */}
        {['rail_construction', 'rail_planned', 'road_construction', 'road_planned'].includes(key) && (() => {
          const isConst = key.endsWith('_construction');
          const isRail = key.startsWith('rail_');
          const catLabel = isZh
            ? (isRail ? (isConst ? '興建中鐵路' : '規劃中鐵路及集體運輸') : (isConst ? '興建中道路' : '規劃中道路'))
            : (isRail ? (isConst ? 'Railway Under Construction' : 'Planned Railway / SGMTS') : (isConst ? 'Road Under Construction' : 'Planned Major Road'));
          const lenText =
            poi.lengthKm == null
              ? (isZh ? '單站／點狀工程' : 'Station / Node')
              : typeof poi.lengthKm === 'number'
              ? `${poi.lengthKm} km`
              : poi.lengthKm;
          return (
            <div className="stat-card" style={{ borderColor: '#cbd5e1', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: isConst ? '#475569' : '#94a3b8', color: '#ffffff' }}>
                  <span style={{ width: 12, height: 0, borderTop: '2px dashed #ffffff', display: 'inline-block' }} />
                  {catLabel}
                </span>
                {(poi.subTypeZh || poi.subTypeEn) && (
                  <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#e2e8f0', color: '#334155' }}>
                    {isZh ? poi.subTypeZh : poi.subTypeEn}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700 }}>{isZh ? '項目長度' : 'Length'}</div>
                  <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>{lenText}</div>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700 }}>{isZh ? '目標通車／完工' : 'Target Opening'}</div>
                  <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>{poi.targetYear || (isZh ? '規劃中' : 'TBD')}</div>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700 }}>{isZh ? '動工／最新階段' : 'Start / Stage'}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#334155', marginTop: 1 }}>{poi.startYear || '—'}</div>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px' }}>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700 }}>{isZh ? '核准預算 / 負責機構' : 'Budget / Agency'}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginTop: 1 }}>
                    {poi.costB != null ? `HK$${poi.costB}B · ` : ''}
                    {isZh ? poi.agencyZh : poi.agencyEn}
                  </div>
                </div>
              </div>

              {(poi.descZh || poi.descEn) && (
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '8px 10px', fontSize: 12, lineHeight: 1.55, color: '#1e293b' }}>
                  {isZh ? poi.descZh : poi.descEn}
                </div>
              )}

              {poi.stations?.length > 0 && (
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '8px 10px' }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 6 }}>
                    {isZh ? `沿線擬建／興建車站與主要節點 (${poi.stations.length})` : `Key Planned / U/C Stations & Nodes (${poi.stations.length})`}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {poi.stations.map((stn, idx) => (
                      <span
                        key={`${stn.zh}-${idx}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '3px 8px',
                          borderRadius: 999,
                          border: `1.5px dashed ${stn.interchange ? '#64748b' : '#94a3b8'}`,
                          background: '#f8fafc',
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#1e293b',
                        }}
                      >
                        {isZh ? stn.zh : stn.en}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 10, color: '#64748b' }}>
                  {isZh ? '來源：運輸署《交通運輸年報2026》/ 運物局 / 路政署 / 土拓署' : 'Source: TD ATD 2026 / TLB / HyD / CEDD'}
                </span>
                {poi.url && (
                  <a
                    href={poi.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                    style={{ fontSize: 11, textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} />
                    <span>{isZh ? '官方專頁' : 'Official Page'}</span>
                  </a>
                )}
              </div>
            </div>
          );
        })()}

        {/* 0E. TUNNELS & ROAD BRIDGES LIVE STATUS, FLOW & REAL-TIME TOLLS */}
        {key === 'tunnels_bridges' && (() => {
          const toll = computeLiveToll(poi);
          const live = evaluateTunnelBridgeLive(poi, trafficData);
          const cMeta = TUNNEL_BRIDGE_CATS[poi.cat] || TUNNEL_BRIDGE_CATS.free_tunnel;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                className="stat-card"
                style={{
                  borderColor: live.flowColor,
                  background: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: cMeta.bg, color: cMeta.color, border: `1px solid ${cMeta.border}` }}>
                    {cMeta.icon} {isZh ? cMeta.zh : cMeta.en}
                  </span>
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: live.flowBg, color: live.flowColor }}>
                    🚦 {isZh ? `實時車流：${live.flowZh}` : `Flow: ${live.flowEn}`}
                  </span>
                  {poi.hketoll && (
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ecfeff', color: '#0e7490', border: '1px solid #a5f3fc' }}>
                      易通行 HKeToll
                    </span>
                  )}
                </div>

                {/* Live Current Toll Highlight */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                  <div style={{ background: toll.badgeBg, borderRadius: 8, padding: '7px 8px', textAlign: 'center' }}>
                    <div style={{ fontSize: 9.8, color: toll.badgeColor, fontWeight: 700 }}>{isZh ? '私家車（現時）' : 'Car (Now)'}</div>
                    <div className="num" style={{ fontSize: 16, fontWeight: 900, color: toll.badgeColor }}>{isZh ? toll.labelZh : toll.labelEn}</div>
                    <div style={{ fontSize: 9.5, color: toll.badgeColor }}>{isZh ? toll.periodZh : toll.periodEn}</div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 8px', textAlign: 'center' }}>
                    <div style={{ fontSize: 9.8, color: '#64748b', fontWeight: 700 }}>{isZh ? '的士' : 'Taxi'}</div>
                    <div className="num" style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                      {poi.taxiToll === 0 ? (isZh ? '免費' : 'Free') : `$${poi.taxiToll}`}
                    </div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 8px', textAlign: 'center' }}>
                    <div style={{ fontSize: 9.8, color: '#64748b', fontWeight: 700 }}>{isZh ? '商用車 / 貨車' : 'Commercial'}</div>
                    <div className="num" style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                      {poi.commercialToll === 0 ? (isZh ? '免費' : 'Free') : poi.tollScheme === 'hzmb' ? `¥${poi.commercialToll}+` : `$${poi.commercialToll}+`}
                    </div>
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.2, lineHeight: 1.48 }}>
                  <div><strong>💰 {isZh ? '收費時段及詳情：' : 'Toll Schedule: '}</strong>{isZh ? toll.scheduleZh : toll.scheduleEn}</div>
                  <div style={{ marginTop: 4 }}><strong>🛣️ {isZh ? '連接路段：' : 'Connects: '}</strong>{isZh ? poi.connectsZh : poi.connectsEn}（{poi.routeNum}）</div>
                  <div style={{ marginTop: 3 }}><strong>📐 {isZh ? '規格：' : 'Specs: '}</strong>{poi.lengthKm} km · {poi.lanes} · {isZh ? `限速 ${poi.speedLimit} km/h` : `Limit ${poi.speedLimit} km/h`}</div>
                  {poi.notesZh && <div style={{ marginTop: 4, color: '#475569' }}>{isZh ? poi.notesZh : poi.notesEn}</div>}
                </div>

                {live.journeyTimes.length > 0 && (
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '7px 9px', fontSize: 11.2 }}>
                    <div style={{ fontWeight: 800, color: '#1d4ed8', marginBottom: 4 }}>⏱ {isZh ? '運輸署實時行車時間指標' : 'Live TD Journey Time Indicators'}</div>
                    {live.journeyTimes.map((jt) => (
                      <div key={jt.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                        <span>{isZh ? jt.labelZh : jt.labelEn}</span>
                        <strong className="num" style={{ color: jt.colorId === 1 ? '#dc2626' : jt.colorId === 2 ? '#d97706' : '#15803d' }}>
                          {jt.mins} {isZh ? '分鐘' : 'mins'}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

                {(live.incidents.length > 0 || live.roadworks.length > 0) && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '7px 9px', fontSize: 11, color: '#991b1b' }}>
                    <div style={{ fontWeight: 800, marginBottom: 3 }}>🚨 {isZh ? '實時周邊意外／封路／工程' : 'Live Nearby Incidents & Roadworks'}</div>
                    {live.incidents.slice(0, 3).map((inc, idx) => (
                      <div key={`i-${idx}`} style={{ marginTop: 2 }}>• {isZh ? inc.msgZh : inc.msgEn || inc.msgZh}</div>
                    ))}
                    {live.roadworks.slice(0, 2).map((rw, idx) => (
                      <div key={`r-${idx}`} style={{ marginTop: 2, color: '#9a3412' }}>🚧 {isZh ? rw.locDetailZh : rw.locDetailEn}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 0F. GREEN@COMMUNITY (4 SUB-TYPES + STREET BOOTHS), PURE COMMUNITY RECYCLING & SEPARATE REFUSE STATIONS */}
        {(key === 'green_stations' || key === 'recycling' || key === 'refuse_stations') && (() => {
          const isGreen = key === 'green_stations';
          const isRefuse = key === 'refuse_stations';
          const gMeta = isGreen ? (GREEN_CATS[poi.cat] || GREEN_CATS.store) : null;
          const nextSt = isGreen ? getGreenNextRecyclingStatus(poi) : null;
          const itemsList = Array.isArray(poi.itemsZh)
            ? poi.itemsZh.filter(Boolean)
            : String(poi.itemsZh || '').split(/[、,，/]+/).map((s) => s.trim()).filter(Boolean);
          const tips = !isRefuse ? getRecyclingTipsForItems(itemsList, lang) : [];
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                className="stat-card"
                style={{
                  borderColor: isRefuse ? '#64748b' : isGreen ? gMeta.color : '#65a30d',
                  background: isRefuse ? '#f8fafc' : isGreen ? gMeta.bg : '#f7fee7',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                {/* Clear Role Distinction Badge */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                  {isGreen && (
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: gMeta.color, color: '#ffffff' }}>
                      {gMeta.emoji} {isZh ? `綠在區區 · ${gMeta.zh}` : `GREEN@COMMUNITY · ${gMeta.en}`}
                    </span>
                  )}
                  {!isGreen && !isRefuse && (
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#65a30d', color: '#ffffff' }}>
                      ♻️ {isZh ? '社區回收點（NGO / 街角回收店 · 非垃圾站）' : 'Community Recycling (NGO/Shop · Not Refuse)'}
                    </span>
                  )}
                  {isRefuse && (
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#475569', color: '#ffffff' }}>
                      🗑️ {isZh ? '食環署垃圾收集站（垃圾站）' : 'FEHD Refuse Collection Point (Rubbish)'}
                    </span>
                  )}
                  {poi.cat === 'spot' && nextSt?.isToday && (
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d' }}>
                      🔥 {isZh ? '今日有街站' : 'Open Today'}
                    </span>
                  )}
                  {isRefuse && poi.hasRecycleBins && (
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#ecfccb', color: '#3f6212' }}>
                      ♻️ {isZh ? '站外附設三色回收桶' : 'With 3-Colour Bins'}
                    </span>
                  )}
                </div>

                {/* Live Status & Next Available Recycling Window */}
                {nextSt && (
                  <div
                    style={{
                      background: nextSt.bg,
                      border: `1px solid ${nextSt.color}44`,
                      borderRadius: 8,
                      padding: '7px 9px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: nextSt.color,
                    }}
                  >
                    <div>{isZh ? nextSt.badgeZh : nextSt.badgeEn}</div>
                    {nextSt.nextZh && (
                      <div style={{ fontSize: 11, fontWeight: 600, marginTop: 2 }}>
                        ⏰ {isZh ? nextSt.nextZh : nextSt.nextEn}
                      </div>
                    )}
                  </div>
                )}

                {/* Operating GREEN@COMMUNITY Station (for Street Booths & Smart Bins) */}
                {isGreen && (poi.opZh || poi.opEn) && (
                  <div style={{ background: '#ffffff', border: '1px solid #bbf7d0', borderRadius: 8, padding: '7px 9px', fontSize: 11.2 }}>
                    <div style={{ fontWeight: 800, color: '#15803d', marginBottom: 2 }}>
                      🏢 {isZh ? '營運的綠在區區' : 'Operated by GREEN@COMMUNITY'}
                    </div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{isZh ? poi.opZh : (poi.opEn || poi.opZh)}</div>
                  </div>
                )}

                {/* Official Opening Hours, Address & Contact */}
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.2, lineHeight: 1.5 }}>
                  <div>
                    <strong>🕒 {isZh ? '官方開放時間（環保署）：' : 'Official Opening Hours (EPD): '}</strong>
                    {isZh ? (poi.hoursZh || '請致電營運機構確認') : (poi.hoursEn || poi.hoursZh || 'Contact operator')}
                  </div>
                  {(poi.addrZh || poi.addrEn) && (
                    <div style={{ marginTop: 4 }}>
                      <strong>📍 {isZh ? '地址：' : 'Address: '}</strong>
                      {isZh ? (poi.addrZh || poi.addrEn) : (poi.addrEn || poi.addrZh)}
                    </div>
                  )}
                  {poi.phone && (
                    <div style={{ marginTop: 4 }}>
                      <strong>📞 {isZh ? '查詢電話：' : 'Phone: '}</strong>
                      <a href={`tel:${String(poi.phone).replace(/[^0-9+]/g, '')}`} style={{ color: '#0b5cab', fontWeight: 700, textDecoration: 'none' }}>
                        {poi.phone}
                      </a>
                    </div>
                  )}
                  {isRefuse && (
                    <div style={{ marginTop: 4, color: '#475569' }}>
                      ℹ️ {isZh
                        ? '此處為食環署垃圾收集站，主要收集一般家居垃圾；如需參與「綠綠賞」積分回收，請切換至「綠在區區」或「社區回收點」。'
                        : 'This is an FEHD Refuse Collection Point for household waste. For GREEN$ recycling points, use GREEN@COMMUNITY or Community Recycling Points.'}
                    </div>
                  )}
                </div>

                {/* Accepted Recyclable Materials */}
                {itemsList.length > 0 && (
                  <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d', marginBottom: 5 }}>
                      ♻️ {isZh ? '可回收種類' : 'Accepted Recyclables'} ({itemsList.length})
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {itemsList.map((it, idx) => (
                        <span
                          key={`${it}-${idx}`}
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: '#ecfdf5',
                            color: '#065f46',
                            border: '1px solid #a7f3d0',
                          }}
                        >
                          {it}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Clean Recycling Tips */}
                {tips.length > 0 && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '7px 9px', fontSize: 11, lineHeight: 1.5, color: '#78350f' }}>
                    <div style={{ fontWeight: 800, color: '#92400e', marginBottom: 4 }}>
                      💡 {isZh ? '乾淨回收小貼士' : 'Clean Recycling Tips'}
                    </div>
                    {tips.map((t, idx) => (
                      <div key={idx} style={{ marginTop: idx ? 3 : 0 }}>• {t}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 0G. HOSPITAL / SOPC SPECIALIST OUTPATIENT WAITING TIMES (8 SPECIALTIES) */}
        {(key === 'hospitals' || key === 'sopc_clinics') && sopcData?.clusters?.length > 0 && (() => {
          const clusterId =
            poi.clusterId ||
            HOSPITAL_TO_CLUSTER[poi.apiName] ||
            HOSPITAL_TO_CLUSTER[poi.name_en] ||
            null;
          const clusterObj = sopcData.clusters.find((c) => c.id === clusterId);
          if (!clusterObj) return null;
          const specs = sopcData.specialties || [];
          const visibleSpecs =
            sopcSpecFilter === 'all' ? specs : specs.filter((s) => s.id === sopcSpecFilter);
          return (
            <div className="stat-card" style={{ borderColor: '#0f766e', background: '#f0fdfa', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 900, color: '#0f766e' }}>
                  🩺 {isZh ? `專科門診輪候時間 · ${clusterObj.shortZh}聯網` : `SOPC Waiting Times · ${clusterObj.shortEn}`}
                </span>
                {sopcData.period && (
                  <span style={{ fontSize: 9.5, color: '#115e59', fontWeight: 700 }}>
                    {sopcData.period.from} ~ {sopcData.period.to}
                  </span>
                )}
              </div>

              {/* Specialty Category Filter Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3.5 }}>
                <button
                  type="button"
                  onClick={() => setSopcSpecFilter('all')}
                  style={{
                    padding: '2px 7px',
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 800,
                    border: `1px solid ${sopcSpecFilter === 'all' ? '#0f766e' : '#99f6e4'}`,
                    background: sopcSpecFilter === 'all' ? '#0f766e' : '#ffffff',
                    color: sopcSpecFilter === 'all' ? '#ffffff' : '#115e59',
                    cursor: 'pointer',
                  }}
                >
                  {isZh ? '全部 8 科' : 'All 8'}
                </button>
                {specs.map((sp) => {
                  const act = sopcSpecFilter === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSopcSpecFilter(act ? 'all' : sp.id)}
                      style={{
                        padding: '2px 6px',
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: act ? 800 : 600,
                        border: `1px solid ${act ? sp.color : '#cbd5e1'}`,
                        background: act ? sp.color : '#ffffff',
                        color: act ? '#ffffff' : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      {sp.emoji} {isZh ? sp.zh.replace('（矯形及創傷）', '') : sp.en.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              {/* Specialty Waiting Time Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {visibleSpecs.map((sp) => {
                  const cell = sopcData.grid?.[sp.id]?.[clusterObj.id] || {};
                  const wks = cell.stableMedWks;
                  const sevBg = wks == null ? '#f1f5f9' : wks <= 24 ? '#dcfce7' : wks <= 42 ? '#fef3c7' : '#fee2e2';
                  const sevCol = wks == null ? '#475569' : wks <= 24 ? '#15803d' : wks <= 42 ? '#b45309' : '#b91c1c';
                  return (
                    <div
                      key={sp.id}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #ccfbf1',
                        borderRadius: 8,
                        padding: '6px 8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: sp.color }}>
                          {sp.emoji} {isZh ? sp.zh : sp.en}
                        </span>
                        <span className="num" style={{ fontSize: 10.5, fontWeight: 900, padding: '1px 7px', borderRadius: 999, background: sevBg, color: sevCol }}>
                          {isZh ? `穩定中位 ${cell.stableMedZh || '—'}` : `Stable ${cell.stableMedEn || '—'}`}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>
                        {isZh
                          ? `🔴 緊急 ${cell.urgentMedZh || '—'} · 🟡 半緊急 ${cell.semiMedZh || '—'} · 🔵 穩定90%最長 ${cell.stableMaxZh || '—'}`
                          : `Urgent ${cell.urgentMedEn || '—'} · Semi ${cell.semiMedEn || '—'} · 90% ${cell.stableMaxEn || '—'}`}
                      </div>
                      {sopcSpecFilter === sp.id && (
                        <div style={{ fontSize: 10, color: '#64748b', marginTop: 3 }}>
                          {isZh ? sp.subZh : sp.subEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Allied Health Services Offered at This Hospital/Clinic (Physiotherapy, OT, Speech, etc.) */}
              {(() => {
                const ahDepts = sopcData.alliedHealth?.departments || [];
                const byCln = sopcData.alliedHealth?.byClinic || {};
                const clnDetails = sopcData.alliedHealth?.clinicDetails || {};
                const matchedKey =
                  byCln[titleZh]
                    ? titleZh
                    : Object.keys(byCln).find((k) => titleZh && (k.includes(titleZh) || titleZh.includes(k)));
                const deptIds = matchedKey ? byCln[matchedKey] : [];
                if (!deptIds.length) return null;
                const deptObjs = deptIds
                  .map((id) => ahDepts.find((d) => d.id === id))
                  .filter(Boolean);
                const activeAhId = deptIds.includes(selectedAhId) ? selectedAhId : deptObjs[0]?.id;
                const selDeptObj = deptObjs.find((d) => d.id === activeAhId) || deptObjs[0];
                const selInfo = matchedKey ? clnDetails[matchedKey]?.[selDeptObj?.id] : null;
                return (
                  <div style={{ background: '#ffffff', border: '1px solid #bae6fd', borderRadius: 8, padding: '7px 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 10.8, fontWeight: 800, color: '#0369a1' }}>
                      🏃 {isZh ? `本院專職醫療服務（${deptObjs.length} 項 · 點擊看部門電話/時間/輪候）` : `Allied Health Services Here (${deptObjs.length})`}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {deptObjs.map((d) => {
                        const act = d.id === selDeptObj?.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setSelectedAhId(d.id)}
                            style={{
                              fontSize: 10,
                              fontWeight: act ? 800 : 700,
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: act ? d.color : d.bg,
                              color: act ? '#ffffff' : d.color,
                              border: `1px solid ${d.color}66`,
                              cursor: 'pointer',
                            }}
                          >
                            {d.emoji} {isZh ? d.zh : d.en}
                          </button>
                        );
                      })}
                    </div>
                    {selDeptObj && (
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 7, padding: '6px 8px', fontSize: 10.4, lineHeight: 1.5, color: '#334155' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ color: selDeptObj.color }}>{selDeptObj.emoji} {isZh ? selDeptObj.zh : selDeptObj.en}</strong>
                          {selDeptObj.haGo && (
                            <span style={{ fontSize: 9.5, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#dcfce7', color: '#15803d' }}>
                              ✅ HA Go 預約通
                            </span>
                          )}
                        </div>
                        <div style={{ color: '#92400e', fontWeight: 700, marginTop: 2 }}>
                          ⏱ {isZh ? '輪候時間：醫管局並無公開（需持轉介信按分流排期）' : 'Wait time: Not published by HA (triaged by referral)'}
                        </div>
                        {selInfo?.attendances > 0 && (
                          <div>📊 {isZh ? `本院年服務量：${selInfo.attendances.toLocaleString()} 人次` : `Annual attendances: ${selInfo.attendances.toLocaleString()}`}</div>
                        )}
                        {selInfo?.phone && (
                          <div>
                            📞{' '}
                            <a href={`tel:${String(selInfo.phone).split('/')[0].replace(/[^0-9+]/g, '')}`} style={{ color: '#0b5cab', fontWeight: 800, textDecoration: 'none' }}>
                              {selInfo.phone}
                            </a>
                            <span style={{ color: '#64748b' }}>{isZh ? '（致電查詢即時排期）' : ' (Call for schedule)'}</span>
                          </div>
                        )}
                        {selInfo?.loc && <div>📍 {selInfo.loc}</div>}
                        {selInfo?.hours && <div style={{ color: '#64748b' }}>🕒 {selInfo.hours}</div>}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Cluster Elective Surgery Waiting Times (Cataract & Total Joint Replacement) */}
              {sopcData.electiveSurgeries?.length > 0 && (
                <div style={{ background: '#ffffff', border: '1px solid #e9d5ff', borderRadius: 8, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10.8, fontWeight: 800, color: '#7c3aed', marginBottom: 4 }}>
                    🔪 {isZh ? `${clusterObj.shortZh}聯網預約手術輪候時間` : `${clusterObj.shortEn} Elective Surgery Waits`}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                    {sopcData.electiveSurgeries.map((sg) => {
                      const row = sg.byCluster?.[clusterObj.id];
                      if (!row) return null;
                      return (
                        <div key={sg.id} style={{ background: sg.bg, borderRadius: 7, padding: '5px 7px', fontSize: 10 }}>
                          <div style={{ fontWeight: 800, color: sg.color }}>
                            {sg.emoji} {isZh ? sg.zh.replace('預約手術（膝／髖）', '置換').replace('預約手術', '') : sg.en}
                          </div>
                          <div className="num" style={{ fontWeight: 900, color: '#0f172a', marginTop: 2 }}>
                            {isZh ? `中位 ${row.medianMonths} 個月` : `Med ${row.medianMonths} mos`}
                          </div>
                          <div style={{ color: '#475569', fontSize: 9.5 }}>
                            {isZh ? `90% ${row.p90Months}月 · 輪候 ${row.bookingWL?.toLocaleString()}宗` : `90% ${row.p90Months}m · WL ${row.bookingWL?.toLocaleString()}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {onOpenSopcDrawer && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenSopcDrawer(sopcSpecFilter === 'all' ? 'med' : sopcSpecFilter, clusterObj.id)}
                  style={{
                    justifyContent: 'center',
                    background: '#0f766e',
                    borderColor: '#0f766e',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: 11.2,
                  }}
                >
                  📊 {isZh ? '比較全港 7 聯網專科／物理治療／手術輪候 →' : 'Compare All 7 Clusters · Physio · Surgery →'}
                </button>
              )}
            </div>
          );
        })()}

        {/* 0H. PROTECTED AREAS (POLYGON BOUNDARY FRAMES), HK PEAKS, FEATURED ATTRACTIONS & BBQ SITES */}
        {key === 'protected_areas' && (() => {
          const pMeta = PROTECTED_AREA_CATS[poi.cat] || PROTECTED_AREA_CATS.country_park;
          const isMarineReserve = /保護區|Marine Reserve/i.test(`${poi.zh || ''} ${poi.en || ''}`);
          const isRamsar = /拉姆薩爾|米埔|后海灣|Ramsar|Mai Po/i.test(`${poi.zh || ''} ${poi.en || ''}`);
          return (
            <div className="stat-card" style={{ borderColor: pMeta.color, background: `${pMeta.color}0d`, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: pMeta.color, color: '#ffffff' }}>
                  {pMeta.emoji} {isZh ? pMeta.shortZh : pMeta.shortEn}
                </span>
                {poi.year && (
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ffffff', border: `1px solid ${pMeta.color}55`, color: pMeta.color }}>
                    📅 {isZh ? `${poi.year} 年劃定/宣布` : `Designated ${poi.year}`}
                  </span>
                )}
                {poi.areaHa && (
                  <span className="num" style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a' }}>
                    📐 {Number(poi.areaHa).toLocaleString()} {isZh ? '公頃' : 'ha'}
                  </span>
                )}
                {(isMarineReserve || isRamsar) && (
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#fee2e2', color: '#991b1b' }}>
                    🔒 {isZh ? '嚴格限制／須許可證' : 'Strictly Restricted / Permit'}
                  </span>
                )}
              </div>

              <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '8px 9px', fontSize: 11.4, lineHeight: 1.52, color: '#1e293b', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div><strong>📖 {isZh ? '區域簡介：' : 'Overview: '}</strong>{isZh ? (poi.descZh || poi.descEn) : (poi.descEn || poi.descZh)}</div>
                <div><strong>⚖️ {isZh ? '法定依據：' : 'Legal Basis: '}</strong>{isZh ? pMeta.lawZh : pMeta.lawEn}</div>
                <div><strong>🎫 {isZh ? '進出及許可安排：' : 'Access & Permit: '}</strong>{isZh ? pMeta.permitZh : pMeta.permitEn}</div>
                <div style={{ paddingTop: 4, borderTop: '1px dashed #e2e8f0', whiteSpace: 'pre-line', fontSize: 10.8, color: '#334155' }}>
                  <strong>🚫 {isZh ? '限制事項及保育守則：' : 'Restrictions & Guidelines:'}</strong>
                  {'\n'}{isZh ? pMeta.rulesZh : pMeta.rulesEn}
                </div>
              </div>

              {pMeta.officialUrl && (
                <a
                  href={pMeta.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm"
                  style={{ justifyContent: 'center', background: pMeta.color, borderColor: pMeta.color, color: '#ffffff', fontWeight: 800, textDecoration: 'none' }}
                >
                  <ExternalLink size={12} />
                  <span>{isZh ? '查閱政府官方保護區詳情及守則' : 'Open Official HK Gov Protected Area Guide'}</span>
                </a>
              )}
            </div>
          );
        })()}

        {key === 'hk_peaks' && (() => {
          const elevMeta = getPeakElevationMeta(poi.ele);
          return (
            <div className="stat-card" style={{ borderColor: elevMeta.color, background: `${elevMeta.color}0d`, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="num" style={{ fontSize: 13, fontWeight: 900, padding: '2px 9px', borderRadius: 999, background: elevMeta.color, color: '#ffffff' }}>
                  ⛰️ {poi.ele} m
                </span>
                <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ffffff', border: `1px solid ${elevMeta.color}55`, color: elevMeta.color }}>
                  {isZh ? elevMeta.tierZh : elevMeta.tierEn}
                </span>
                {poi.diffZh && (
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155' }}>
                    🥾 {isZh ? `難度：${poi.diffZh}` : `Level: ${poi.diffZh}`}
                  </span>
                )}
              </div>
              <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.4, lineHeight: 1.5, color: '#1e293b' }}>
                {poi.parkZh && (
                  <div style={{ marginBottom: 4 }}>
                    <strong>🏞️ {isZh ? '所屬郊野公園／區域：' : 'Country Park / Area: '}</strong>
                    {poi.parkZh}{poi.districtZh ? `（${poi.districtZh}）` : ''}
                  </div>
                )}
                {poi.descZh && <div>{poi.descZh}</div>}
              </div>
            </div>
          );
        })()}

        {key === 'hk_attractions' && (() => {
          const aMeta = ATTRACTION_CATS[poi.cat] || ATTRACTION_CATS.landmark;
          return (
            <div className="stat-card" style={{ borderColor: aMeta.color, background: `${aMeta.color}0d`, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: aMeta.color, color: '#ffffff' }}>
                  {aMeta.emoji} {isZh ? aMeta.zh : aMeta.en}
                </span>
                {poi.addrZh && (
                  <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#ffffff', border: '1px solid #cbd5e1', color: '#334155' }}>
                    📍 {poi.addrZh}
                  </span>
                )}
              </div>
              {poi.descZh && (
                <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.4, lineHeight: 1.5, color: '#1e293b' }}>
                  {poi.descZh}
                </div>
              )}
              {poi.url && (
                <a
                  href={poi.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm"
                  style={{ justifyContent: 'center', background: aMeta.color, borderColor: aMeta.color, color: '#ffffff', fontWeight: 800, textDecoration: 'none' }}
                >
                  <ExternalLink size={12} />
                  <span>{isZh ? '開啟官方景點介紹網頁' : 'Open Official Attraction Page'}</span>
                </a>
              )}
            </div>
          );
        })()}

        {key === 'bbq_sites' && (() => {
          const isClosed = poi.status === 'closed';
          const isAfcd = poi.cat === 'afcd';
          const accent = isClosed ? '#dc2626' : isAfcd ? '#15803d' : '#0284c7';
          return (
            <div className="stat-card" style={{ borderColor: accent, background: isClosed ? '#fef2f2' : isAfcd ? '#f0fdf4' : '#f0f9ff', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 900, padding: '3px 9px', borderRadius: 999, background: isClosed ? '#dc2626' : '#16a34a', color: '#ffffff' }}>
                  {isClosed ? '🔴' : '🟢'} {isZh ? (poi.statusZh || (isClosed ? '暫時封閉' : '正常開放')) : (poi.statusEn || (isClosed ? 'Temporarily Closed' : 'Open'))}
                </span>
                <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#ffffff', border: `1px solid ${accent}66`, color: accent }}>
                  {isAfcd ? (isZh ? '🏕️ 漁護署郊野公園' : '🏕️ AFCD Country Park') : (isZh ? '🏖️ 康文署泳灘/公園' : '🏖️ LCSD Beach/Park')}
                </span>
                {poi.wheelchair && (
                  <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8' }}>
                    ♿ {isZh ? '設無障礙燒烤爐' : 'Wheelchair Accessible'}
                  </span>
                )}
              </div>
              <div style={{ background: '#ffffff', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '7px 9px', fontSize: 11.4, lineHeight: 1.5, color: '#1e293b', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {poi.parkZh && (
                  <div><strong>🏞️ {isZh ? '所屬場地：' : 'Park / Beach: '}</strong>{isZh ? poi.parkZh : poi.parkEn || poi.parkZh}</div>
                )}
                {poi.hoursZh && (
                  <div><strong>🕒 {isZh ? '開放時間：' : 'Hours: '}</strong>{isZh ? poi.hoursZh : poi.hoursEn || poi.hoursZh}</div>
                )}
                {poi.phone && (
                  <div>
                    <strong>📞 {isZh ? '查詢電話：' : 'Tel: '}</strong>
                    <a href={`tel:${String(poi.phone).split('/')[0].replace(/[^0-9+]/g, '')}`} style={{ color: '#0b5cab', fontWeight: 800, textDecoration: 'none' }}>
                      {poi.phone}
                    </a>
                  </div>
                )}
                {poi.noteZh && <div style={{ color: '#475569', marginTop: 2 }}>{isZh ? poi.noteZh : poi.noteEn || poi.noteZh}</div>}
              </div>
              {isClosed && (
                <div style={{ fontSize: 10.8, fontWeight: 700, color: '#991b1b', background: '#fee2e2', borderRadius: 7, padding: '6px 8px' }}>
                  ⚠️ {isZh ? '根據漁護署最新封閉設施清單，此燒烤場現正暫停開放，出發前請改選附近綠色「正常開放」場地。' : 'Listed as temporarily closed on AFCD official feed. Please choose a nearby open site.'}
                </div>
              )}
            </div>
          );
        })()}

        {/* === TYPE-SPECIFIC LIVE MODULES === */}

        {/* 1. LIVE BUS STOP ARRIVALS */}
        {key === 'bus_stops' && (
          <div>
            <div className="section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#dc2626' }}>
                <span>🚌</span>
                <span>{isZh ? '全部路線及實時到站' : 'All Routes & Live Arrivals'}</span>
              </span>
              <button
                className="btn btn-sm"
                onClick={loadBusEtas}
                disabled={busLive.loading}
                style={{ padding: '1px 6px', fontSize: 10 }}
              >
                <RefreshCw size={10} className={busLive.loading ? 'spin' : ''} />
                <span>{busLive.updatedAt || (isZh ? '刷新' : 'Refresh')}</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
              {(poi.ops?.length ? poi.ops : [poi.op || 'kmb']).map((o) => {
                const m = BUS_OP_META[o] || BUS_OP_META.kmb;
                return (
                  <span
                    key={o}
                    style={{
                      background: m.bg,
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '1px 7px',
                      borderRadius: 999,
                    }}
                  >
                    {isZh ? m.zh : m.en}
                  </span>
                );
              })}
              {(poi.ops?.length || 1) > 1 && (
                <span style={{ background: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe', fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 999 }}>
                  {isZh ? `同方向共用站 (${poi.subStops?.length || 2} 月台)` : `Same-Dir Shared (${poi.subStops?.length || 2} bays)`}
                </span>
              )}
              {poi.dir != null && (
                <span style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 999 }}>
                  {formatBearingDir(poi.dir, lang)}
                </span>
              )}
            </div>

            {(() => {
              const areaMap = new Map();
              const addToArea = (dest) => {
                if (!dest) return;
                const a = classifyDestinationArea(dest);
                if (!areaMap.has(a.id)) areaMap.set(a.id, { ...a, count: 0 });
                areaMap.get(a.id).count += 1;
              };
              busLive.cards.forEach((c) => addToArea(c.dest));
              busLive.inactiveRoutes.forEach((ir) => {
                if (ir.dest) addToArea(ir.dest);
              });
              const areaList = Array.from(areaMap.values()).sort((a, b) => b.count - a.count);
              const filteredCards =
                busAreaFilter === 'all'
                  ? busLive.cards
                  : busLive.cards.filter((c) => classifyDestinationArea(c.dest).id === busAreaFilter);
              const filteredInactive =
                busAreaFilter === 'all'
                  ? busLive.inactiveRoutes
                  : busLive.inactiveRoutes.filter((ir) => !ir.dest || classifyDestinationArea(ir.dest).id === busAreaFilter);

              const cardAreasMap = new Map();
              filteredCards.forEach((c) => {
                const a = classifyDestinationArea(c.dest);
                if (!cardAreasMap.has(a.id)) cardAreasMap.set(a.id, { area: a, items: [] });
                cardAreasMap.get(a.id).items.push(c);
              });
              const cardGroups = Array.from(cardAreasMap.values());
              const shouldGroup = busAreaFilter === 'all' && cardGroups.length >= 2;

              const renderBusCard = (c, idx) => {
                const m = BUS_OP_META[c.op] || BUS_OP_META.kmb;
                const fare = getBusRouteFare(c.route, c.op.toUpperCase(), lang);
                const rmkText = c.arrivals[0]?.rmk;
                const area = classifyDestinationArea(c.dest);
                const subNlb = c.op === 'nlb' ? (poi.subStops || []).find((sub) => sub.op === 'nlb' && sub.rno === c.route) : null;
                const subOpStop = (poi.subStops || []).find((sub) => sub.op === c.op);
                const handleOpenBusRoute = () =>
                  inspectRouteFromStop({
                    op: c.op,
                    route: c.route,
                    rid: subNlb?.rid || poi.rid,
                    stopId: subOpStop?.id || (poi.id != null ? String(poi.id) : undefined),
                    preferredDest: c.dest,
                  });
                return (
                  <div
                    key={`${c.op}-${c.route}-${c.dest}-${idx}`}
                    role="button"
                    tabIndex={0}
                    className="clickable-route-card"
                    onClick={handleOpenBusRoute}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenBusRoute();
                      }
                    }}
                    title={isZh ? '點擊查看此路線完整停靠站及地圖走線' : 'View full route stops & map'}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span style={{ background: m.bg, color: '#fff', padding: '1px 7px', borderRadius: 5, fontWeight: 800, fontSize: 12, flexShrink: 0 }}>
                          {c.route}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          → {c.dest}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: area.color, background: `${area.color}14`, border: `1px solid ${area.color}33`, padding: '1px 5px', borderRadius: 999 }}>
                          {isZh ? area.zh : area.en}
                        </span>
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 6px', borderRadius: 999 }}>
                          {fare}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5, marginTop: 5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        {c.arrivals.map((a, aIdx) => (
                          <span
                            key={aIdx}
                            className="num"
                            style={{
                              padding: '2px 7px',
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 700,
                              background: aIdx === 0 ? '#dcfce7' : 'var(--bg-surface)',
                              color: aIdx === 0 ? '#15803d' : 'var(--text-secondary)',
                              border: aIdx === 0 ? '1px solid #86efac' : '1px solid var(--border-subtle)',
                            }}
                          >
                            {a.mins === 0 ? (isZh ? '即將到站' : 'Now') : `${a.mins}${isZh ? '分' : 'm'}`}
                            {a.clock && <span style={{ opacity: 0.72, fontWeight: 500, marginLeft: 3 }}>({a.clock})</span>}
                          </span>
                        ))}
                        {rmkText && (
                          <span style={{ fontSize: 10, color: '#b45309', background: '#fef3c7', padding: '1px 6px', borderRadius: 4 }}>
                            {rmkText}
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-primary)', flexShrink: 0 }}>
                        {isZh ? '路線詳情 ›' : 'Stops ›'}
                      </span>
                    </div>
                  </div>
                );
              };

              return (
                <>
                  {areaList.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                        🧭 {isZh ? '按目的地分區篩選 / 分類：' : 'Filter by Destination Area:'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        <button
                          type="button"
                          className={`pill-btn ${busAreaFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setBusAreaFilter('all')}
                          style={{ fontSize: 10.5, padding: '2px 7px' }}
                        >
                          {isZh ? `全部 (${busLive.cards.length})` : `All (${busLive.cards.length})`}
                        </button>
                        {areaList.map((ar) => {
                          const active = busAreaFilter === ar.id;
                          return (
                            <button
                              key={ar.id}
                              type="button"
                              className={`pill-btn ${active ? 'active' : ''}`}
                              onClick={() => setBusAreaFilter(ar.id)}
                              style={{
                                fontSize: 10.5,
                                padding: '2px 7px',
                                borderColor: active ? ar.color : `${ar.color}44`,
                                background: active ? ar.color : `${ar.color}0d`,
                                color: active ? '#fff' : ar.color,
                                fontWeight: 700,
                              }}
                            >
                              {isZh ? ar.zh : ar.en} ({ar.count})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {filteredCards.length > 0 ? (
                    shouldGroup ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {cardGroups.map((grp) => (
                          <div key={grp.area.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 11,
                                fontWeight: 800,
                                color: grp.area.color,
                                borderLeft: `3px solid ${grp.area.color}`,
                                paddingLeft: 7,
                              }}
                            >
                              <span>📍 {isZh ? `往 ${grp.area.zh}` : `To ${grp.area.en}`}</span>
                              <span className="num" style={{ fontSize: 10, opacity: 0.85 }}>{grp.items.length}</span>
                            </div>
                            {grp.items.map((c, idx) => renderBusCard(c, idx))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {filteredCards.map((c, idx) => renderBusCard(c, idx))}
                      </div>
                    )
                  ) : (
                    <div className="stat-card" style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                      {busLive.loading
                        ? isZh ? '正在同步所有巴士路線實時到站…' : 'Loading live bus arrivals…'
                        : busAreaFilter !== 'all'
                        ? isZh ? '此分區暫無實時即將到站班次' : 'No live arrivals for this destination area'
                        : isZh ? '暫無實時班次（或非服務時段）' : 'No live arrivals right now'}
                    </div>
                  )}

                  {filteredInactive.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                        {isZh ? '其他途經路線（暫無班次／非服務時段）：' : 'Other routes at this stop:'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {filteredInactive.map((ir, idx) => {
                          const m = BUS_OP_META[ir.op] || BUS_OP_META.kmb;
                          const subNlb = ir.op === 'nlb' ? (poi.subStops || []).find((sub) => sub.op === 'nlb' && sub.rno === ir.route) : null;
                          const subOpStop = (poi.subStops || []).find((sub) => sub.op === ir.op);
                          return (
                            <button
                              key={`${ir.op}-${ir.route}-${idx}`}
                              type="button"
                              className="clickable-route-card"
                              onClick={() =>
                                inspectRouteFromStop({
                                  op: ir.op,
                                  route: ir.route,
                                  rid: subNlb?.rid || poi.rid,
                                  stopId: subOpStop?.id || (poi.id != null ? String(poi.id) : undefined),
                                  preferredDest: ir.dest || '',
                                })
                              }
                              title={isZh ? '點擊查看此路線完整車站與走線' : 'View route stops'}
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 5,
                                border: `1px solid ${m.bg}`,
                                color: m.bg,
                                background: 'var(--bg-surface)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <span>
                                {ir.route}
                                {ir.dest ? ` → ${ir.dest}` : ''}
                              </span>
                              <span style={{ opacity: 0.75 }}>›</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* 2. LIVE LIGHT RAIL ARRIVALS */}
        {key === 'light_rail' && (
          <div>
            <div className="section-title">
              <span style={{ color: '#d97706' }}>🚊 {isZh ? '輕鐵實時到站班次' : 'Live Light Rail Arrivals'}</span>
              <button className="btn btn-sm" onClick={loadLrtEtas} disabled={lrtLive.loading} style={{ padding: '1px 6px', fontSize: 10 }}>
                <RefreshCw size={10} className={lrtLive.loading ? 'spin' : ''} />
                <span>{lrtLive.updatedAt || (isZh ? '刷新' : 'Refresh')}</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {(poi.routes || []).map((r) => (
                <button
                  key={r}
                  type="button"
                  className="clickable-route-card"
                  onClick={() => inspectRouteFromStop({ op: 'lrt', route: r })}
                  title={isZh ? `查看輕鐵 ${r} 線完整沿線車站與地圖走線` : `View Light Rail ${r} full route`}
                  style={{
                    background: '#fef3c7',
                    color: '#92400e',
                    border: '1px solid #fcd34d',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <span>{r}</span>
                  <span style={{ fontSize: 10, opacity: 0.85 }}>›</span>
                </button>
              ))}
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 7px', borderRadius: 999 }}>
                💰 {isZh ? LIGHT_RAIL_FARE.zh : LIGHT_RAIL_FARE.en}
              </span>
            </div>
            {lrtLive.trains.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {lrtLive.trains.map((t, idx) => (
                  <button
                    key={`${t.platform}-${t.routeNo}-${idx}`}
                    type="button"
                    className="clickable-route-card"
                    onClick={() =>
                      inspectRouteFromStop({
                        op: 'lrt',
                        route: t.routeNo,
                        preferredDest: isZh ? t.destZh : t.destEn,
                      })
                    }
                    title={isZh ? `查看輕鐵 ${t.routeNo} 線完整沿線車站` : `View Light Rail ${t.routeNo} full route`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      textAlign: 'left',
                      padding: '6px 8px',
                      borderRadius: 7,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ background: '#d97706', color: '#fff', padding: '1px 6px', borderRadius: 4, fontWeight: 800, fontSize: 11 }}>
                        {t.routeNo}
                      </span>
                      <span style={{ fontWeight: 700 }}>→ {isZh ? t.destZh : t.destEn}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong className="num" style={{ color: '#15803d' }}>{isZh ? t.timeZh : t.timeEn}</strong>
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>P{t.platform} ({t.cars}{isZh ? '卡' : 'c'})</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#d97706' }}>›</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="stat-card" style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                {lrtLive.loading ? (isZh ? '載入輕鐵班次中…' : 'Loading…') : (isZh ? '暫無實時班次' : 'No live trains')}
              </div>
            )}
          </div>
        )}

        {/* 3. TRAM & FERRY ROUTES + FARES */}
        {key === 'tram' && (
          <div className="stat-card" style={{ fontSize: 12, lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700, color: '#047857', marginBottom: 4 }}>🚃 {isZh ? '電車路線與班次' : 'Tram Service'}</div>
            <div>{getTramServiceSummary(poi, lang)}</div>
            <div style={{ marginTop: 4, fontWeight: 700, color: '#0f766e' }}>💰 {isZh ? TRAM_FARE.zh : TRAM_FARE.en}</div>
          </div>
        )}
        {key === 'ferry' && (
          <div className="stat-card" style={{ fontSize: 12, lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700, color: '#0284c7', marginBottom: 4 }}>⛴️ {isZh ? '渡輪航線與班次' : 'Ferry Service'}</div>
            <div>{getFerryServiceSummary(poi, lang)}</div>
            <div style={{ marginTop: 4, fontWeight: 700, color: '#0f766e' }}>
              💰 {getFerryFare(`${poi.name_zh || ''} ${poi.name_en || ''}`, lang)}
            </div>
          </div>
        )}

        {/* 4. LIVE CARPARK VACANCY */}
        {key === 'carparks' && (
          <div className="stat-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{isZh ? '運輸署實時私家車空位' : 'TD Live Car Vacancy'}</div>
              <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>{poi.district || ''}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div
                className="num"
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: poi.vacancy >= 30 ? '#0d9468' : poi.vacancy > 0 ? '#d97706' : '#dc2626',
                }}
              >
                {poi.vacancy ?? '—'}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{isZh ? '個可用車位' : 'available spaces'}</div>
            </div>
          </div>
        )}

        {/* 5. LIVE TRAFFIC CCTV SNAPSHOT */}
        {key === 'traffic_cctv' && (poi.url || poi.key || poi.id) && (
          <div>
            <div className="section-title">
              <span>📹 {isZh ? '運輸署實時路面快拍' : 'Live Road Snapshot'}</span>
              <button className="btn btn-sm" onClick={() => setCctvTick((t) => t + 1)} style={{ padding: '1px 6px', fontSize: 10 }}>
                <RefreshCw size={10} />
                <span>{isZh ? '更新圖片' : 'Reload'}</span>
              </button>
            </div>
            <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#0f172a' }}>
              <img
                src={`${poi.url || `https://tdcctv.data.one.gov.hk/${poi.key || poi.id}.JPG`}?t=${cctvTick}`}
                alt={primaryTitle}
                style={{ width: '100%', display: 'block', minHeight: 160, objectFit: 'cover' }}
              />
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>
              {isZh ? '來源：運輸署全港道路交通快拍系統 (每 2 分鐘更新)' : 'Source: HKSAR Transport Dept Traffic Snapshot'}
            </div>
          </div>
        )}

        {/* 6. PUBLIC HOSPITAL A&E LIVE WAIT (ALL 5 TRIAGE CATEGORIES) */}
        {key === 'hospitals' && (
          <div className="stat-card" style={{ borderColor: '#fca5a5', background: '#fef2f2', padding: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, color: '#991b1b', fontWeight: 800 }}>
                🏥 {isZh ? '醫管局急症室 · 全部 5 類分流輪候時間' : 'HA A&E · All 5 Triage Categories'}
              </span>
              {poi.updateTime && (
                <span className="num" style={{ fontSize: 9.5, color: '#7f1d1d' }}>{poi.updateTime}</span>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {/* Category 1: Critical */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 7, background: '#ffffff', borderLeft: '3.5px solid #dc2626' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#991b1b' }}>
                    🔴 {isZh ? '第 1 類 · 危殆 (Critical)' : 'Cat 1 · Critical'}
                  </div>
                  {poi.manageT1case === 'Y' && (
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: '#dc2626' }}>
                      ⚠️ {isZh ? '急症室現正處理危殆個案' : 'Managing critical case now'}
                    </div>
                  )}
                </div>
                <strong className="num" style={{ fontSize: 12, color: '#dc2626', textAlign: 'right' }}>
                  {formatHaWait(poi.t1wt, lang)}
                </strong>
              </div>

              {/* Category 2: Emergency */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 7, background: '#ffffff', borderLeft: '3.5px solid #ea580c' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#9a3412' }}>
                    🟠 {isZh ? '第 2 類 · 危急 (Emergency)' : 'Cat 2 · Emergency'}
                  </div>
                  {poi.manageT2case === 'Y' && (
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: '#ea580c' }}>
                      ⚠️ {isZh ? '急症室現正處理危急個案' : 'Managing emergency case now'}
                    </div>
                  )}
                </div>
                <strong className="num" style={{ fontSize: 12, color: '#ea580c', textAlign: 'right' }}>
                  {formatHaWait(poi.t2wt, lang)}
                </strong>
              </div>

              {/* Category 3: Urgent */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 7, background: '#ffffff', borderLeft: '3.5px solid #d97706' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#92400e' }}>
                    🟡 {isZh ? '第 3 類 · 緊急 (Urgent)' : 'Cat 3 · Urgent'}
                  </div>
                  {poi.t3p95 && (
                    <div style={{ fontSize: 10, color: '#64748b' }}>
                      {isZh ? `95% 個案最長：${formatHaWait(poi.t3p95, lang)}` : `95th pct: ${poi.t3p95}`}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong className="num" style={{ fontSize: 12.5, color: '#b45309' }}>
                    {formatHaWait(poi.t3p50, lang)}
                  </strong>
                  <div style={{ fontSize: 9.5, color: '#64748b' }}>{isZh ? '中位數' : 'Median'}</div>
                </div>
              </div>

              {/* Category 4 & 5: Semi-Urgent / Non-Urgent */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 7, background: '#ffffff', borderLeft: '3.5px solid #0284c7' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#075985' }}>
                    🔵 {isZh ? '第 4/5 類 · 次緊急／非緊急' : 'Cat 4/5 · Semi / Non-Urgent'}
                  </div>
                  {poi.t45p95 && (
                    <div style={{ fontSize: 10, color: '#64748b' }}>
                      {isZh ? `95% 個案最長：${formatHaWait(poi.t45p95, lang)}` : `95th pct: ${poi.t45p95}`}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong className="num" style={{ fontSize: 14, color: '#b91c1c' }}>
                    {formatHaWait(poi.t45p50, lang)}
                  </strong>
                  <div style={{ fontSize: 9.5, color: '#64748b' }}>{isZh ? '中位數' : 'Median'}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 7. WEATHER & AQHI */}
        {key === 'weather' && (
          <div className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{isZh ? '實時氣溫 (香港天文台)' : 'Live Temp (HKO)'}</span>
            <strong className="num" style={{ fontSize: 24, color: '#0284c7' }}>
              {poi.temp != null ? `${poi.temp}°C` : '—'}
            </strong>
          </div>
        )}
        {key === 'aqhi' && (() => {
          const st = getAqhiBadgeStyle(poi.aqhi);
          return (
            <div className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{isZh ? '空氣質素健康指數 (AQHI)' : 'AQHI'}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: st.color }}>{isZh ? st.label_zh : st.label_en}</div>
              </div>
              <strong className="num" style={{ fontSize: 26, color: st.color }}>{poi.aqhi ?? '—'}</strong>
            </div>
          );
        })()}

        {/* 8. BORDER CONTROL POINT (UNIFIED MULTI-MODAL CONNECTING TRANSIT UI) */}
        {key === 'border_ports' && (() => {
          const isClosed = poi.status === 'closed' || poi.depQueue === 99;
          const depSt = getQueueBadge(poi.depQueue, lang, isClosed);
          const arrSt = getQueueBadge(poi.arrQueue, lang, isClosed);
          const depTot = poi.depPax?.total || 0;
          const arrTot = poi.arrPax?.total || 0;
          const sumTot = depTot + arrTot;
          const depPct = sumTot > 0 ? Math.round((depTot / sumTot) * 100) : 50;
          const mtrLinks = {
            LWS: { code: 'LOW', zh: '羅湖站港鐵實時', en: 'Lo Wu MTR Live' },
            LSC: { code: 'LMC', zh: '落馬洲站港鐵實時', en: 'Lok Ma Chau MTR Live' },
            HGP: { code: 'AUS', zh: '柯士甸站港鐵實時', en: 'Austin MTR Live' },
            AIR: { code: 'AIR', zh: '機場快綫實時', en: 'AEL Live' },
            MAC: { code: 'SHW', zh: '上環站港鐵實時', en: 'Sheung Wan MTR Live' },
            CFT: { code: 'TST', zh: '尖沙咀站港鐵實時', en: 'TST MTR Live' },
          };
          const mtrLink = mtrLinks[poi.code];

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
              <div className="stat-card" style={{ borderColor: isClosed ? '#fecaca' : '#99f6e4', background: isClosed ? '#fef2f2' : '#f0fdfa' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, color: isClosed ? '#991b1b' : '#0f766e' }}>
                    🛂 {isZh ? '實時過關輪候狀況' : 'Live Clearance Queue'}
                  </span>
                  {(poi.hoursZh || poi.hoursEn) && (
                    <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      🕒 {isZh ? poi.hoursZh : poi.hoursEn}
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div style={{ padding: '5px 8px', borderRadius: 7, background: depSt.bg, color: depSt.color, fontSize: 11, fontWeight: 700 }}>
                    <div style={{ fontSize: 9.5, opacity: 0.8 }}>{isZh ? '出境過關輪候' : 'Departure Queue'}</div>
                    <div>{depSt.text}</div>
                  </div>
                  <div style={{ padding: '5px 8px', borderRadius: 7, background: arrSt.bg, color: arrSt.color, fontSize: 11, fontWeight: 700 }}>
                    <div style={{ fontSize: 9.5, opacity: 0.8 }}>{isZh ? '入境過關輪候' : 'Arrival Queue'}</div>
                    <div>{arrSt.text}</div>
                  </div>
                </div>

                {sumTot > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                      <span style={{ color: '#be123c', fontWeight: 700 }}>
                        ↗ {isZh ? '單日出境' : 'Dep'} {depTot.toLocaleString()}
                      </span>
                      <span style={{ color: '#15803d', fontWeight: 700 }}>
                        ↙ {isZh ? '單日入境' : 'Arr'} {arrTot.toLocaleString()}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#dcfce7', overflow: 'hidden', display: 'flex' }}>
                      <div style={{ width: `${depPct}%`, background: '#f43f5e' }} />
                      <div style={{ flex: 1, background: '#10b981' }} />
                    </div>
                    <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
                      {isZh
                        ? `港人 ${((poi.depPax?.hk || 0) + (poi.arrPax?.hk || 0)).toLocaleString()} · 內地客 ${((poi.depPax?.mainland || 0) + (poi.arrPax?.mainland || 0)).toLocaleString()} · 其他 ${((poi.depPax?.other || 0) + (poi.arrPax?.other || 0)).toLocaleString()}`
                        : `HK ${((poi.depPax?.hk || 0) + (poi.arrPax?.hk || 0)).toLocaleString()} · Mainland ${((poi.depPax?.mainland || 0) + (poi.arrPax?.mainland || 0)).toLocaleString()}`}
                    </div>
                  </div>
                )}
              </div>

              {poi.transports?.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="section-title" style={{ marginBottom: 0 }}>
                    <span style={{ color: '#0369a1' }}>
                      🚌 {isZh ? `口岸接駁交通指南 (${poi.transports.length}類)` : `Connecting Transport (${poi.transports.length})`}
                    </span>
                  </div>
                  {poi.transports.map((tr, i) => {
                    const mStr = String(tr.mode || '');
                    const modeBg =
                      /港鐵|機鐵|高鐵/.test(mStr)
                        ? '#0075c2'
                        : /九巴|城巴|嶼巴|皇巴|金巴|巴士|過境|跨境|機場/.test(mStr)
                        ? '#dc2626'
                        : /小巴/.test(mStr)
                        ? '#16a34a'
                        : /客輪|快船|渡輪/.test(mStr)
                        ? '#0284c7'
                        : /電車/.test(mStr)
                        ? '#047857'
                        : '#475569';
                    return (
                      <div
                        key={i}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 8,
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <span style={{ background: modeBg, color: '#fff', padding: '1px 7px', borderRadius: 5, fontWeight: 800, fontSize: 10.5, flexShrink: 0 }}>
                              {tr.mode}
                            </span>
                            <span style={{ fontWeight: 700, fontSize: 11.5, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {tr.route}
                            </span>
                          </div>
                          {tr.fare && tr.fare !== '—' && (
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 6px', borderRadius: 999, flexShrink: 0 }} className="num">
                              {tr.fare}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.4 }}>
                          {isZh ? tr.detailZh : tr.detailEn}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (poi.transportZh || poi.transportEn) ? (
                <div className="stat-card" style={{ fontSize: 11.5, color: '#0369a1', fontWeight: 600 }}>
                  🚌 {isZh ? poi.transportZh : poi.transportEn}
                </div>
              ) : null}

              {!isClosed && (mtrLink || onSimulateLocation) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {mtrLink && onSelectMtrStation && (
                    <button
                      type="button"
                      className="connect-pill"
                      onClick={() => onSelectMtrStation(mtrLink.code)}
                    >
                      <TrainFront size={11} color="#0075c2" />
                      <span>{isZh ? mtrLink.zh : mtrLink.en}</span>
                    </button>
                  )}
                  {onSimulateLocation && hasCoords && (
                    <button
                      type="button"
                      className="connect-pill"
                      onClick={() => onSimulateLocation(lat, lng)}
                    >
                      <MapPin size={11} color="#2563eb" />
                      <span>{isZh ? '查看口岸巴士站實時到站' : 'Live Nearby Port Buses'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* 9. GREEN MINIBUS (GMB) LIVE ETAS */}
        {key === 'gmb_stops' && (
          <div>
            <div className="section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#059669' }}>
                <span>🚐</span>
                <span>{isZh ? '專線小巴路線及實時到站' : 'Green Minibus Routes & Live ETA'}</span>
              </span>
              <button
                className="btn btn-sm"
                onClick={loadGmbEtas}
                disabled={gmbLive.loading}
                style={{ padding: '1px 6px', fontSize: 10 }}
              >
                <RefreshCw size={10} className={gmbLive.loading ? 'spin' : ''} />
                <span>{gmbLive.updatedAt || (isZh ? '刷新' : 'Refresh')}</span>
              </button>
            </div>
            {gmbLive.cards.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {gmbLive.cards.map((c, idx) => {
                  const area = classifyDestinationArea(c.dest);
                  const fallbackMeta = (poi.routes || []).find((r) => r.rno === c.route && (!c.rid || r.rid === c.rid));
                  const handleOpenGmbRoute = () =>
                    inspectRouteFromStop({
                      op: 'gmb',
                      route: c.route,
                      rid: c.rid || fallbackMeta?.rid,
                      seq: c.seq || fallbackMeta?.seq,
                      reg: c.reg || fallbackMeta?.reg,
                      preferredDest: c.dest,
                    });
                  return (
                  <div
                    key={`${c.route}-${c.dest}-${idx}`}
                    role="button"
                    tabIndex={0}
                    className="clickable-route-card"
                    onClick={handleOpenGmbRoute}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenGmbRoute();
                      }
                    }}
                    title={isZh ? '點擊查看小巴路線全部車站與地圖走線' : 'View full minibus route & stops'}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 8,
                      background: '#ecfdf5',
                      border: '1px solid #a7f3d0',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span style={{ background: '#059669', color: '#fff', padding: '1px 7px', borderRadius: 5, fontWeight: 800, fontSize: 12, flexShrink: 0 }}>
                          {c.route}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: 12, color: '#065f46', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          → {c.dest}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        {c.dest && (
                          <span style={{ fontSize: 9.5, fontWeight: 700, color: area.color, background: '#fff', border: `1px solid ${area.color}44`, padding: '1px 5px', borderRadius: 999 }}>
                            {isZh ? area.zh : area.en}
                          </span>
                        )}
                        {c.reg && (
                          <span style={{ fontSize: 9.5, fontWeight: 700, color: '#047857', background: '#fff', padding: '1px 6px', borderRadius: 999 }}>
                            {c.reg}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {c.arrivals.map((a, aIdx) => (
                          <div
                            key={aIdx}
                            className="num"
                            style={{
                              padding: '3px 7px',
                              borderRadius: 6,
                              background: aIdx === 0 ? '#059669' : '#fff',
                              color: aIdx === 0 ? '#fff' : '#064e3b',
                              border: '1px solid #6ee7b7',
                              fontSize: 11,
                              fontWeight: 700,
                            }}
                          >
                            {a.mins === 0 ? (isZh ? '即將到站' : 'Arriving') : `${a.mins} ${isZh ? '分' : 'm'}`}
                            {a.clock && <span style={{ opacity: 0.85, fontSize: 9.5, marginLeft: 4 }}>({a.clock})</span>}
                          </div>
                        ))}
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#047857', flexShrink: 0 }}>
                        {isZh ? '路線詳情 ›' : 'Stops ›'}
                      </span>
                    </div>
                    {c.arrivals[0]?.rmk && (
                      <div style={{ fontSize: 10, color: '#047857', marginTop: 4 }}>{c.arrivals[0].rmk}</div>
                    )}
                  </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '8px 0' }}>
                {gmbLive.loading ? (isZh ? '正在載入小巴實時到站…' : 'Loading GMB ETAs…') : (isZh ? '暫未有實時小巴班次資料，以下為途經路線：' : 'No live GMB arrivals available right now. Routes serving stop:')}
              </div>
            )}
            {poi.routes?.length > 0 && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                {poi.routes.map((r, i) => (
                  <button
                    key={`${r.rid}-${r.seq}-${i}`}
                    type="button"
                    className="clickable-route-card"
                    onClick={() =>
                      inspectRouteFromStop({
                        op: 'gmb',
                        route: r.rno,
                        rid: r.rid,
                        seq: r.seq,
                        reg: r.reg,
                        preferredDest: isZh ? r.destZh : r.destEn,
                      })
                    }
                    title={isZh ? `點擊查看小巴 ${r.rno} 號線車站列表` : `View GMB ${r.rno} route stops`}
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 6,
                      background: '#f0fdf4',
                      color: '#15803d',
                      border: '1px solid #bbf7d0',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <span>{r.rno} → {isZh ? r.destZh : r.destEn}</span>
                    <span style={{ opacity: 0.75 }}>›</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 10. PETROL / LPG STATION & CONSUMER COUNCIL FUEL PRICES */}
        {key === 'petrol_stations' && (
          <div className="stat-card" style={{ borderColor: '#fdba74', background: '#fff7ed' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#9a3412' }}>
                ⛽ {isZh ? (poi.brandZh || poi.brand || '油站資料 & 消委會牌價') : `${poi.brand || 'Petrol Station'} · Fuel Prices`}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {poi.lpg && (
                  <span style={{ fontSize: 9.5, fontWeight: 700, background: '#dbeafe', color: '#1d4ed8', padding: '1px 6px', borderRadius: 999 }}>LPG 加氣</span>
                )}
                {poi.is24 && (
                  <span style={{ fontSize: 9.5, fontWeight: 700, background: '#dcfce7', color: '#15803d', padding: '1px 6px', borderRadius: 999 }}>24H</span>
                )}
                {poi.hasEv && (
                  <span style={{ fontSize: 9.5, fontWeight: 700, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 999 }}>⚡ EV</span>
                )}
              </div>
            </div>

            {fuelPrices?.byBrand ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(() => {
                  const brandKey = Object.keys(fuelPrices.byBrand).find(
                    (k) => poi.brand && (k.toLowerCase() === String(poi.brand).toLowerCase() || String(poi.brand).toLowerCase().includes(k.toLowerCase()))
                  );
                  const brandInfo = brandKey ? fuelPrices.byBrand[brandKey] : null;
                  return (
                    <>
                      {brandInfo && (
                        <div style={{ background: '#fff', border: '1.5px solid #fb923c', borderRadius: 8, padding: '7px 9px' }}>
                          <div style={{ fontSize: 11, fontWeight: 800, color: '#c2410c', marginBottom: 5 }}>
                            {isZh ? `${brandInfo.vendorZh} (${brandInfo.vendorEn}) 今日官方牌價` : `${brandInfo.vendorEn} Today's Official Pump Price`}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                            {Object.entries(brandInfo.fuels || {}).map(([fKey, fObj]) => (
                              <div key={fKey} style={{ background: '#fff7ed', borderRadius: 6, padding: '5px 6px', textAlign: 'center' }}>
                                <div style={{ fontSize: 9.5, color: '#7c2d12', fontWeight: 600 }}>{isZh ? fObj.zh : fKey}</div>
                                <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#ea580c', marginTop: 2 }}>
                                  ${Number(fObj.price).toFixed(2)}
                                </div>
                                <div style={{ fontSize: 8.5, color: 'var(--text-muted)' }}>/ L</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div style={{ background: '#fff', borderRadius: 8, border: '1px solid #fed7aa', padding: '6px 8px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#9a3412', marginBottom: 4 }}>
                          {isZh ? '消委會全港五大油公司參考價目表 (HK$/L)' : 'Consumer Council Benchmark (HK$/L)'}
                        </div>
                        {Object.entries(fuelPrices.byBrand).map(([bName, bVal]) => (
                          <div key={bName} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10.5, padding: '3px 0', borderBottom: '1px dashed #ffedd5' }}>
                            <strong style={{ color: brandKey === bName ? '#ea580c' : 'var(--text-primary)' }}>
                              {isZh ? `${bVal.vendorZh}` : bVal.vendorEn}
                            </strong>
                            <span className="num" style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                              {isZh ? '無鉛' : 'Std'} ${bVal.fuels?.['Standard Petrol']?.price ?? '—'} · {isZh ? '柴油' : 'Dsl'} ${bVal.fuels?.['Diesel']?.price ?? '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div style={{ fontSize: 11.5, color: '#9a3412' }}>
                {isZh ? '請查看左側「意外/停水電 & 油價」面板取得最新消委會油價。' : 'Check City Alerts drawer for Consumer Council benchmark prices.'}
              </div>
            )}
          </div>
        )}

        {/* 11. EV CHARGING STATION SPECIFICATIONS & TARIFF */}
        {key === 'ev_chargers' && (
          <div className="stat-card" style={{ borderColor: '#6ee7b7', background: '#ecfdf5' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#065f46' }}>
                ⚡ {isZh ? '電動車充電站規格及收費參考' : 'EV Charging Specs & Tariff'}
              </span>
              {poi.is24 && (
                <span style={{ fontSize: 9.5, fontWeight: 700, background: '#059669', color: '#fff', padding: '1px 6px', borderRadius: 999 }}>24H</span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
              <div style={{ background: '#fff', borderRadius: 7, padding: '6px 8px', border: '1px solid #a7f3d0' }}>
                <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{isZh ? '營運商 / 網絡' : 'Operator'}</div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#065f46' }}>{poi.operator || poi.network || 'EV Network'}</div>
              </div>
              <div style={{ background: '#fff', borderRadius: 7, padding: '6px 8px', border: '1px solid #a7f3d0' }}>
                <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{isZh ? '輸出功率' : 'Power / Speed'}</div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#047857' }}>{poi.speed || 'AC / DC'}</div>
              </div>
            </div>
            <div style={{ background: '#fff', borderRadius: 7, padding: '6px 8px', border: '1px solid #a7f3d0', fontSize: 11 }}>
              <div><strong>{isZh ? '插頭制式：' : 'Connectors: '}</strong>{poi.connectors || 'CCS2 / Type 2'}</div>
              <div style={{ marginTop: 3 }}>
                <strong>{isZh ? '收費價目：' : 'Tariff: '}</strong>
                <span style={{ color: '#047857', fontWeight: 700 }}>
                  {(isZh ? poi.tariffZh : poi.tariffEn) || poi.fee || (isZh ? '按營運商 App 實時電費計算' : 'See operator app for tariff')}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 12. TRAFFIC INCIDENTS / SPECIAL TRAFFIC NEWS */}
        {key === 'traffic_incidents' && (() => {
          const isCleared = poi.kind === 'cleared';
          return (
            <div
              className="stat-card"
              style={{
                borderColor: isCleared ? '#86efac' : '#fca5a5',
                background: isCleared ? '#f0fdf4' : '#fef2f2',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 800, color: isCleared ? '#15803d' : '#991b1b' }}>
                  {isCleared
                    ? (isZh ? '✅ 道路已解封 / 恢復通車' : '✅ Lane Re-opened / Cleared')
                    : `🚨 ${
                        poi.kind === 'accident'
                          ? isZh ? '交通意外警報' : 'Traffic Accident'
                          : poi.kind === 'water_burst'
                          ? isZh ? '爆水管影響交通' : 'Water Main Burst'
                          : poi.kind === 'closure'
                          ? isZh ? '封路 / 改道通知' : 'Road Closure'
                          : isZh ? '特別交通消息' : 'Special Traffic News'
                      }`}
                </span>
                {poi.refDate && (
                  <span className="num" style={{ fontSize: 10, color: isCleared ? '#166534' : '#7f1d1d' }}>
                    {poi.refDate}
                  </span>
                )}
              </div>
              {poi.matchedLocation && (
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                  📍 {isZh ? `位置：${poi.matchedLocation}` : `Location: ${poi.matchedLocation}`}
                </div>
              )}
              <div style={{ fontSize: 12, lineHeight: 1.55, color: isCleared ? '#14532d' : '#7f1d1d', whiteSpace: 'pre-wrap' }}>
                {poi.desc || primaryTitle}
              </div>
            </div>
          );
        })()}

        {/* 13. TD ROADWORKS LOCATION */}
        {key === 'roadworks' && (
          <div className="stat-card" style={{ borderColor: '#fcd34d', background: '#fffbeb' }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#92400e', marginBottom: 6 }}>
              🚧 {isZh ? '運輸署道路工程詳情' : 'TD Roadworks Details'}
            </div>
            <div style={{ fontSize: 11.5, color: '#78350f', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div><strong>{isZh ? '路段：' : 'Location: '}</strong>{isZh ? (poi.locDetailZh || poi.roadZh) : (poi.locDetailEn || poi.roadEn)}</div>
              <div><strong>{isZh ? '工程類別：' : 'Works Type: '}</strong>{isZh ? poi.worksTypeZh : poi.worksTypeEn}</div>
              {(poi.start || poi.end) && (
                <div className="num"><strong>{isZh ? '施工期：' : 'Duration: '}</strong>{poi.start} → {poi.end || '—'}</div>
              )}
              {poi.statusZh && <div><strong>{isZh ? '狀態：' : 'Status: '}</strong>{poi.statusZh}</div>}
            </div>
          </div>
        )}

        {/* 14. WSD WATER SUSPENSION NOTICE */}
        {key === 'water_suspensions' && (
          <div className="stat-card" style={{ borderColor: '#7dd3fc', background: '#f0f9ff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0369a1' }}>
                🚰 {isZh ? `${poi.waterTypeZh || '食水/鹹水'} · ${poi.natureZh || '停水通知'}` : `${poi.waterTypeEn || 'Water'} · ${poi.natureEn || 'Suspension'}`}
              </span>
              <span style={{ fontSize: 9.5, fontWeight: 700, background: poi.natureEn === 'Emergency' ? '#dc2626' : '#0284c7', color: '#fff', padding: '1px 6px', borderRadius: 999 }}>
                {isZh ? poi.statusZh : poi.statusEn}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: '#0c4a6e', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div><strong>{isZh ? '受影響地址：' : 'Affected Area: '}</strong>{isZh ? poi.addrZh : poi.addrEn}</div>
              <div><strong>{isZh ? '原因：' : 'Cause: '}</strong>{isZh ? poi.causeZh : poi.causeEn}</div>
              <div className="num"><strong>{isZh ? '時間：' : 'Window: '}</strong>{poi.startTime || '—'} → {poi.resumeTime || (isZh ? '待更新' : 'TBA')}</div>
              <div style={{ fontSize: 10.5, marginTop: 2 }}>
                ☎️ {isZh ? '水務署 24 小時熱線：' : 'WSD 24h Hotline: '}<a href="tel:28245000" style={{ fontWeight: 700, color: '#0284c7' }}>2824 5000</a>
              </div>
            </div>
          </div>
        )}

        {/* 15. POWER OUTAGE ALERT */}
        {key === 'power_outages' && (
          <div className="stat-card" style={{ borderColor: '#fde047', background: '#fefce8' }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#854d0e', marginBottom: 6 }}>
              ⚡ {isZh ? '電力供應異常 / 停電通知' : 'Power Outage Notice'}
            </div>
            <div style={{ fontSize: 11.5, color: '#713f12', marginBottom: 6 }}>{poi.desc || primaryTitle}</div>
            <div style={{ fontSize: 10.5, color: '#854d0e' }}>
              ☎️ {isZh ? '中電 (九龍/新界) ' : 'CLP '}<a href="tel:27288333" style={{ fontWeight: 700 }}>2728 8333</a> · {isZh ? '港燈 (港島) ' : 'HKE '}<a href="tel:25554999" style={{ fontWeight: 700 }}>2555 4999</a>
            </div>
          </div>
        )}

        {/* 16. HKO LIVE WEATHER CAM */}
        {key === 'weather_cams' && poi.url && (
          <div>
            <div className="section-title">
              <span>📷 {isZh ? '天文台實時天氣鏡頭' : 'HKO Live Weather Cam'}</span>
              <button className="btn btn-sm" onClick={() => setCctvTick((t) => t + 1)} style={{ padding: '1px 6px', fontSize: 10 }}>
                <RefreshCw size={10} />
                <span>{isZh ? '更新畫面' : 'Reload'}</span>
              </button>
            </div>
            <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#0f172a' }}>
              <img
                src={`${poi.url}?t=${cctvTick}`}
                alt={primaryTitle}
                style={{ width: '100%', display: 'block', minHeight: 160, objectFit: 'cover' }}
              />
            </div>
          </div>
        )}

        {/* === STRUCTURED METADATA DETAILS === */}
        {detailRows.length > 0 && (
          <div>
            <div className="section-title">
              <span>{isZh ? '詳細資料' : 'Details'}</span>
            </div>
            <div
              style={{
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                overflow: 'hidden',
              }}
            >
              {detailRows.map((row, idx) => (
                <div
                  key={`${row.label}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '7px 10px',
                    fontSize: 11.5,
                    borderBottom: idx < detailRows.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>{row.label}</span>
                  <span style={{ fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Direct Phone & Website Buttons */}
        {(phoneRaw || webUrl) && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {phoneRaw && (
              <a
                href={`tel:${phoneRaw}`}
                className="btn btn-sm"
                style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}
              >
                <Phone size={12} />
                <span>{poi.phone || poi.tel}</span>
              </a>
            )}
            {webUrl && (
              <a
                href={webUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
                style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}
              >
                <ExternalLink size={12} />
                <span>{isZh ? '官方網站' : 'Official Website'}</span>
              </a>
            )}
          </div>
        )}

        {/* Nearby Connecting Transit & Amenities Hub for Bus / GMB / LRT / Tram / Ferry Stops */}
        {isTransitStop && hasCoords && (
          <StationNearbyHub
            lang={lang}
            lat={lat}
            lng={lng}
            currentType={key}
            currentId={poi?.id || poi?.code || poi?.name_zh || ''}
            busStops={busStops}
            gmbStops={gmbStops}
            fitnessData={fitnessData}
            supportData={supportData}
            carparks={carparks}
            onSelectMtrStation={onSelectMtrStation}
            onFocusPoi={onFocusPoi}
            onEnableNearbyOverlays={onEnableNearbyOverlays}
          />
        )}

        {/* Nearest MTR Connection around this Point */}
        {!isTransitStop && geoContext?.nearestMtr && (
          <div>
            <div className="section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <TrainFront size={13} color="#0075c2" />
                {isZh ? '此地點最近港鐵站' : 'Nearest MTR Station'}
              </span>
            </div>
            <button
              className="child-row"
              onClick={() => onSelectMtrStation(geoContext.nearestMtr.code)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="region-swatch"
                  style={{ width: 10, height: 10, background: geoContext.nearestMtr.lines[0]?.color || '#0b5cab' }}
                />
                <div>
                  <div className="child-name">
                    {isZh ? `${geoContext.nearestMtr.name_zh}站` : `${geoContext.nearestMtr.name_en} Stn`}
                  </div>
                  <div className="child-sub">
                    {geoContext.nearestMtr.lines.map((l) => (isZh ? l.name_zh : l.code)).join(' · ')}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ fontWeight: 700, fontSize: 12, color: 'var(--accent-primary)' }}>
                  {formatDist(geoContext.nearestMtr.distKm)}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {isZh ? '睇實時班次 ›' : 'Live ETA ›'}
                </div>
              </div>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
