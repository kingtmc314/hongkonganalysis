import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, GitCompareArrows, Map as MapIcon, Sparkles } from 'lucide-react';
import AirportDrawer from './components/AirportDrawer';
import AnalyticsView from './components/AnalyticsView';
import BorderDrawer from './components/BorderDrawer';
import ComparisonView from './components/ComparisonView';
import HKMapCanvas from './components/HKMapCanvas';
import InspectorDrawer from './components/InspectorDrawer';
import LeftControlPanel from './components/LeftControlPanel';
import MtrLiveDrawer from './components/MtrLiveDrawer';
import NearbyLocationDrawer from './components/NearbyLocationDrawer';
import PoiDetailDrawer from './components/PoiDetailDrawer';
import SmartFinderView from './components/SmartFinderView';
import SmartRunningDrawer from './components/SmartRunningDrawer';
import TopBar from './components/TopBar';
import { DISTRICTS, SUBDISTRICTS, computeRegionStats } from './data/hkData';
import { MTR_STATIONS } from './data/mtrData';
import { fetchAllRealtimeData } from './services/realtimeApi';

export default function App() {
  const [lang, setLang] = useState('zh');
  const [activeView, setActiveView] = useState('map'); // 'map' | 'compare' | 'finder' | 'analytics'
  const [geoLevel, setGeoLevel] = useState('district'); // 'region' | 'district' | 'subdistrict'
  const [regionFilter, setRegionFilter] = useState('all'); // 'all' | 'hki' | 'kln' | 'nt'
  const [activeMetric, setActiveMetric] = useState('medianIncome');
  const [basemap, setBasemap] = useState('hk_topo');
  const [measureMode, setMeasureMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overlays, setOverlays] = useState({
    mtr: true,
    weather: true,
    light_rail: true,
    bus_stops: false,
    trunk_routes: false,
    traffic_cctv: false,
    airport: false,
    ev_chargers: false,
    tram: false,
    ferry: false,
    carparks: false,
    running_routes: false,
    toilets: false,
    supply_stations: false,
    water_free: false,
    water_paid: false,
    sports_grounds: false,
    fitness_247: false,
    sports_lockers: false,
    aqhi: false,
    green_stations: false,
    recycling: false,
    nature: false,
    hospitals: false,
    clinics: false,
    aed: false,
    pharmacies: false,
    libraries: false,
    markets: false,
    sports: false,
    post_offices: false,
    schools: false,
    banks: false,
    subdistricts: false,
    private_hospitals: false,
    border_ports: false,
  });

  const [liveData, setLiveData] = useState(null);
  const [loadingLive, setLoadingLive] = useState(true);
  const [fitnessData, setFitnessData] = useState(null);
  const [supportData, setSupportData] = useState(null);
  const [schoolsData, setSchoolsData] = useState(null);
  const [hikingData, setHikingData] = useState(null);
  const [airportData, setAirportData] = useState(null);
  const [flightsData, setFlightsData] = useState(null);
  const [borderData, setBorderData] = useState(null);
  const [refreshingBorder, setRefreshingBorder] = useState(false);
  const [privateHospitalsData, setPrivateHospitalsData] = useState(null);
  const [schoolFilters, setSchoolFilters] = useState({ level: 'all', finance: 'all', query: '' });
  const [clinicOpenOnly, setClinicOpenOnly] = useState(false);
  const [selectedTrunkNums, setSelectedTrunkNums] = useState([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  const [selectedKey, setSelectedKey] = useState(null); // { level, id }
  const [selectedMtrStation, setSelectedMtrStation] = useState(null); // e.g. 'CEN'
  const [selectedRunRouteId, setSelectedRunRouteId] = useState(null);
  const [selectedHikeId, setSelectedHikeId] = useState(null);
  const [selectedHikeObj, setSelectedHikeObj] = useState(null);
  const [showRunningDrawer, setShowRunningDrawer] = useState(false);
  const [showAirportDrawer, setShowAirportDrawer] = useState(false);
  const [showBorderDrawer, setShowBorderDrawer] = useState(false);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [userLocation, setUserLocation] = useState(null); // { lat, lng, accuracy, simulated? }
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState(null);
  const [showNearbyDrawer, setShowNearbyDrawer] = useState(false);

  const [flyTarget, setFlyTarget] = useState(null);
  const [compareIds, setCompareIds] = useState([
    'region:hki',
    'region:kln',
    'region:nt',
  ]);

  const loadLive = useCallback(async () => {
    setLoadingLive(true);
    try {
      const data = await fetchAllRealtimeData();
      setLiveData(data);
    } catch (err) {
      console.error('Live data fetch failed:', err);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  const refreshBorderData = useCallback(async () => {
    setRefreshingBorder(true);
    try {
      const base = await fetch(`./data/hk-border-live.json?ts=${Date.now()}`).then((r) => r.json());
      // Attempt live ImmD queue refresh via CORS-friendly proxy (graceful fallback to snapshot)
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 5000);
        const liveQ = await fetch(
          'https://api.allorigins.win/raw?url=' +
            encodeURIComponent('https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json'),
          { signal: ctrl.signal }
        ).then((r) => r.json());
        clearTimeout(tid);
        if (liveQ && typeof liveQ === 'object' && liveQ.LWS) {
          base.controlPoints = (base.controlPoints || []).map((cp) => {
            const q = liveQ[cp.code];
            return q ? { ...cp, arrQueue: q.arrQueue, depQueue: q.depQueue } : cp;
          });
          const hkt = new Date(Date.now() + (new Date().getTimezoneOffset() + 480) * 60000);
          base.updatedAtHkt = `${hkt.getFullYear()}-${String(hkt.getMonth() + 1).padStart(2, '0')}-${String(hkt.getDate()).padStart(2, '0')} ${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}`;
        }
      } catch {
        // fallback cleanly to official snapshot
      }
      setBorderData(base);
    } catch (err) {
      console.error('Failed to load border data:', err);
    } finally {
      setRefreshingBorder(false);
    }
  }, []);

  const refreshFlightsData = useCallback(async () => {
    try {
      const data = await fetch(`./data/hk-flights-live.json?ts=${Date.now()}`).then((r) => r.json());
      setFlightsData(data);
    } catch (err) {
      console.error('Failed to load flights data:', err);
    }
  }, []);

  useEffect(() => {
    loadLive();
    const timer = setInterval(loadLive, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadLive]);

  useEffect(() => {
    fetch('./data/hk-fitness-running.json?v=4')
      .then((r) => r.json())
      .then((data) => setFitnessData(data))
      .catch((err) => console.error('Failed to load fitness/running dataset:', err));

    fetch('./data/hk-hiking-trails.json?v=2')
      .then((r) => r.json())
      .then((data) => setHikingData(data))
      .catch((err) => console.error('Failed to load hiking trails dataset:', err));

    fetch('./data/hk-airport.json?v=3')
      .then((r) => r.json())
      .then((data) => setAirportData(data))
      .catch((err) => console.error('Failed to load airport dataset:', err));

    fetch('./data/hk-private-hospitals.json?v=1')
      .then((r) => r.json())
      .then((data) => setPrivateHospitalsData(data))
      .catch((err) => console.error('Failed to load private hospitals dataset:', err));

    refreshBorderData();
    refreshFlightsData();
  }, [refreshBorderData, refreshFlightsData]);

  useEffect(() => {
    const needsSupport =
      showRunningDrawer ||
      showNearbyDrawer ||
      overlays.toilets ||
      overlays.supply_stations ||
      overlays.clinics;
    if (needsSupport && !supportData) {
      fetch('./data/hk-runner-support.json?v=4')
        .then((r) => r.json())
        .then((data) => setSupportData(data))
        .catch((err) => console.error('Failed to load runner support dataset:', err));
    }
  }, [showRunningDrawer, showNearbyDrawer, overlays.toilets, overlays.supply_stations, overlays.clinics, supportData]);

  useEffect(() => {
    if ((overlays.schools || showNearbyDrawer) && !schoolsData) {
      fetch('./data/hk-schools.json?v=1')
        .then((r) => r.json())
        .then((data) => setSchoolsData(data))
        .catch((err) => console.error('Failed to load EDB schools dataset:', err));
    }
  }, [overlays.schools, showNearbyDrawer, schoolsData]);

  const enrichedDistricts = useMemo(() => {
    const liveMap = liveData?.districtLiveMap || {};
    return DISTRICTS.map((d) => ({
      ...d,
      ...(liveMap[d.id] || {}),
    }));
  }, [liveData]);

  const enrichedRegions = useMemo(
    () => computeRegionStats(enrichedDistricts),
    [enrichedDistricts]
  );

  const enrichedSubdistricts = useMemo(() => {
    const dMap = Object.fromEntries(enrichedDistricts.map((d) => [d.id, d]));
    return SUBDISTRICTS.map((s) => {
      const parent = dMap[s.districtId] || {};
      return {
        ...s,
        liveTemp: parent.liveTemp ?? null,
        liveRainfall: parent.liveRainfall ?? 0,
        liveAqhi: parent.liveAqhi ?? null,
        liveAedWaitHrs: parent.liveAedWaitHrs ?? null,
        liveParkingSpaces: parent.liveParkingSpaces ?? null,
        greenSpacePct: parent.greenSpacePct ?? null,
        hospitals: parent.hospitals || [],
      };
    });
  }, [enrichedDistricts]);

  const allSearchableItems = useMemo(
    () => [...enrichedRegions, ...enrichedDistricts, ...enrichedSubdistricts],
    [enrichedRegions, enrichedDistricts, enrichedSubdistricts]
  );

  const selectedEntity = useMemo(() => {
    if (!selectedKey) return null;
    if (selectedKey.level === 'region') {
      return enrichedRegions.find((r) => r.id === selectedKey.id) || null;
    }
    if (selectedKey.level === 'subdistrict') {
      return enrichedSubdistricts.find((s) => s.id === selectedKey.id) || null;
    }
    return enrichedDistricts.find((d) => d.id === selectedKey.id) || null;
  }, [selectedKey, enrichedRegions, enrichedDistricts, enrichedSubdistricts]);

  const territorySummary = useMemo(() => {
    const totalPop = enrichedDistricts.reduce((s, d) => s + d.population, 0);
    const weighted = (k) =>
      enrichedDistricts.reduce((s, d) => s + d[k] * d.population, 0) / totalPop;
    const avgOf = (arr) =>
      arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

    const temps = enrichedDistricts.map((d) => d.liveTemp).filter((v) => v != null);
    const aqhis = enrichedDistricts.map((d) => d.liveAqhi).filter((v) => v != null);
    const aeds = enrichedDistricts.map((d) => d.liveAedWaitHrs).filter((v) => v != null);
    const parks = enrichedDistricts.map((d) => d.liveParkingSpaces).filter((v) => v != null);

    return {
      totalPop,
      malePct: Number(weighted('malePct').toFixed(1)),
      femalePct: Number(weighted('femalePct').toFixed(1)),
      medianIncome: Math.round(weighted('medianIncome')),
      avgPriceSqft: Math.round(weighted('propertyPriceSqft')),
      avgYield: Number(weighted('rentalYieldPct').toFixed(2)),
      avgTemp: avgOf(temps),
      avgAqhi: avgOf(aqhis),
      avgAedWaitHrs: avgOf(aeds),
      totalParking: parks.length ? parks.reduce((a, b) => a + b, 0) : null,
    };
  }, [enrichedDistricts]);

  const handleSelectEntity = useCallback((entity) => {
    if (!entity) return;
    setSelectedPoi(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowRunningDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer(false);
    setSelectedKey({ level: entity.level, id: entity.id });
    if (entity.level === 'subdistrict') {
      setGeoLevel('subdistrict');
      setFlyTarget({ center: [entity.lat, entity.lng], zoom: 14, ts: Date.now() });
    } else if (entity.level === 'region') {
      setFlyTarget({ center: entity.center, zoom: entity.zoom || 12, ts: Date.now() });
    } else if (entity.center) {
      setFlyTarget({ center: entity.center, zoom: 13, ts: Date.now() });
    }
  }, []);

  const handleSelectMtrStation = useCallback((code) => {
    if (!code) return;
    setSelectedPoi(null);
    setSelectedKey(null);
    setShowNearbyDrawer(false);
    setShowRunningDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer(false);
    setSelectedMtrStation(code);
    setActiveView('map');
    setOverlays((prev) => (prev.mtr ? prev : { ...prev, mtr: true }));
    const st = MTR_STATIONS[code];
    if (st) {
      setFlyTarget({ center: [st.lat, st.lng], zoom: 14, ts: Date.now() });
    }
  }, []);

  const handleOpenRunningDrawer = useCallback(() => {
    setSelectedPoi(null);
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer(false);
    setShowRunningDrawer((v) => {
      const next = !v;
      if (next) {
        setOverlays((prev) => ({ ...prev, running_routes: true }));
      }
      return next;
    });
    setActiveView('map');
  }, []);

  const handleOpenAirportDrawer = useCallback(() => {
    setSelectedPoi(null);
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowRunningDrawer(false);
    setShowBorderDrawer(false);
    setShowAirportDrawer((v) => {
      const next = !v;
      if (next) {
        setOverlays((prev) => ({ ...prev, airport: true }));
        setFlyTarget({ center: [22.3145, 113.9365], zoom: 14, ts: Date.now() });
      }
      return next;
    });
    setActiveView('map');
  }, []);

  const handleOpenBorderDrawer = useCallback(() => {
    setSelectedPoi(null);
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowRunningDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer((v) => {
      const next = !v;
      if (next) {
        setOverlays((prev) => ({ ...prev, border_ports: true }));
        setFlyTarget({ center: [22.46, 114.08], zoom: 11, ts: Date.now() });
      }
      return next;
    });
    setActiveView('map');
  }, []);

  const handleSelectRunRoute = useCallback((route) => {
    if (!route) return;
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowAirportDrawer(false);
    setShowRunningDrawer(true);
    setSelectedHikeId(null);
    setSelectedHikeObj(null);
    setSelectedRunRouteId((prev) => {
      const next = prev === route.id ? null : route.id;
      if (next) {
        setOverlays((ov) => ({
          ...ov,
          running_routes: true,
          toilets: true,
          supply_stations: true,
          water_free: true,
          water_paid: true,
          sports_lockers: true,
        }));
      }
      return next;
    });
  }, []);

  const handleSelectHike = useCallback((hike) => {
    if (!hike) {
      setSelectedHikeId(null);
      setSelectedHikeObj(null);
      return;
    }
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowAirportDrawer(false);
    setShowRunningDrawer(true);
    setSelectedRunRouteId(null);
    setSelectedHikeId((prev) => {
      const next = prev === hike.id ? null : hike.id;
      setSelectedHikeObj(next ? hike : null);
      if (next) {
        setOverlays((ov) => ({
          ...ov,
          running_routes: true,
          toilets: true,
          water_free: true,
        }));
      }
      return next;
    });
  }, []);

  const handleEnableRunnerKit = useCallback(() => {
    setOverlays((prev) => ({
      ...prev,
      running_routes: true,
      toilets: true,
      supply_stations: true,
      water_free: true,
      water_paid: true,
      sports_grounds: true,
      sports: true,
      fitness_247: true,
      sports_lockers: true,
    }));
  }, []);

  const handleLocateMe = useCallback(
    (justOpenIfCached = false) => {
      setSelectedKey(null);
      setSelectedMtrStation(null);
      setShowRunningDrawer(false);
      setShowAirportDrawer(false);
      setShowBorderDrawer(false);
      setShowNearbyDrawer(true);
      setActiveView('map');
      setLocError(null);

      if (justOpenIfCached && userLocation) {
        setFlyTarget({ center: [userLocation.lat, userLocation.lng], zoom: 15, ts: Date.now() });
        return;
      }

      if (!navigator.geolocation) {
        setLocError(
          lang === 'zh'
            ? '此瀏覽器不支援 GPS 定位，請改用下方模擬地點或更新瀏覽器。'
            : 'Geolocation is not supported by this browser.'
        );
        return;
      }

      setLocLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            simulated: false,
          };
          setUserLocation(loc);
          setLocLoading(false);
          setFlyTarget({ center: [loc.lat, loc.lng], zoom: 15, ts: Date.now() });
        },
        (err) => {
          setLocLoading(false);
          setLocError(
            lang === 'zh'
              ? err.code === 1
                ? '定位權限被拒絕。請於瀏覽器設定允許位置存取，或直接點選香港熱門地點體驗附近實時數據。'
                : '暫時未能取得 GPS 訊號，請稍後重試。'
              : err.message || 'Unable to retrieve your location.'
          );
          // Provide Central fallback location if none yet so user can still explore immediately
          setUserLocation((prev) =>
            prev || { lat: 22.2819, lng: 114.1582, accuracy: 80, simulated: true }
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    },
    [lang, userLocation]
  );

  const handleSimulateLocation = useCallback((lat, lng) => {
    setLocError(null);
    setSelectedPoi(null);
    setShowRunningDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer(false);
    setUserLocation({ lat, lng, accuracy: 50, simulated: true });
    setShowNearbyDrawer(true);
    setActiveView('map');
    setFlyTarget({ center: [lat, lng], zoom: 15, ts: Date.now() });
  }, []);

  const handleToggleTrunkNum = useCallback((num) => {
    setOverlays((prev) => (prev.trunk_routes ? prev : { ...prev, trunk_routes: true }));
    setSelectedTrunkNums((prev) => {
      if (prev.length === 10) return [num];
      if (prev.includes(num)) {
        const next = prev.filter((x) => x !== num);
        return next.length === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : next;
      }
      return [...prev, num].sort((a, b) => a - b);
    });
  }, []);

  const handleSelectAllTrunks = useCallback(() => {
    setOverlays((prev) => (prev.trunk_routes ? prev : { ...prev, trunk_routes: true }));
    setSelectedTrunkNums([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  }, []);

  const handleOpenSchoolsForArea = useCallback((entity) => {
    if (!entity) return;
    setOverlays((prev) => ({ ...prev, schools: true }));
    const q = entity.name_zh ? entity.name_zh.replace(/區$/, '') : '';
    setSchoolFilters({ level: 'all', finance: 'all', query: q });
    if (entity.center) {
      setFlyTarget({ center: entity.center, zoom: 14, ts: Date.now() });
    } else if (entity.lat != null && entity.lng != null) {
      setFlyTarget({ center: [entity.lat, entity.lng], zoom: 15, ts: Date.now() });
    }
  }, []);

  const handleTopBarQuickAction = useCallback(
    (action) => {
      if (action === 'airport') {
        handleOpenAirportDrawer();
      } else if (action === 'border') {
        handleOpenBorderDrawer();
      } else if (action === 'finder') {
        setActiveView('finder');
      } else if (action === 'population') {
        setActiveView('map');
        setActiveMetric('population');
      } else if (action === 'weather') {
        setActiveView('map');
        setOverlays((p) => ({ ...p, weather: true }));
      } else if (action === 'aqhi') {
        setActiveView('map');
        setOverlays((p) => ({ ...p, aqhi: true }));
      } else if (action === 'hospitals') {
        setActiveView('map');
        setOverlays((p) => ({ ...p, hospitals: true, private_hospitals: true }));
      } else if (action === 'carparks') {
        setActiveView('map');
        setOverlays((p) => ({ ...p, carparks: true }));
      }
    },
    [handleOpenAirportDrawer, handleOpenBorderDrawer]
  );

  const handleSelectPoi = useCallback((poi) => {
    if (!poi) return;
    setSelectedPoi(poi);
  }, []);

  const handleFocusPoi = useCallback((lat, lng, overlayKey, poiData = null) => {
    if (overlayKey) {
      setOverlays((prev) => (prev[overlayKey] ? prev : { ...prev, [overlayKey]: true }));
    }
    setFlyTarget({ center: [lat, lng], zoom: 16, ts: Date.now() });
    if (poiData) {
      setSelectedPoi({ ...poiData, lat, lng, overlayKey });
    }
  }, []);

  const handleInspectOnMap = useCallback(
    (entity) => {
      setActiveView('map');
      handleSelectEntity(entity);
    },
    [handleSelectEntity]
  );

  const handleToggleCompare = useCallback((compareKey) => {
    setCompareIds((prev) => {
      if (prev.includes(compareKey)) {
        return prev.length > 1 ? prev.filter((k) => k !== compareKey) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), compareKey];
      }
      return [...prev, compareKey];
    });
  }, []);

  return (
    <div className="app-shell">
      <TopBar
        lang={lang}
        setLang={setLang}
        activeView={activeView}
        setActiveView={setActiveView}
        compareCount={compareIds.length}
        liveData={liveData}
        flightsData={flightsData}
        borderData={borderData}
        loadingLive={loadingLive}
        onRefreshLive={loadLive}
        territorySummary={territorySummary}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onQuickAction={handleTopBarQuickAction}
      />

      {activeView === 'map' && (
        <main className="workspace">
          {sidebarOpen && (
            <div
              className="mobile-backdrop"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
          )}

          <LeftControlPanel
            lang={lang}
            geoLevel={geoLevel}
            setGeoLevel={setGeoLevel}
            regionFilter={regionFilter}
            setRegionFilter={setRegionFilter}
            activeMetric={activeMetric}
            setActiveMetric={setActiveMetric}
            overlays={overlays}
            setOverlays={setOverlays}
            basemap={basemap}
            setBasemap={setBasemap}
            measureMode={measureMode}
            setMeasureMode={setMeasureMode}
            allSearchableItems={allSearchableItems}
            schoolsData={schoolsData}
            schoolFilters={schoolFilters}
            setSchoolFilters={setSchoolFilters}
            supportData={supportData}
            liveData={liveData}
            userLocation={userLocation}
            privateHospitalsData={privateHospitalsData}
            clinicOpenOnly={clinicOpenOnly}
            setClinicOpenOnly={setClinicOpenOnly}
            onSelectEntity={handleSelectEntity}
            onSelectMtrStation={handleSelectMtrStation}
            onOpenRunningDrawer={handleOpenRunningDrawer}
            onOpenAirportDrawer={handleOpenAirportDrawer}
            onOpenBorderDrawer={handleOpenBorderDrawer}
            selectedTrunkNums={selectedTrunkNums}
            onToggleTrunkNum={handleToggleTrunkNum}
            onSelectAllTrunks={handleSelectAllTrunks}
            onFocusPoi={handleFocusPoi}
            sidebarOpen={sidebarOpen}
            onCloseSidebar={() => setSidebarOpen(false)}
            carparkCount={liveData?.carparks?.length || 0}
          />

          <HKMapCanvas
            lang={lang}
            geoLevel={geoLevel}
            regionFilter={regionFilter}
            activeMetric={activeMetric}
            overlays={overlays}
            setOverlays={setOverlays}
            basemap={basemap}
            measureMode={measureMode}
            districts={enrichedDistricts}
            regions={enrichedRegions}
            subdistricts={enrichedSubdistricts}
            liveData={liveData}
            fitnessData={fitnessData}
            supportData={supportData}
            schoolsData={schoolsData}
            hikingData={hikingData}
            airportData={airportData}
            borderData={borderData}
            privateHospitalsData={privateHospitalsData}
            schoolFilters={schoolFilters}
            clinicOpenOnly={clinicOpenOnly}
            selectedEntity={selectedEntity}
            selectedMtrStation={selectedMtrStation}
            selectedRunRouteId={selectedRunRouteId}
            selectedHikeId={selectedHikeId}
            selectedHikeObj={selectedHikeObj}
            userLocation={userLocation}
            locLoading={locLoading}
            showNearbyDrawer={showNearbyDrawer}
            showRunningDrawer={showRunningDrawer}
            showAirportDrawer={showAirportDrawer}
            showBorderDrawer={showBorderDrawer}
            onLocateMe={handleLocateMe}
            onOpenRunningDrawer={handleOpenRunningDrawer}
            onOpenAirportDrawer={handleOpenAirportDrawer}
            onOpenBorderDrawer={handleOpenBorderDrawer}
            selectedTrunkNums={selectedTrunkNums}
            onToggleTrunkNum={handleToggleTrunkNum}
            onSelectAllTrunks={handleSelectAllTrunks}
            onSelectRunRoute={handleSelectRunRoute}
            onSelectEntity={handleSelectEntity}
            onSelectMtrStation={handleSelectMtrStation}
            onSelectPoi={handleSelectPoi}
            flyTarget={flyTarget}
          />

          {selectedPoi && (
            <PoiDetailDrawer
              lang={lang}
              poi={selectedPoi}
              userLocation={userLocation}
              districts={enrichedDistricts}
              subdistricts={enrichedSubdistricts}
              hasReturnDrawer={Boolean(
                showBorderDrawer ||
                  showAirportDrawer ||
                  showRunningDrawer ||
                  showNearbyDrawer ||
                  selectedMtrStation ||
                  selectedEntity
              )}
              onSelectMtrStation={handleSelectMtrStation}
              onSimulateLocation={handleSimulateLocation}
              onRecenter={(lat, lng) => setFlyTarget({ center: [lat, lng], zoom: 17, ts: Date.now() })}
              onClose={() => setSelectedPoi(null)}
            />
          )}

          {!selectedPoi && showBorderDrawer && (
            <BorderDrawer
              lang={lang}
              borderData={borderData}
              onRefreshBorder={refreshBorderData}
              refreshing={refreshingBorder}
              onFocusPoi={handleFocusPoi}
              onSelectMtrStation={handleSelectMtrStation}
              onOpenAirportDrawer={handleOpenAirportDrawer}
              onSimulateLocation={handleSimulateLocation}
              onClose={() => setShowBorderDrawer(false)}
            />
          )}

          {!selectedPoi && !showBorderDrawer && showAirportDrawer && (
            <AirportDrawer
              lang={lang}
              airportData={airportData}
              flightsData={flightsData}
              liveData={liveData}
              onRefreshFlights={refreshFlightsData}
              onFocusPoi={handleFocusPoi}
              onSelectMtrStation={handleSelectMtrStation}
              onOpenBorderDrawer={handleOpenBorderDrawer}
              onSimulateLocation={handleSimulateLocation}
              onClose={() => setShowAirportDrawer(false)}
            />
          )}

          {!selectedPoi && !showBorderDrawer && !showAirportDrawer && showRunningDrawer && (
            <SmartRunningDrawer
              lang={lang}
              fitnessData={fitnessData}
              supportData={supportData}
              hikingData={hikingData}
              liveData={liveData}
              districts={enrichedDistricts}
              userLocation={userLocation}
              selectedRouteId={selectedRunRouteId}
              selectedHikeId={selectedHikeId}
              onSelectRoute={handleSelectRunRoute}
              onSelectHike={handleSelectHike}
              onEnableRunnerKit={handleEnableRunnerKit}
              onClose={() => setShowRunningDrawer(false)}
            />
          )}

          {!selectedPoi && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && showNearbyDrawer && (
            <NearbyLocationDrawer
              lang={lang}
              userLocation={userLocation}
              locLoading={locLoading}
              locError={locError}
              onLocateMe={() => handleLocateMe(false)}
              onSimulateLocation={handleSimulateLocation}
              districts={enrichedDistricts}
              subdistricts={enrichedSubdistricts}
              liveData={liveData}
              fitnessData={fitnessData}
              supportData={supportData}
              schoolsData={schoolsData}
              privateHospitalsData={privateHospitalsData}
              onSelectEntity={handleSelectEntity}
              onSelectMtrStation={handleSelectMtrStation}
              onSelectRunRoute={handleSelectRunRoute}
              onFocusPoi={handleFocusPoi}
              onClose={() => setShowNearbyDrawer(false)}
            />
          )}

          {!selectedPoi && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && !showNearbyDrawer && selectedMtrStation && (
            <MtrLiveDrawer
              lang={lang}
              stationCode={selectedMtrStation}
              onSelectStation={handleSelectMtrStation}
              onClose={() => setSelectedMtrStation(null)}
            />
          )}

          {!selectedPoi && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && !showNearbyDrawer && !selectedMtrStation && selectedEntity && (
            <InspectorDrawer
              lang={lang}
              entity={selectedEntity}
              districts={enrichedDistricts}
              subdistricts={enrichedSubdistricts}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onSelectEntity={handleSelectEntity}
              onSelectMtrStation={handleSelectMtrStation}
              onSimulateLocation={handleSimulateLocation}
              onOpenRunningDrawer={handleOpenRunningDrawer}
              onOpenSchoolsForArea={handleOpenSchoolsForArea}
              onOpenFinderView={() => setActiveView('finder')}
              onClose={() => setSelectedKey(null)}
              onOpenCompareView={() => setActiveView('compare')}
            />
          )}
        </main>
      )}

      {activeView === 'compare' && (
        <ComparisonView
          lang={lang}
          regions={enrichedRegions}
          districts={enrichedDistricts}
          subdistricts={enrichedSubdistricts}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onInspectOnMap={handleInspectOnMap}
        />
      )}

      {activeView === 'finder' && (
        <SmartFinderView
          lang={lang}
          districts={enrichedDistricts}
          onInspectOnMap={handleInspectOnMap}
          onCompareTop={(keys) => {
            setCompareIds(keys);
            setActiveView('compare');
          }}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsView
          lang={lang}
          regions={enrichedRegions}
          districts={enrichedDistricts}
          subdistricts={enrichedSubdistricts}
          liveData={liveData}
          onInspectOnMap={handleInspectOnMap}
          onAddToCompare={(key) => {
            handleToggleCompare(key);
            setActiveView('compare');
          }}
        />
      )}

      {/* Mobile Bottom Tab Bar (Thumb-Friendly App Navigation) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          className={`mobile-nav-btn ${activeView === 'map' ? 'active' : ''}`}
          onClick={() => setActiveView('map')}
        >
          <MapIcon size={18} />
          <span>{lang === 'zh' ? '地圖' : 'Map'}</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeView === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveView('compare')}
        >
          <GitCompareArrows size={18} />
          <span>{lang === 'zh' ? '對比' : 'Compare'}</span>
          {compareIds.length > 0 && (
            <span className="mobile-nav-badge">{compareIds.length}</span>
          )}
        </button>
        <button
          className={`mobile-nav-btn ${activeView === 'finder' ? 'active' : ''}`}
          onClick={() => setActiveView('finder')}
        >
          <Sparkles size={18} />
          <span>{lang === 'zh' ? '選區' : 'Finder'}</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeView === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveView('analytics')}
        >
          <BarChart3 size={18} />
          <span>{lang === 'zh' ? '數據' : 'Stats'}</span>
        </button>
      </nav>
    </div>
  );
}
