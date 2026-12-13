import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Layers,
  Map as MapIcon,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  X,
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
import {
  CIVIC_DOMAINS,
  LAYER_META_BY_KEY,
  QUICK_SCENARIOS,
  getDomainLayerKeys,
} from '../data/domainsCatalog';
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
import { ALL_LIGHT_RAIL_LINES } from '../data/lightRailMeta';
import { ALL_MTR_LINES, MTR_STATION_LIST } from '../data/mtrData';
import { HK_TUNNELS_BRIDGES } from '../data/tunnelsBridgesData';
import { searchHkGovAddress } from '../services/cityLiveApi';
import { formatHaWait } from '../services/realtimeApi';
import { getClinicLiveStatus, getHktNow } from '../utils/clinicHours';
import { METRICS, METRIC_GROUPS, haversineKm } from '../utils/metrics';

const TRUNK_ROUTE_META = [
  { num: 1, col: '#e11d48', zh: '香港仔 ↔ 沙田（紅隧/獅隧）', en: 'Aberdeen – Sha Tin' },
  { num: 2, col: '#2563eb', zh: '鰂魚涌 ↔ 馬料水（東隧/大老山）', en: 'Quarry Bay – Ma Liu Shui' },
  { num: 3, col: '#16a34a', zh: '西營盤 ↔ 元朗（西隧/大欖）', en: 'Sai Ying Pun – Yuen Long' },
  { num: 4, col: '#ea580c', zh: '柴灣 ↔ 堅尼地城（中環灣仔繞道）', en: 'Chai Wan – Kennedy Town' },
  { num: 5, col: '#7c3aed', zh: '牛頭角 ↔ 荃灣（啟德隧道/西九）', en: 'Ngau Tau Kok – Tsuen Wan' },
  { num: 6, col: '#0891b2', zh: '西九龍 ↔ 將軍澳（中九龍/將藍隧）', en: 'West Kln – TKO' },
  { num: 7, col: '#ca8a04', zh: '將軍澳 ↔ 葵涌（龍翔道/呈祥道）', en: 'TKO – Kwai Chung' },
  { num: 8, col: '#db2777', zh: '大嶼山機場 ↔ 沙田（青馬/尖山）', en: 'Airport – Sha Tin' },
  { num: 9, col: '#4f46e5', zh: '新界環迴公路（荃灣/屯門/上水/沙田）', en: 'NT Circular' },
  { num: 10, col: '#0d9488', zh: '深圳灣口岸 ↔ 屯門藍地（港深西部）', en: 'Shenzhen Bay – Lam Tei' },
];

const CITY_PLACE_FILTER_CFG = {
  gov_orgs: { field: 'govOrgsCat', cats: GOV_ORG_CATS, titleZh: '政府部門／公營機構分類', titleEn: 'Gov / Public Body' },
  buildings: { field: 'buildingsCat', cats: BUILDING_CATS, titleZh: '樓宇類型細分', titleEn: 'Building Type', hasOc: true },
  commercial_buildings: { field: 'commercialCat', cats: COMMERCIAL_CATS, titleZh: '商業大廈分類', titleEn: 'Commercial Type' },
  malls: { field: 'mallsCat', cats: MALL_CATS, titleZh: '商場分類', titleEn: 'Mall Category' },
  restaurants: { field: 'restaurantsCat', cats: RESTAURANT_CATS, titleZh: '食肆分類 (食環署)', titleEn: 'Dining Category' },
  religious: { field: 'religiousCat', cats: RELIGIOUS_CATS, titleZh: '宗教場所分類', titleEn: 'Religious Category' },
  welfare: { field: 'welfareCat', cats: WELFARE_CATS, titleZh: '社福設施分類', titleEn: 'Social Welfare' },
  sports_facilities: { field: 'sportsFacCat', cats: SPORTS_FACILITY_CATS, titleZh: '運動設施及泳池分類', titleEn: 'Sports & Pools' },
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
  onLaunchTool,
  onOpenChangelog,
  sopcData,
  protectedAreasGeo,
  protectedCatFilter,
  setProtectedCatFilter,
  peaksAttractionsData,
  futureInfraData,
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
  activeDomain,
  onChangeDomain,
  onFocusPoi,
  sidebarOpen,
  desktopCollapsed,
  onCloseSidebar,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [alsResults, setAlsResults] = useState([]);
  const [alsLoading, setAlsLoading] = useState(false);
  const [localDomain, setLocalDomain] = useState('transit');
  const [mtrLinesOpen, setMtrLinesOpen] = useState(false);
  const [lrtLinesOpen, setLrtLinesOpen] = useState(false);
  const [futureOpenCat, setFutureOpenCat] = useState({});
  const [medicalSubTab, setMedicalSubTab] = useState('clinics');
  const [medicalQuery, setMedicalQuery] = useState('');
  const [openSec, setOpenSec] = useState({ geo: false, basemap: false });

  const currentDomainId = activeDomain || localDomain;
  const setCurrentDomain = (id) => {
    setLocalDomain(id);
    onChangeDomain?.(id);
  };
  const currentDomain = useMemo(
    () => CIVIC_DOMAINS.find((d) => d.id === currentDomainId) || CIVIC_DOMAINS[0],
    [currentDomainId]
  );

  const toggleSec = (k) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));

  // Debounced HK Government ALS live search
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

    // 2. Regions / 18 Districts / 54 Sub-Districts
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
            tagZh: `盛事 ${ev.startDate}`,
            tagEn: `Event ${ev.startDate}`,
            subInfo: isZh ? `${ev.venueZh} · ${ev.timeZh}` : `${ev.venueEn} · ${ev.timeEn}`,
          });
          evCnt++;
        }
      }
    }

    scanPois(peaksAttractionsData?.peaks, 'hk_peaks', '山峰', 'Peak', 4);
    scanPois(peaksAttractionsData?.attractions, 'hk_attractions', '景點', 'Sight', 4);
    scanPois(bbqSitesData?.items, 'bbq_sites', '燒烤場', 'BBQ', 4);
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
            tagZh: pm.shortZh,
            tagEn: pm.shortEn,
            subInfo: p.areaHa ? `${Number(p.areaHa).toLocaleString()} 公頃` : p.year || '',
          });
          paCnt++;
        }
      }
    }
    scanPois(HK_TUNNELS_BRIDGES, 'tunnels_bridges', '隧道/幹線', 'Highway', 4);
    scanPois(cityPlacesData?.sports_facilities, 'sports_facilities', '運動設施', 'Sports', 4);
    scanPois(greenRecyclingData?.green_items, 'green_stations', '綠在區區', 'GREEN@', 4);
    scanPois(cityPlacesData?.gov_orgs, 'gov_orgs', '政府機構', 'Gov', 4);
    scanPois(cityPlacesData?.malls, 'malls', '商場', 'Mall', 4);
    scanPois(cityPlacesData?.commercial_buildings, 'commercial_buildings', '商廈', 'Office', 4);
    scanPois(cityPlacesData?.buildings, 'buildings', '樓宇', 'Bldg', 4);
    scanPois(cityPlacesData?.restaurants, 'restaurants', '食肆', 'Dining', 4);
    scanPois(cityPlacesData?.religious, 'religious', '宗教', 'Faith', 3);
    scanPois(cityPlacesData?.welfare, 'welfare', '社福', 'Welfare', 3);
    scanPois(liveData?.hospitals, 'hospitals', '公院急症', 'A&E', 2);
    scanPois(sopcData?.clinics, 'sopc_clinics', '專科門診', 'SOPC', 3);
    scanPois(privateHospitalsData, 'private_hospitals', '私家醫院', 'Private', 2);
    scanPois(supportData?.clinics, 'clinics', '診所', 'Clinic', 2);
    scanPois(schoolsData, 'schools', '學校', 'School', 3);
    scanPois(fitnessData?.sports_grounds, 'sports_grounds', '運動場', 'Track', 2);
    scanPois(fitnessData?.fitness_247, 'fitness_247', '24/7健身', 'Gym', 2);
    scanPois(lightRailData?.stations, 'light_rail', '輕鐵', 'LRT', 2);
    scanPois(busStops, 'bus_stops', '巴士站', 'Bus', 3);
    scanPois(gmbStops, 'gmb_stops', '小巴站', 'GMB', 2);
    scanPois(borderData?.controlPoints, 'border_ports', '口岸', 'Border', 2);
    scanPois(airportData?.facilities, 'airport', '機場', 'HKIA', 2);
    scanPois(energyStations?.petrol_stations, 'petrol_stations', '油站', 'Fuel', 2);
    scanPois(energyStations?.ev_chargers, 'ev_chargers', 'EV充電', 'EV', 2);
    if (futureInfraData?.items?.length && q.length >= 2) {
      const fMeta = {
        rail_construction: ['興建中鐵路', 'Rail U/C'],
        rail_planned: ['規劃中鐵路', 'Rail Planned'],
        road_construction: ['興建中道路', 'Road U/C'],
        road_planned: ['規劃中道路', 'Road Planned'],
      };
      const normQ = q.replace(/綫/g, '線');
      let fCount = 0;
      for (const fi of futureInfraData.items) {
        if (fCount >= 6) break;
        const stTxt = (fi.stations || []).map((st) => `${st.zh} ${st.en}`).join(' ');
        const aliasTxt = (fi.aliases || []).join(' ');
        const hay = `${fi.zh} ${fi.en} ${aliasTxt} ${fi.subTypeZh || ''} ${fi.descZh || ''} ${stTxt}`
          .toLowerCase()
          .replace(/綫/g, '線');
        if (hay.includes(normQ)) {
          const [tZh, tEn] = fMeta[fi.category] || ['未來基建', 'Future'];
          results.push({
            ...fi,
            name_zh: fi.zh,
            name_en: fi.en,
            lat: fi.mid?.[0],
            lng: fi.mid?.[1],
            level: 'poi',
            overlayKey: fi.category,
            tagZh: tZh,
            tagEn: tEn,
            subInfo: fi.targetYear ? (isZh ? `目標 ${fi.targetYear}` : `Target ${fi.targetYear}`) : '',
          });
          fCount++;
        }
      }
    }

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
          tagZh: '政府地址',
          tagEn: 'HK Gov ALS',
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
    futureInfraData,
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
    if (!schoolsData?.length || currentDomainId !== 'heritage_edu') return [];
    const q = (schoolFilters?.query || '').trim().toLowerCase();
    return schoolsData.filter((s) => {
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
  }, [schoolsData, schoolFilters, currentDomainId]);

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

  const activeLayerKeys = useMemo(
    () => Object.keys(overlays || {}).filter((k) => overlays[k] && LAYER_META_BY_KEY[k]),
    [overlays]
  );
  const activeLayerCount = Object.values(overlays || {}).filter(Boolean).length;

  const handleResetOverlays = () => {
    setOverlays((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, false])));
  };

  const levelLabels = {
    mtr: isZh ? '港鐵站' : 'MTR',
    region: isZh ? '區域' : 'Region',
    district: isZh ? '18區' : 'District',
    subdistrict: isZh ? '分區' : 'Sub-Dist',
  };

  return (
    <aside
      className={`sidebar ${sidebarOpen ? 'open' : ''} ${desktopCollapsed ? 'desktop-collapsed' : ''}`}
      aria-label={isZh ? '地圖圖層工作台' : 'Map Layer Studio'}
    >
      {/* Mobile / Tablet Drawer Header */}
      <div className="sidebar-mobile-header">
        <div className="sidebar-mobile-title">
          <Layers size={15} color="#0c5496" />
          <span>{isZh ? '地圖圖層工作台' : 'Map Layer Studio'}</span>
          {activeLayerCount > 0 && (
            <span className="studio-count-pill num">{activeLayerCount}</span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onCloseSidebar}
          aria-label={isZh ? '關閉側欄' : 'Close sidebar'}
          style={{ padding: '4px 6px' }}
        >
          <X size={15} />
        </button>
      </div>

      {/* 1. Sticky Universal HK Search */}
      <div className="sidebar-section studio-search-sec">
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
                ? '搜尋全港地址、大廈、商場、食肆、車站、學校…'
                : 'Search any HK address, building, mall, station…'
            }
          />
          {query && (
            <button
              type="button"
              className="civic-clear-input"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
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
                      ? item.subInfo || (isZh ? item.name_en : item.name_zh)
                      : isZh
                      ? item.name_en
                      : item.name_zh}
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
                {isZh ? '正在同步政府地址資料庫 (ALS)…' : 'Searching HK Gov ALS…'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Active Layers Chip Strip (Only shown when >= 1 layer is ON) */}
      {activeLayerKeys.length > 0 && (
        <div className="sidebar-section studio-active-sec">
          <div className="studio-active-head">
            <span className="studio-active-title">
              {isZh ? `已開啟圖層 (${activeLayerKeys.length})` : `Active Layers (${activeLayerKeys.length})`}
            </span>
            <button
              type="button"
              className="studio-clear-btn"
              onClick={handleResetOverlays}
            >
              <RotateCcw size={11} />
              <span>{isZh ? '清空' : 'Clear'}</span>
            </button>
          </div>
          <div className="studio-active-chips">
            {activeLayerKeys.map((k) => {
              const meta = LAYER_META_BY_KEY[k];
              return (
                <button
                  key={k}
                  type="button"
                  className="studio-active-chip"
                  onClick={() => toggleOverlay(k)}
                  title={isZh ? '點擊關閉此圖層' : 'Click to turn off'}
                >
                  <span className="studio-dot" style={{ background: meta.dot }} />
                  <span>{isZh ? meta.zh : meta.en}</span>
                  <X size={11} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Quick One-Tap Scenario Presets */}
      {onSelectScenarioMode && (
        <div className="sidebar-section studio-scenario-sec">
          <div className="studio-scenario-row">
            {QUICK_SCENARIOS.map((sc) => {
              const isAct = activeScenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  className={`scenario-chip ${isAct ? 'active' : ''}`}
                  style={isAct ? { background: sc.color, borderColor: sc.color } : undefined}
                  onClick={() => {
                    onSelectScenarioMode(sc.id);
                    if (!isAct) onCloseSidebar();
                  }}
                >
                  <span>{isZh ? sc.zh : sc.en}</span>
                  {isAct && <X size={10} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Unified 8-Domain Grid Selector (4x2) */}
      <div className="sidebar-section studio-domains-sec">
        <div className="studio-domain-grid">
          {CIVIC_DOMAINS.map((d) => {
            const Icon = d.icon;
            const keys = getDomainLayerKeys(d);
            const onCount = keys.filter((k) => overlays?.[k]).length;
            const isAct = currentDomain.id === d.id;
            return (
              <button
                key={d.id}
                type="button"
                className={`studio-domain-btn ${isAct ? 'active' : ''}`}
                style={
                  isAct
                    ? { borderColor: d.color, background: d.bgTint, color: d.color }
                    : undefined
                }
                onClick={() => setCurrentDomain(d.id)}
              >
                <Icon size={15} color={isAct ? d.color : '#475569'} />
                <span>{isZh ? d.shortZh : d.shortEn}</span>
                {onCount > 0 && (
                  <span className="studio-domain-badge num" style={{ background: d.color }}>
                    {onCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Domain Header & Interactive Tool Launchers */}
        <div className="studio-domain-panel">
          <div className="studio-domain-banner" style={{ borderLeftColor: currentDomain.color }}>
            <div className="studio-domain-banner-title">
              {isZh ? currentDomain.zh : currentDomain.en}
            </div>
            <div className="studio-domain-banner-sub">
              {isZh ? currentDomain.descZh : currentDomain.descEn}
            </div>
          </div>

          {/* Domain Quick Interactive Tools */}
          {currentDomain.tools?.length > 0 && (
            <div className="studio-tools-grid">
              {currentDomain.tools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  className="studio-tool-btn"
                  onClick={() => {
                    onLaunchTool?.(tool.id);
                    onCloseSidebar();
                  }}
                >
                  <div className="studio-tool-txt">
                    <span className="studio-tool-name">{isZh ? tool.zh : tool.en}</span>
                    <span className="studio-tool-sub">{isZh ? tool.subZh : tool.subEn}</span>
                  </div>
                  <ArrowUpRight size={13} color={currentDomain.color} style={{ flexShrink: 0 }} />
                </button>
              ))}
            </div>
          )}

          {/* Grouped Modern Toggle Switches */}
          <div className="studio-groups-stack">
            {currentDomain.groups.map((grp) => (
              <div key={grp.id} className="studio-layer-group">
                <div className="studio-group-heading">{isZh ? grp.zh : grp.en}</div>
                <div className="studio-switch-list">
                  {grp.layers.map((item) => {
                    const checked =
                      item.key === 'subdistricts'
                        ? overlays.subdistricts || geoLevel === 'subdistrict'
                        : !!overlays[item.key];
                    const disabled = item.key === 'subdistricts' && geoLevel === 'subdistrict';
                    return (
                      <div key={item.key} className="studio-layer-item">
                        <label className={`studio-switch-row ${checked ? 'is-on' : ''}`}>
                          <span className="studio-switch-left">
                            {item.dashed ? (
                              <span
                                style={{
                                  width: 16,
                                  height: 0,
                                  borderTop: `2.5px dashed ${item.dot}`,
                                  flexShrink: 0,
                                  display: 'inline-block',
                                }}
                              />
                            ) : (
                              <span className="studio-dot" style={{ background: item.dot }} />
                            )}
                            <span className="studio-switch-name">{isZh ? item.zh : item.en}</span>
                            {item.count && <span className="studio-layer-count num">{item.count}</span>}
                            {item.live && <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>}
                          </span>
                          <span className={`hk-switch ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabled}
                              onChange={() => toggleOverlay(item.key)}
                            />
                            <span className="hk-switch-thumb" />
                          </span>
                        </label>

                        {/* === Inline Contextual Sub-Filters (Preserved 100%) === */}

                        {/* MTR 10-Line Picker */}
                        {item.key === 'mtr' && overlays.mtr && (() => {
                          const totalLines = ALL_MTR_LINES.length;
                          const selCount = selectedMtrLines?.length || totalLines;
                          const isAll = selCount === totalLines;
                          const singleLine = selCount === 1 ? ALL_MTR_LINES.find((x) => x.code === selectedMtrLines[0]) : null;
                          const summaryText = isAll
                            ? (isZh ? `全部 ${totalLines} 線` : `All ${totalLines}`)
                            : singleLine
                            ? (isZh ? singleLine.name_zh : singleLine.code)
                            : (isZh ? `已選 ${selCount}/${totalLines} 線` : `${selCount}/${totalLines}`);
                          return (
                            <div className="studio-subpanel">
                              <button
                                type="button"
                                className="studio-subpanel-toggle"
                                onClick={() => setMtrLinesOpen((v) => !v)}
                                aria-expanded={mtrLinesOpen}
                              >
                                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                  <span>{isZh ? '港鐵路線篩選' : 'MTR Lines'}</span>
                                  <span
                                    className="studio-subbadge"
                                    style={{
                                      background: singleLine ? `${singleLine.color}1f` : '#e2e8f0',
                                      color: singleLine ? singleLine.color : '#334155',
                                    }}
                                  >
                                    {summaryText}
                                  </span>
                                </span>
                                {mtrLinesOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                              {mtrLinesOpen && (
                                <div className="studio-subpanel-body">
                                  <div className="studio-subpanel-bar">
                                    <span>{isZh ? '點擊單選或複選路線' : 'Solo or multi-select'}</span>
                                    <button type="button" className={`chip-pill ${isAll ? 'active' : ''}`} style={{ padding: '1px 7px', fontSize: 10 }} onClick={() => onSelectAllMtrLines?.()}>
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
                                            fontWeight: isSelected ? 700 : 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                          }}
                                        >
                                          <span style={{ width: 7, height: 7, borderRadius: 999, background: line.color, flexShrink: 0 }} />
                                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {isZh ? line.name_zh : line.code}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Light Rail 11-Line Picker + Direction */}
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
                            <div className="studio-subpanel" style={{ borderColor: '#fde68a', background: '#fffbeb' }}>
                              <button
                                type="button"
                                className="studio-subpanel-toggle"
                                onClick={() => setLrtLinesOpen((v) => !v)}
                              >
                                <span style={{ color: '#92400e' }}>
                                  {isZh
                                    ? allSelected
                                      ? '輕鐵 11 線分色篩選'
                                      : singleLine
                                      ? `已選：${singleLine.zh}`
                                      : `已選 ${activeList.length}/11 線`
                                    : allSelected
                                    ? 'Light Rail 11-Line Filter'
                                    : singleLine
                                    ? singleLine.en
                                    : `${activeList.length}/11 LRT`}
                                </span>
                                {lrtLinesOpen ? <ChevronUp size={13} color="#b45309" /> : <ChevronDown size={13} color="#b45309" />}
                              </button>
                              {lrtLinesOpen && (
                                <div className="studio-subpanel-body">
                                  <div className="studio-subpanel-bar">
                                    <span>{isZh ? '每線官方專色 · 可複選' : 'Official color per route'}</span>
                                    {!allSelected && (
                                      <button type="button" className="chip-pill" style={{ padding: '1px 7px', fontSize: 10 }} onClick={() => onSelectAllLightRailLines?.()}>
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
                                            fontWeight: isSelected ? 700 : 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                          }}
                                        >
                                          <span style={{ width: 8, height: 8, borderRadius: 999, background: line.color, flexShrink: 0 }} />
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
                                        {isZh ? `選擇 ${singleLine.code} 行車方向` : `${singleLine.code} Direction`}
                                      </div>
                                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                        {[
                                          { key: 'both', zh: '雙向全線', en: 'Both' },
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
                                                fontWeight: act ? 700 : 500,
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
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Future Railways & Roads (4 Categories) Quick Project List */}
                        {['rail_construction', 'rail_planned', 'road_construction', 'road_planned'].includes(item.key) &&
                          overlays[item.key] &&
                          futureInfraData?.items?.length > 0 && (() => {
                            const catItems = futureInfraData.items.filter((x) => x.category === item.key);
                            if (!catItems.length) return null;
                            const isOpen = !!futureOpenCat[item.key];
                            return (
                              <div className="studio-subpanel" style={{ borderColor: '#cbd5e1', background: '#f8fafc' }}>
                                <button
                                  type="button"
                                  className="studio-subpanel-toggle"
                                  onClick={() => setFutureOpenCat((p) => ({ ...p, [item.key]: !p[item.key] }))}
                                >
                                  <span style={{ color: '#475569', fontSize: 11, fontWeight: 700 }}>
                                    {isZh ? `展開項目清單（${catItems.length}項·點擊定位）` : `Projects (${catItems.length} · tap to locate)`}
                                  </span>
                                  {isOpen ? <ChevronUp size={13} color="#64748b" /> : <ChevronDown size={13} color="#64748b" />}
                                </button>
                                {isOpen && (
                                  <div className="studio-subpanel-body" style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    {catItems.map((proj) => (
                                      <button
                                        key={proj.id}
                                        type="button"
                                        onClick={() => {
                                          if (proj.mid) {
                                            onFocusPoi?.(proj.mid[0], proj.mid[1], proj.category, {
                                              ...proj,
                                              name_zh: proj.zh,
                                              name_en: proj.en,
                                              overlayKey: proj.category,
                                            });
                                            onCloseSidebar?.();
                                          }
                                        }}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          gap: 6,
                                          padding: '5px 7px',
                                          borderRadius: 7,
                                          border: '1px solid #e2e8f0',
                                          background: '#ffffff',
                                          color: '#1e293b',
                                          fontSize: 11,
                                          textAlign: 'left',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          {isZh ? proj.zh : proj.en}
                                        </span>
                                        <span style={{ fontSize: 10, color: '#64748b', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                                          {proj.targetYear || (proj.lengthKm ? `${proj.lengthKm}km` : '')}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                        {/* Trunk Routes 1-10 Picker */}
                        {item.key === 'trunk_routes' && overlays.trunk_routes && (
                          <div className="studio-subpanel">
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar">
                                <span>{isZh ? '篩選幹線 (單選/複選)' : 'Filter Trunk Routes'}</span>
                                <button
                                  type="button"
                                  className={`chip-pill ${(selectedTrunkNums?.length || 10) === 10 ? 'active' : ''}`}
                                  style={{ padding: '1px 7px', fontSize: 10 }}
                                  onClick={() => onSelectAllTrunks?.()}
                                >
                                  {isZh ? '全部 1–10' : 'All'}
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
                                        padding: '4px 0',
                                        borderRadius: 6,
                                        border: `1.5px solid ${isSelected ? tr.col : '#cbd5e1'}`,
                                        background: isSelected ? tr.col : '#ffffff',
                                        color: isSelected ? '#ffffff' : '#94a3b8',
                                        fontWeight: 800,
                                        fontSize: 11,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {tr.num}號
                                    </button>
                                  );
                                })}
                              </div>
                              {selectedTrunkNums?.length === 1 && (
                                <div style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 600, marginTop: 5 }}>
                                  {(() => {
                                    const m = TRUNK_ROUTE_META.find((x) => x.num === selectedTrunkNums[0]);
                                    return m ? (isZh ? `${m.num}號幹線：${m.zh}` : `Route ${m.num}: ${m.en}`) : '';
                                  })()}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Events Multi-Select Filter */}
                        {item.key === 'events' && overlays.events && (
                          <div className="studio-subpanel" style={{ borderColor: '#fbcfe8', background: '#fdf2f8' }}>
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar" style={{ color: '#be185d' }}>
                                <span>{isZh ? '活動類別（可多選）' : 'Event Categories'}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                <button type="button" onClick={() => setEventCatFilter?.([])} className={`chip-pill ${isMultiSelected(eventCatFilter, 'all') ? 'active' : ''}`} style={{ padding: '2px 7px', fontSize: 10 }}>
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
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontSize: 10,
                                        fontWeight: active ? 700 : 500,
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
                          </div>
                        )}

                        {/* Protected Areas Multi-Select Filter */}
                        {item.key === 'protected_areas' && overlays.protected_areas && (
                          <div className="studio-subpanel" style={{ borderColor: '#bbf7d0', background: '#f0fdf4' }}>
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar" style={{ color: '#15803d' }}>
                                <span>{isZh ? '保護區分類（可多選）' : 'Protected Area Types'}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                <button type="button" onClick={() => setProtectedCatFilter?.([])} className={`chip-pill ${isMultiSelected(protectedCatFilter, 'all') ? 'active' : ''}`} style={{ padding: '2px 7px', fontSize: 10 }}>
                                  {isZh ? `全部 (${protectedAreasGeo?.features?.length || 228})` : 'All'}
                                </button>
                                {Object.entries(PROTECTED_AREA_CATS).map(([ck, cm]) => {
                                  const active = isMultiSelected(protectedCatFilter, ck);
                                  return (
                                    <button
                                      key={ck}
                                      type="button"
                                      onClick={() => setProtectedCatFilter?.((p) => toggleMultiFilter(p, ck))}
                                      style={{
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontSize: 10,
                                        fontWeight: active ? 700 : 500,
                                        border: `1px solid ${active ? cm.color : '#cbd5e1'}`,
                                        background: active ? cm.color : '#ffffff',
                                        color: active ? '#ffffff' : '#334155',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {isZh ? cm.zh : cm.en}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Featured Attractions Multi-Select */}
                        {item.key === 'hk_attractions' && overlays.hk_attractions && (
                          <div className="studio-subpanel" style={{ borderColor: '#bfdbfe', background: '#eff6ff' }}>
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar" style={{ color: '#1d4ed8' }}>
                                <span>{isZh ? '特色景點分類（可多選）' : 'Attraction Types'}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                <button type="button" onClick={() => setAttractionCatFilter?.([])} className={`chip-pill ${isMultiSelected(attractionCatFilter, 'all') ? 'active' : ''}`} style={{ padding: '2px 7px', fontSize: 10 }}>
                                  {isZh ? `全部 (${peaksAttractionsData?.attractionsCount || 306})` : 'All'}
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
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontSize: 10,
                                        fontWeight: active ? 700 : 500,
                                        border: `1px solid ${active ? cm.color : '#bfdbfe'}`,
                                        background: active ? cm.color : '#ffffff',
                                        color: active ? '#ffffff' : '#334155',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {isZh ? cm.zh : cm.en} ({cnt})
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* BBQ Sites Multi-Select */}
                        {item.key === 'bbq_sites' && overlays.bbq_sites && (
                          <div className="studio-subpanel" style={{ borderColor: '#fed7aa', background: '#fff7ed' }}>
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar" style={{ color: '#c2410c' }}>
                                <span>{isZh ? '燒烤場狀況篩選' : 'BBQ Status Filter'}</span>
                                {bbqSitesData?.counts && (
                                  <span className="num" style={{ color: '#15803d', fontWeight: 700 }}>
                                    開放 {bbqSitesData.counts.open} · 閉 {bbqSitesData.counts.closed}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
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
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontSize: 10,
                                        fontWeight: active ? 700 : 500,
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
                          </div>
                        )}

                        {/* 8 City Places & OC Sub-Filters */}
                        {CITY_PLACE_FILTER_CFG[item.key] && overlays[item.key] && (() => {
                          const cfg = CITY_PLACE_FILTER_CFG[item.key];
                          const curCat = cityPlaceFilters?.[cfg.field] || 'all';
                          const curOc = cityPlaceFilters?.buildingsOc || 'all';
                          const loadedList = cityPlacesData?.[item.key];
                          return (
                            <div className="studio-subpanel">
                              <div className="studio-subpanel-body">
                                <div className="studio-subpanel-bar">
                                  <span>{isZh ? cfg.titleZh : cfg.titleEn}</span>
                                  <span className="num">{loadedList ? loadedList.length.toLocaleString() : '…'}</span>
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
                                        onClick={() =>
                                          setCityPlaceFilters?.((p) => ({ ...p, [cfg.field]: toggleMultiFilter(p[cfg.field], ck) }))
                                        }
                                        style={{
                                          padding: '2px 7px',
                                          borderRadius: 999,
                                          border: `1px solid ${active ? meta.color : '#cbd5e1'}`,
                                          background: active ? meta.color : '#ffffff',
                                          color: active ? '#ffffff' : '#334155',
                                          fontSize: 10,
                                          fontWeight: active ? 700 : 500,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {isZh ? meta.zh : meta.en}
                                      </button>
                                    );
                                  })}
                                </div>
                                {cfg.hasOc && (
                                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #cbd5e1' }}>
                                    <div style={{ fontSize: 10, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                                      {isZh ? '業主立案法團 (OC) 狀態' : 'Owners Corporation (OC)'}
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                      {[
                                        { id: 'all', zh: '全部', en: 'All' },
                                        { id: '1', zh: '有法團', en: 'Has OC' },
                                        { id: '2', zh: '有業委會', en: 'OComm' },
                                        { id: '0', zh: '未見法團', en: 'No OC' },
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
                            </div>
                          );
                        })()}

                        {/* GREEN@COMMUNITY 4-Type & Open Today Filter */}
                        {item.key === 'green_stations' && overlays.green_stations && (
                          <div className="studio-subpanel" style={{ borderColor: '#bbf7d0', background: '#f0fdf4' }}>
                            <div className="studio-subpanel-body">
                              <div className="studio-subpanel-bar" style={{ color: '#15803d' }}>
                                <span>{isZh ? '綠在區區細分 (2026官方)' : 'GREEN@COMMUNITY Types'}</span>
                                <span className="num">{greenRecyclingData?.green_items?.length?.toLocaleString() || '…'}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                <button
                                  type="button"
                                  className={`chip-pill ${isMultiSelected(greenCatFilter, 'all') ? 'active' : ''}`}
                                  style={{ padding: '2px 7px', fontSize: 10 }}
                                  onClick={() => setGreenCatFilter?.([])}
                                >
                                  {isZh ? '全部 4 類' : 'All'}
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
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        border: `1px solid ${active ? meta.color : '#bbf7d0'}`,
                                        background: active ? meta.color : '#ffffff',
                                        color: active ? '#ffffff' : '#14532d',
                                        fontSize: 10,
                                        fontWeight: active ? 700 : 500,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {isZh ? meta.zh : meta.en}
                                      {cnt != null ? ` (${cnt})` : ''}
                                    </button>
                                  );
                                })}
                              </div>
                              <label className="studio-inline-check">
                                <span>{isZh ? '只顯示「今日開放」的回收街站' : 'Show Open-Today Street Booths Only'}</span>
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
                          </div>
                        )}

                        {/* Schools 2,495 Interactive Filter Panel */}
                        {item.key === 'schools' && overlays.schools && (
                          <div className="studio-subpanel" style={{ borderColor: '#bfdbfe', background: '#eff6ff' }}>
                            <div className="studio-subpanel-body" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {[
                                  { id: 'all', zh: '全部學級', en: 'All' },
                                  { id: 'uni', zh: '大學/HD', en: 'Uni' },
                                  { id: 'sec', zh: '中學', en: 'Sec' },
                                  { id: 'pri', zh: '小學', en: 'Pri' },
                                  { id: 'kg', zh: '幼稚園', en: 'KG' },
                                ].map((lv) => (
                                  <button
                                    key={lv.id}
                                    type="button"
                                    className={`chip-pill ${schoolFilters.level === lv.id ? 'active' : ''}`}
                                    style={{ fontSize: 10, padding: '2px 7px' }}
                                    onClick={() => setSchoolFilters((p) => ({ ...p, level: lv.id }))}
                                  >
                                    {isZh ? lv.zh : lv.en}
                                  </button>
                                ))}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {[
                                  { id: 'all', zh: '全部資助', en: 'All' },
                                  { id: 'gov', zh: '官立', en: 'Gov' },
                                  { id: 'aid', zh: '資助', en: 'Aided' },
                                  { id: 'dss', zh: '直資', en: 'DSS' },
                                  { id: 'pri', zh: '私立/國際', en: 'Private' },
                                  { id: 'pub', zh: '公大/IVE', en: 'Public' },
                                ].map((fn) => (
                                  <button
                                    key={fn.id}
                                    type="button"
                                    className={`chip-pill ${schoolFilters.finance === fn.id ? 'active' : ''}`}
                                    style={{ fontSize: 10, padding: '2px 7px' }}
                                    onClick={() => setSchoolFilters((p) => ({ ...p, finance: fn.id }))}
                                  >
                                    {isZh ? fn.zh : fn.en}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                className="search-input"
                                style={{ fontSize: 11.5, padding: '5px 8px' }}
                                value={schoolFilters.query}
                                onChange={(e) => setSchoolFilters((p) => ({ ...p, query: e.target.value }))}
                                placeholder={isZh ? '搜尋校名或校網 (如 11 / 34 / 41)…' : 'Filter school name or net…'}
                              />
                              <div style={{ fontSize: 10.5, color: '#1e40af', fontWeight: 600 }}>
                                {isZh
                                  ? `符合：${filteredSchoolPreview.length.toLocaleString()} 間學校`
                                  : `Matching: ${filteredSchoolPreview.length.toLocaleString()} schools`}
                              </div>
                              {filteredSchoolPreview.length > 0 && (
                                <div style={{ maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
                                  {filteredSchoolPreview.slice(0, 15).map((s, idx) => (
                                    <button
                                      key={`${s.zh}-${idx}`}
                                      type="button"
                                      className="child-row"
                                      style={{ padding: '5px 7px' }}
                                      onClick={() => {
                                        onFocusPoi(s.lat, s.lng, 'schools', s);
                                        onCloseSidebar();
                                      }}
                                    >
                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        <div style={{ fontWeight: 600, fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                          {isZh ? s.zh : s.en}
                                        </div>
                                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                          {s.cat} {s.net ? `· 校網 ${s.net}` : ''}
                                        </div>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Dedicated Live Healthcare Quick Directory (inside Medical Domain) */}
          {currentDomain.id === 'medical' && (
            <div className="studio-med-directory">
              <div className="studio-med-clock">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#166534' }}>
                  <Clock size={12} />
                  {isZh ? `香港時間 ${hktNow.timeStr}` : `HKT ${hktNow.timeStr}`}
                </span>
                <span className="num" style={{ fontWeight: 700, color: '#15803d' }}>
                  {isZh ? `${openClinicCount} 間開診中` : `${openClinicCount} Open`}
                </span>
              </div>

              <label className="studio-inline-check" style={{ marginTop: 4 }}>
                <span>{isZh ? '只顯示現正開診的診所' : 'Open-Now Clinics Only'}</span>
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

              <div className="studio-med-tabs">
                {[
                  { id: 'clinics', zh: `診所 (${filteredClinics.length})`, en: `Clinics`, col: '#16a34a' },
                  { id: 'ae', zh: `公院急症 (${sortedAeHospitals.length})`, en: `A&E`, col: '#b91c1c' },
                  { id: 'private', zh: `私院 (${sortedPrivateHospitals.length})`, en: `Private`, col: '#7e22ce' },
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
                        borderColor: active ? t.col : 'var(--border-light)',
                        background: active ? `${t.col}14` : '#ffffff',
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
                placeholder={isZh ? '篩選診所、醫院、地區…' : 'Filter clinic or hospital…'}
                className="search-input"
                style={{ fontSize: 11.5, padding: '5px 8px', marginBottom: 6 }}
              />

              {medicalSubTab === 'clinics' && (
                <div className="studio-med-list">
                  {filteredClinics.length === 0 ? (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '10px 4px' }}>
                      {isZh ? '暫無符合開診診所，可改睇公立急症或 24h 私院' : 'No open clinics — try A&E or 24h Private'}
                    </div>
                  ) : (
                    filteredClinics.slice(0, 25).map((c, idx) => (
                      <button
                        key={`${c.name_zh}-${idx}`}
                        type="button"
                        className="studio-med-card"
                        onClick={() => {
                          onFocusPoi(c.lat, c.lng, 'clinics', c);
                          onCloseSidebar();
                        }}
                      >
                        <div className="studio-med-card-top">
                          <span className="studio-med-card-name">{isZh ? c.name_zh : c.name_en}</span>
                          <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: c.liveSt.bg, color: c.liveSt.color, flexShrink: 0 }}>
                            {c.liveSt.badge}
                          </span>
                        </div>
                        <div className="studio-med-card-sub">
                          <span>{c.liveSt.hours}</span>
                          {c.distKm != null && (
                            <span className="num" style={{ fontWeight: 700, color: '#16a34a' }}>
                              {c.distKm < 1 ? `${Math.round(c.distKm * 1000)}m` : `${c.distKm.toFixed(1)}km`}
                            </span>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {medicalSubTab === 'ae' && (
                <div className="studio-med-list">
                  {sortedAeHospitals.map((h) => {
                    const waitCol = h.waitNum <= 2 ? '#15803d' : h.waitNum <= 4 ? '#d97706' : '#dc2626';
                    return (
                      <button
                        key={h.apiName}
                        type="button"
                        className="studio-med-card"
                        onClick={() => {
                          onFocusPoi(h.lat, h.lng, 'hospitals', h);
                          onCloseSidebar();
                        }}
                      >
                        <div className="studio-med-card-top">
                          <span className="studio-med-card-name">{isZh ? h.name_zh : h.apiName}</span>
                          <span className="num" style={{ fontSize: 10.5, fontWeight: 800, color: waitCol, flexShrink: 0 }}>
                            {formatHaWait(h.t45p50, lang)}
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 4, fontSize: 9.8 }}>
                          <span style={{ background: '#fef2f2', color: '#991b1b', padding: '1px 4px', borderRadius: 4 }}>
                            {isZh ? '危殆' : 'T1'}: <strong>{formatHaWait(h.t1wt, lang)}</strong>
                          </span>
                          <span style={{ background: '#fff7ed', color: '#9a3412', padding: '1px 4px', borderRadius: 4 }}>
                            {isZh ? '緊急' : 'T3'}: <strong>{formatHaWait(h.t3p50, lang)}</strong>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {medicalSubTab === 'private' && (
                <div className="studio-med-list">
                  {sortedPrivateHospitals.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="studio-med-card"
                      onClick={() => {
                        onFocusPoi(h.lat, h.lng, 'private_hospitals', h);
                        onCloseSidebar();
                      }}
                    >
                      <div className="studio-med-card-top">
                        <span className="studio-med-card-name">{isZh ? h.zh : h.en}</span>
                        <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: h.has24h ? '#dcfce7' : '#fef3c7', color: h.has24h ? '#15803d' : '#b45309', flexShrink: 0 }}>
                          {h.has24h ? '24h' : isZh ? '門診' : 'OPD'}
                        </span>
                      </div>
                      <div className="studio-med-card-sub">
                        <span>{h.phone} · {isZh ? h.feeZh.split('·')[0] : h.feeEn.split('·')[0]}</span>
                        {h.distKm != null && (
                          <span className="num" style={{ fontWeight: 700, color: '#7e22ce' }}>
                            {h.distKm < 1 ? `${Math.round(h.distKm * 1000)}m` : `${h.distKm.toFixed(1)}km`}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. Collapsible Geo Granularity & Choropleth Color Layer */}
      <div className="sidebar-section">
        <button
          type="button"
          className="section-title studio-acc-btn"
          onClick={() => toggleSec('geo')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SlidersHorizontal size={13} />
            {isZh ? '分區界線與色階指標' : 'Districts & Color Metrics'}
          </span>
          {openSec.geo ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.geo && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="segmented-control">
              <button id="level-region" className={`seg-btn ${geoLevel === 'region' ? 'active' : ''}`} onClick={() => setGeoLevel('region')}>
                {isZh ? '三大區域' : 'Regions'}
              </button>
              <button id="level-district" className={`seg-btn ${geoLevel === 'district' ? 'active' : ''}`} onClick={() => setGeoLevel('district')}>
                {isZh ? '十八區' : '18 Dist'}
              </button>
              <button id="level-subdistrict" className={`seg-btn ${geoLevel === 'subdistrict' ? 'active' : ''}`} onClick={() => setGeoLevel('subdistrict')}>
                {isZh ? '54 分區' : '54 Sub'}
              </button>
            </div>

            <div className="region-pills" style={{ marginTop: 0 }}>
              <button className={`pill-btn ${regionFilter === 'all' ? 'active' : ''}`} onClick={() => setRegionFilter('all')}>
                {isZh ? '全港' : 'All HK'}
              </button>
              {REGIONS.map((r) => (
                <button key={r.id} className={`pill-btn ${regionFilter === r.id ? 'active' : ''}`} onClick={() => setRegionFilter(r.id)}>
                  <span className="region-swatch" style={{ background: regionFilter === r.id ? '#ffffff' : r.color }} />
                  {isZh ? r.short_zh : r.short_en}
                </button>
              ))}
            </div>

            <div>
              <div className="metric-group">
                <div className="metric-group-label">{isZh ? '底圖填色模式' : 'Fill Mode'}</div>
                <div className="metric-list">
                  <button type="button" className={`metric-btn ${activeMetric === 'none' ? 'active' : ''}`} onClick={() => setActiveMetric('none')}>
                    <span>{isZh ? '無填色（純淨底圖）' : 'No Fill (Clean Map)'}</span>
                  </button>
                  <button type="button" className={`metric-btn ${activeMetric === 'district_colors' ? 'active' : ''}`} onClick={() => setActiveMetric('district_colors')}>
                    <span>{isZh ? '18 區專屬分區色統' : '18-District Palette'}</span>
                  </button>
                </div>
              </div>
              {METRIC_GROUPS.map((grp) => (
                <div key={grp.id} className="metric-group">
                  <div className="metric-group-label">{isZh ? grp.label_zh : grp.label_en}</div>
                  <div className="metric-list">
                    {METRICS.filter((m) => m.group === grp.id).map((m) => (
                      <button
                        key={m.key}
                        id={`metric-${m.key}`}
                        className={`metric-btn ${activeMetric === m.key ? 'active' : ''}`}
                        onClick={() => setActiveMetric(m.key)}
                      >
                        <span>{isZh ? m.label_zh : m.label_en}</span>
                        {m.isLive && <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 6. Collapsible Basemap & Distance Tool */}
      <div className="sidebar-section">
        <button
          type="button"
          className="section-title studio-acc-btn"
          onClick={() => toggleSec('basemap')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <MapIcon size={13} />
            {isZh ? '地圖底圖與測距工具' : 'Basemap & Distance Ruler'}
          </span>
          {openSec.basemap ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.basemap && (
          <div style={{ marginTop: 10 }}>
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
                  type="button"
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
              type="button"
              className={`btn btn-sm ${measureMode ? 'btn-active' : ''}`}
              onClick={() => setMeasureMode((v) => !v)}
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
            >
              <Ruler size={14} />
              <span>
                {measureMode
                  ? isZh
                    ? '退出距離測量'
                    : 'Exit Ruler'
                  : isZh
                  ? '地圖距離測量工具'
                  : 'Measure Distance'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 7. Footer: Changelog & Guide */}
      {onOpenChangelog && (
        <div className="sidebar-section studio-footer-sec">
          <button
            type="button"
            className="btn btn-sm"
            style={{ justifyContent: 'center', fontSize: 11.5 }}
            onClick={() => {
              onOpenChangelog('changelog');
              onCloseSidebar();
            }}
          >
            <History size={13} color="#0c5496" />
            <span>{isZh ? `更新歷程 ${APP_VERSION}` : `Log ${APP_VERSION}`}</span>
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
            <span>{isZh ? '使用指南' : 'Guide'}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
