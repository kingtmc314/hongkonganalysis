import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, LayoutGrid, Map as MapIcon, Newspaper, Search } from 'lucide-react';
import AirportDrawer from './components/AirportDrawer';
import AnalyticsView from './components/AnalyticsView';
import BorderDrawer from './components/BorderDrawer';
import ChangelogModal from './components/ChangelogModal';
import CityAlertsDrawer from './components/CityAlertsDrawer';
import CivicHubView from './components/CivicHubView';
import ComparisonView from './components/ComparisonView';
import EnvironmentFengShuiDrawer from './components/EnvironmentFengShuiDrawer';
import ErrorBoundary from './components/ErrorBoundary';
import EventsDrawer from './components/EventsDrawer';
import HKAtlasDrawer from './components/HKAtlasDrawer';
import HKMapCanvas from './components/HKMapCanvas';

const Map3DView = lazy(() => import('./components/Map3DView'));
import InspectorDrawer from './components/InspectorDrawer';
import JourneyPlannerDrawer from './components/JourneyPlannerDrawer';
import LeftControlPanel from './components/LeftControlPanel';
import LifeMarketDrawer from './components/LifeMarketDrawer';
import LiveTransitPulseDrawer from './components/LiveTransitPulseDrawer';
import TransitGuideDrawer from './components/TransitGuideDrawer';
import MtrLiveDrawer from './components/MtrLiveDrawer';
import NearbyLocationDrawer from './components/NearbyLocationDrawer';
import PoiDetailDrawer from './components/PoiDetailDrawer';
import PropertyInsightDrawer from './components/PropertyInsightDrawer';
import RouteSearchDrawer from './components/RouteSearchDrawer';
import SmartFinderView from './components/SmartFinderView';
import SmartRunningDrawer from './components/SmartRunningDrawer';
import SopcWaitingDrawer from './components/SopcWaitingDrawer';
import TopBar from './components/TopBar';
import TransferBoardDrawer from './components/TransferBoardDrawer';
import TunnelsBridgesDrawer from './components/TunnelsBridgesDrawer';
import WeatherForecastDrawer from './components/WeatherForecastDrawer';
import { APP_VERSION } from './data/changelogData';
import { DISTRICTS, SUBDISTRICTS, computeRegionStats } from './data/hkData';
import { ALL_MTR_LINES, MTR_STATIONS } from './data/mtrData';
import { ALL_LIGHT_RAIL_LINES } from './data/lightRailMeta';
import {
  fetchCityLiveSnapshot,
  fetchHkEventsSnapshot,
  fetchTrafficAndRoadworks,
  fetchWeatherForecastSuite,
} from './services/cityLiveApi';
import { fetchAllRealtimeData } from './services/realtimeApi';

export default function App() {
  const [lang, setLang] = useState('zh');
  const [activeView, setActiveView] = useState('map'); // 'map' | 'hub' | 'compare' | 'finder' | 'analytics'
  const [geoLevel, setGeoLevel] = useState('district'); // 'region' | 'district' | 'subdistrict'
  const [regionFilter, setRegionFilter] = useState('all'); // 'all' | 'hki' | 'kln' | 'nt'
  const [activeMetric, setActiveMetric] = useState('none');
  const [basemap, setBasemap] = useState('hk_topo');
  const [measureMode, setMeasureMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [activeDomain, setActiveDomain] = useState('transit');

  const [overlays, setOverlays] = useState({
    mtr: false,
    weather: false,
    light_rail: false,
    bus_stops: false,
    gmb_stops: false,
    live_vehicles: false,
    traffic_incidents: false,
    roadworks: false,
    trunk_routes: false,
    traffic_cctv: false,
    airport: false,
    ev_chargers: false,
    petrol_stations: false,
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
    water_suspensions: false,
    power_outages: false,
    live_news: false,
    weather_cams: false,
    green_stations: false,
    recycling: false,
    nature: false,
    hospitals: false,
    sopc_clinics: false,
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
    buildings: false,
    commercial_buildings: false,
    malls: false,
    restaurants: false,
    religious: false,
    welfare: false,
    gov_orgs: false,
    sports_facilities: false,
    events: false,
    tunnels_bridges: false,
    refuse_stations: false,
    protected_areas: false,
    hk_peaks: false,
    hk_attractions: false,
    hk_geology_history: false,
    hk_geology_map: false,
    hk_history_timelapse: false,
    wind_sun_fengshui: false,
    live_wind_field: false,
    live_weather_radar: false,
    bbq_sites: false,
    rail_construction: false,
    rail_planned: false,
    road_construction: false,
    road_planned: false,
  });

  const [cityPlacesData, setCityPlacesData] = useState({
    buildings: null,
    commercial_buildings: null,
    malls: null,
    restaurants: null,
    religious: null,
    welfare: null,
    gov_orgs: null,
    sports_facilities: null,
  });
  const cityPlacesLoadingRef = useRef({});
  const [cityPlaceFilters, setCityPlaceFilters] = useState({
    buildingsCat: 'all',
    buildingsOc: 'all',
    commercialCat: 'all',
    mallsCat: 'all',
    restaurantsCat: 'all',
    religiousCat: 'all',
    welfareCat: 'all',
    govOrgsCat: 'all',
    sportsFacCat: 'all',
  });
  const [eventsData, setEventsData] = useState(null);
  const [eventCatFilter, setEventCatFilter] = useState('all');
  const [greenRecyclingData, setGreenRecyclingData] = useState(null);
  const [greenCatFilter, setGreenCatFilter] = useState('all');
  const [greenTodayOnly, setGreenTodayOnly] = useState(false);
  const [sopcData, setSopcData] = useState(null);
  const [protectedAreasGeo, setProtectedAreasGeo] = useState(null);
  const [protectedCatFilter, setProtectedCatFilter] = useState('all');
  const [peaksAttractionsData, setPeaksAttractionsData] = useState(null);
  const [futureInfraData, setFutureInfraData] = useState(null);
  const [attractionCatFilter, setAttractionCatFilter] = useState('all');
  const [bbqSitesData, setBbqSitesData] = useState(null);
  const [bbqCatFilter, setBbqCatFilter] = useState('all');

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
  const [gmbStops, setGmbStops] = useState(null);
  const [routeIndex, setRouteIndex] = useState(null);
  const [energyStations, setEnergyStations] = useState(null);
  const [busStopsAll, setBusStopsAll] = useState(null);
  const [lightRailData, setLightRailData] = useState(null);
  const [mtrGeoJson, setMtrGeoJson] = useState(null);
  const [weatherSuite, setWeatherSuite] = useState(null);
  const [trafficData, setTrafficData] = useState(null);
  const [cityLive, setCityLive] = useState(null);
  const [activeScenario, setActiveScenario] = useState(null);
  const [schoolFilters, setSchoolFilters] = useState({ level: 'all', finance: 'all', query: '' });
  const [clinicOpenOnly, setClinicOpenOnly] = useState(false);
  const [selectedTrunkNums, setSelectedTrunkNums] = useState([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [selectedMtrLines, setSelectedMtrLines] = useState(() => ALL_MTR_LINES.map((l) => l.code));
  const [selectedLightRailLines, setSelectedLightRailLines] = useState(() => ALL_LIGHT_RAIL_LINES.map((l) => l.code));
  const [lightRailDir, setLightRailDir] = useState('both'); // 'both' | '1' | '2'

  const [selectedKey, setSelectedKey] = useState(null); // { level, id }
  const [selectedMtrStation, setSelectedMtrStation] = useState(null); // e.g. 'CEN'
  const [selectedRunRouteId, setSelectedRunRouteId] = useState(null);
  const [selectedHikeId, setSelectedHikeId] = useState(null);
  const [selectedHikeObj, setSelectedHikeObj] = useState(null);
  const [showRunningDrawer, setShowRunningDrawer] = useState(false);
  const [showAirportDrawer, setShowAirportDrawer] = useState(false);
  const [showBorderDrawer, setShowBorderDrawer] = useState(false);
  const [showRouteSearchDrawer, setShowRouteSearchDrawer] = useState(false);
  const [showJourneyDrawer, setShowJourneyDrawer] = useState(false);
  const [showWeatherDrawer, setShowWeatherDrawer] = useState(false);
  const [showAlertsDrawer, setShowAlertsDrawer] = useState(false);
  const [alertsTab, setAlertsTab] = useState('news');
  const [showEventsDrawer, setShowEventsDrawer] = useState(false);
  const [showAtlasDrawer, setShowAtlasDrawer] = useState(false);
  const [showTransferDrawer, setShowTransferDrawer] = useState(false);
  const [showPulseDrawer, setShowPulseDrawer] = useState(false);
  const [pulseTab, setPulseTab] = useState('pulse');
  const [pulseMapVehicles, setPulseMapVehicles] = useState([]);
  const [showGuideDrawer, setShowGuideDrawer] = useState(false);
  const [guideTab, setGuideTab] = useState('directory');
  const [showTunnelsDrawer, setShowTunnelsDrawer] = useState(false);
  const [showSopcDrawer, setShowSopcDrawer] = useState(false);
  const [sopcInitSpec, setSopcInitSpec] = useState('med');
  const [sopcInitCluster, setSopcInitCluster] = useState('all');
  const [showLifeMarketDrawer, setShowLifeMarketDrawer] = useState(false);
  const [lifeMarketTab, setLifeMarketTab] = useState('markets');
  const [showEnvSimDrawer, setShowEnvSimDrawer] = useState(false);
  const [envSimConfig, setEnvSimConfig] = useState({
    hour: 12,
    windDeg: 45,
    windKts: 16,
    lat: 22.3193,
    lng: 114.1694,
    dateStr: new Date().toISOString().slice(0, 10),
  });
  const [solarDrawMode, setSolarDrawMode] = useState(false);
  const [solarPolygon, setSolarPolygon] = useState([]);
  const [showPropertyInsightDrawer, setShowPropertyInsightDrawer] = useState(false);
  const [propertyInsightTab, setPropertyInsightTab] = useState('sunlight');
  const [activeRouteOverlay, setActiveRouteOverlay] = useState(null);
  const [requestedRoute, setRequestedRoute] = useState(null);
  const [routeReturnContext, setRouteReturnContext] = useState(null);
  const [activeJourneyOverlay, setActiveJourneyOverlay] = useState(null);
  const [journeyDest, setJourneyDest] = useState(null);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [poiExpanded, setPoiExpanded] = useState(false);
  const [userLocation, setUserLocation] = useState(null); // { lat, lng, accuracy, heading?, speed?, simulated? }
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState(null);
  const [gpsTracking, setGpsTracking] = useState(false);
  const [gpsFollow, setGpsFollow] = useState(false);
  const [showNearbyDrawer, setShowNearbyDrawer] = useState(false);
  const [changelogModal, setChangelogModal] = useState({ open: false, tab: 'changelog' });
  const [hasUnreadVersion, setHasUnreadVersion] = useState(() => {
    try {
      return localStorage.getItem('hk_infomap_seen_ver') !== APP_VERSION;
    } catch {
      return true;
    }
  });

  const handleOpenChangelog = useCallback((tab = 'changelog') => {
    setChangelogModal({ open: true, tab });
    setHasUnreadVersion(false);
    try {
      localStorage.setItem('hk_infomap_seen_ver', APP_VERSION);
    } catch {
      // ignore storage errors
    }
  }, []);

  const gpsWatchIdRef = useRef(null);
  const gpsFollowRef = useRef(false);
  const firstGpsFixRef = useRef(false);
  const userLocationRef = useRef(null);
  userLocationRef.current = userLocation;
  gpsFollowRef.current = gpsFollow;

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

  const loadCityIntelligence = useCallback(async () => {
    try {
      const [ws, td, cl] = await Promise.allSettled([
        fetchWeatherForecastSuite(lang),
        fetchTrafficAndRoadworks(lang),
        fetchCityLiveSnapshot(),
      ]);
      if (ws.status === 'fulfilled' && ws.value) setWeatherSuite(ws.value);
      if (td.status === 'fulfilled' && td.value) setTrafficData(td.value);
      if (cl.status === 'fulfilled' && cl.value) setCityLive(cl.value);
    } catch (err) {
      console.error('City intelligence load failed:', err);
    }
  }, [lang]);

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
    loadCityIntelligence();
    const timer = setInterval(loadCityIntelligence, 3 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadCityIntelligence]);

  useEffect(() => {
    const loadEvents = () => {
      fetchHkEventsSnapshot()
        .then((d) => setEventsData(d))
        .catch(() => {});
    };
    loadEvents();
    const timer = setInterval(loadEvents, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch('./data/hk-fitness-running.json?v=5')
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

    Promise.allSettled([
      fetch('./data/hk-gmb-stops.json?v=1').then((r) => r.json()),
      fetch('./data/hk-route-index.json?v=1').then((r) => r.json()),
      fetch('./data/hk-energy-stations.json?v=1').then((r) => r.json()),
      fetch('./data/hk-bus-stops.json?v=9').then((r) => r.json()),
      fetch('./data/hk-light-rail.json?v=15').then((r) => r.json()),
      fetch('./data/hk-mtr-routes.geojson?v=7').then((r) => r.json()),
    ]).then(([gmbRes, idxRes, engRes, busRes, lrtRes, mtrRes]) => {
      if (gmbRes.status === 'fulfilled') setGmbStops(gmbRes.value);
      if (idxRes.status === 'fulfilled') setRouteIndex(idxRes.value);
      if (engRes.status === 'fulfilled') setEnergyStations(engRes.value);
      if (busRes.status === 'fulfilled') setBusStopsAll(busRes.value);
      if (lrtRes.status === 'fulfilled') setLightRailData(lrtRes.value);
      if (mtrRes.status === 'fulfilled') setMtrGeoJson(mtrRes.value);
    });

    refreshBorderData();
    refreshFlightsData();
  }, [refreshBorderData, refreshFlightsData]);

  const ensureCityPlacesLoaded = useCallback((keys) => {
    const fileMap = {
      buildings: './data/hk-buildings.json?v=1',
      commercial_buildings: './data/hk-commercial-buildings.json?v=1',
      malls: './data/hk-malls.json?v=1',
      restaurants: './data/hk-restaurants.json?v=1',
      religious: './data/hk-religious.json?v=1',
      welfare: './data/hk-welfare.json?v=1',
      gov_orgs: './data/hk-gov-orgs.json?v=1',
      sports_facilities: './data/hk-sports-facilities.json?v=1',
    };
    (keys || []).forEach((k) => {
      const url = fileMap[k];
      if (!url || cityPlacesLoadingRef.current[k]) return;
      cityPlacesLoadingRef.current[k] = true;
      fetch(url)
        .then((r) => r.json())
        .then((arr) => {
          setCityPlacesData((prev) => ({ ...prev, [k]: Array.isArray(arr) ? arr : [] }));
        })
        .catch((err) => {
          cityPlacesLoadingRef.current[k] = false;
          console.error(`Failed to load ${k}:`, err);
        });
    });
  }, []);

  useEffect(() => {
    const activeKeys = ['buildings', 'commercial_buildings', 'malls', 'restaurants', 'religious', 'welfare', 'gov_orgs', 'sports_facilities'].filter(
      (k) => overlays[k] && !cityPlacesData[k]
    );
    if (activeKeys.length) {
      ensureCityPlacesLoaded(activeKeys);
    }
  }, [
    overlays.buildings,
    overlays.commercial_buildings,
    overlays.malls,
    overlays.restaurants,
    overlays.religious,
    overlays.welfare,
    overlays.gov_orgs,
    overlays.sports_facilities,
    cityPlacesData,
    ensureCityPlacesLoaded,
  ]);

  useEffect(() => {
    if (
      (overlays.green_stations || overlays.recycling || overlays.refuse_stations) &&
      !greenRecyclingData &&
      !cityPlacesLoadingRef.current.green_recycling
    ) {
      cityPlacesLoadingRef.current.green_recycling = true;
      fetch('./data/hk-green-recycling.json?v=1')
        .then((r) => r.json())
        .then((d) => setGreenRecyclingData(d))
        .catch(() => {
          cityPlacesLoadingRef.current.green_recycling = false;
        });
    }
  }, [overlays.green_stations, overlays.recycling, overlays.refuse_stations, greenRecyclingData]);

  useEffect(() => {
    fetch('./data/hk-sopc-waiting.json?v=1')
      .then((r) => r.json())
      .then((d) => setSopcData(d))
      .catch(() => {});

    Promise.allSettled([
      fetch('./data/hk-protected-areas.geojson?v=1').then((r) => r.json()),
      fetch('./data/hk-peaks-attractions.json?v=1').then((r) => r.json()),
      fetch('./data/hk-bbq-sites.json?v=1').then((r) => r.json()),
      fetch('./data/hk-future-infra.json?v=2').then((r) => r.json()),
    ]).then(([paRes, pkRes, bbqRes, fiRes]) => {
      if (paRes.status === 'fulfilled') setProtectedAreasGeo(paRes.value);
      if (pkRes.status === 'fulfilled') setPeaksAttractionsData(pkRes.value);
      if (bbqRes.status === 'fulfilled') setBbqSitesData(bbqRes.value);
      if (fiRes.status === 'fulfilled') setFutureInfraData(fiRes.value);
    });
  }, []);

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

  const closeAllDrawers = useCallback(() => {
    setSelectedPoi(null);
    setSelectedKey(null);
    setSelectedMtrStation(null);
    setShowNearbyDrawer(false);
    setShowRunningDrawer(false);
    setShowAirportDrawer(false);
    setShowBorderDrawer(false);
    setShowRouteSearchDrawer(false);
    setShowJourneyDrawer(false);
    setShowWeatherDrawer(false);
    setShowAlertsDrawer(false);
    setShowEventsDrawer(false);
    setShowAtlasDrawer(false);
    setShowTransferDrawer(false);
    setShowPulseDrawer(false);
    setShowGuideDrawer(false);
    setShowTunnelsDrawer(false);
    setShowSopcDrawer(false);
    setShowLifeMarketDrawer(false);
    setShowEnvSimDrawer(false);
    setShowPropertyInsightDrawer(false);
    setSolarDrawMode(false);
  }, []);

  const handleSelectEntity = useCallback((entity) => {
    if (!entity) return;
    closeAllDrawers();
    setSelectedKey({ level: entity.level, id: entity.id });
    if (entity.level === 'subdistrict') {
      setGeoLevel('subdistrict');
      setFlyTarget({ center: [entity.lat, entity.lng], zoom: 14, ts: Date.now() });
    } else if (entity.level === 'region') {
      setFlyTarget({ center: entity.center, zoom: entity.zoom || 12, ts: Date.now() });
    } else if (entity.center) {
      setFlyTarget({ center: entity.center, zoom: 13, ts: Date.now() });
    }
  }, [closeAllDrawers]);

  const handleSelectMtrStation = useCallback((code) => {
    const stLines = ALL_MTR_LINES.filter(
      (l) => l.stations.includes(code) || l.branches?.some((b) => b.includes(code))
    ).map((l) => l.code);
    if (stLines.length) {
      setSelectedMtrLines((prev) => {
        if (!prev?.length) return ALL_MTR_LINES.map((l) => l.code);
        const missing = stLines.filter((c) => !prev.includes(c));
        return missing.length ? [...prev, ...missing] : prev;
      });
    }
    if (!code) return;
    closeAllDrawers();
    setSelectedMtrStation(code);
    setPoiExpanded(false);
    setActiveView('map');
    setOverlays((prev) => (prev.mtr ? prev : { ...prev, mtr: true }));
    const st = MTR_STATIONS[code];
    if (st) {
      setFlyTarget({ center: [st.lat, st.lng], zoom: 14, ts: Date.now() });
    }
  }, [closeAllDrawers]);

  const handleOpenRunningDrawer = useCallback(() => {
    const next = !showRunningDrawer;
    closeAllDrawers();
    if (next) {
      setShowRunningDrawer(true);
      setOverlays((prev) => ({ ...prev, running_routes: true }));
    }
    setActiveView('map');
  }, [showRunningDrawer, closeAllDrawers]);

  const handleOpenAirportDrawer = useCallback(() => {
    const next = !showAirportDrawer;
    closeAllDrawers();
    if (next) {
      setShowAirportDrawer(true);
      setOverlays((prev) => ({ ...prev, airport: true }));
      setFlyTarget({ center: [22.3145, 113.9365], zoom: 14, ts: Date.now() });
    }
    setActiveView('map');
  }, [showAirportDrawer, closeAllDrawers]);

  const handleOpenBorderDrawer = useCallback(() => {
    const next = !showBorderDrawer;
    closeAllDrawers();
    if (next) {
      setShowBorderDrawer(true);
      setOverlays((prev) => ({ ...prev, border_ports: true }));
      setFlyTarget({ center: [22.46, 114.08], zoom: 11, ts: Date.now() });
    }
    setActiveView('map');
  }, [showBorderDrawer, closeAllDrawers]);

  const handleOpenRouteSearch = useCallback(() => {
    const next = !showRouteSearchDrawer;
    closeAllDrawers();
    setRouteReturnContext(null);
    setRequestedRoute(null);
    if (next) {
      setShowRouteSearchDrawer(true);
    } else {
      setActiveRouteOverlay(null);
    }
    setActiveView('map');
  }, [showRouteSearchDrawer, closeAllDrawers]);

  const handleInspectRoute = useCallback(
    (req) => {
      if (!req?.route) return;
      const returnCtx =
        req.returnContext ||
        (selectedPoi
          ? {
              type: 'poi',
              poi: selectedPoi,
              label:
                lang === 'zh'
                  ? selectedPoi.name_zh || selectedPoi.zh || selectedPoi.name || ''
                  : selectedPoi.name_en || selectedPoi.en || selectedPoi.name || '',
            }
          : selectedMtrStation
          ? {
              type: 'mtr',
              stationCode: selectedMtrStation,
              label: MTR_STATIONS[selectedMtrStation]
                ? lang === 'zh'
                  ? `${MTR_STATIONS[selectedMtrStation].name_zh}站`
                  : `${MTR_STATIONS[selectedMtrStation].name_en} Stn`
                : selectedMtrStation,
            }
          : showAirportDrawer
          ? {
              type: 'airport',
              label: lang === 'zh' ? '香港國際機場' : 'HK Intl Airport',
            }
          : null);
      closeAllDrawers();
      setRouteReturnContext(returnCtx);
      setRequestedRoute({ ...req, ts: Date.now() });
      setShowRouteSearchDrawer(true);
      setActiveView('map');
    },
    [closeAllDrawers, selectedPoi, selectedMtrStation, showAirportDrawer, lang]
  );

  const handleReturnFromRoute = useCallback(() => {
    const ctx = routeReturnContext;
    setActiveRouteOverlay(null);
    setRequestedRoute(null);
    setShowRouteSearchDrawer(false);
    setRouteReturnContext(null);
    if (ctx?.type === 'poi' && ctx.poi) {
      setSelectedPoi(ctx.poi);
      const lat = Number(ctx.poi.lat);
      const lng = Number(ctx.poi.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setFlyTarget({ center: [lat, lng], zoom: 16, ts: Date.now() });
      }
    } else if (ctx?.type === 'mtr' && ctx.stationCode) {
      setSelectedMtrStation(ctx.stationCode);
      const st = MTR_STATIONS[ctx.stationCode];
      if (st) setFlyTarget({ center: [st.lat, st.lng], zoom: 14, ts: Date.now() });
    } else if (ctx?.type === 'airport') {
      setShowAirportDrawer(true);
      setFlyTarget({ center: [22.3145, 113.9365], zoom: 14, ts: Date.now() });
    }
  }, [routeReturnContext]);

  const handleOpenJourneyPlanner = useCallback(() => {
    const next = !showJourneyDrawer;
    closeAllDrawers();
    if (next) {
      setShowJourneyDrawer(true);
    } else {
      setActiveJourneyOverlay(null);
    }
    setActiveView('map');
  }, [showJourneyDrawer, closeAllDrawers]);

  const handlePlanJourneyTo = useCallback((destObj) => {
    if (!destObj) return;
    closeAllDrawers();
    setJourneyDest(destObj);
    setShowJourneyDrawer(true);
    setActiveView('map');
  }, [closeAllDrawers]);

  const handleOpenWeatherDrawer = useCallback(() => {
    const next = !showWeatherDrawer;
    closeAllDrawers();
    if (next) {
      setShowWeatherDrawer(true);
      setOverlays((prev) => ({ ...prev, weather: true, weather_cams: true }));
    }
    setActiveView('map');
  }, [showWeatherDrawer, closeAllDrawers]);

  const handleOpenAlertsDrawer = useCallback((requestedTab = 'news') => {
    const targetTab = typeof requestedTab === 'string' ? requestedTab : 'news';
    const next = !(showAlertsDrawer && alertsTab === targetTab);
    closeAllDrawers();
    if (next) {
      setAlertsTab(targetTab);
      setShowAlertsDrawer(true);
      if (targetTab === 'news') {
        setOverlays((prev) => ({ ...prev, live_news: true }));
      } else {
        setOverlays((prev) => ({
          ...prev,
          traffic_incidents: true,
          roadworks: true,
          water_suspensions: true,
          power_outages: true,
        }));
      }
    }
    setActiveView('map');
  }, [showAlertsDrawer, alertsTab, closeAllDrawers]);

  const handleOpenEventsDrawer = useCallback(() => {
    const next = !showEventsDrawer;
    closeAllDrawers();
    if (next) {
      setShowEventsDrawer(true);
      setOverlays((prev) => ({ ...prev, events: true }));
    }
    setActiveView('map');
  }, [showEventsDrawer, closeAllDrawers]);

  const handleOpenAtlasDrawer = useCallback(() => {
    const next = !showAtlasDrawer;
    closeAllDrawers();
    if (next) {
      setShowAtlasDrawer(true);
    }
    setActiveView('map');
  }, [showAtlasDrawer, closeAllDrawers]);

  const handleOpenTransferDrawer = useCallback(() => {
    const next = !showTransferDrawer;
    closeAllDrawers();
    if (next) {
      setShowTransferDrawer(true);
    }
    setActiveView('map');
  }, [showTransferDrawer, closeAllDrawers]);

  const handleOpenPulseDrawer = useCallback((requestedTab = 'pulse') => {
    const targetTab = typeof requestedTab === 'string' ? requestedTab : 'pulse';
    const next = !(showPulseDrawer && pulseTab === targetTab);
    closeAllDrawers();
    if (next) {
      setPulseTab(targetTab);
      setShowPulseDrawer(true);
    }
    setActiveView('map');
  }, [showPulseDrawer, pulseTab, closeAllDrawers]);

  const handleOpenGuideDrawer = useCallback((requestedTab = 'directory') => {
    const targetTab = typeof requestedTab === 'string' ? requestedTab : 'directory';
    const next = !(showGuideDrawer && guideTab === targetTab);
    closeAllDrawers();
    if (next) {
      setGuideTab(targetTab);
      setShowGuideDrawer(true);
    }
    setActiveView('map');
  }, [showGuideDrawer, guideTab, closeAllDrawers]);

  const handleOpenLifeMarketDrawer = useCallback((tab = 'markets') => {
    const next = !(showLifeMarketDrawer && lifeMarketTab === tab);
    closeAllDrawers();
    if (next) {
      setLifeMarketTab(tab);
      setShowLifeMarketDrawer(true);
    }
    setActiveView('map');
  }, [showLifeMarketDrawer, lifeMarketTab, closeAllDrawers]);

  const handleOpenEnvSimDrawer = useCallback(() => {
    const next = !showEnvSimDrawer;
    closeAllDrawers();
    if (next) {
      setShowEnvSimDrawer(true);
    }
    setActiveView('map');
  }, [showEnvSimDrawer, closeAllDrawers]);

  const handleOpenPropertyInsightDrawer = useCallback((tab = 'sunlight') => {
    const next = !(showPropertyInsightDrawer && propertyInsightTab === tab);
    closeAllDrawers();
    if (next) {
      setPropertyInsightTab(tab);
      setShowPropertyInsightDrawer(true);
    }
    setActiveView('map');
  }, [showPropertyInsightDrawer, propertyInsightTab, closeAllDrawers]);

  const handleFocusEvent = useCallback((ev) => {
    if (!ev) return;
    setActiveView('map');
    setOverlays((prev) => (prev.events ? prev : { ...prev, events: true }));
    if (Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
      setFlyTarget({ center: [ev.lat, ev.lng], zoom: 16, ts: Date.now() });
    }
    setSelectedPoi({
      ...ev,
      name_zh: ev.titleZh,
      name_en: ev.titleEn,
      address_zh: ev.venueZh,
      address_en: ev.venueEn,
      overlayKey: 'events',
    });
  }, []);

  const handleOpenTunnelsDrawer = useCallback(() => {
    const next = !showTunnelsDrawer;
    closeAllDrawers();
    if (next) {
      setShowTunnelsDrawer(true);
      setOverlays((prev) => ({ ...prev, tunnels_bridges: true }));
    }
    setActiveView('map');
  }, [showTunnelsDrawer, closeAllDrawers]);

  const handleFocusCrossing = useCallback((it) => {
    if (!it) return;
    setActiveView('map');
    setOverlays((prev) => (prev.tunnels_bridges ? prev : { ...prev, tunnels_bridges: true }));
    if (Number.isFinite(it.lat) && Number.isFinite(it.lng)) {
      setFlyTarget({ center: [it.lat, it.lng], zoom: 14, ts: Date.now() });
    }
    setSelectedPoi({
      ...it,
      name_zh: it.zh,
      name_en: it.en,
      address_zh: `${it.connectsZh} (${it.routeNum})`,
      address_en: `${it.connectsEn} (${it.routeNum})`,
      overlayKey: 'tunnels_bridges',
    });
  }, []);

  const handleOpenSopcDrawer = useCallback(
    (spec = 'med', cluster = 'all') => {
      const openingSpecific = typeof spec === 'string' && (spec !== 'med' || cluster !== 'all');
      const next = openingSpecific ? true : !showSopcDrawer;
      closeAllDrawers();
      if (next) {
        if (typeof spec === 'string') setSopcInitSpec(spec);
        if (typeof cluster === 'string') setSopcInitCluster(cluster);
        setShowSopcDrawer(true);
        setOverlays((prev) => ({ ...prev, hospitals: true, sopc_clinics: true }));
      }
      setActiveView('map');
    },
    [showSopcDrawer, closeAllDrawers]
  );

  const handleSelectRunRoute = useCallback((route) => {
    if (!route) return;
    closeAllDrawers();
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
  }, [closeAllDrawers]);

  const handleSelectHike = useCallback((hike) => {
    if (!hike) {
      setSelectedHikeId(null);
      setSelectedHikeObj(null);
      return;
    }
    closeAllDrawers();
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
  }, [closeAllDrawers]);

  const handleEnableRunnerKit = useCallback(() => {
    setOverlays((prev) => ({
      ...prev,
      running_routes: true,
      toilets: true,
      supply_stations: true,
      water_free: true,
      water_paid: true,
      sports_grounds: true,
      sports_facilities: true,
      fitness_247: true,
      sports_lockers: true,
    }));
  }, []);

  const startGpsWatch = useCallback(
    ({ openDrawer = false, recenter = false } = {}) => {
      if (!navigator.geolocation) {
        if (openDrawer) {
          setLocError(
            lang === 'zh'
              ? '此瀏覽器不支援 GPS 定位，請改用模擬地點或更新瀏覽器。'
              : 'Geolocation is not supported by this browser.'
          );
        }
        return;
      }

      if (gpsWatchIdRef.current != null) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }

      if (recenter) {
        firstGpsFixRef.current = true;
        gpsFollowRef.current = true;
        setGpsFollow(true);
        setLocLoading(true);
      }

      const id = navigator.geolocation.watchPosition(
        (pos) => {
          const loc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            heading: pos.coords.heading,
            speed: pos.coords.speed,
            ts: Date.now(),
            simulated: false,
          };
          setUserLocation(loc);
          setGpsTracking(true);
          setLocLoading(false);
          setLocError(null);

          if (firstGpsFixRef.current) {
            firstGpsFixRef.current = false;
            setFlyTarget({ center: [loc.lat, loc.lng], zoom: 15, ts: Date.now() });
          } else if (gpsFollowRef.current) {
            setFlyTarget({ center: [loc.lat, loc.lng], panOnly: true, ts: Date.now() });
          }
        },
        (err) => {
          setLocLoading(false);
          setGpsTracking(false);
          if (openDrawer || !userLocationRef.current) {
            setLocError(
              lang === 'zh'
                ? err.code === 1
                  ? '定位權限被拒絕。請於瀏覽器設定允許位置存取，或直接點選香港熱門地點體驗附近實時數據。'
                  : '暫時未能取得 GPS 訊號，請稍後重試。'
                : err.message || 'Unable to retrieve your location.'
            );
            setUserLocation((prev) =>
              prev || { lat: 22.2819, lng: 114.1582, accuracy: 80, simulated: true }
            );
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 4000 }
      );
      gpsWatchIdRef.current = id;
    },
    [lang]
  );

  // Automatically start continuous device GPS tracking on mount if permission is already granted
  useEffect(() => {
    let active = true;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((perm) => {
          if (active && perm.state === 'granted' && gpsWatchIdRef.current == null) {
            startGpsWatch({ openDrawer: false, recenter: false });
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      if (gpsWatchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, [startGpsWatch]);

  const handleLocateMe = useCallback(
    (justOpenIfCached = false) => {
      closeAllDrawers();
      setShowNearbyDrawer(true);
      setActiveView('map');
      setLocError(null);
      setGpsFollow(true);
      gpsFollowRef.current = true;

      if (justOpenIfCached && userLocation) {
        setFlyTarget({ center: [userLocation.lat, userLocation.lng], zoom: 15, ts: Date.now() });
        if (gpsWatchIdRef.current == null && !userLocation.simulated) {
          startGpsWatch({ openDrawer: true, recenter: false });
        }
        return;
      }

      if (gpsWatchIdRef.current != null && userLocation && !userLocation.simulated) {
        setFlyTarget({ center: [userLocation.lat, userLocation.lng], zoom: 15, ts: Date.now() });
        return;
      }

      startGpsWatch({ openDrawer: true, recenter: true });
    },
    [closeAllDrawers, startGpsWatch, userLocation]
  );

  const handleSimulateLocation = useCallback((lat, lng) => {
    if (gpsWatchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsTracking(false);
    setGpsFollow(false);
    gpsFollowRef.current = false;
    setLocError(null);
    closeAllDrawers();
    setUserLocation({ lat, lng, accuracy: 50, simulated: true });
    setShowNearbyDrawer(true);
    setActiveView('map');
    setFlyTarget({ center: [lat, lng], zoom: 15, ts: Date.now() });
  }, [closeAllDrawers]);

  const applyScenarioMode = useCallback(
    (modeId) => {
      const clearAllOverlays = (prev) => {
        const next = {};
        Object.keys(prev).forEach((k) => {
          next[k] = false;
        });
        return next;
      };

      // Clicking the already-active scenario (or 'clear') turns it OFF cleanly
      if (modeId === 'clear' || activeScenario === modeId) {
        setActiveScenario(null);
        closeAllDrawers();
        setOverlays(clearAllOverlays);
        return;
      }

      setActiveScenario(modeId);
      setActiveView('map');
      closeAllDrawers();

      if (modeId === 'overview') {
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          mtr: true,
          weather: true,
          tunnels_bridges: true,
        }));
      } else if (modeId === 'transit') {
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          mtr: true,
          light_rail: true,
          trunk_routes: true,
          tunnels_bridges: true,
          live_vehicles: true,
        }));
      } else if (modeId === 'weather') {
        setShowWeatherDrawer(true);
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          live_wind_field: true,
          weather_cams: true,
          aqhi: true,
        }));
      } else if (modeId === 'alerts') {
        setShowAlertsDrawer(true);
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          live_news: true,
          traffic_incidents: true,
          roadworks: true,
          water_suspensions: true,
          power_outages: true,
        }));
      } else if (modeId === 'medical') {
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          hospitals: true,
          private_hospitals: true,
          clinics: true,
          aed: true,
        }));
      } else if (modeId === 'energy') {
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          petrol_stations: true,
          ev_chargers: true,
          carparks: true,
        }));
      } else if (modeId === 'borders') {
        setShowBorderDrawer(true);
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          border_ports: true,
          airport: true,
          mtr: true,
        }));
        setFlyTarget({ center: [22.42, 114.05], zoom: 11, ts: Date.now() });
      } else if (modeId === 'heritage') {
        setOverlays((p) => ({
          ...clearAllOverlays(p),
          hk_geology_map: true,
          hk_geology_history: true,
        }));
        setFlyTarget({ center: [22.34, 114.16], zoom: 11, ts: Date.now() });
      }
    },
    [activeScenario, closeAllDrawers]
  );

  // Unified tool launcher shared by CivicHubView (Explore Hub) and LeftControlPanel (Map Layer Studio)
  const handleLaunchTool = useCallback(
    (toolId) => {
      if (toolId === 'view_analytics') {
        setActiveView('analytics');
        return;
      }
      if (toolId === 'view_compare') {
        setActiveView('compare');
        return;
      }
      if (toolId === 'view_finder') {
        setActiveView('finder');
        return;
      }
      setActiveView('map');
      switch (toolId) {
        case 'pulse_city':
          handleOpenPulseDrawer('pulse');
          break;
        case 'pulse_mtr':
          handleOpenPulseDrawer('mtr');
          break;
        case 'pulse_board':
          handleOpenPulseDrawer('board');
          break;
        case 'pulse_stats':
          handleOpenPulseDrawer('stats');
          break;
        case 'guide_directory':
          handleOpenGuideDrawer('directory');
          break;
        case 'guide_changes':
          handleOpenGuideDrawer('changes');
          break;
        case 'guide_report':
          handleOpenGuideDrawer('report');
          break;
        case 'guide_districts':
          handleOpenGuideDrawer('districts');
          break;
        case 'guide_landmarks':
          handleOpenGuideDrawer('landmarks');
          break;
        case 'future_infra_all':
          closeAllDrawers();
          setOverlays((prev) => ({
            ...prev,
            rail_construction: true,
            rail_planned: true,
            road_construction: true,
            road_planned: true,
          }));
          setFlyTarget({ center: [22.36, 114.11], zoom: 11, ts: Date.now() });
          break;
        case 'route':
          handleOpenRouteSearch();
          break;
        case 'journey':
          handleOpenJourneyPlanner();
          break;
        case 'transfer':
          handleOpenTransferDrawer();
          break;
        case 'tunnels':
          handleOpenTunnelsDrawer();
          break;
        case 'border':
          handleOpenBorderDrawer();
          break;
        case 'airport':
          handleOpenAirportDrawer();
          break;
        case 'weather':
          handleOpenWeatherDrawer();
          break;
        case 'envsim':
          handleOpenEnvSimDrawer();
          break;
        case 'alerts_news':
          handleOpenAlertsDrawer('news');
          break;
        case 'alerts_incidents':
          handleOpenAlertsDrawer('incidents');
          break;
        case 'sopc_price':
          handleOpenSopcDrawer('private_price', 'all');
          break;
        case 'sopc_wait':
          handleOpenSopcDrawer('med', 'all');
          break;
        case 'lifemarket_markets':
          handleOpenLifeMarketDrawer('markets');
          break;
        case 'lifemarket_cpi':
          handleOpenLifeMarketDrawer('cpi');
          break;
        case 'lifemarket_dining':
          handleOpenLifeMarketDrawer('dining');
          break;
        case 'lifemarket_calendar':
          handleOpenLifeMarketDrawer('calendar');
          break;
        case 'property_sunlight':
          handleOpenPropertyInsightDrawer('sunlight');
          break;
        case 'property_check':
          handleOpenPropertyInsightDrawer('check');
          break;
        case 'property_hos':
          handleOpenPropertyInsightDrawer('hos');
          break;
        case 'nearby':
          handleLocateMe(false);
          break;
        case 'events':
          handleOpenEventsDrawer();
          break;
        case 'running':
          handleOpenRunningDrawer();
          break;
        case 'atlas':
          handleOpenAtlasDrawer();
          break;
        default:
          break;
      }
    },
    [
      handleOpenPulseDrawer,
      handleOpenGuideDrawer,
      handleOpenRouteSearch,
      handleOpenJourneyPlanner,
      handleOpenTransferDrawer,
      handleOpenTunnelsDrawer,
      handleOpenBorderDrawer,
      handleOpenAirportDrawer,
      handleOpenWeatherDrawer,
      handleOpenEnvSimDrawer,
      handleOpenAlertsDrawer,
      handleOpenSopcDrawer,
      handleOpenLifeMarketDrawer,
      handleOpenPropertyInsightDrawer,
      handleLocateMe,
      handleOpenEventsDrawer,
      handleOpenRunningDrawer,
      handleOpenAtlasDrawer,
      closeAllDrawers,
    ]
  );

  const handleOpenDomainOnMap = useCallback((domainId) => {
    setActiveDomain(domainId);
    setActiveView('map');
    setDesktopSidebarCollapsed(false);
    setSidebarOpen(true);
  }, []);

  const handleToggleMtrLine = useCallback((code) => {
    setOverlays((prev) => (prev.mtr ? prev : { ...prev, mtr: true }));
    const allCodes = ALL_MTR_LINES.map((l) => l.code);
    setSelectedMtrLines((prev) => {
      if (prev.length === allCodes.length) {
        return [code];
      }
      const next = prev.includes(code)
        ? prev.filter((c) => c !== code)
        : [...prev, code];
      return next.length === 0 ? allCodes : next;
    });
  }, []);

  const handleSelectAllMtrLines = useCallback(() => {
    setSelectedMtrLines(ALL_MTR_LINES.map((l) => l.code));
  }, []);

  const handleToggleLightRailLine = useCallback((code) => {
    setOverlays((prev) => (prev.light_rail ? prev : { ...prev, light_rail: true }));
    const allCodes = ALL_LIGHT_RAIL_LINES.map((l) => l.code);
    setSelectedLightRailLines((prev) => {
      if (prev.length === allCodes.length) {
        return [code];
      }
      const next = prev.includes(code)
        ? prev.filter((c) => c !== code)
        : [...prev, code];
      return next.length === 0 ? allCodes : next;
    });
  }, []);

  const handleSelectAllLightRailLines = useCallback(() => {
    setSelectedLightRailLines(ALL_LIGHT_RAIL_LINES.map((l) => l.code));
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
      } else if (action === 'forecast') {
        handleOpenWeatherDrawer();
      } else if (action === 'alerts') {
        handleOpenAlertsDrawer();
      } else if (action === 'energy') {
        setActiveView('map');
        setOverlays((p) => ({ ...p, petrol_stations: true, ev_chargers: true }));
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
    [handleOpenAirportDrawer, handleOpenBorderDrawer, handleOpenWeatherDrawer, handleOpenAlertsDrawer]
  );

  const handleSelectPoi = useCallback((poi) => {
    if (!poi) return;
    setSelectedPoi(poi);
    setPoiExpanded(false);
  }, []);

  const handleFocusPoi = useCallback((lat, lng, overlayKey, poiData = null) => {
    if (overlayKey && overlayKey !== 'als_place') {
      setOverlays((prev) => (prev[overlayKey] ? prev : { ...prev, [overlayKey]: true }));
    }
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setFlyTarget({ center: [lat, lng], zoom: 16, ts: Date.now() });
    }
    if (poiData) {
      setSelectedPoi({ ...poiData, lat, lng, overlayKey });
      setPoiExpanded(false);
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

  const activeDrawer = selectedPoi
    ? 'poi'
    : showRouteSearchDrawer
    ? 'route'
    : showJourneyDrawer
    ? 'journey'
    : showWeatherDrawer
    ? 'weather'
    : showAlertsDrawer
    ? 'alerts'
    : showEventsDrawer
    ? 'events'
    : showAtlasDrawer
    ? 'atlas'
    : showTransferDrawer
    ? 'transfer'
    : showPulseDrawer
    ? 'pulse'
    : showGuideDrawer
    ? 'guide'
    : showTunnelsDrawer
    ? 'tunnels'
    : showSopcDrawer
    ? 'sopc'
    : showLifeMarketDrawer
    ? 'lifemarket'
    : showEnvSimDrawer
    ? 'envsim'
    : showPropertyInsightDrawer
    ? 'property'
    : showBorderDrawer
    ? 'border'
    : showAirportDrawer
    ? 'airport'
    : showRunningDrawer
    ? 'running'
    : showNearbyDrawer
    ? 'nearby'
    : null;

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
        weatherSuite={weatherSuite}
        trafficData={trafficData}
        cityLive={cityLive}
        loadingLive={loadingLive}
        onRefreshLive={() => {
          loadLive();
          loadCityIntelligence();
        }}
        territorySummary={territorySummary}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        sidebarOpen={sidebarOpen}
        desktopSidebarCollapsed={desktopSidebarCollapsed}
        onToggleDesktopSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
        onQuickAction={handleTopBarQuickAction}
        activeDrawer={activeDrawer}
        onOpenWeatherDrawer={handleOpenWeatherDrawer}
        onOpenAlertsDrawer={handleOpenAlertsDrawer}
        onOpenTransferDrawer={handleOpenTransferDrawer}
        onOpenPulseDrawer={handleOpenPulseDrawer}
        onOpenGuideDrawer={handleOpenGuideDrawer}
        onOpenTunnelsDrawer={handleOpenTunnelsDrawer}
        onOpenChangelog={handleOpenChangelog}
        hasUnreadVersion={hasUnreadVersion}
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
            activeScenario={activeScenario}
            onSelectScenarioMode={applyScenarioMode}
            onSelectEntity={handleSelectEntity}
            onSelectMtrStation={handleSelectMtrStation}
            onLaunchTool={handleLaunchTool}
            onOpenChangelog={handleOpenChangelog}
            sopcData={sopcData}
            protectedAreasGeo={protectedAreasGeo}
            protectedCatFilter={protectedCatFilter}
            setProtectedCatFilter={setProtectedCatFilter}
            peaksAttractionsData={peaksAttractionsData}
            futureInfraData={futureInfraData}
            attractionCatFilter={attractionCatFilter}
            setAttractionCatFilter={setAttractionCatFilter}
            bbqSitesData={bbqSitesData}
            bbqCatFilter={bbqCatFilter}
            setBbqCatFilter={setBbqCatFilter}
            eventsData={eventsData}
            eventCatFilter={eventCatFilter}
            setEventCatFilter={setEventCatFilter}
            greenRecyclingData={greenRecyclingData}
            greenCatFilter={greenCatFilter}
            setGreenCatFilter={setGreenCatFilter}
            greenTodayOnly={greenTodayOnly}
            setGreenTodayOnly={setGreenTodayOnly}
            selectedTrunkNums={selectedTrunkNums}
            onToggleTrunkNum={handleToggleTrunkNum}
            onSelectAllTrunks={handleSelectAllTrunks}
            selectedMtrLines={selectedMtrLines}
            onToggleMtrLine={handleToggleMtrLine}
            onSelectAllMtrLines={handleSelectAllMtrLines}
            selectedLightRailLines={selectedLightRailLines}
            onToggleLightRailLine={(code) => {
              setLightRailDir('both');
              handleToggleLightRailLine(code);
            }}
            onSelectAllLightRailLines={() => {
              setLightRailDir('both');
              handleSelectAllLightRailLines();
            }}
            lightRailDir={lightRailDir}
            setLightRailDir={setLightRailDir}
            cityPlacesData={cityPlacesData}
            cityPlaceFilters={cityPlaceFilters}
            setCityPlaceFilters={setCityPlaceFilters}
            onEnsureCityPlacesLoaded={ensureCityPlacesLoaded}
            busStops={busStopsAll}
            gmbStops={gmbStops}
            lightRailData={lightRailData}
            fitnessData={fitnessData}
            energyStations={energyStations}
            borderData={borderData}
            airportData={airportData}
            activeDomain={activeDomain}
            onChangeDomain={setActiveDomain}
            onFocusPoi={handleFocusPoi}
            sidebarOpen={sidebarOpen}
            desktopCollapsed={desktopSidebarCollapsed}
            onCloseSidebar={() => setSidebarOpen(false)}
          />

          <HKMapCanvas
            lang={lang}
            geoLevel={geoLevel}
            regionFilter={regionFilter}
            activeMetric={activeMetric}
            setActiveMetric={setActiveMetric}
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
            gmbStops={gmbStops}
            energyStations={energyStations}
            trafficData={trafficData}
            cityLive={cityLive}
            cityPlacesData={cityPlacesData}
            cityPlaceFilters={cityPlaceFilters}
            eventsData={eventsData}
            eventCatFilter={eventCatFilter}
            greenRecyclingData={greenRecyclingData}
            greenCatFilter={greenCatFilter}
            greenTodayOnly={greenTodayOnly}
            sopcData={sopcData}
            protectedAreasGeo={protectedAreasGeo}
            protectedCatFilter={protectedCatFilter}
            peaksAttractionsData={peaksAttractionsData}
            futureInfraData={futureInfraData}
            attractionCatFilter={attractionCatFilter}
            bbqSitesData={bbqSitesData}
            bbqCatFilter={bbqCatFilter}
            activeRouteOverlay={activeRouteOverlay}
            pulseMapVehicles={pulseMapVehicles}
            activeJourneyOverlay={activeJourneyOverlay}
            schoolFilters={schoolFilters}
            clinicOpenOnly={clinicOpenOnly}
            selectedEntity={selectedEntity}
            selectedMtrStation={selectedMtrStation}
            selectedPoi={selectedPoi}
            selectedRunRouteId={selectedRunRouteId}
            selectedHikeId={selectedHikeId}
            selectedHikeObj={selectedHikeObj}
            userLocation={userLocation}
            locLoading={locLoading}
            gpsTracking={gpsTracking}
            gpsFollow={gpsFollow}
            onPauseGpsFollow={() => setGpsFollow(false)}
            showNearbyDrawer={showNearbyDrawer}
            showRunningDrawer={showRunningDrawer}
            showAirportDrawer={showAirportDrawer}
            showBorderDrawer={showBorderDrawer}
            showRouteSearchDrawer={showRouteSearchDrawer}
            showJourneyDrawer={showJourneyDrawer}
            showWeatherDrawer={showWeatherDrawer}
            showAlertsDrawer={showAlertsDrawer}
            onLocateMe={handleLocateMe}
            onOpenRunningDrawer={handleOpenRunningDrawer}
            onOpenAirportDrawer={handleOpenAirportDrawer}
            onOpenBorderDrawer={handleOpenBorderDrawer}
            onOpenRouteSearch={handleOpenRouteSearch}
            onOpenJourneyPlanner={handleOpenJourneyPlanner}
            onOpenWeatherDrawer={handleOpenWeatherDrawer}
            onOpenAlertsDrawer={handleOpenAlertsDrawer}
            selectedTrunkNums={selectedTrunkNums}
            onToggleTrunkNum={handleToggleTrunkNum}
            onSelectAllTrunks={handleSelectAllTrunks}
            selectedMtrLines={selectedMtrLines}
            selectedLightRailLines={selectedLightRailLines}
            lightRailDir={lightRailDir}
            onSelectRunRoute={handleSelectRunRoute}
            onSelectEntity={handleSelectEntity}
            onSelectMtrStation={handleSelectMtrStation}
            onSelectPoi={handleSelectPoi}
            poiExpanded={poiExpanded}
            onExpandPoi={() => {
              setSidebarOpen(false);
              setPoiExpanded(true);
            }}
            flyTarget={flyTarget}
            envSimConfig={envSimConfig}
            solarDrawMode={solarDrawMode}
            solarPolygon={solarPolygon}
            onAddSolarVertex={(pt) => setSolarPolygon((prev) => [...prev, pt])}
          />

          {selectedPoi && poiExpanded && (
            <ErrorBoundary
              resetKey={`${selectedPoi.overlayKey || ''}-${selectedPoi.id || selectedPoi.zh || selectedPoi.name_zh || ''}`}
              onClose={() => {
                setSelectedPoi(null);
                setPoiExpanded(false);
              }}
            >
              <PoiDetailDrawer
                lang={lang}
                liveData={liveData}
                weatherCams={cityLive?.weatherCams}
                poi={selectedPoi}
                userLocation={userLocation}
                districts={enrichedDistricts}
                subdistricts={enrichedSubdistricts}
                fuelPrices={cityLive?.fuelPrices}
                busStops={busStopsAll}
                gmbStops={gmbStops}
                fitnessData={fitnessData}
                supportData={supportData}
                carparks={liveData?.carparks}
                eventsData={eventsData}
                trafficData={trafficData}
                sopcData={sopcData}
                hasReturnDrawer={Boolean(
                  showRouteSearchDrawer ||
                    showJourneyDrawer ||
                    showWeatherDrawer ||
                    showAlertsDrawer ||
                    showEventsDrawer ||
                    showTunnelsDrawer ||
                    showSopcDrawer ||
                    showBorderDrawer ||
                    showAirportDrawer ||
                    showRunningDrawer ||
                    showNearbyDrawer ||
                    selectedMtrStation ||
                    selectedEntity
                )}
                onSelectMtrStation={handleSelectMtrStation}
                onInspectRoute={handleInspectRoute}
                onFocusPoi={handleFocusPoi}
                onOpenSopcDrawer={handleOpenSopcDrawer}
                onEnableNearbyOverlays={(keys) =>
                  setOverlays((p) => {
                    const next = { ...p };
                    keys.forEach((k) => {
                      next[k] = true;
                    });
                    return next;
                  })
                }
                onSimulateLocation={handleSimulateLocation}
                onPlanJourneyTo={handlePlanJourneyTo}
                onRecenter={(lat, lng) => setFlyTarget({ center: [lat, lng], zoom: 17, ts: Date.now() })}
                onClose={() => {
                  setSelectedPoi(null);
                  setPoiExpanded(false);
                }}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && showEventsDrawer && (
            <EventsDrawer
              lang={lang}
              eventsData={eventsData}
              trafficData={trafficData}
              onFocusEvent={handleFocusEvent}
              onSelectMtrStation={handleSelectMtrStation}
              onClose={() => setShowEventsDrawer(false)}
            />
          )}

          {!selectedPoi && !showEventsDrawer && showAtlasDrawer && (
            <HKAtlasDrawer
              lang={lang}
              onFocusGeoHistory={(lat, lng, item) => {
                handleFocusPoi(lat, lng, 'hk_geology_history', item);
              }}
              onSelectDistrict={(d) => {
                setShowAtlasDrawer(false);
                handleSelectEntity(d);
              }}
              onEnableGeoLayer={() => {
                setOverlays((p) => ({ ...p, hk_geology_history: true }));
                setFlyTarget({ center: [22.34, 114.16], zoom: 11, ts: Date.now() });
              }}
              onEnableExtraLayers={(keys) => {
                setOverlays((p) => {
                  const next = { ...p };
                  (keys || []).forEach((k) => {
                    next[k] = true;
                  });
                  return next;
                });
              }}
              onClose={() => setShowAtlasDrawer(false)}
            />
          )}

          {!selectedPoi && !showEventsDrawer && !showAtlasDrawer && showTransferDrawer && (
            <TransferBoardDrawer
              lang={lang}
              onSelectMtrStation={(code) => {
                setShowTransferDrawer(false);
                handleSelectMtrStation(code);
              }}
              onFocusHub={(lat, lng) => {
                setOverlays((p) => ({ ...p, mtr: true }));
                setFlyTarget({ center: [lat, lng], zoom: 15, ts: Date.now() });
              }}
              onClose={() => setShowTransferDrawer(false)}
            />
          )}

          {!selectedPoi && !showEventsDrawer && !showAtlasDrawer && !showTransferDrawer && showPulseDrawer && (
            <ErrorBoundary resetKey="pulse" onClose={() => setShowPulseDrawer(false)}>
              <LiveTransitPulseDrawer
                lang={lang}
                initialTab={pulseTab}
                routeIndex={routeIndex}
                busStops={busStopsAll}
                gmbStops={gmbStops}
                lightRailData={lightRailData}
                userLocation={userLocation}
                weatherSuite={weatherSuite}
                liveData={liveData}
                trafficData={trafficData}
                cityLive={cityLive}
                territorySummary={territorySummary}
                onLocateMe={() => handleLocateMe(false)}
                onInspectRoute={(req) => {
                  setShowPulseDrawer(false);
                  handleInspectRoute(req);
                }}
                onSelectMtrStation={(code) => {
                  setShowPulseDrawer(false);
                  handleSelectMtrStation(code);
                }}
                onFocusPoi={handleFocusPoi}
                onSetPulseMapVehicles={setPulseMapVehicles}
                onClose={() => {
                  setPulseMapVehicles([]);
                  setShowPulseDrawer(false);
                }}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showPulseDrawer && showGuideDrawer && (
            <ErrorBoundary resetKey="guide" onClose={() => setShowGuideDrawer(false)}>
              <TransitGuideDrawer
                lang={lang}
                initialTab={guideTab}
                routeIndex={routeIndex}
                busStops={busStopsAll}
                districts={enrichedDistricts}
                peaksAttractions={peaksAttractionsData}
                userLocation={userLocation}
                onInspectRoute={(req) => {
                  setShowGuideDrawer(false);
                  handleInspectRoute(req);
                }}
                onSelectDistrict={(d) => {
                  setShowGuideDrawer(false);
                  handleSelectEntity(d);
                }}
                onSelectMtrStation={(code) => {
                  setShowGuideDrawer(false);
                  handleSelectMtrStation(code);
                }}
                onFocusPoi={(lat, lng, key, poi) => {
                  setShowGuideDrawer(false);
                  handleFocusPoi(lat, lng, key, poi);
                }}
                onPlanJourneyTo={(dest) => {
                  setShowGuideDrawer(false);
                  handlePlanJourneyTo(dest);
                }}
                onClose={() => setShowGuideDrawer(false)}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showEventsDrawer && !showAtlasDrawer && !showTransferDrawer && !showPulseDrawer && showLifeMarketDrawer && (
            <ErrorBoundary resetKey="lifemarket" onClose={() => setShowLifeMarketDrawer(false)}>
              <LifeMarketDrawer
                lang={lang}
                initialTab={lifeMarketTab}
                onFocusDistrict={(distId) => {
                  const found = enrichedDistricts.find((d) => d.id === distId);
                  if (found) {
                    setShowLifeMarketDrawer(false);
                    handleSelectEntity(found);
                  }
                }}
                onShowRestaurants={(lat, lng) => {
                  setOverlays((p) => ({ ...p, restaurants: true }));
                  if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    setFlyTarget({ center: [lat, lng], zoom: 16, ts: Date.now() });
                  } else {
                    setFlyTarget({ center: [22.3193, 114.1694], zoom: 13, ts: Date.now() });
                  }
                }}
                onClose={() => setShowLifeMarketDrawer(false)}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showEventsDrawer && !showAtlasDrawer && !showTransferDrawer && !showPulseDrawer && !showLifeMarketDrawer && showEnvSimDrawer && (
            <ErrorBoundary resetKey="envsim" onClose={() => setShowEnvSimDrawer(false)}>
              <EnvironmentFengShuiDrawer
                lang={lang}
                simConfig={envSimConfig}
                setSimConfig={setEnvSimConfig}
                mapSimActive={!!overlays.wind_sun_fengshui}
                onEnableMapSim={() => {
                  const next = !overlays.wind_sun_fengshui;
                  setOverlays((p) => ({ ...p, wind_sun_fengshui: next }));
                  if (next) {
                    setFlyTarget({ center: [envSimConfig.lat || 22.3193, envSimConfig.lng || 114.1694], zoom: 12, ts: Date.now() });
                  }
                }}
                liveWindActive={!!overlays.live_wind_field}
                onToggleLiveWind={() => {
                  const next = !overlays.live_wind_field;
                  setOverlays((p) => ({ ...p, live_wind_field: next }));
                  if (next) setFlyTarget({ center: [22.33, 114.15], zoom: 11, ts: Date.now() });
                }}
                liveRadarActive={!!overlays.live_weather_radar}
                onToggleLiveRadar={() => {
                  const next = !overlays.live_weather_radar;
                  setOverlays((p) => ({ ...p, live_weather_radar: next }));
                  if (next) setFlyTarget({ center: [22.33, 114.15], zoom: 10, ts: Date.now() });
                }}
                basemap={basemap}
                setBasemap={setBasemap}
                solarDrawMode={solarDrawMode}
                setSolarDrawMode={setSolarDrawMode}
                solarPolygon={solarPolygon}
                onUndoSolarVertex={() => setSolarPolygon((prev) => prev.slice(0, -1))}
                onClearSolarPolygon={() => setSolarPolygon([])}
                onClose={() => {
                  setSolarDrawMode(false);
                  setShowEnvSimDrawer(false);
                }}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showEventsDrawer && !showAtlasDrawer && !showTransferDrawer && !showPulseDrawer && !showLifeMarketDrawer && !showEnvSimDrawer && showPropertyInsightDrawer && (
            <ErrorBoundary resetKey="property" onClose={() => setShowPropertyInsightDrawer(false)}>
              <PropertyInsightDrawer
                lang={lang}
                initialTab={propertyInsightTab}
                onFocusMap={(lat, lng, zoom = 16) => {
                  if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    setFlyTarget({ center: [lat, lng], zoom, ts: Date.now() });
                  }
                }}
                onSyncSolarMap={(lat, lng, dStr) => {
                  if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    setEnvSimConfig((prev) => ({ ...prev, lat, lng, dateStr: dStr || prev.dateStr }));
                    setOverlays((p) => ({ ...p, wind_sun_fengshui: true }));
                    setFlyTarget({ center: [lat, lng], zoom: 15, ts: Date.now() });
                  }
                }}
                onClose={() => setShowPropertyInsightDrawer(false)}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showEventsDrawer && showTunnelsDrawer && (
            <TunnelsBridgesDrawer
              lang={lang}
              trafficData={trafficData}
              onFocusCrossing={handleFocusCrossing}
              onClose={() => setShowTunnelsDrawer(false)}
            />
          )}

          {!selectedPoi && !showEventsDrawer && !showTunnelsDrawer && showSopcDrawer && (
            <ErrorBoundary resetKey="sopc" onClose={() => setShowSopcDrawer(false)}>
              <SopcWaitingDrawer
                lang={lang}
                sopcData={sopcData}
                initialSpec={sopcInitSpec}
                initialCluster={sopcInitCluster}
                onFocusPoi={handleFocusPoi}
                onClose={() => setShowSopcDrawer(false)}
              />
            </ErrorBoundary>
          )}

          {!selectedPoi && !showEventsDrawer && !showTunnelsDrawer && !showSopcDrawer && showRouteSearchDrawer && (
            <RouteSearchDrawer
              lang={lang}
              routeIndex={routeIndex}
              gmbStops={gmbStops}
              busStops={busStopsAll}
              lightRailData={lightRailData}
              mtrGeoJson={mtrGeoJson}
              userLocation={userLocation}
              requestedRoute={requestedRoute}
              returnContext={routeReturnContext}
              onReturnBack={handleReturnFromRoute}
              activeRouteOverlay={activeRouteOverlay}
              onSetRouteOverlay={setActiveRouteOverlay}
              onOpenPulseDrawer={handleOpenPulseDrawer}
              onFocusPoi={handleFocusPoi}
              onSelectMtrStation={handleSelectMtrStation}
              onClose={() => {
                setShowRouteSearchDrawer(false);
                setActiveRouteOverlay(null);
                setRouteReturnContext(null);
                setRequestedRoute(null);
              }}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && showJourneyDrawer && (
            <JourneyPlannerDrawer
              lang={lang}
              userLocation={userLocation}
              busStops={busStopsAll}
              gmbStops={gmbStops}
              initialDest={journeyDest}
              onSetJourneyOverlay={setActiveJourneyOverlay}
              onLocateMe={() => handleLocateMe(false)}
              onClose={() => {
                setShowJourneyDrawer(false);
                setActiveJourneyOverlay(null);
              }}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && showWeatherDrawer && (
            <WeatherForecastDrawer
              lang={lang}
              weatherSuite={weatherSuite}
              weatherCams={cityLive?.weatherCams}
              onFocusPoi={handleFocusPoi}
              onRefreshWeather={loadCityIntelligence}
              onClose={() => setShowWeatherDrawer(false)}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && showAlertsDrawer && (
            <CityAlertsDrawer
              lang={lang}
              trafficData={trafficData}
              cityLive={cityLive}
              initialTab={alertsTab}
              onFocusPoi={handleFocusPoi}
              onRefreshAll={loadCityIntelligence}
              onClose={() => setShowAlertsDrawer(false)}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && showBorderDrawer && (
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

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && !showBorderDrawer && showAirportDrawer && (
            <AirportDrawer
              lang={lang}
              airportData={airportData}
              flightsData={flightsData}
              liveData={liveData}
              onRefreshFlights={refreshFlightsData}
              onFocusPoi={handleFocusPoi}
              onSelectMtrStation={handleSelectMtrStation}
              onInspectRoute={handleInspectRoute}
              onOpenBorderDrawer={handleOpenBorderDrawer}
              onSimulateLocation={handleSimulateLocation}
              onClose={() => setShowAirportDrawer(false)}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && !showBorderDrawer && !showAirportDrawer && showRunningDrawer && (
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

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && showNearbyDrawer && (
            <NearbyLocationDrawer
              lang={lang}
              userLocation={userLocation}
              locLoading={locLoading}
              locError={locError}
              gpsTracking={gpsTracking}
              gpsFollow={gpsFollow}
              onToggleGpsFollow={() => setGpsFollow((v) => !v)}
              onLocateMe={() => handleLocateMe(false)}
              onSimulateLocation={handleSimulateLocation}
              onPlanJourneyTo={handlePlanJourneyTo}
              districts={enrichedDistricts}
              subdistricts={enrichedSubdistricts}
              liveData={liveData}
              trafficData={trafficData}
              weatherSuite={weatherSuite}
              fitnessData={fitnessData}
              supportData={supportData}
              schoolsData={schoolsData}
              privateHospitalsData={privateHospitalsData}
              gmbStops={gmbStops}
              energyStations={energyStations}
              cityLive={cityLive}
              onSelectEntity={handleSelectEntity}
              onSelectMtrStation={handleSelectMtrStation}
              onSelectRunRoute={handleSelectRunRoute}
              onFocusPoi={handleFocusPoi}
              onShowNearbyAlertLayers={() =>
                setOverlays((p) => ({
                  ...p,
                  traffic_incidents: true,
                  roadworks: true,
                  water_suspensions: true,
                  power_outages: true,
                }))
              }
              onClose={() => setShowNearbyDrawer(false)}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && !showNearbyDrawer && selectedMtrStation && poiExpanded && (
            <MtrLiveDrawer
              lang={lang}
              stationCode={selectedMtrStation}
              busStops={busStopsAll}
              gmbStops={gmbStops}
              fitnessData={fitnessData}
              supportData={supportData}
              carparks={liveData?.carparks}
              onSelectStation={handleSelectMtrStation}
              onInspectRoute={handleInspectRoute}
              onFocusPoi={handleFocusPoi}
              onEnableNearbyOverlays={(keys) =>
                setOverlays((p) => {
                  const next = { ...p };
                  keys.forEach((k) => {
                    next[k] = true;
                  });
                  return next;
                })
              }
              onClose={() => {
                setSelectedMtrStation(null);
                setPoiExpanded(false);
              }}
            />
          )}

          {!selectedPoi && !showRouteSearchDrawer && !showJourneyDrawer && !showWeatherDrawer && !showAlertsDrawer && !showBorderDrawer && !showAirportDrawer && !showRunningDrawer && !showNearbyDrawer && !selectedMtrStation && selectedEntity && (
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

      {activeView === 'hub' && (
        <CivicHubView
          lang={lang}
          overlays={overlays}
          setOverlays={setOverlays}
          territorySummary={territorySummary}
          weatherSuite={weatherSuite}
          liveData={liveData}
          trafficData={trafficData}
          cityLive={cityLive}
          flightsData={flightsData}
          borderData={borderData}
          eventsData={eventsData}
          activeScenario={activeScenario}
          onSelectScenarioMode={applyScenarioMode}
          onLaunchTool={handleLaunchTool}
          onOpenDomainOnMap={handleOpenDomainOnMap}
          onGoToMap={() => setActiveView('map')}
        />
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

      {activeView === 'map3d' && (
        <Suspense fallback={<main className="workspace"><p style={{ padding: 24 }}>{lang === 'zh' ? '載入 3D 地圖…' : 'Loading 3D map…'}</p></main>}>
          <Map3DView lang={lang} />
        </Suspense>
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

      {/* Mobile Bottom Tab Bar (Thumb-Friendly 5-Tab App Navigation) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && !sidebarOpen && !showAlertsDrawer && !showRouteSearchDrawer ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            closeAllDrawers();
          }}
        >
          <MapIcon size={18} />
          <span>{lang === 'zh' ? '地圖' : 'Map'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'hub' || activeView === 'analytics' || activeView === 'compare' || activeView === 'finder' ? 'active' : ''}`}
          onClick={() => {
            setSidebarOpen(false);
            setActiveView('hub');
          }}
        >
          <LayoutGrid size={18} />
          <span>{lang === 'zh' ? '全能導覽' : 'Hub'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && sidebarOpen ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen((v) => !v);
          }}
        >
          <Layers size={18} />
          <span>{lang === 'zh' ? '圖層' : 'Layers'}</span>
          {Object.values(overlays).filter(Boolean).length > 0 && (
            <span className="mobile-nav-badge">{Object.values(overlays).filter(Boolean).length}</span>
          )}
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && showRouteSearchDrawer ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            handleOpenRouteSearch();
          }}
        >
          <Search size={18} />
          <span>{lang === 'zh' ? '路線' : 'Routes'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'map' && showAlertsDrawer ? 'active' : ''}`}
          onClick={() => {
            setActiveView('map');
            setSidebarOpen(false);
            handleOpenAlertsDrawer('news');
          }}
        >
          <Newspaper size={18} />
          <span>{lang === 'zh' ? '新聞突發' : 'Alerts'}</span>
          {(cityLive?.liveNews?.length || 0) > 0 && (
            <span className="mobile-nav-badge" style={{ background: '#dc2626' }}>
              {cityLive.liveNews.length}
            </span>
          )}
        </button>
      </nav>

      <ChangelogModal
        lang={lang}
        isOpen={changelogModal.open}
        initialTab={changelogModal.tab}
        liveUpdatedAt={liveData?.status?.fetchedAt}
        onClose={() => setChangelogModal((p) => ({ ...p, open: false }))}
      />
    </div>
  );
}
