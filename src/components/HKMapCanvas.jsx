import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  LocateFixed,
  Pause,
  Play,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { buildVectorPinHtml, renderSvgGlyph } from '../utils/mapPinIcons';
import {
  BUILDING_CATS,
  BUILDING_OC_META,
  COMMERCIAL_CATS,
  GOV_ORG_CATS,
  MALL_CATS,
  RELIGIOUS_CATS,
  RESTAURANT_CATS,
  SPORTS_FACILITY_CATS,
  WELFARE_CATS,
} from '../data/cityPlacesMeta';
import {
  CROWD_LEVEL_META,
  EVENT_CATS,
  formatEventDateRange,
  getEventTimingStatus,
} from '../data/eventsMeta';
import {
  GREEN_CATS,
  getGreenNextRecyclingStatus,
} from '../data/greenRecyclingMeta';
import {
  HK_TUNNELS_BRIDGES,
  TUNNEL_BRIDGE_CATS,
  computeLiveToll,
  evaluateTunnelBridgeLive,
} from '../data/tunnelsBridgesData';
import {
  HK_GEOLOGY_ZONES,
  HK_HERITAGE_HIGHLIGHTS,
  HK_HISTORY_TIMELINE,
} from '../data/hkGeologyHistoryData';
import {
  GEOLOGY_GROUPS,
  MINE_NAMES_ZH,
  resolveGeologyUnit,
} from '../data/hkGeologyMapMeta';
import { HK_HISTORY_ERAS } from '../data/hkHistoryTimelapseData';
import {
  HK_DRAGON_VEINS,
  HK_SOLAR_BENCHMARK_ZONES,
  computePolygonAreaSqM,
  computePolygonCentroid,
  computeSolarPosition,
  degToCompassZh,
} from '../utils/solarWindFengShui';
import {
  fetchLiveHkoWindField,
  fetchLiveRadarFrames,
  interpolateWindAt,
  windSpeedToBeaufortZh,
  windSpeedToColor,
} from '../services/liveWindRadarApi';
import { createWindyCanvasLayer } from '../utils/windyCanvasLayer';
import {
  ATTRACTION_CATS,
  PROTECTED_AREA_CATS,
  getPeakElevationMeta,
  matchesMultiFilter,
} from '../data/exploreMeta';
import { REGION_BY_ID } from '../data/hkData';
import { ALL_MTR_LINES, MTR_STATION_LIST, MTR_STATIONS, fetchMtrStationSchedule } from '../data/mtrData';
import { ALL_LIGHT_RAIL_LINES, LIGHT_RAIL_LINE_BY_CODE } from '../data/lightRailMeta';
import { formatHaWait } from '../services/realtimeApi';
import { getQueueBadge } from './BorderDrawer';
import { formatStatusPopupHtml, getClinicLiveStatus, getFacilityOpenStatus } from '../utils/clinicHours';
import { getBusRouteFare, getFerryFare, LIGHT_RAIL_FARE, TRAM_FARE } from '../utils/transportFares';
import { advanceVehiclesTick, estimateAllLiveVehicles } from '../utils/vehicleEstimator';
import { createShapeMarker } from '../utils/canvasShapeMarker';
import { buildParallelMtrGeoJson } from '../utils/parallelTracks';
import {
  METRICS,
  METRIC_BY_KEY,
  getAqhiBadgeStyle,
  getChoroplethColor,
  haversineKm,
} from '../utils/metrics';

const DISTRICT_DISTINCT_COLORS = {
  cw: '#2563eb',
  wc: '#db2777',
  ea: '#ea580c',
  so: '#0d9488',
  ytm: '#e11d48',
  ssp: '#7c3aed',
  kc: '#0284c7',
  wts: '#ca8a04',
  kt: '#16a34a',
  kwt: '#9333ea',
  tw: '#0891b2',
  tm: '#4f46e5',
  yl: '#65a30d',
  no: '#059669',
  tp: '#d97706',
  st: '#dc2626',
  sk: '#0f766e',
  is: '#6366f1',
};

function makeThemedBadgeIcon({ cls, bg, borderColor, text, innerSpan = false, size = [22, 22], anchor, extraHtml = '' }) {
  const styleParts = [];
  if (bg) styleParts.push(`background:${bg}`);
  if (borderColor) styleParts.push(`border-color:${borderColor}`);
  const styleAttr = styleParts.length ? ` style="${styleParts.join(';')}"` : '';
  const body = innerSpan ? `<span>${text}</span>` : text;
  const isTouchCapable =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const minHit = isTouchCapable ? 34 : 28;
  const hitW = Math.max(size[0], minHit);
  const hitH = Math.max(size[1], minHit);
  const hitAnchor = anchor
    ? [anchor[0] + (hitW - size[0]) / 2, anchor[1] + (hitH - size[1]) / 2]
    : [hitW / 2, hitH / 2];
  return L.divIcon({
    className: '',
    html: `<div class="hk-poi-hit"><div class="hk-poi-pin ${cls}"${styleAttr}>${body}${extraHtml}</div></div>`,
    iconSize: [hitW, hitH],
    iconAnchor: hitAnchor,
  });
}

function getBasemapConfig(basemap, lang) {
  const lblLang = lang === 'zh' ? 'tc' : 'en';
  const landsdLabelUrl = `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/${lblLang}/WGS84/{z}/{x}/{y}.png`;
  const landsdAttr = 'Map from Lands Department (地政總署)';

  switch (basemap) {
    case 'hk_topo':
      return {
        url: 'https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/{z}/{x}/{y}.png',
        labelUrl: landsdLabelUrl,
        attribution: landsdAttr,
        minZoom: 10,
        maxZoom: 19,
      };
    case 'hk_imagery':
      return {
        url: 'https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png',
        labelUrl: landsdLabelUrl,
        attribution: 'Imagery from Lands Department (地政總署航攝照片)',
        minZoom: 10,
        maxZoom: 19,
      };
    case 'osm':
      return {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        labelUrl: null,
        attribution: '&copy; OpenStreetMap contributors',
        minZoom: 10,
        maxZoom: 19,
      };
    case 'dark':
      return {
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
        labelUrl: null,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        minZoom: 10,
        maxZoom: 18,
      };
    case 'light':
    default:
      return {
        url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        labelUrl: null,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        minZoom: 10,
        maxZoom: 18,
      };
  }
}

const HK_DEFAULT_CENTER = [22.345, 114.145];
const HK_DEFAULT_ZOOM = 11;

export default function HKMapCanvas({
  lang,
  geoLevel,
  regionFilter,
  activeMetric,
  setActiveMetric,
  overlays,
  setOverlays,
  basemap,
  measureMode,
  districts,
  regions,
  subdistricts,
  liveData,
  fitnessData,
  supportData,
  schoolsData,
  hikingData,
  airportData,
  borderData,
  privateHospitalsData,
  gmbStops,
  energyStations,
  trafficData,
  cityLive,
  cityPlacesData,
  cityPlaceFilters,
  activeRouteOverlay,
  pulseMapVehicles,
  activeJourneyOverlay,
  schoolFilters,
  clinicOpenOnly,
  selectedEntity,
  selectedMtrStation,
  selectedPoi,
  selectedRunRouteId,
  selectedHikeId,
  selectedHikeObj,
  userLocation,
  locLoading,
  gpsTracking,
  gpsFollow,
  onPauseGpsFollow,
  showNearbyDrawer,
  showRunningDrawer,
  showAirportDrawer,
  showBorderDrawer,
  showRouteSearchDrawer,
  showJourneyDrawer,
  showWeatherDrawer,
  showAlertsDrawer,
  onLocateMe,
  onOpenRunningDrawer,
  onOpenAirportDrawer,
  onOpenBorderDrawer,
  onOpenRouteSearch,
  onOpenJourneyPlanner,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  eventsData,
  eventCatFilter,
  greenRecyclingData,
  greenCatFilter,
  greenTodayOnly,
  sopcData,
  protectedAreasGeo,
  protectedCatFilter,
  peaksAttractionsData,
  futureInfraData,
  attractionCatFilter,
  bbqSitesData,
  bbqCatFilter,
  selectedTrunkNums,
  onToggleTrunkNum,
  onSelectAllTrunks,
  selectedMtrLines,
  selectedLightRailLines,
  lightRailDir,
  onSelectRunRoute,
  onSelectEntity,
  onSelectMtrStation,
  onSelectPoi,
  poiExpanded,
  onExpandPoi,
  flyTarget,
  envSimConfig,
  solarDrawMode,
  solarPolygon,
  onAddSolarVertex,
}) {
  const isZh = lang === 'zh';
  const isZhRef = useRef(isZh);
  isZhRef.current = isZh;
  const onSelectPoiRef = useRef(onSelectPoi);
  onSelectPoiRef.current = onSelectPoi;
  const onExpandPoiRef = useRef(onExpandPoi);
  onExpandPoiRef.current = onExpandPoi;
  const onPauseGpsFollowRef = useRef(onPauseGpsFollow);
  onPauseGpsFollowRef.current = onPauseGpsFollow;
  const onAddSolarVertexRef = useRef(onAddSolarVertex);
  onAddSolarVertexRef.current = onAddSolarVertex;
  const mapElRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (poiExpanded && mapRef.current) {
      mapRef.current.closePopup();
    }
  }, [poiExpanded]);
  const tileRef = useRef(null);
  const labelTileRef = useRef(null);
  const geoLayerRef = useRef(null);
  const subLayerRef = useRef(null);
  const weatherLayerRef = useRef(null);
  const aqhiLayerRef = useRef(null);
  const hospLayerRef = useRef(null);
  const privateHospitalsLayerRef = useRef(null);
  const carparkLayerRef = useRef(null);
  const mtrLayerRef = useRef(null);
  const lightRailLayerRef = useRef(null);
  const tramFerryLayerRef = useRef(null);
  const poiLayerRef = useRef(null);
  const bankLayerRef = useRef(null);
  const fitnessLayerRef = useRef(null);
  const supportLayerRef = useRef(null);
  const schoolsLayerRef = useRef(null);
  const busLayerRef = useRef(null);
  const gmbLayerRef = useRef(null);
  const petrolLayerRef = useRef(null);
  const incidentsLayerRef = useRef(null);
  const roadworksLayerRef = useRef(null);
  const waterLayerRef = useRef(null);
  const powerLayerRef = useRef(null);
  const liveNewsLayerRef = useRef(null);
  const geoHistoryLayerRef = useRef(null);
  const geologyMapLayerRef = useRef(null);
  const timelapseLayerRef = useRef(null);
  const windSunLayerRef = useRef(null);
  const solarPolyLayerRef = useRef(null);
  const liveWindLayerRef = useRef(null);
  const windyCanvasRef = useRef(null);
  const [windyMode, setWindyMode] = useState('wind'); // 'wind' | 'temp' | 'humidity' | 'pressure' | 'rain'
  const liveRadarTileRef = useRef(null);
  const liveRadarInfoLayerRef = useRef(null);
  const [liveWindData, setLiveWindData] = useState(null);
  const [radarData, setRadarData] = useState(null);
  const [radarIdx, setRadarIdx] = useState(5);
  const [radarPlaying, setRadarPlaying] = useState(false);
  const [geologyMapData, setGeologyMapData] = useState(null);
  const [geoGroupFilter, setGeoGroupFilter] = useState('all');
  const [geoShowFaults, setGeoShowFaults] = useState(true);
  const [timelapseIdx, setTimelapseIdx] = useState(0);
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const camsLayerRef = useRef(null);
  const routeOverlayLayerRef = useRef(null);
  const pulseVehiclesLayerRef = useRef(null);
  const lastFitRouteKeyRef = useRef('');
  const lastFitMtrSingleRef = useRef('');
  const lastFitLrtSingleRef = useRef('');
  const journeyOverlayLayerRef = useRef(null);
  const liveVehiclesLayerRef = useRef(null);
  const cityPlacesLayerRef = useRef(null);
  const eventsLayerRef = useRef(null);
  const tunnelsBridgesLayerRef = useRef(null);
  const greenRecyclingLayerRef = useRef(null);
  const sopcLayerRef = useRef(null);
  const protectedAreasLayerRef = useRef(null);
  const peaksLayerRef = useRef(null);
  const attractionsLayerRef = useRef(null);
  const bbqSitesLayerRef = useRef(null);
  const searchPinLayerRef = useRef(null);
  const liveVehiclesStateRef = useRef({ vehicles: [], markerMap: new Map() });
  const cctvLayerRef = useRef(null);
  const extraPoiLayerRef = useRef(null);
  const trunkLayerRef = useRef(null);
  const futureInfraLayerRef = useRef(null);
  const airportLayerRef = useRef(null);
  const borderLayerRef = useRef(null);
  const canvasRendererRef = useRef(null);
  const measureLayerRef = useRef(null);
  const userLocLayerRef = useRef(null);

  const [geoJson, setGeoJson] = useState(null);
  const [mtrGeoJson, setMtrGeoJson] = useState(null);
  const [lightRailData, setLightRailData] = useState(null);
  const [highwaySegPolys, setHighwaySegPolys] = useState(null);
  const [tramFerryData, setTramFerryData] = useState(null);
  const [civicPois, setCivicPois] = useState(null);
  const [bankPois, setBankPois] = useState(null);
  const [busStops, setBusStops] = useState(null);
  const [cctvData, setCctvData] = useState(null);
  const [extraPois, setExtraPois] = useState(null);
  const [trunkRoutes, setTrunkRoutes] = useState(null);
  const [trunkColorMode, setTrunkColorMode] = useState('route'); // 'route' (10 distinct colors) | 'speed' (live traffic)
  const [liveTrafficAvgKmh, setLiveTrafficAvgKmh] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [measurePts, setMeasurePts] = useState([]);
  const [tileFallbackActive, setTileFallbackActive] = useState(false);

  const metricDef = METRIC_BY_KEY[activeMetric] || METRIC_BY_KEY.population;

  const districtMap = useMemo(
    () => Object.fromEntries(districts.map((d) => [d.id, d])),
    [districts]
  );
  const regionMap = useMemo(
    () => Object.fromEntries(regions.map((r) => [r.id, r])),
    [regions]
  );

  const { minVal, maxVal } = useMemo(() => {
    const source =
      geoLevel === 'region'
        ? regions
        : geoLevel === 'subdistrict'
        ? subdistricts
        : districts;
    const vals = source
      .map((item) => item[activeMetric])
      .filter((v) => typeof v === 'number' && !Number.isNaN(v));
    if (!vals.length) return { minVal: 0, maxVal: 10 };
    return { minVal: Math.min(...vals), maxVal: Math.max(...vals) };
  }, [geoLevel, regions, districts, subdistricts, activeMetric]);

  useEffect(() => {
    fetch('./data/hk-18-districts.geojson?v=5')
      .then((r) => r.json())
      .then((data) => setGeoJson(data))
      .catch((err) => console.error('Failed to load HK GeoJSON:', err));

    fetch('./data/hk-mtr-routes.geojson?v=7')
      .then((r) => r.json())
      .then((data) => setMtrGeoJson(data))
      .catch((err) => console.error('Failed to load MTR GeoJSON:', err));
  }, []);

  useEffect(() => {
    if ((overlays.light_rail || overlays.live_vehicles) && !lightRailData) {
      fetch('./data/hk-light-rail.json?v=15')
        .then((r) => r.json())
        .then((d) => setLightRailData(d))
        .catch(() => {});
    }
  }, [overlays.light_rail, overlays.live_vehicles, lightRailData]);

  useEffect(() => {
    if (overlays.tunnels_bridges && !highwaySegPolys) {
      fetch('./data/hk-highway-segments.json?v=1')
        .then((r) => r.json())
        .then((d) => setHighwaySegPolys(d))
        .catch(() => {});
    }
  }, [overlays.tunnels_bridges, highwaySegPolys]);

  // Lazy-load Tram/Ferry, Civic POIs, HKMA Banks, Bus Stops, TD CCTV, Trunk Routes & Extra POIs
  useEffect(() => {
    if ((overlays.tram || overlays.ferry || overlays.live_vehicles) && !tramFerryData) {
      fetch('./data/hk-tram-ferry.json?v=4')
        .then((r) => r.json())
        .then((d) => setTramFerryData(d))
        .catch(() => {});
    }
  }, [overlays.tram, overlays.ferry, overlays.live_vehicles, tramFerryData]);

  useEffect(() => {
    const needsCivic =
      overlays.green_stations ||
      overlays.recycling ||
      overlays.nature ||
      overlays.schools ||
      overlays.libraries ||
      overlays.markets ||
      overlays.sports ||
      overlays.post_offices;
    if (needsCivic && !civicPois) {
      fetch('./data/hk-civic-pois.json')
        .then((r) => r.json())
        .then((d) => setCivicPois(d))
        .catch(() => {});
    }
  }, [overlays, civicPois]);

  useEffect(() => {
    if (overlays.banks && !bankPois) {
      fetch('./data/hk-banks.json')
        .then((r) => r.json())
        .then((d) => setBankPois(d))
        .catch(() => {});
    }
  }, [overlays.banks, bankPois]);

  useEffect(() => {
    if ((overlays.bus_stops || overlays.live_vehicles) && !busStops) {
      fetch('./data/hk-bus-stops.json?v=9')
        .then((r) => r.json())
        .then((d) => setBusStops(d))
        .catch(() => {});
    }
  }, [overlays.bus_stops, overlays.live_vehicles, busStops]);

  useEffect(() => {
    if (overlays.traffic_cctv && !cctvData) {
      fetch('./data/hk-traffic-cctv.json')
        .then((r) => r.json())
        .then((d) => setCctvData(d))
        .catch(() => {});
    }
  }, [overlays.traffic_cctv, cctvData]);

  useEffect(() => {
    if ((overlays.ev_chargers || overlays.aed || overlays.pharmacies) && !extraPois) {
      fetch('./data/hk-extra-pois.json')
        .then((r) => r.json())
        .then((d) => setExtraPois(d))
        .catch(() => {});
    }
  }, [overlays.ev_chargers, overlays.aed, overlays.pharmacies, extraPois]);

  useEffect(() => {
    if (overlays.trunk_routes && !trunkRoutes) {
      fetch('./data/hk-trunk-routes.json?v=3')
        .then((r) => r.json())
        .then((d) => setTrunkRoutes(d))
        .catch(() => {});
      // Fetch live TD real-time road speed XML (CORS=*) for territory traffic congestion status!
      fetch('https://resource.data.one.gov.hk/td/traffic-detectors/irnAvgSpeed-all.xml')
        .then((r) => r.text())
        .then((xml) => {
          const matches = [...xml.matchAll(/<speed>([0-9.]+)<\/speed>/g)].map((m) => Number(m[1])).filter((v) => v > 0 && v < 120);
          if (matches.length) {
            const avg = Math.round(matches.reduce((a, b) => a + b, 0) / matches.length);
            setLiveTrafficAvgKmh({ avg, count: matches.length, samples: matches });
          }
        })
        .catch(() => {});
    }
  }, [overlays.trunk_routes, trunkRoutes]);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: HK_DEFAULT_CENTER,
      zoom: HK_DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: false,
    });

    // Strict GIS Z-Order Panes so interactive points are NEVER buried under polygons or label tiles
    const panes = [
      ['choroplethPane', 310, 'auto'],
      ['landsdLabelPane', 340, 'none'],
      ['mtrTrackPane', 420, 'auto'],
      ['subdistrictPane', 440, 'auto'],
      ['protectedPane', 425, 'auto'],
      ['poiPane', 450, 'auto'],
      ['carparkPane', 455, 'auto'],
      ['poiBadgePane', 465, 'auto'],
      ['mtrStationPane', 480, 'auto'],
    ];
    panes.forEach(([name, zIndex, pe]) => {
      const p = map.createPane(name);
      p.style.zIndex = String(zIndex);
      p.style.pointerEvents = pe;
    });

    const isTouchCapable =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    canvasRendererRef.current = L.canvas({
      padding: 0.5,
      pane: 'poiPane',
      tolerance: isTouchCapable ? 12 : 6,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);

    mapRef.current = map;

    const onDragStart = () => {
      onPauseGpsFollowRef.current?.();
    };
    map.on('dragstart', onDragStart);

    // Universal 2-stage info card: append a crisp "詳情 ›" button at the bottom of every Leaflet popup
    // (including async live-ETA popups like Light Rail, Bus & Carparks via MutationObserver).
    let popupObs = null;
    const ensurePopupDetailButton = (contentEl) => {
      if (!contentEl || contentEl.querySelector('.hk-popup-detail-footer')) return;
      const footer = document.createElement('div');
      footer.className = 'hk-popup-detail-footer';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hk-popup-detail-btn';
      btn.textContent = isZhRef.current ? '詳情 ›' : 'Details ›';
      btn.style.touchAction = 'manipulation';
      L.DomEvent.disableClickPropagation(footer);
      L.DomEvent.disableScrollPropagation(footer);
      let lastFire = 0;
      const fireExpand = (ev) => {
        const now = Date.now();
        if (now - lastFire < 350) return;
        lastFire = now;
        ev.preventDefault();
        ev.stopPropagation();
        map.closePopup();
        onExpandPoiRef.current?.();
      };
      btn.addEventListener('touchend', fireExpand, { passive: false });
      btn.addEventListener('click', fireExpand);
      footer.appendChild(btn);
      contentEl.appendChild(footer);
    };
    const onPopupOpen = (ev) => {
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
      const contentEl = ev.popup?.getElement?.()?.querySelector('.leaflet-popup-content');
      if (!contentEl) return;
      ensurePopupDetailButton(contentEl);
      if (typeof MutationObserver !== 'undefined') {
        popupObs = new MutationObserver(() => {
          ensurePopupDetailButton(contentEl);
        });
        popupObs.observe(contentEl, { childList: true });
      }
    };
    const onPopupClose = () => {
      if (popupObs) {
        popupObs.disconnect();
        popupObs = null;
      }
    };
    map.on('popupopen', onPopupOpen);
    map.on('popupclose', onPopupClose);

    let resizeTimer = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        try {
          map.invalidateSize({ animate: false });
        } catch {
          // ignore if unmounted
        }
      }, 100);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    let resizeObs = null;
    if (typeof ResizeObserver !== 'undefined' && mapElRef.current) {
      resizeObs = new ResizeObserver(() => handleResize());
      resizeObs.observe(mapElRef.current);
    }

    return () => {
      map.off('dragstart', onDragStart);
      map.off('popupopen', onPopupOpen);
      map.off('popupclose', onPopupClose);
      if (popupObs) popupObs.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (resizeObs) resizeObs.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Basemap + bilingual LandsD label tile layer with automatic OSM fallback
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileRef.current) {
      map.removeLayer(tileRef.current);
      tileRef.current = null;
    }
    if (labelTileRef.current) {
      map.removeLayer(labelTileRef.current);
      labelTileRef.current = null;
    }

    setTileFallbackActive(false);
    const cfg = getBasemapConfig(basemap, lang);
    let errCount = 0;
    let swapped = false;

    const baseLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      minZoom: cfg.minZoom,
      maxZoom: cfg.maxZoom,
      crossOrigin: true,
    });

    baseLayer.on('tileerror', () => {
      errCount += 1;
      if (errCount >= 6 && !swapped && basemap !== 'osm') {
        swapped = true;
        setTileFallbackActive(true);
        if (tileRef.current) map.removeLayer(tileRef.current);
        if (labelTileRef.current) {
          map.removeLayer(labelTileRef.current);
          labelTileRef.current = null;
        }
        tileRef.current = L.tileLayer(
          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution: '&copy; OpenStreetMap contributors (Auto Fallback)',
            maxZoom: 18,
          }
        ).addTo(map);
        tileRef.current.bringToBack();
      }
    });

    baseLayer.addTo(map);
    baseLayer.bringToBack();
    tileRef.current = baseLayer;

    if (cfg.labelUrl) {
      const lblLayer = L.tileLayer(cfg.labelUrl, {
        minZoom: cfg.minZoom,
        maxZoom: cfg.maxZoom,
        opacity: 0.92,
        pane: 'landsdLabelPane',
      });
      lblLayer.addTo(map);
      labelTileRef.current = lblLayer;
    }
  }, [basemap, lang]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget || !Array.isArray(flyTarget.center)) return;
    const [la, ln] = flyTarget.center;
    if (!Number.isFinite(la) || !Number.isFinite(ln)) return;
    if (flyTarget.panOnly) {
      map.panTo([la, ln], { animate: true, duration: 0.5 });
    } else {
      map.flyTo([la, ln], flyTarget.zoom || 13, { duration: 0.75 });
    }
  }, [flyTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!measureMode) {
      setMeasurePts([]);
      return;
    }
    const onClick = (e) => {
      setMeasurePts((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    };
    map.on('click', onClick);
    map.getContainer().style.cursor = 'crosshair';
    return () => {
      map.off('click', onClick);
      map.getContainer().style.cursor = '';
    };
  }, [measureMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (measureLayerRef.current) {
      map.removeLayer(measureLayerRef.current);
      measureLayerRef.current = null;
    }
    if (!measurePts.length) return;
    const group = L.layerGroup();
    if (measurePts.length >= 2) {
      L.polyline(measurePts, {
        color: '#0b5cab',
        weight: 3,
        dashArray: '6 5',
      }).addTo(group);
    }
    measurePts.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#0d9468' : '#0b5cab',
        fillOpacity: 1,
      }).addTo(group);
    });
    group.addTo(map);
    measureLayerRef.current = group;
  }, [measurePts]);

  const totalMeasureKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < measurePts.length; i++) {
      sum += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return sum;
  }, [measurePts]);

  // 18-District / Regional Choropleth Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geoJson) return;
    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    const layer = L.geoJSON(geoJson, {
      pane: 'choroplethPane',
      filter: (feature) => {
        if (regionFilter === 'all') return true;
        const d = districtMap[feature.properties.id];
        return d && d.regionId === regionFilter;
      },
      style: (feature) => {
        const d = districtMap[feature.properties.id];
        if (!d) return { fillOpacity: 0.1 };
        const reg = regionMap[d.regionId];
        const target = geoLevel === 'region' ? reg : d;
        const val = target?.[activeMetric];

        const isSelected =
          (selectedEntity?.level === 'district' && selectedEntity.id === d.id) ||
          (selectedEntity?.level === 'region' && selectedEntity.id === d.regionId);

        const isNone = activeMetric === 'none';
        const isDistinct = activeMetric === 'district_colors';
        const fillColor = isNone
          ? 'transparent'
          : isDistinct
          ? DISTRICT_DISTINCT_COLORS[d.id] || REGION_BY_ID[d.regionId]?.color || '#64748b'
          : geoLevel === 'subdistrict'
          ? REGION_BY_ID[d.regionId]?.color || '#64748b'
          : getChoroplethColor(val, minVal, maxVal, metricDef.palette);

        return {
          fillColor,
          fillOpacity: isNone
            ? 0
            : geoLevel === 'subdistrict'
            ? 0.12
            : isSelected
            ? 0.68
            : isDistinct
            ? basemap === 'hk_topo' || basemap === 'hk_imagery'
              ? 0.34
              : 0.44
            : basemap === 'hk_topo' || basemap === 'hk_imagery'
            ? 0.5
            : 0.64,
          color: isSelected
            ? '#0f172a'
            : geoLevel === 'region'
            ? reg?.color || '#334155'
            : basemap === 'dark' || basemap === 'hk_imagery'
            ? '#e2e8f0'
            : '#1e293b',
          weight: isSelected ? 2.8 : geoLevel === 'region' ? 1.8 : 1.15,
          opacity: 0.88,
        };
      },
      onEachFeature: (feature, featureLayer) => {
        const d = districtMap[feature.properties.id];
        if (!d) return;
        const reg = regionMap[d.regionId];
        const entity = geoLevel === 'region' ? reg : d;

        featureLayer.on({
          mouseover: (e) => {
            if (!measureMode) {
              e.target.setStyle({
                weight: 2.6,
                color: '#0f172a',
                fillOpacity: geoLevel === 'subdistrict' ? 0.22 : 0.74,
              });
              setHovered(entity);
            }
          },
          mouseout: (e) => {
            layer.resetStyle(e.target);
            setHovered(null);
          },
          click: () => {
            if (!measureMode) {
              onSelectEntity(entity);
            }
          },
        });
      },
    });

    layer.addTo(map);
    geoLayerRef.current = layer;
  }, [
    geoJson,
    geoLevel,
    regionFilter,
    activeMetric,
    districtMap,
    regionMap,
    minVal,
    maxVal,
    metricDef,
    selectedEntity,
    basemap,
    measureMode,
    onSelectEntity,
  ]);

  // Sub-Districts (54 分區) Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (subLayerRef.current) {
      map.removeLayer(subLayerRef.current);
      subLayerRef.current = null;
    }
    const showSubs = geoLevel === 'subdistrict' || overlays.subdistricts;
    if (!showSubs) return;

    const group = L.layerGroup();
    const filteredSubs = subdistricts.filter(
      (s) => regionFilter === 'all' || s.regionId === regionFilter
    );

    filteredSubs.forEach((sub) => {
      const val = sub[activeMetric];
      const fillColor = getChoroplethColor(val, minVal, maxVal, metricDef.palette);
      const isSelected =
        selectedEntity?.level === 'subdistrict' && selectedEntity.id === sub.id;
      const radius =
        geoLevel === 'subdistrict'
          ? Math.max(8, Math.min(16, 7 + (sub.population / 290000) * 9))
          : 7;

      const marker = L.circleMarker([sub.lat, sub.lng], {
        pane: 'subdistrictPane',
        radius: isSelected ? radius + 3 : radius,
        fillColor,
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 2.8 : 1.6,
        fillOpacity: 0.92,
      });

      marker.on('mouseover', () => {
        if (!measureMode) setHovered(sub);
      });
      marker.on('mouseout', () => setHovered(null));
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (!measureMode) onSelectEntity(sub);
      });

      marker.addTo(group);
    });

    group.addTo(map);
    subLayerRef.current = group;
  }, [
    geoLevel,
    overlays.subdistricts,
    subdistricts,
    regionFilter,
    activeMetric,
    minVal,
    maxVal,
    metricDef,
    selectedEntity,
    measureMode,
    onSelectEntity,
  ]);

  // ALL 10 MTR Lines (Exact Survey-Grade Curved Tracks) + 96 Clickable Live-ETA Stations
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mtrLayerRef.current) {
      map.removeLayer(mtrLayerRef.current);
      mtrLayerRef.current = null;
    }
    if (!overlays.mtr) return;

    const group = L.layerGroup();
    const activeLineCodes = selectedMtrLines?.length ? selectedMtrLines : ALL_MTR_LINES.map((l) => l.code);
    const activeLineSet = new Set(activeLineCodes);
    const filteredMtrGeo = mtrGeoJson
      ? {
          ...mtrGeoJson,
          features: (mtrGeoJson.features || []).filter((f) => activeLineSet.has(f.properties?.code)),
        }
      : null;

    const trackSubGroup = L.layerGroup().addTo(group);
    const renderMtrTracks = () => {
      trackSubGroup.clearLayers();
      if (!filteredMtrGeo?.features?.length) return null;
      const parallelGeo =
        activeLineSet.size > 1
          ? buildParallelMtrGeoJson(filteredMtrGeo, map, 3.4)
          : filteredMtrGeo;

      // Crisp white halo casing so colored tracks sit cleanly over LandsD basemap
      L.geoJSON(parallelGeo, {
        pane: 'mtrTrackPane',
        style: () => ({
          color: '#ffffff',
          weight: activeLineSet.size === 1 ? 7 : 4.8,
          opacity: 0.82,
          lineCap: 'round',
          lineJoin: 'round',
        }),
        interactive: false,
      }).addTo(trackSubGroup);

      // Exact curved official MTR tracks (parallel side-by-side on shared corridors)
      return L.geoJSON(parallelGeo, {
        pane: 'mtrTrackPane',
        style: (feature) => ({
          color: feature.properties.color || '#0f172a',
          weight: activeLineSet.size === 1 ? 4.4 : 2.9,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }),
        onEachFeature: (feature, layer) => {
          layer.bindTooltip(
            isZh ? feature.properties.name_zh : feature.properties.name_en,
            { sticky: true }
          );
        },
      }).addTo(trackSubGroup);
    };

    const initialTrackLayer = renderMtrTracks();
    const onZoomForParallel = () => {
      if (activeLineSet.size > 1) renderMtrTracks();
    };
    map.on('zoomend', onZoomForParallel);

    if (initialTrackLayer) {
      if (activeLineSet.size === 1) {
        const singleCode = activeLineCodes[0];
        if (lastFitMtrSingleRef.current !== singleCode) {
          lastFitMtrSingleRef.current = singleCode;
          try {
            map.fitBounds(initialTrackLayer.getBounds(), { padding: [56, 56], maxZoom: 14 });
          } catch {
            // ignore invalid bounds
          }
        }
      } else {
        lastFitMtrSingleRef.current = '';
      }
    } else if (activeLineSet.size !== 1) {
      lastFitMtrSingleRef.current = '';
    }

    // Clickable MTR stations (96 stations with generous 28x28px touch hit-targets in mtrStationPane!)
    const isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    const LRT_INTERCHANGE_MTR_CODES = new Set(['TUM', 'SIH', 'TIS', 'YUL']);
    const MTR_WALK_LINKS = [
      {
        a: 'CEN',
        b: 'HOK',
        zh: '中環站 ↔ 香港站（站內直達轉乘）',
        en: 'Central ↔ Hong Kong (Paid-area direct transfer)',
        noteA_zh: ' · 站內直達香港站',
        noteA_en: ' · Direct to Hong Kong Stn',
        noteB_zh: ' · 站內直達中環站',
        noteB_en: ' · Direct to Central Stn',
      },
      {
        a: 'TST',
        b: 'ETS',
        zh: '尖沙咀站 ↔ 尖東站（行人隧道轉乘）',
        en: 'TST ↔ East TST (Subway transfer)',
        noteA_zh: ' · 隧道轉乘尖東站',
        noteA_en: ' · Subway to East TST',
        noteB_zh: ' · 隧道轉乘尖沙咀站',
        noteB_en: ' · Subway to TST',
      },
    ];
    const mtrStationByCode = Object.fromEntries(MTR_STATION_LIST.map((s) => [s.code, s]));
    MTR_WALK_LINKS.forEach((lk) => {
      const stA = mtrStationByCode[lk.a];
      const stB = mtrStationByCode[lk.b];
      if (!stA || !stB) return;
      const visA = stA.lines.some((l) => activeLineSet.has(l.code));
      const visB = stB.lines.some((l) => activeLineSet.has(l.code));
      if (!visA || !visB) return;
      const coords = [
        [stA.lat, stA.lng],
        [stB.lat, stB.lng],
      ];
      L.polyline(coords, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.95,
        lineCap: 'round',
        interactive: false,
        pane: 'mtrTrackPane',
      }).addTo(group);
      const bar = L.polyline(coords, {
        color: '#0f172a',
        weight: 3.5,
        opacity: 0.9,
        dashArray: '4 4',
        lineCap: 'round',
        pane: 'mtrTrackPane',
      }).addTo(group);
      if (!isTouchDevice) {
        bar.bindTooltip(isZh ? lk.zh : lk.en, { sticky: true });
      }
    });

    const buildInterchangeCapsuleHtml = (colors, { large = false, selected = false } = {}) => {
      const uniq = Array.from(new Set(colors.filter(Boolean))).slice(0, 4);
      const cls = `hk-mtr-interchange-capsule${large ? ' lg' : ''}${selected ? ' selected' : ''}`;
      const nodesHtml = uniq
        .map((c) => `<span class="hk-mtr-interchange-node" style="background:${c}"></span>`)
        .join('');
      return `<div class="${cls}">${nodesHtml}</div>`;
    };

    MTR_STATION_LIST.forEach((st) => {
      const visibleLines = st.lines.filter((l) => activeLineSet.has(l.code));
      if (!visibleLines.length) return;
      const isSelected = selectedMtrStation === st.code;
      const lineColors = visibleLines.map((l) => l.color);
      const hasLrtHub = LRT_INTERCHANGE_MTR_CODES.has(st.code) && activeLineSet.has('TML');
      if (hasLrtHub) lineColors.push('#d97706');
      const uniqueColors = Array.from(new Set(lineColors.filter(Boolean)));
      const isInterchangeHub = uniqueColors.length >= 2;
      const primaryColor = visibleLines[0]?.color || '#0f172a';

      let icon;
      if (isInterchangeHub) {
        const w = Math.max(30, uniqueColors.length * 11 + 14);
        icon = L.divIcon({
          className: '',
          html: `<div class="hk-mtr-hit" style="width:${w}px;height:26px">${buildInterchangeCapsuleHtml(uniqueColors, { selected: isSelected })}</div>`,
          iconSize: [w, 26],
          iconAnchor: [w / 2, 13],
        });
      } else {
        const cls = isSelected ? 'hk-mtr-dot selected' : 'hk-mtr-dot';
        const borderStyle = isSelected ? '' : `border-color:${primaryColor}`;
        icon = L.divIcon({
          className: '',
          html: `<div class="hk-mtr-hit"><span class="${cls}" style="${borderStyle}"></span></div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
      }

      const marker = L.marker([st.lat, st.lng], {
        icon,
        pane: 'mtrStationPane',
        zIndexOffset: isSelected ? 500 : isInterchangeHub ? 120 : 0,
      });

      const lrtNote = hasLrtHub ? (isZh ? ' · 輕鐵轉乘' : ' · LRT Transfer') : '';
      const walkLink = MTR_WALK_LINKS.find((lk) => lk.a === st.code || lk.b === st.code);
      const walkNote = walkLink
        ? walkLink.a === st.code
          ? isZh
            ? walkLink.noteA_zh
            : walkLink.noteA_en
          : isZh
            ? walkLink.noteB_zh
            : walkLink.noteB_en
        : '';

      if (!isTouchDevice) {
        marker.bindTooltip(
          `${isZh ? st.name_zh : st.name_en} (${st.lines.map((l) => (isZh ? l.name_zh : l.code)).join(' · ')}${lrtNote}${walkNote}) — ${
            isZh ? '點擊睇實時到站' : 'Click for live ETA'
          }`,
          { direction: 'top', offset: [0, -10] }
        );
      }

      const lineBadgesHtml = st.lines
        .map(
          (l) =>
            `<span style="display:inline-block;padding:2px 7px;border-radius:6px;background:${l.color};color:#fff;font-weight:700;font-size:11px;margin-right:4px;margin-top:4px">${isZh ? l.name_zh : l.code}</span>`
        )
        .join('');
      const xferBadgeHtml = walkLink
        ? `<div style="margin-top:6px;font-size:11.5px;font-weight:600;color:#0f172a;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:7px;padding:4px 8px">🔄 ${isZh ? walkLink.zh : walkLink.en}</div>`
        : hasLrtHub
          ? `<div style="margin-top:6px;font-size:11.5px;font-weight:600;color:#92400e;background:#fef3c7;border:1px solid #fcd34d;border-radius:7px;padding:4px 8px">🚊 ${isZh ? '輕鐵八達通免費轉乘站' : 'Free Light Rail Octopus Interchange'}</div>`
          : '';
      const isAel = st.lines.some((l) => l.code === 'AEL');
      const basicScheduleHtml = `<div style="margin-top:6px;font-size:11px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:4px 7px">🕐 ${
        isAel
          ? isZh
            ? '首尾班約 05:50–00:48 · 每 10 分鐘一班'
            : 'Service ~05:50–00:48 · Every 10 min'
          : isZh
            ? '首尾班約 05:50–01:00 · 繁忙約 2–4 分／非繁忙 4–8 分'
            : 'Service ~05:50–01:00 · Peak 2–4m / Off-peak 4–8m'
      }</div>`;
      const buildMtrPopupHtml = (etaBlock) =>
        `<div style="min-width:215px">` +
          `<div style="font-size:14px;font-weight:800;color:#0f172a">🚇 ${isZh ? `${st.name_zh}站` : `${st.name_en} Station`}</div>` +
          `<div style="margin-top:2px">${lineBadgesHtml}</div>` +
          xferBadgeHtml +
          basicScheduleHtml +
          etaBlock +
        `</div>`;

      marker.bindPopup(
        buildMtrPopupHtml(
          `<div style="margin-top:6px;font-size:11.5px;color:#64748b">⏳ ${isZh ? '載入實時列車時刻表...' : 'Loading live train schedule...'}</div>`
        ),
        { maxWidth: 300 }
      );

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (!measureMode) {
          onSelectMtrStation(st.code);
          fetchMtrStationSchedule(st.code, st.lines)
            .then((schedList) => {
              const rows = [];
              (schedList || []).forEach((s) => {
                const dirs = [...(s.up || []).slice(0, 1), ...(s.down || []).slice(0, 1)];
                dirs.forEach((tr) => {
                  const destSt = MTR_STATIONS[tr.dest];
                  const destLbl = destSt ? (isZh ? destSt.name_zh : destSt.name_en) : tr.dest;
                  const ttntNum = Number(tr.ttnt);
                  const etaStr =
                    tr.ttnt === '0' || ttntNum === 0
                      ? isZh
                        ? '即將到達'
                        : 'Arriving'
                      : Number.isFinite(ttntNum)
                        ? isZh
                          ? `${ttntNum} 分鐘`
                          : `${ttntNum} min`
                        : tr.ttnt || '-';
                  const platStr = tr.plat ? ` P${tr.plat}` : '';
                  rows.push(
                    `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;margin-top:3px">` +
                      `<span><strong style="color:${s.color}">${isZh ? s.lineZh : s.lineCode}</strong> → ${destLbl}</span>` +
                      `<span style="white-space:nowrap"><strong style="color:#059669">${etaStr}</strong><span style="color:#64748b;font-size:11px">${platStr}</span></span>` +
                    `</div>`
                  );
                });
              });
              const etaHtml = rows.length
                ? `<div style="margin-top:6px">${rows.slice(0, 6).join('')}</div>` +
                  `<div style="margin-top:5px;font-size:10.5px;color:#94a3b8">MTR Next Train Live API (${st.code})</div>`
                : `<div style="margin-top:6px;font-size:11.5px;color:#64748b">${
                    isZh ? '目前無即時班次資料（或屬非服務時段）' : 'No live arrivals right now (or outside service hours)'
                  }</div>`;
              marker.setPopupContent(buildMtrPopupHtml(etaHtml));
            })
            .catch(() => {});
        }
      });

      marker.addTo(group);
    });

    group.addTo(map);
    mtrLayerRef.current = group;

    return () => {
      map.off('zoomend', onZoomForParallel);
    };
  }, [overlays.mtr, mtrGeoJson, selectedMtrStation, selectedMtrLines, isZh, measureMode, onSelectMtrStation]);

  // Live HKO Weather Stations Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (weatherLayerRef.current) {
      map.removeLayer(weatherLayerRef.current);
      weatherLayerRef.current = null;
    }
    if (!overlays.weather || !liveData?.weatherStations?.length) return;

    const group = L.layerGroup();
    liveData.weatherStations.forEach((st) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-station-badge">${st.temp}°</div>`,
        iconSize: [34, 20],
        iconAnchor: [17, 10],
      });
      const m = L.marker([st.lat, st.lng], { icon });
      m.bindPopup(
        `<strong>${isZh ? st.name_zh : st.place}</strong><br/>` +
          `${isZh ? '實時氣溫' : 'Live Temp'}: <strong>${st.temp}°C</strong><br/>` +
          `<span style="color:#64748b;font-size:11px">HKO Open Data</span>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, overlayKey: 'weather' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    weatherLayerRef.current = group;
  }, [overlays.weather, liveData, isZh]);

  // Live EPD AQHI Stations Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (aqhiLayerRef.current) {
      map.removeLayer(aqhiLayerRef.current);
      aqhiLayerRef.current = null;
    }
    if (!overlays.aqhi || !liveData?.aqhiStations?.length) return;

    const group = L.layerGroup();
    liveData.aqhiStations.forEach((st) => {
      if (st.aqhi == null) return;
      const style = getAqhiBadgeStyle(st.aqhi);
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-aqhi-badge" style="background:${style.bg};color:${style.color}">${st.aqhi}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const m = L.marker([st.lat, st.lng], { icon });
      m.bindPopup(
        `<strong>${isZh ? st.name_zh : st.station}</strong><br/>` +
          `AQHI: <strong>${st.aqhi} (${isZh ? style.label_zh : style.label_en})</strong><br/>` +
          `<span style="color:#64748b;font-size:11px">EPD Real-Time</span>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, overlayKey: 'aqhi' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    aqhiLayerRef.current = group;
  }, [overlays.aqhi, liveData, isZh]);

  // Live Hospital Authority A&E Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hospLayerRef.current) {
      map.removeLayer(hospLayerRef.current);
      hospLayerRef.current = null;
    }
    if (!overlays.hospitals || !liveData?.hospitals?.length) return;

    const group = L.layerGroup();
    liveData.hospitals.forEach((h) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-hosp-badge">H</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const m = L.marker([h.lat, h.lng], { icon });
      m.bindPopup(
        `<div style="min-width:220px">` +
          `<strong>🏥 ${isZh ? h.name_zh : h.apiName}</strong>` +
          `<div style="margin-top:5px;font-size:11px;line-height:1.55">` +
            `<div>🔴 ${isZh ? '危殆 (T1)' : 'Critical (T1)'}: <strong style="color:#dc2626">${formatHaWait(h.t1wt, lang)}</strong></div>` +
            `<div>🟠 ${isZh ? '危急 (T2)' : 'Emergency (T2)'}: <strong style="color:#ea580c">${formatHaWait(h.t2wt, lang)}</strong></div>` +
            `<div>🟡 ${isZh ? '緊急 (T3)' : 'Urgent (T3)'}: <strong style="color:#b45309">${formatHaWait(h.t3p50, lang)}</strong>${h.t3p95 ? ` <span style="color:#64748b">(95% ${formatHaWait(h.t3p95, lang)})</span>` : ''}</div>` +
            `<div>🔵 ${isZh ? '次緊急/非緊急 (T4/5)' : 'Semi/Non-Urgent (T4/5)'}: <strong style="color:#b91c1c">${formatHaWait(h.t45p50, lang)}</strong>${h.t45p95 ? ` <span style="color:#64748b">(95% ${formatHaWait(h.t45p95, lang)})</span>` : ''}</div>` +
          `</div>` +
          `<div style="color:#64748b;font-size:10px;margin-top:4px">Hospital Authority Live${h.updateTime ? ` · ${h.updateTime}` : ''}</div>` +
        `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...h, overlayKey: 'hospitals' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    hospLayerRef.current = group;
  }, [overlays.hospitals, liveData, isZh]);

  // Render All 13 HK Private Hospitals (私家醫院)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (privateHospitalsLayerRef.current) {
      map.removeLayer(privateHospitalsLayerRef.current);
      privateHospitalsLayerRef.current = null;
    }
    if (!overlays.private_hospitals || !privateHospitalsData?.length) return;

    const group = L.layerGroup();
    privateHospitalsData.forEach((h) => {
      const st = getFacilityOpenStatus('private_hospitals', h, isZh ? 'zh' : 'en');
      const icon = L.divIcon({
        className: 'hospital-badge',
        html: `<div style="background:#7e22ce;color:#ffffff;border:2px solid #ffffff;border-radius:7px;padding:2px 6px;font-size:10.5px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(126,34,206,0.35)">🏥 ${isZh ? h.zh.slice(0, 6) : h.en.split(' ')[0]}</div>`,
        iconSize: [0, 0],
        iconAnchor: [32, 12],
      });
      const m = L.marker([h.lat, h.lng], { icon, pane: 'mtrStationPane' });
      m.bindPopup(
        `<div style="min-width:210px">` +
          `<div style="font-weight:800;font-size:13px;color:#581c87">🏥 ${isZh ? h.zh : h.en}</div>` +
          `<div style="font-size:11px;color:#7e22ce;font-weight:600;margin-top:2px">${isZh ? h.aeLabelZh : h.aeLabelEn}</div>` +
          `${formatStatusPopupHtml(st)}` +
          `<div style="margin-top:5px;padding:4px 7px;border-radius:6px;background:#faf5ff;border:1px solid #e9d5ff;font-size:11px;color:#4c1d95">💰 ${isZh ? h.feeZh : h.feeEn}</div>` +
          `<div style="font-size:11px;color:#475569;margin-top:4px">📍 ${isZh ? h.addrZh : h.addrEn}<br/>📞 <a href="tel:${h.phone.replace(/\s+/g, '')}" style="color:#0284c7;font-weight:600">${h.phone}</a> · <a href="${h.url}" target="_blank" rel="noopener noreferrer" style="color:#7e22ce;font-weight:600">${isZh ? '官方網站 ↗' : 'Website ↗'}</a></div>` +
        `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...h, overlayKey: 'private_hospitals' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    privateHospitalsLayerRef.current = group;
  }, [overlays.private_hospitals, privateHospitalsData, isZh]);

  // Live Transport Department Carpark Vacancy Overlay (576 Carparks)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (carparkLayerRef.current) {
      map.removeLayer(carparkLayerRef.current);
      carparkLayerRef.current = null;
    }
    if (!overlays.carparks || !liveData?.carparks?.length) return;

    const group = L.layerGroup();
    const list = liveData.carparks.filter(
      (cp) =>
        regionFilter === 'all' ||
        (cp.districtId && districtMap[cp.districtId]?.regionId === regionFilter)
    );

    list.forEach((cp) => {
      const color =
        cp.vacancy >= 30 ? '#0d9468' : cp.vacancy > 0 ? '#d97706' : '#dc2626';
      const marker = L.marker([cp.lat, cp.lng], {
        icon: makeThemedBadgeIcon({
          cls: 'hk-pin-sign-p',
          bg: color,
          text: 'P',
          size: [20, 20],
        }),
        pane: 'carparkPane',
      });
      marker.bindPopup(
        `<strong>${cp.name}</strong><br/>` +
          `${isZh ? '實時私家車空位' : 'Live Vacant Spaces'}: <strong style="color:${color}">${cp.vacancy}</strong><br/>` +
          `<span style="color:#64748b;font-size:11px">${cp.district || ''} · TD Live (${cp.lastupdate?.slice(11, 16) || ''})</span>`
      );
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...cp, overlayKey: 'carparks' });
      });
      marker.addTo(group);
    });
    group.addTo(map);
    carparkLayerRef.current = group;
  }, [overlays.carparks, liveData, regionFilter, districtMap, isZh]);

  // Render Official TD Tram & Ferry Routes + Stops
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tramFerryLayerRef.current) {
      map.removeLayer(tramFerryLayerRef.current);
      tramFerryLayerRef.current = null;
    }
    if (!tramFerryData || (!overlays.tram && !overlays.ferry)) return;

    const group = L.layerGroup();

    const filteredRoutes = {
      type: 'FeatureCollection',
      features: (tramFerryData.routes?.features || []).filter(
        (f) =>
          (overlays.tram && f.properties.mode === 'tram') ||
          (overlays.ferry && f.properties.mode === 'ferry')
      ),
    };

    L.geoJSON(filteredRoutes, {
      pane: 'mtrTrackPane',
      style: (f) => ({
        color: f.properties.mode === 'tram' ? '#047857' : '#0284c7',
        weight: f.properties.mode === 'tram' ? 2.6 : 2,
        dashArray: f.properties.mode === 'ferry' ? '5 6' : undefined,
        opacity: f.properties.mode === 'tram' ? 0.75 : 0.85,
      }),
      onEachFeature: (f, layer) => {
        layer.bindTooltip(
          `${f.properties.mode === 'tram' ? '🚃 ' : '⛴️ '}${
            isZh ? f.properties.name_zh : f.properties.name_en
          }`,
          { sticky: true }
        );
      },
    }).addTo(group);

    (tramFerryData.stops || []).forEach((st) => {
      if (st.mode === 'tram' && !overlays.tram) return;
      if (st.mode === 'ferry' && !overlays.ferry) return;
      const isTram = st.mode === 'tram';
      const m = L.marker([st.lat, st.lng], {
        icon: isTram
          ? makeThemedBadgeIcon({ cls: 'hk-pin-tram', bg: '#047857', text: '🚃', size: [16, 20] })
          : makeThemedBadgeIcon({ cls: 'hk-pin-sq', bg: '#0284c7', text: '⛴', size: [20, 20] }),
        pane: 'poiBadgePane',
      });
      const fareStr = isTram
        ? (isZh ? TRAM_FARE.zh : TRAM_FARE.en)
        : getFerryFare(`${st.name_zh} ${st.name_en}`, isZh ? 'zh' : 'en');
      const openSt = getFacilityOpenStatus(isTram ? 'tram' : 'ferry', st, isZh ? 'zh' : 'en');
      m.bindPopup(
        `<strong>${isTram ? '🚃 ' : '⛴️ '}${isZh ? st.name_zh : st.name_en}</strong><br/>` +
          `<div style="margin:4px 0;padding:2px 7px;border-radius:6px;background:#f0fdf4;border:1px solid #bbf7d0;color:#15803d;font-weight:700;font-size:11px;display:inline-block">💰 ${fareStr}</div>` +
          `${formatStatusPopupHtml(openSt)}` +
          `<span style="color:#64748b;font-size:10.5px">${isZh ? st.name_en : st.name_zh} · TD Official</span>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, overlayKey: isTram ? 'tram' : 'ferry' });
      });
      m.addTo(group);
    });

    group.addTo(map);
    tramFerryLayerRef.current = group;
  }, [overlays.tram, overlays.ferry, tramFerryData, isZh]);

  // Render Civic, Environment, Recycling (綠在區區), Schools, Nature & Live Light Rail Stations
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (poiLayerRef.current) {
      map.removeLayer(poiLayerRef.current);
      poiLayerRef.current = null;
    }
    if (!civicPois) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;

    const poiLayers = [
      ...(!greenRecyclingData
        ? [
            { key: 'green_stations', color: '#16a34a', zh: '綠在區區', en: 'GREEN@COMMUNITY', pin: { cls: 'hk-pin-hex', bg: '#16a34a', text: '♻', size: [22, 20] } },
            { key: 'recycling', color: '#65a30d', zh: '社區回收點', en: 'Recycling Point', canvasShape: 'triangle', r: 5.2 },
          ]
        : []),
      { key: 'nature', color: '#15803d', zh: '郊野 / 泳灘', en: 'Nature & Beach', pin: { cls: 'hk-pin-drop', bg: '#15803d', text: '🌲', innerSpan: true, size: [22, 22] } },
      { key: 'libraries', color: '#7c3aed', zh: '公共圖書館', en: 'Public Library', pin: { cls: 'hk-pin-sq', bg: '#7c3aed', text: '📚', size: [20, 20] } },
      { key: 'markets', color: '#ea580c', zh: '公眾街市', en: 'Public Market', pin: { cls: 'hk-pin-sq', bg: '#ea580c', text: '🥬', size: [20, 20] } },
      { key: 'sports', color: '#0891b2', zh: '體育館 / 康樂', en: 'Sports Centre', pin: { cls: 'hk-pin-diamond', bg: '#0891b2', text: '🏟', innerSpan: true, size: [22, 22] } },
      { key: 'post_offices', color: '#059669', zh: '香港郵政局', en: 'Post Office', pin: { cls: 'hk-pin-sq', bg: '#059669', text: '✉', size: [20, 20] } },
    ];

    poiLayers.forEach((cfg) => {
      if (!overlays[cfg.key]) return;
      (civicPois[cfg.key] || []).forEach((pt) => {
        const m = cfg.canvasShape
          ? createShapeMarker([pt.lat, pt.lng], {
              renderer,
              pane: 'poiPane',
              shape: cfg.canvasShape,
              radius: cfg.r,
              fillColor: cfg.color,
              color: '#ffffff',
              weight: 1.5,
              fillOpacity: 0.92,
            })
          : L.marker([pt.lat, pt.lng], {
              icon: makeThemedBadgeIcon(cfg.pin),
              pane: 'poiBadgePane',
            });
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus(cfg.key, pt, lang));
        m.bindPopup(
          `<strong>${isZh ? pt.name_zh : pt.name_en}</strong><br/>` +
            `<span style="color:${cfg.color};font-weight:600;font-size:11.5px">${isZh ? cfg.zh : cfg.en}</span><br/>` +
            stHtml +
            (pt.name_en && pt.name_en !== pt.name_zh
              ? `<span style="color:#64748b;font-size:10.5px">${isZh ? pt.name_en : pt.name_zh}</span>`
              : '')
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...pt, overlayKey: cfg.key });
        });
        m.addTo(group);
      });
    });

    group.addTo(map);
    poiLayerRef.current = group;
  }, [overlays, civicPois, isZh]);

  // Render COMPLETE HK Light Rail Network (11 Exclusive-Color Parallel Routes + 68 Live-ETA Stations)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lightRailLayerRef.current) {
      map.removeLayer(lightRailLayerRef.current);
      lightRailLayerRef.current = null;
    }
    if (!overlays.light_rail || !lightRailData) return;

    const group = L.layerGroup();
    const activeLrtCodes = selectedLightRailLines?.length
      ? selectedLightRailLines
      : ALL_LIGHT_RAIL_LINES.map((l) => l.code);
    const activeLrtSet = new Set(activeLrtCodes);

    const singleCode = activeLrtSet.size === 1 ? activeLrtCodes[0] : null;
    const singleLineMeta = singleCode ? LIGHT_RAIL_LINE_BY_CODE[singleCode] : null;
    const effectiveDir =
      singleLineMeta && singleLineMeta.circular
        ? '1'
        : singleLineMeta && (lightRailDir === '1' || lightRailDir === '2')
          ? lightRailDir
          : 'both';

    // Use exact curved OSM per-route geometries (`dirTracks` for single direction, else `routeTracks`)
    let routeFeatures = [];
    if (singleCode && effectiveDir !== 'both' && lightRailData.dirTracks?.[singleCode]?.[effectiveDir]?.length >= 2) {
      const dirLabelZh = effectiveDir === '1' ? singleLineMeta.dir1Zh : singleLineMeta.dir2Zh;
      const dirLabelEn = effectiveDir === '1' ? singleLineMeta.dir1En : singleLineMeta.dir2En;
      routeFeatures = [
        {
          type: 'Feature',
          properties: {
            code: singleCode,
            color: singleLineMeta.color,
            name_zh: `輕鐵 ${singleCode} ${dirLabelZh}`,
            name_en: `Light Rail ${singleCode} ${dirLabelEn}`,
          },
          geometry: {
            type: 'LineString',
            coordinates: lightRailData.dirTracks[singleCode][effectiveDir],
          },
        },
      ];
    } else if (lightRailData.routeTracks?.features?.length) {
      routeFeatures = lightRailData.routeTracks.features.filter((f) =>
        activeLrtSet.has(f.properties?.code)
      );
    }

    const lrtGeo = { type: 'FeatureCollection', features: routeFeatures };
    const trackSubGroup = L.layerGroup().addTo(group);
    const renderLrtTracks = () => {
      trackSubGroup.clearLayers();
      if (!lrtGeo.features.length) return null;
      const gap = activeLrtSet.size <= 3 ? 3.2 : 2.2;
      const parallelGeo =
        activeLrtSet.size > 1
          ? buildParallelMtrGeoJson(lrtGeo, map, gap)
          : lrtGeo;

      L.geoJSON(parallelGeo, {
        pane: 'mtrTrackPane',
        style: () => ({
          color: '#ffffff',
          weight: activeLrtSet.size === 1 ? 6.2 : 3.8,
          opacity: 0.82,
          lineCap: 'round',
          lineJoin: 'round',
        }),
        interactive: false,
      }).addTo(trackSubGroup);

      const lineLayer = L.geoJSON(parallelGeo, {
        pane: 'mtrTrackPane',
        style: (feature) => ({
          color: feature.properties.color || '#d97706',
          weight: activeLrtSet.size === 1 ? 4.0 : 2.3,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }),
        onEachFeature: (feature, layer) => {
          layer.bindTooltip(
            isZh ? feature.properties.name_zh : feature.properties.name_en,
            { sticky: true }
          );
        },
      }).addTo(trackSubGroup);

      // Automatically render crisp white-halo SVG direction chevrons ONLY on one-way / circular segments
      // (Two-way segments served in both directions omit arrows for a clean transit map!)
      const zoomNow = map.getZoom();
      const arrowSpacingPx = activeLrtSet.size === 1 ? 66 : 84;
      const shouldShowArrows = activeLrtSet.size <= 3 || zoomNow >= 13;
      const nearTrack = (lng, lat, trackCoords) => {
        if (!trackCoords?.length) return false;
        // ~50m threshold in degrees (~0.00048)
        for (let k = 0; k < trackCoords.length; k++) {
          if (Math.abs(trackCoords[k][0] - lng) < 0.0005 && Math.abs(trackCoords[k][1] - lat) < 0.00045) {
            return true;
          }
        }
        return false;
      };

      if (shouldShowArrows && parallelGeo?.features?.length) {
        parallelGeo.features.forEach((feat) => {
          const fCode = feat.properties?.code;
          const fMeta = LIGHT_RAIL_LINE_BY_CODE[fCode];
          const explicitSingleDir = Boolean(singleCode && effectiveDir !== 'both' && !fMeta?.circular);
          const seqObj = lightRailData.routeSequences?.[fCode];
          const hasOneWay = Boolean(
            fMeta?.circular ||
              (seqObj &&
                (() => {
                  const s1 = new Set(seqObj['1'] || []);
                  const s2 = new Set(seqObj['2'] || []);
                  return (
                    (seqObj['1'] || []).some((id) => !s2.has(id)) ||
                    (seqObj['2'] || []).some((id) => !s1.has(id))
                  );
                })())
          );

          // Skip purely two-way routes unless the user explicitly selected a single direction
          if (!explicitSingleDir && !hasOneWay) return;

          const d1Coords = lightRailData.dirTracks?.[fCode]?.['1'];
          const d2Coords = lightRailData.dirTracks?.[fCode]?.['2'];
          const coords = feat.geometry?.coordinates || [];
          if (coords.length < 3) return;
          const col = feat.properties?.color || '#d97706';

          let accumPx = arrowSpacingPx * 0.45;
          for (let i = 0; i < coords.length - 1; i++) {
            const [lng1, lat1] = coords[i];
            const [lng2, lat2] = coords[i + 1];
            const p1 = map.latLngToLayerPoint([lat1, lng1]);
            const p2 = map.latLngToLayerPoint([lat2, lng2]);
            const segPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (segPx < 1) continue;
            accumPx += segPx;
            if (accumPx >= arrowSpacingPx) {
              const midLat = (lat1 + lat2) * 0.5;
              const midLng = (lng1 + lng2) * 0.5;

              // For non-circular routes in 'both' mode, ONLY draw arrow if this segment is ONE-WAY
              if (!explicitSingleDir && !fMeta?.circular && d1Coords && d2Coords) {
                const in1 = nearTrack(midLng, midLat, d1Coords);
                const in2 = nearTrack(midLng, midLat, d2Coords);
                if (in1 && in2) {
                  accumPx = arrowSpacingPx * 0.5;
                  continue;
                }
              }

              accumPx = 0;
              const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
              const arrowIcon = L.divIcon({
                className: '',
                html: `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;transform:rotate(${deg.toFixed(1)}deg);pointer-events:none"><svg width="15" height="15" viewBox="0 0 16 16" style="overflow:visible"><path d="M2 2.5 L14 8 L2 13.5 L5.2 8 Z" fill="${col}" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`,
                iconSize: [16, 16],
                iconAnchor: [8, 8],
              });
              L.marker([midLat, midLng], {
                icon: arrowIcon,
                pane: 'mtrStationPane',
                interactive: false,
                zIndexOffset: -50,
              }).addTo(trackSubGroup);
            }
          }
        });
      }

      return lineLayer;
    };

    const initialLrtLayer = renderLrtTracks();
    const onZoomForLrt = () => {
      renderLrtTracks();
    };
    map.on('zoomend', onZoomForLrt);

    if (initialLrtLayer && singleCode) {
      if (lastFitLrtSingleRef.current !== singleCode) {
        lastFitLrtSingleRef.current = singleCode;
        try {
          map.fitBounds(initialLrtLayer.getBounds(), { padding: [52, 52], maxZoom: 14 });
        } catch {
          // ignore
        }
      }
    } else if (!singleCode) {
      lastFitLrtSingleRef.current = '';
    }

    // Filtered Light Rail Stations (also filtered by selected direction when dir 1 or 2 is chosen!)
    const isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const singleLrtColor = singleLineMeta?.color || null;
    const singleSeq = singleCode ? lightRailData.routeSequences?.[singleCode] : null;
    const dir1Set = singleSeq ? new Set(singleSeq['1'] || []) : null;
    const dir2Set = singleSeq ? new Set(singleSeq['2'] || []) : null;
    const activeDirStationSet =
      singleCode && effectiveDir !== 'both' && singleSeq && !singleLineMeta?.circular
        ? new Set(singleSeq[effectiveDir] || [])
        : null;

    (lightRailData.stations || []).forEach((st) => {
      const stRoutes = st.routes || [];
      if (
        activeLrtSet.size < ALL_LIGHT_RAIL_LINES.length &&
        !stRoutes.some((r) => activeLrtSet.has(r))
      ) {
        return;
      }
      if (activeDirStationSet && !activeDirStationSet.has(st.id)) {
        return;
      }

      // Detect if this station is served in ONE direction only for the selected single route
      let oneWayTagZh = '';
      let oneWayTagEn = '';
      if (singleLineMeta && !singleLineMeta.circular && dir1Set && dir2Set) {
        const in1 = dir1Set.has(st.id);
        const in2 = dir2Set.has(st.id);
        if (in1 && !in2) {
          oneWayTagZh = `僅 ${singleLineMeta.dir1Zh} 途經`;
          oneWayTagEn = `${singleLineMeta.dir1En} only`;
        } else if (in2 && !in1) {
          oneWayTagZh = `僅 ${singleLineMeta.dir2Zh} 途經`;
          oneWayTagEn = `${singleLineMeta.dir2En} only`;
        }
      }

      const pinStyle = singleLrtColor
        ? ` style="border-color:${singleLrtColor};box-shadow:0 0 0 1.5px ${singleLrtColor}55"`
        : '';
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-mtr-hit"><span class="hk-pin-lrt"${pinStyle}>🚊</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const m = L.marker([st.lat, st.lng], {
        icon,
        pane: 'mtrStationPane',
      });

      const routeBadges = stRoutes
        .map((r) => {
          const col = LIGHT_RAIL_LINE_BY_CODE[r]?.color || '#d97706';
          return `<span style="display:inline-block;background:${col};color:#ffffff;border-radius:4px;padding:0 5px;font-size:10px;font-weight:800;margin-right:3px">${r}</span>`;
        })
        .join('');
      const oneWayHtml = oneWayTagZh
        ? `<div style="margin:3px 0;font-size:10.5px;font-weight:800;color:#b45309">🧭 ${isZh ? oneWayTagZh : oneWayTagEn}</div>`
        : '';

      if (!isTouchDevice) {
        m.bindTooltip(
          `🚊 ${isZh ? `${st.name_zh}輕鐵站` : `${st.name_en} LRT`} (${stRoutes.join('/')})${oneWayTagZh ? ` · ${isZh ? oneWayTagZh : oneWayTagEn}` : ''}`,
          { direction: 'top', offset: [0, -8] }
        );
      }

      m.bindPopup(
        `<strong>🚊 ${isZh ? `${st.name_zh}輕鐵站` : `${st.name_en} Light Rail`}</strong>` +
          `<div style="margin:4px 0">${routeBadges}</div>` +
          oneWayHtml +
          `<span style="color:#64748b;font-size:11.5px">${isZh ? '載入實時輕鐵班次中…' : 'Loading live Light Rail ETA…'}</span>`
      );

      m.on('click', async (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, overlayKey: 'light_rail' });
        m.openPopup();
        try {
          const res = await fetch(
            `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${st.id}`
          );
          const data = await res.json();
          const plats = data.platform_list || [];
          const lines = [];
          plats.forEach((p) => {
            (p.route_list || []).slice(0, 2).forEach((r) => {
              if (r.route_no) {
                const col = LIGHT_RAIL_LINE_BY_CODE[r.route_no]?.color || '#0f172a';
                const cars = r.train_length ? ` (${r.train_length}${isZh ? '卡' : 'c'})` : '';
                lines.push(
                  `<div><strong style="color:${col}">${r.route_no}</strong> → ${isZh ? r.dest_ch : r.dest_en} · <strong style="color:#0d9468">${isZh ? r.time_ch : r.time_en}</strong> <span style="color:#64748b">P${p.platform_id}${cars}</span></div>`
                );
              }
            });
          });
          m.setPopupContent(
            `<strong>🚊 ${isZh ? `${st.name_zh}輕鐵站` : `${st.name_en} Light Rail`}</strong>` +
              `<div style="margin:4px 0">${routeBadges}</div>` +
              oneWayHtml +
              `<div style="margin:3px 0;padding:2px 7px;border-radius:6px;background:#fefce8;border:1px solid #fde047;color:#854d0e;font-weight:700;font-size:10.5px;display:inline-block">💰 ${isZh ? LIGHT_RAIL_FARE.zh : LIGHT_RAIL_FARE.en}</div>` +
              `<div style="margin-top:4px;font-size:12px;line-height:1.55">${
                lines.length ? lines.slice(0, 8).join('') : isZh ? '暫無實時班次' : 'No live trains'
              }</div>` +
              `<div style="color:#64748b;font-size:10px;margin-top:4px">MTR Light Rail Live API (#${st.id})</div>`
          );
        } catch {
          m.setPopupContent(
            `<strong>🚊 ${isZh ? st.name_zh : st.name_en}</strong>` +
              `<div style="margin:4px 0">${routeBadges}</div>` +
              oneWayHtml +
              `<span>${isZh ? '未能載入輕鐵實時班次' : 'Failed to fetch Light Rail ETA'}</span>`
          );
        }
      });

      m.addTo(group);
    });

    group.addTo(map);
    lightRailLayerRef.current = group;

    return () => {
      map.off('zoomend', onZoomForLrt);
    };
  }, [overlays.light_rail, lightRailData, selectedLightRailLines, lightRailDir, isZh]);

  // Render 1,051 Official HKMA Bank Branches at 60fps via Canvas Renderer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (bankLayerRef.current) {
      map.removeLayer(bankLayerRef.current);
      bankLayerRef.current = null;
    }
    if (!overlays.banks || !bankPois?.length) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;

    bankPois.forEach((b) => {
      const m = createShapeMarker([b.lat, b.lng], {
        renderer,
        pane: 'poiPane',
        shape: 'roundedRect',
        radius: 4.8,
        fillColor: '#b45309',
        color: '#ffffff',
        weight: 1.2,
        fillOpacity: 0.9,
      });
      const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('banks', b, lang));
      m.bindPopup(
        `<strong>🏦 ${b.bank}</strong><br/>` +
          `<div style="font-size:12px;font-weight:600;margin-top:2px">${b.name}</div>` +
          stHtml +
          `<div style="font-size:11px;color:#475569;margin-top:2px">${b.addr}</div>` +
          `<div style="font-size:10px;color:#94a3b8;margin-top:2px">HKMA Official Bank Locator</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...b, overlayKey: 'banks' });
      });
      m.addTo(group);
    });

    group.addTo(map);
    bankLayerRef.current = group;
  }, [overlays.banks, bankPois]);

  // Render Water Stations (Free/Paid), Sports Grounds, 24/7 Fitness, Sports Lockers & 12 Smart Running Routes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (fitnessLayerRef.current) {
      map.removeLayer(fitnessLayerRef.current);
      fitnessLayerRef.current = null;
    }
    if (!fitnessData) return;

    const anyOn =
      overlays.running_routes ||
      overlays.water_free ||
      overlays.water_paid ||
      overlays.sports_grounds ||
      overlays.fitness_247 ||
      overlays.sports_lockers;
    if (!anyOn) return;

    const group = L.layerGroup();

    // 1. Selected Smart Running Route ONLY (Tap a route in Smart Running Hub to display on map — no clutter!)
    if (overlays.running_routes && selectedRunRouteId && fitnessData.running_routes?.length) {
      const r = fitnessData.running_routes.find((item) => item.id === selectedRunRouteId);
      if (r && r.coords?.length >= 2) {
        L.polyline(r.coords, {
          pane: 'mtrTrackPane',
          color: '#ffffff',
          weight: 8.5,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(group);

        const line = L.polyline(r.coords, {
          pane: 'mtrTrackPane',
          color: '#ea580c',
          weight: 4.8,
          opacity: 0.98,
          lineCap: 'round',
          lineJoin: 'round',
        });

        line.bindPopup(
          `<strong>🏃 ${isZh ? r.name_zh : r.name_en}</strong><br/>` +
            `<span style="color:#ea580c;font-weight:700;font-size:11.5px">${r.distKm} km · ${isZh ? r.level_zh : r.level_en}</span><br/>` +
            `<div style="font-size:11.5px;color:#475569;margin-top:3px">${isZh ? r.highlights_zh : r.highlights_en}</div>`
        );
        line.addTo(group);

        // Crisp Start / Finish pins
        const startPt = r.coords[0];
        const endPt = r.coords[r.coords.length - 1];
        const isLoop = haversineKm(startPt, endPt) < 0.08;

        const startMarker = L.circleMarker(startPt, {
          pane: 'mtrStationPane',
          radius: 7,
          fillColor: '#16a34a',
          color: '#ffffff',
          weight: 2.2,
          fillOpacity: 1,
        });
        startMarker.bindPopup(
          `<strong>${isLoop ? (isZh ? '🔄 起點 / 終點 (環迴)' : '🔄 Start / Finish (Loop)') : (isZh ? '🟢 跑步起點' : '🟢 Route Start')}</strong><br/>` +
            `${isZh ? r.name_zh : r.name_en} (${r.distKm} km)`
        );
        startMarker.addTo(group);

        if (!isLoop) {
          const endMarker = L.circleMarker(endPt, {
            pane: 'mtrStationPane',
            radius: 7,
            fillColor: '#dc2626',
            color: '#ffffff',
            weight: 2.2,
            fillOpacity: 1,
          });
          endMarker.bindPopup(
            `<strong>${isZh ? '🏁 跑步終點' : '🏁 Route Finish'}</strong><br/>` +
              `${isZh ? r.name_zh : r.name_en} (${r.distKm} km)`
          );
          endMarker.addTo(group);
        }

        // Smoothly frame the entire selected route on screen
        map.fitBounds(L.latLngBounds(r.coords), { padding: [52, 52], maxZoom: 15 });
      }
    }

    // 2. Water Stations (Free #0284c7 vs Paid #4f46e5) — Teardrop Droplet Icons
    if ((overlays.water_free || overlays.water_paid) && fitnessData.water_stations?.length) {
      fitnessData.water_stations.forEach((w) => {
        if (w.paid && !overlays.water_paid) return;
        if (!w.paid && !overlays.water_free) return;
        const color = w.paid ? '#4f46e5' : '#0284c7';
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus(w.paid ? 'water_paid' : 'water_free', w, lang));
        const m = L.marker([w.lat, w.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-drop', bg: color, text: '💧', innerSpan: true, size: [22, 22] }),
          pane: 'poiBadgePane',
        });
        m.bindPopup(
          `<strong>💧 ${isZh ? w.name_zh : w.name_en}</strong><br/>` +
            `<span style="color:${color};font-weight:700;font-size:11.5px">${
              w.paid
                ? isZh ? '付款智能加水站' : 'Paid Smart Water Refill'
                : isZh ? '免費飲水機 / 加水站' : 'Free Drinking Water Fountain'
            }</span><br/>` +
            stHtml
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...w, overlayKey: w.paid ? 'water_paid' : 'water_free' });
        });
        m.addTo(group);
      });
    }

    // 3. LCSD Sports Grounds (21 official tracks) — Stadium Track Ovals
    if (overlays.sports_grounds && fitnessData.sports_grounds?.length) {
      const wStations = (liveData?.weatherStations || []).filter(
        (s) => s.temp != null && Number.isFinite(s.lat) && Number.isFinite(s.lng)
      );
      const aStations = (liveData?.aqhiStations || []).filter(
        (s) => s.aqhi != null && Number.isFinite(s.lat) && Number.isFinite(s.lng)
      );
      const activeWarnText = (liveData?.warnings || [])
        .map((w) => w.name || w.code)
        .filter(Boolean)
        .slice(0, 2)
        .join(' · ');

      fitnessData.sports_grounds.forEach((sg) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('sports_grounds', sg, lang));
        const pt = [sg.lat, sg.lng];
        const nearW = wStations.length
          ? wStations.reduce((best, s) => {
              const d = haversineKm(pt, [s.lat, s.lng]);
              return !best || d < best.d ? { s, d } : best;
            }, null)?.s
          : null;
        const nearA = aStations.length
          ? aStations.reduce((best, s) => {
              const d = haversineKm(pt, [s.lat, s.lng]);
              return !best || d < best.d ? { s, d } : best;
            }, null)?.s
          : null;
        const aqSt = nearA ? getAqhiBadgeStyle(nearA.aqhi) : null;
        const weatherBits = [];
        if (nearW) weatherBits.push(`🌡️ <strong>${nearW.temp}°C</strong> (${isZh ? nearW.name_zh : nearW.place})`);
        if (liveData?.humidity != null) weatherBits.push(`💧 ${liveData.humidity}%`);
        if (nearA && aqSt) {
          weatherBits.push(
            `💨 AQHI <span style="background:${aqSt.bg};color:${aqSt.color};padding:0 5px;border-radius:4px;font-weight:800">${nearA.aqhi}</span>`
          );
        }
        const weatherHtml =
          weatherBits.length || activeWarnText
            ? `<div style="margin:5px 0 4px;padding:5px 7px;border-radius:7px;background:#f0f9ff;border:1px solid #bae6fd;font-size:10.5px;color:#0c4a6e;line-height:1.45">` +
                (weatherBits.length
                  ? `<div><strong>🌤️ ${isZh ? '實時天氣' : 'Live Weather'}：</strong>${weatherBits.join(' · ')}</div>`
                  : '') +
                (activeWarnText ? `<div style="color:#b45309;font-weight:700;margin-top:2px">⚠️ ${activeWarnText}</div>` : '') +
              `</div>`
            : '';

        const m = L.marker([sg.lat, sg.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-oval', bg: '#dc2626', text: '🏟', size: [24, 15] }),
          pane: 'poiBadgePane',
        });
        m.bindPopup(
          `<strong>🏟️ ${isZh ? sg.name_zh : sg.name_en}</strong><br/>` +
            `<span style="color:#dc2626;font-weight:700;font-size:11.5px">${
              isZh ? `康文署運動場 · ${sg.track} 跑道` : `LCSD Sports Ground · ${sg.track} Track`
            }</span><br/>` +
            stHtml +
            weatherHtml +
            `<span style="color:#64748b;font-size:10.5px">${
              isZh ? '設有免費飲水機、更衣室、淋浴及儲物櫃' : 'Free water fountain, changing room, showers & lockers'
            }</span>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...sg, overlayKey: 'sports_grounds' });
        });
        m.addTo(group);
      });
    }

    // 4. 24/7 Fitness Branches (160 official HK branches, signature black + gold 24 badge)
    if (overlays.fitness_247 && fitnessData.fitness_247?.length) {
      fitnessData.fitness_247.forEach((g) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('fitness_247', g, lang));
        const m = L.marker([g.lat, g.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-247', bg: '#111827', borderColor: '#facc15', text: '24', size: [22, 18] }),
          pane: 'poiBadgePane',
        });
        m.bindPopup(
          `<strong>🏋️ ${isZh ? g.name_zh : g.name_en}</strong><br/>` +
            `<span style="color:#ca8a04;font-weight:700;font-size:11.5px">${
              isZh ? '24/7 Fitness 官方分店 · 淋浴 / Locker' : '24/7 Fitness Official · Showers & Lockers'
            }</span><br/>` +
            stHtml
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...g, overlayKey: 'fitness_247' });
        });
        m.addTo(group);
      });
    }

    // 5. Sports Lockers & Showers (71 hubs)
    if (overlays.sports_lockers && fitnessData.sports_lockers?.length) {
      fitnessData.sports_lockers.forEach((lk) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('sports_lockers', lk, lang));
        const m = L.marker([lk.lat, lk.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-sq', bg: '#7c3aed', text: '🔐', size: [20, 20] }),
          pane: 'poiBadgePane',
        });
        m.bindPopup(
          `<strong>🔐 ${isZh ? lk.name_zh : lk.name_en}</strong><br/>` +
            `<span style="color:#7c3aed;font-weight:700;font-size:11.5px">${
              isZh ? '運動儲物櫃 / 更衣淋浴' : 'Sports Lockers & Showers'
            } · ${lk.fee}</span><br/>` +
            stHtml
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...lk, overlayKey: 'sports_lockers' });
        });
        m.addTo(group);
      });
    }

    group.addTo(map);
    fitnessLayerRef.current = group;
  }, [
    overlays.running_routes,
    overlays.water_free,
    overlays.water_paid,
    overlays.sports_grounds,
    overlays.fitness_247,
    overlays.sports_lockers,
    fitnessData,
    liveData,
    selectedRunRouteId,
    lang,
    isZh,
    measureMode,
    onSelectRunRoute,
  ]);

  // Render Toilets (1,621 · roundedRect), Supply Stations (938 · house) & Clinics (198 · medical cross)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (supportLayerRef.current) {
      map.removeLayer(supportLayerRef.current);
      supportLayerRef.current = null;
    }
    if (!supportData) return;
    if (!overlays.toilets && !overlays.supply_stations && !overlays.clinics) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;

    if (overlays.toilets && supportData.toilets?.length) {
      supportData.toilets.forEach((t) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('toilets', t, lang));
        const m = createShapeMarker([t.lat, t.lng], {
          renderer,
          pane: 'poiPane',
          shape: 'roundedRect',
          radius: 4.6,
          fillColor: '#0d9488',
          color: '#ffffff',
          weight: 1.3,
          fillOpacity: 0.9,
        });
        m.bindPopup(
          `<strong>🚻 ${isZh ? t.name_zh : t.name_en}</strong><br/>` +
            `<span style="color:#0d9488;font-weight:700;font-size:11.5px">${
              isZh ? '公廁 / 洗手間' : 'Public Toilet / Restroom'
            }${t.access ? ` · ${t.access}` : ''}</span><br/>` +
            stHtml
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...t, overlayKey: 'toilets' });
        });
        m.addTo(group);
      });
    }

    if (overlays.supply_stations && supportData.supply_stations?.length) {
      supportData.supply_stations.forEach((s) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('supply_stations', s, lang));
        const m = createShapeMarker([s.lat, s.lng], {
          renderer,
          pane: 'poiPane',
          shape: 'house',
          radius: 5,
          fillColor: '#d97706',
          color: '#ffffff',
          weight: 1.3,
          fillOpacity: 0.9,
        });
        m.bindPopup(
          `<strong>🥤 ${isZh ? s.name_zh : s.name_en}</strong><br/>` +
            `<span style="color:#d97706;font-weight:700;font-size:11.5px">${
              isZh ? '跑步補給站 / 便利店' : 'Runner Supply / Convenience'
            }${s.brand ? ` · ${s.brand}` : ''}</span><br/>` +
            stHtml
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...s, overlayKey: 'supply_stations' });
        });
        m.addTo(group);
      });
    }

    if (overlays.clinics && supportData.clinics?.length) {
      supportData.clinics.forEach((c) => {
        const st = getClinicLiveStatus(c, lang);
        if (clinicOpenOnly && !st.isOpen) return;
        const fillColor = st.isOpen ? '#16a34a' : '#be123c';
        const m = L.marker([c.lat, c.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-cross', bg: fillColor, text: '+', size: [19, 19] }),
          pane: 'poiBadgePane',
        });
        m.bindPopup(
          `<strong>🩺 ${isZh ? c.name_zh : c.name_en}</strong><br/>` +
            `<div style="display:inline-block;margin:4px 0;padding:2px 7px;border-radius:999px;background:${st.bg};color:${st.color};font-weight:700;font-size:11px">${st.badge} · ${st.timeStr} HKT</div><br/>` +
            `<div style="font-size:11.5px;color:#334155;font-weight:600">${st.actionText}</div>` +
            `<div style="font-size:11px;color:#64748b;margin-top:2px">${st.hours}</div>` +
            `<div style="font-size:10.5px;color:#94a3b8;margin-top:2px">${isZh ? c.type || '社區診所' : 'Medical Clinic / Out-Patient'}</div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({ ...c, overlayKey: 'clinics' });
        });
        m.addTo(group);
      });
    }

    group.addTo(map);
    supportLayerRef.current = group;
  }, [overlays.toilets, overlays.supply_stations, overlays.clinics, supportData, clinicOpenOnly, lang, isZh]);

  // Render ALL 2,495 Official EDB Schools (Hexagon Canvas Markers, Filtered by Level, Finance & School Net) at 60fps
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (schoolsLayerRef.current) {
      map.removeLayer(schoolsLayerRef.current);
      schoolsLayerRef.current = null;
    }
    if (!overlays.schools || !schoolsData?.length) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;
    const q = (schoolFilters?.query || '').trim().toLowerCase();
    const lvlColors = { uni: '#7c3aed', sec: '#2563eb', pri: '#0284c7', kg: '#f59e0b', spec: '#64748b' };
    const lvlRadii = { uni: 6.5, sec: 5, pri: 4.8, kg: 4.2, spec: 4.5 };

    schoolsData.forEach((s) => {
      if (schoolFilters?.level && schoolFilters.level !== 'all' && s.lvl !== schoolFilters.level) return;
      if (schoolFilters?.finance && schoolFilters.finance !== 'all' && s.fin !== schoolFilters.finance) return;
      if (q) {
        const hit =
          s.zh.toLowerCase().includes(q) ||
          s.en.toLowerCase().includes(q) ||
          (s.net && s.net.toLowerCase().includes(q)) ||
          (s.addr && s.addr.toLowerCase().includes(q));
        if (!hit) return;
      }

      const color = lvlColors[s.lvl] || '#2563eb';
      const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('schools', s, lang));
      const m = createShapeMarker([s.lat, s.lng], {
        renderer,
        pane: 'poiPane',
        shape: 'hexagon',
        radius: lvlRadii[s.lvl] || 4.8,
        fillColor: color,
        color: '#ffffff',
        weight: 1.3,
        fillOpacity: 0.92,
      });
      m.bindPopup(
        `<strong>🎓 ${isZh ? s.zh : s.en}</strong><br/>` +
          `<span style="color:${color};font-weight:700;font-size:11.5px">${s.cat}</span>` +
          (s.net ? ` · <strong style="font-size:11.5px">${isZh ? `小一校網 ${s.net}` : `School Net ${s.net}`}</strong>` : '') +
          (s.g ? ` · <span style="font-size:11px;color:#475569">${s.g}</span>` : '') +
          `<br/>` + stHtml +
          (s.addr ? `<div style="font-size:10.5px;color:#64748b;margin-top:2px">${s.addr}</div>` : '')
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...s, overlayKey: 'schools' });
      });
      m.addTo(group);
    });

    group.addTo(map);
    schoolsLayerRef.current = group;
  }, [overlays.schools, schoolsData, schoolFilters, lang, isZh]);

  // Render Selected HK Hiking Trail (Single Stage OR Full Multi-Stage Trail) with Start/Finish & fitBounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selectedHikeId) return;
    const h =
      (selectedHikeObj && selectedHikeObj.id === selectedHikeId ? selectedHikeObj : null) ||
      (hikingData || []).find((item) => item.id === selectedHikeId);
    if (!h || !h.coords?.length) return;

    const group = L.layerGroup();
    const trailColor = h.color || '#15803d';

    if (h.isFullTrail && h.segments?.length) {
      h.segments.forEach((seg, idx) => {
        if (!seg.coords?.length) return;
        L.polyline(seg.coords, {
          pane: 'mtrTrackPane',
          color: '#ffffff',
          weight: 8,
          opacity: 0.88,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(group);

        const segLine = L.polyline(seg.coords, {
          pane: 'mtrTrackPane',
          color: trailColor,
          weight: 4.5,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        });
        segLine.bindPopup(
          `<strong>⛰️ ${isZh ? seg.name_zh : seg.name_en}</strong><br/>` +
            `<span style="color:${trailColor};font-weight:700;font-size:11.5px">${seg.distKm} km · ${isZh ? h.name_zh : h.name_en}</span>`
        );
        segLine.addTo(group);

        // Numbered stage badge at each section start (except very first start)
        if (idx > 0) {
          const stageIcon = L.divIcon({
            className: 'stage-pin',
            html: `<div style="background:${trailColor};color:#fff;border:2px solid #fff;border-radius:999px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;box-shadow:0 1px 4px rgba(0,0,0,0.3)">S${seg.sec}</div>`,
            iconSize: [20, 20],
            iconAnchor: [10, 10],
          });
          L.marker(seg.coords[0], { icon: stageIcon, pane: 'mtrStationPane' })
            .bindPopup(`<strong>📍 ${isZh ? seg.name_zh : seg.name_en}</strong><br/>${seg.distKm} km`)
            .addTo(group);
        }
      });
    } else {
      L.polyline(h.coords, {
        pane: 'mtrTrackPane',
        color: '#ffffff',
        weight: 8.5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(group);

      const line = L.polyline(h.coords, {
        pane: 'mtrTrackPane',
        color: trailColor,
        weight: 4.8,
        opacity: 0.98,
        lineCap: 'round',
        lineJoin: 'round',
      });
      line.bindPopup(
        `<strong>⛰️ ${isZh ? h.name_zh : h.name_en}</strong><br/>` +
          `<span style="color:${trailColor};font-weight:700;font-size:11.5px">${h.distKm} km · ${h.hours} · 最高 ${h.maxElevM}m (+${h.gainM}m)</span><br/>` +
          `<div style="font-size:11px;color:#475569;margin-top:3px"><strong>${isZh ? '撤退點：' : 'Exits: '}</strong>${isZh ? h.exit_zh : h.exit_en}</div>`
      );
      line.addTo(group);
    }

    L.circleMarker(h.coords[0], {
      pane: 'mtrStationPane',
      radius: 7,
      fillColor: '#16a34a',
      color: '#ffffff',
      weight: 2.2,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>🟢 ${isZh ? '行山起點' : 'Trail Start'}</strong><br/>${isZh ? h.name_zh : h.name_en}`)
      .addTo(group);

    L.circleMarker(h.coords[h.coords.length - 1], {
      pane: 'mtrStationPane',
      radius: 7,
      fillColor: '#dc2626',
      color: '#ffffff',
      weight: 2.2,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>🏁 ${isZh ? '行山終點' : 'Trail Finish'}</strong><br/>${isZh ? h.name_zh : h.name_en}`)
      .addTo(group);

    group.addTo(map);
    map.fitBounds(L.latLngBounds(h.coords), { padding: [52, 52], maxZoom: h.isFullTrail ? 12 : 14 });

    return () => {
      map.removeLayer(group);
    };
  }, [selectedHikeId, selectedHikeObj, hikingData, isZh]);

  // Render Unified Bus Stops (2,836 stops incl. 144 Merged Shared KMB+CTB+NLB Stops) with Detailed Live ETA Cards
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (busLayerRef.current) {
      map.removeLayer(busLayerRef.current);
      busLayerRef.current = null;
    }
    if (!overlays.bus_stops || !busStops?.length) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;

    const fmtClock = (iso) => {
      try {
        const d = new Date(iso);
        const hkt = new Date(d.getTime() + (d.getTimezoneOffset() + 480) * 60000);
        return `${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}`;
      } catch {
        return '';
      }
    };

    const opNameOf = (o) =>
      o === 'ctb'
        ? isZh ? '城巴' : 'CTB'
        : o === 'nlb'
        ? isZh ? '嶼巴' : 'NLB'
        : o === 'mtrb'
        ? isZh ? '港鐵巴士' : 'MTR Bus'
        : isZh ? '九巴' : 'KMB';
    const opBadgeBg = (o) =>
      o === 'ctb' ? '#d97706' : o === 'nlb' ? '#0284c7' : o === 'mtrb' ? '#00888a' : '#dc2626';

    busStops.forEach((st) => {
      const op = st.op || 'kmb';
      const ops = st.ops?.length ? st.ops : [op];
      const isShared = op === 'shared' || ops.length > 1;
      const bayCount = st.subStops?.length || 1;
      const fillColor = isShared
        ? '#7c3aed'
        : op === 'ctb'
        ? '#eab308'
        : op === 'nlb'
        ? '#0284c7'
        : op === 'mtrb'
        ? '#00888a'
        : '#dc2626';
      const opLabel = isShared
        ? `${ops.map(opNameOf).join('+')} ${isZh ? '共用站' : 'Shared'}`
        : opNameOf(op);

      const m = createShapeMarker([st.lat, st.lng], {
        renderer,
        pane: 'poiPane',
        shape: 'busStopDir',
        bearing: st.dir,
        isShared,
        radius: isShared ? 6.2 : bayCount > 1 ? 5.5 : 4.8,
        fillColor,
        color: isShared ? '#fef08a' : op === 'ctb' ? '#1e293b' : '#ffffff',
        weight: isShared ? 2 : 1.3,
        fillOpacity: 0.94,
      });

      m.bindPopup(
        `<div style="min-width:255px">` +
          `<div style="font-weight:800;font-size:13px;color:#0f172a">🚌 ${isZh ? st.zh : st.en}</div>` +
          `<div style="font-size:10.5px;color:#64748b;margin-top:2px">${opLabel}${bayCount > 1 ? ` · ${bayCount} ${isZh ? '個合併月台' : 'merged bays'}` : ''}</div>` +
          `<div style="margin-top:6px;color:#0284c7;font-size:11.5px;font-weight:600">🔄 ${isZh ? '正在同步所有路線實時到站…' : 'Loading live arrivals…'}</div>` +
        `</div>`,
        { maxWidth: 330 }
      );

      m.on('click', async (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, name_zh: st.zh, name_en: st.en, overlayKey: 'bus_stops' });
        try {
          const now = Date.now();
          const targets = st.subStops?.length
            ? st.subStops
            : [{ op, id: st.id, routes: st.routes, rid: st.rid, rno: st.rno, mtrStops: st.mtrStops }];

          const fetches = [];
          targets.forEach((sub) => {
            if (sub.op === 'kmb') {
              fetches.push(
                fetch(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${sub.id}`)
                  .then((r) => r.json())
                  .then((d) => ({ op: 'kmb', rows: d?.data || [] }))
              );
            } else if (sub.op === 'ctb' && sub.routes?.length) {
              sub.routes.slice(0, 35).forEach((rt) => {
                fetches.push(
                  fetch(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${sub.id}/${rt}`)
                    .then((r) => r.json())
                    .then((d) => ({ op: 'ctb', rows: d?.data || [] }))
                );
              });
            } else if (sub.op === 'nlb' && sub.rid) {
              fetches.push(
                fetch(
                  `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=estimatedArrivals&routeId=${sub.rid}&stopId=${sub.id}&language=${isZh ? 'zh' : 'en'}`
                )
                  .then((r) => r.json())
                  .then((d) => ({ op: 'nlb', rno: sub.rno || 'NLB', rows: d?.estimatedArrivals || [] }))
              );
            } else if (sub.op === 'mtrb' && sub.mtrStops?.length) {
              // Group mtrStops by routeName so we call POST getSchedule once per route
              const byRoute = {};
              sub.mtrStops.forEach((ms) => {
                if (!byRoute[ms.r]) byRoute[ms.r] = [];
                byRoute[ms.r].push(ms.id);
              });
              Object.entries(byRoute)
                .slice(0, 8)
                .forEach(([rt, stopIds]) => {
                  fetches.push(
                    fetch('https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ language: isZh ? 'zh' : 'en', routeName: rt }),
                    })
                      .then((r) => r.json())
                      .then((d) => ({ op: 'mtrb', route: rt, stopIds, data: d }))
                  );
                });
            }
          });

          const settled = await Promise.allSettled(fetches);
          const grouped = new Map();

          const pushArrival = (opCode, route, dest, mins, clockStr, rmk) => {
            if (mins < -1 || mins > 100) return;
            const cleanMins = Math.max(0, mins);
            const gKey = `${opCode}|${route}|${dest}`;
            if (!grouped.has(gKey)) {
              grouped.set(gKey, { op: opCode, route, dest, arrivals: [] });
            }
            const bucket = grouped.get(gKey);
            if (!bucket.arrivals.some((a) => a.mins === cleanMins)) {
              bucket.arrivals.push({ mins: cleanMins, clock: clockStr, rmk: rmk || '' });
            }
          };

          settled.forEach((res) => {
            if (res.status !== 'fulfilled') return;
            const { op: opCode, rows, rno, route: mtrRoute, stopIds, data: mtrData } = res.value;
            if (opCode === 'kmb' || opCode === 'ctb') {
              rows.forEach((e) => {
                if (!e.eta || e.eta_seq > 3) return;
                const mins = Math.round((new Date(e.eta).getTime() - now) / 60000);
                const dest = isZh ? (e.dest_tc || e.dest_en) : (e.dest_en || e.dest_tc);
                const rmk = isZh ? (e.rmk_tc || '') : (e.rmk_en || '');
                pushArrival(opCode, e.route, dest, mins, fmtClock(e.eta), rmk);
              });
            } else if (opCode === 'nlb') {
              rows.forEach((e) => {
                if (!e.estimatedArrivalTime) return;
                const iso = e.estimatedArrivalTime.replace(' ', 'T') + '+08:00';
                const mins = Math.round((new Date(iso).getTime() - now) / 60000);
                pushArrival('nlb', rno, e.routeVariantName || (isZh ? '嶼巴班次' : 'NLB'), mins, fmtClock(iso), e.departed === '1' ? (isZh ? '已開出' : 'Departed') : '');
              });
            } else if (opCode === 'mtrb' && mtrData?.busStop?.length) {
              const MTR_BUS_DESTS = {
                '506': { U: ['兆麟', 'Siu Lun'], D: ['屯門碼頭', 'Tuen Mun Ferry Pier'] },
                K12: { U: ['八號花園', 'Eightland Garden'], D: ['大埔墟站', 'Tai Po Market Stn'] },
                K14: { U: ['大埔墟站', 'Tai Po Market Stn'] },
                K17: { U: ['富善', 'Fu Shin'], D: ['大埔墟站', 'Tai Po Market Stn'] },
                K18: { U: ['大埔墟站', 'Tai Po Market Stn'] },
                K51: { U: ['大欖', 'Tai Lam'], D: ['富泰', 'Fu Tai'] },
                K51A: { U: ['掃管笏村', 'So Kwun Wat'], D: ['富泰', 'Fu Tai'] },
                K52: { U: ['龍鼓灘', 'Lung Kwu Tan'], D: ['悅湖山莊', 'Yuet Wu Villa'] },
                K52A: { U: ['曾咀', 'Tsang Tsui'], D: ['屯門站', 'Tuen Mun Stn'] },
                K52P: { U: ['屯門站', 'Tuen Mun Stn'] },
                K53: { U: ['屯門站 (循環線)', 'Tuen Mun Stn (Circular)'] },
                K53S: { U: ['屯門站', 'Tuen Mun Stn'] },
                K54: { U: ['和田邨 (循環線)', 'Wo Tin Estate (Circular)'] },
                K54A: { U: ['兆康站 (北)', 'Siu Hong Stn (N)'], D: ['和田邨', 'Wo Tin Estate'] },
                K58: { U: ['管翠路', 'Kwun Chui Rd'], D: ['富泰', 'Fu Tai'] },
                K65: { U: ['流浮山', 'Lau Fau Shan'], D: ['元朗站', 'Yuen Long Stn'] },
                K65A: { U: ['流浮山', 'Lau Fau Shan'], D: ['天水圍站', 'Tin Shui Wai Stn'] },
                K66: { U: ['大棠黃泥墩村', 'Tai Tong'], D: ['朗屏', 'Long Ping'] },
                K68: { U: ['元朗工業邨 (循環線)', 'Yuen Long Ind. Est.'] },
                K73: { U: ['元朗西', 'Yuen Long West'], D: ['天恆', 'Tin Heng'] },
                K74: { U: ['天水圍市中心 (循環線)', 'TSW Town Centre'] },
                K75A: { U: ['天水圍站 (循環線)', 'Tin Shui Wai Stn'] },
                K75P: { U: ['天瑞 (循環線)', 'Tin Shui (Circular)'] },
                K75S: { U: ['天水圍站', 'Tin Shui Wai Stn'] },
                K76: { U: ['天水圍站', 'Tin Shui Wai Stn'], D: ['天恆', 'Tin Heng'] },
                K76S: { U: ['天盛苑', 'Tin Shing Court'], D: ['濕地公園路', 'Wetland Park Rd'] },
              };
              const idSet = new Set(stopIds || []);
              mtrData.busStop.forEach((bs) => {
                if (!idSet.has(bs.busStopId)) return;
                const dirKey = /-U\d/.test(bs.busStopId) ? 'U' : 'D';
                const dPair = MTR_BUS_DESTS[mtrRoute]?.[dirKey] || MTR_BUS_DESTS[mtrRoute]?.U;
                const destLabel = dPair
                  ? (isZh ? dPair[0] : dPair[1])
                  : (isZh ? `港鐵巴士 (${dirKey === 'U' ? '去程' : '回程'})` : `MTR Bus (${dirKey})`);
                (bs.bus || []).slice(0, 3).forEach((b) => {
                  const arrSec = Number(b.arrivalTimeInSecond);
                  const depSec = Number(b.departureTimeInSecond);
                  const sec = arrSec > 0 && arrSec < 7200 ? arrSec : depSec > 0 && depSec < 7200 ? depSec : null;
                  if (sec == null) return;
                  const mins = Math.round(sec / 60);
                  const clockStr = fmtClock(new Date(now + sec * 1000).toISOString());
                  const rmk = b.busRemark || (b.isScheduled === '1' ? (isZh ? '原定班次' : 'Scheduled') : '');
                  pushArrival('mtrb', mtrRoute, destLabel, mins, clockStr, rmk);
                });
              });
            }
          });

          const cards = Array.from(grouped.values()).map((g) => {
            g.arrivals.sort((a, b) => a.mins - b.mins);
            g.arrivals = g.arrivals.slice(0, 3);
            return g;
          });
          cards.sort((a, b) => (a.arrivals[0]?.mins ?? 999) - (b.arrivals[0]?.mins ?? 999));

          const opPillsHtml = ops
            .map(
              (o) =>
                `<span style="display:inline-block;background:${opBadgeBg(o)};color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;margin-right:4px">${opNameOf(o)}</span>`
            )
            .join('');

          const cardsHtml = cards.length
            ? cards
                .slice(0, 14)
                .map((c) => {
                  const fare = getBusRouteFare(c.route, c.op.toUpperCase(), isZh ? 'zh' : 'en');
                  const timesHtml = c.arrivals
                    .map((a, idx) => {
                      const label = a.mins === 0 ? (isZh ? '即將到站' : 'Now') : `${a.mins}${isZh ? '分' : 'm'}`;
                      const clockPart = a.clock ? ` <span style="opacity:0.75;font-weight:500">(${a.clock})</span>` : '';
                      const bg = idx === 0 ? '#dcfce7' : '#f1f5f9';
                      const col = idx === 0 ? '#15803d' : '#334155';
                      return `<span style="display:inline-block;padding:1px 6px;border-radius:6px;background:${bg};color:${col};font-weight:700;font-size:10.5px;margin-right:4px;margin-top:2px">${label}${clockPart}</span>`;
                    })
                    .join('');
                  const rmkText = c.arrivals[0]?.rmk;
                  const rmkHtml = rmkText
                    ? `<span style="font-size:9.5px;color:#b45309;background:#fef3c7;padding:0 5px;border-radius:4px;margin-left:4px">${rmkText}</span>`
                    : '';

                  return (
                    `<div style="padding:6px 7px;margin-bottom:5px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0">` +
                      `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">` +
                        `<div style="display:flex;align-items:center;gap:5px;min-width:0">` +
                          `<span style="background:${opBadgeBg(c.op)};color:#fff;padding:1px 6px;border-radius:5px;font-weight:800;font-size:11.5px;flex-shrink:0">${c.route}</span>` +
                          `<span style="font-weight:700;font-size:11.5px;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">→ ${c.dest}</span>` +
                        `</div>` +
                        `<span style="font-size:10px;font-weight:700;color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;padding:1px 5px;border-radius:999px;flex-shrink:0">${fare}</span>` +
                      `</div>` +
                      `<div style="margin-top:4px;display:flex;flex-wrap:wrap;align-items:center">${timesHtml}${rmkHtml}</div>` +
                    `</div>`
                  );
                })
                .join('')
            : `<div style="padding:8px;color:#64748b;font-size:11.5px;text-align:center">${isZh ? '暫無實時巴士班次（或非服務時段）' : 'No live arrivals right now'}</div>`;

          m.setPopupContent(
            `<div style="min-width:265px;max-width:320px">` +
              `<div style="font-weight:800;font-size:13px;color:#0f172a">🚌 ${isZh ? st.zh : st.en}</div>` +
              `<div style="margin:3px 0 6px;display:flex;align-items:center;flex-wrap:wrap;gap:3px">${opPillsHtml}${
                isShared
                  ? `<span style="font-size:10px;font-weight:700;color:#6d28d9;background:#f3e8ff;padding:1px 6px;border-radius:999px">${isZh ? '共用車站已合併' : 'Merged Shared Stop'}</span>`
                  : ''
              }${bayCount > 1 ? `<span style="font-size:10px;color:#64748b">(${bayCount}${isZh ? '月台' : ' bays'})</span>` : ''}</div>` +
              `<div style="max-height:270px;overflow-y:auto;padding-right:2px">${cardsHtml}</div>` +
              `<div style="color:#94a3b8;font-size:9.5px;margin-top:4px;display:flex;justify-content:space-between"><span>${isZh ? `共 ${cards.length} 條實時路線 · 顯示最近 3 班` : `${cards.length} live routes · Next 3 buses`}</span><span>Official ETA API</span></div>` +
            `</div>`
          );
        } catch {
          m.setPopupContent(`<strong>🚌 [${opLabel}] ${isZh ? st.zh : st.en}</strong><br/>${isZh ? '未能載入實時班次' : 'Failed to load ETA'}`);
        }
      });

      m.addTo(group);
    });

    group.addTo(map);
    busLayerRef.current = group;
  }, [overlays.bus_stops, busStops, isZh]);

  // Render 1,013 Official TD Live Traffic CCTV Cameras with Live Snapshot Image
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (cctvLayerRef.current) {
      map.removeLayer(cctvLayerRef.current);
      cctvLayerRef.current = null;
    }
    if (!overlays.traffic_cctv || !cctvData?.length) return;

    const group = L.layerGroup();

    cctvData.forEach((cam) => {
      const m = L.marker([cam.lat, cam.lng], {
        icon: makeThemedBadgeIcon({
          cls: 'hk-pin-sq',
          bg: '#0f172a',
          borderColor: '#38bdf8',
          text: '📹',
          size: [20, 20],
        }),
        pane: 'poiBadgePane',
      });

      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...cam, name_zh: cam.zh, name_en: cam.en, overlayKey: 'traffic_cctv' });
        const ts = Date.now();
        m.bindPopup(
          `<div style="min-width:220px">` +
            `<strong>📹 ${isZh ? cam.zh : cam.en}</strong>` +
            `<div style="font-size:10.5px;color:#64748b;margin:2px 0 6px">${cam.reg} · TD Live Snapshot (${cam.key})</div>` +
            `<img src="${cam.url}?t=${ts}" alt="${cam.en}" style="width:100%;max-width:260px;height:auto;border-radius:6px;border:1px solid #cbd5e1;display:block" />` +
            `</div>`,
          { maxWidth: 280 }
        ).openPopup();
      });

      m.addTo(group);
    });

    group.addTo(map);
    cctvLayerRef.current = group;
  }, [overlays.traffic_cctv, cctvData, isZh]);

  // Render Selected (or All 1–10) Hong Kong Strategic Trunk Routes + Real-Time Traffic Congestion Speed Color
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (trunkLayerRef.current) {
      map.removeLayer(trunkLayerRef.current);
      trunkLayerRef.current = null;
    }
    if (!overlays.trunk_routes || !trunkRoutes?.length) return;

    const TRUNK_COLORS = {
      1: '#e11d48', // Rose Red
      2: '#2563eb', // Royal Blue
      3: '#16a34a', // Emerald Green
      4: '#ea580c', // Vibrant Orange
      5: '#7c3aed', // Vivid Purple
      6: '#0891b2', // Cyan Teal
      7: '#ca8a04', // Deep Gold
      8: '#db2777', // Magenta Pink
      9: '#4f46e5', // Indigo
      10: '#0d9488', // Jade Teal
    };

    const activeNums = selectedTrunkNums?.length ? selectedTrunkNums : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const isSingle = activeNums.length === 1;
    const group = L.layerGroup();
    const samples = liveTrafficAvgKmh?.samples || [];

    trunkRoutes.forEach((tr, idx) => {
      const num = Number(tr.num);
      if (!activeNums.includes(num)) return;

      const spd = samples.length
        ? Math.round(samples[Math.floor((idx / trunkRoutes.length) * samples.length)])
        : 52;
      const isBad = spd < 28;
      const isAvg = spd >= 28 && spd < 46;
      const speedColor = isBad ? '#dc2626' : isAvg ? '#f59e0b' : '#16a34a';
      const routeColor = TRUNK_COLORS[num] || '#2563eb';
      const lineColor = trunkColorMode === 'speed' ? speedColor : routeColor;
      const statusZh = isBad ? '🔴 擠塞緩慢' : isAvg ? '🟡 交通繁忙' : '🟢 行車暢順';
      const statusEn = isBad ? '🔴 Congested' : isAvg ? '🟡 Moderate' : '🟢 Smooth';

      L.polyline(tr.coords, {
        pane: 'mtrTrackPane',
        color: '#ffffff',
        weight: isSingle ? 8.8 : 6.8,
        opacity: 0.9,
        interactive: false,
      }).addTo(group);

      const line = L.polyline(tr.coords, {
        pane: 'mtrTrackPane',
        color: lineColor,
        weight: isSingle ? 5.2 : 4.0,
        opacity: 0.96,
      });

      const popupHtml =
        `<div style="display:flex;align-items:center;gap:6px"><span style="background:${routeColor};color:#fff;padding:1px 6px;border-radius:5px;font-weight:900;font-size:11px">${num}號</span><strong>${isZh ? tr.zh : tr.en} (${isZh ? tr.span_zh : tr.span_en})</strong></div>` +
        `<div style="display:inline-block;margin:5px 0 3px;padding:2px 7px;border-radius:999px;background:${speedColor}18;color:${speedColor};font-weight:700;font-size:11px">${isZh ? statusZh : statusEn} · ${spd} km/h</div><br/>` +
        `<div style="font-size:11px;color:#475569">${tr.tunnels}</div>` +
        `<div style="font-size:10px;color:#94a3b8;margin-top:2px">${isZh ? `全長約 ${tr.distKm} km · 運輸署實時車速監測` : `Length ~${tr.distKm} km · TD Live Speed`}</div>`;

      const selectTrunkPoi = (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...tr,
          zh: `${num}號幹線 · ${tr.zh}`,
          en: `Route ${num} · ${tr.en}`,
          desc_zh: `${tr.span_zh || ''} · 途經：${tr.tunnels || ''} · 約 ${tr.distKm} km · ${statusZh} (${spd} km/h)`,
          desc_en: `${tr.span_en || ''} · Via ${tr.tunnels || ''} · ~${tr.distKm} km · ${statusEn} (${spd} km/h)`,
          lat: tr.mid?.[0],
          lng: tr.mid?.[1],
          overlayKey: 'trunk_routes',
        });
      };

      line.bindPopup(popupHtml);
      line.on('click', selectTrunkPoi);
      line.addTo(group);

      const shieldIcon = L.divIcon({
        className: 'stage-pin',
        html: `<div style="position:relative;background:${routeColor};color:#ffffff;border:2px solid #ffffff;border-radius:7px;width:${isSingle ? 28 : 25}px;height:${isSingle ? 22 : 20}px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:${isSingle ? 12.5 : 11}px;box-shadow:0 2px 6px rgba(15,23,42,0.38)">${num}<span style="position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:999px;background:${speedColor};border:1.5px solid #ffffff"></span></div>`,
        iconSize: [isSingle ? 28 : 25, isSingle ? 22 : 20],
        iconAnchor: [isSingle ? 14 : 12.5, isSingle ? 11 : 10],
      });
      L.marker(tr.mid, { icon: shieldIcon, pane: 'mtrStationPane' })
        .bindPopup(popupHtml)
        .on('click', selectTrunkPoi)
        .addTo(group);

      if (isSingle && tr.coords?.length) {
        map.fitBounds(line.getBounds(), { padding: [56, 56], maxZoom: 13 });
      }
    });

    group.addTo(map);
    trunkLayerRef.current = group;
  }, [overlays.trunk_routes, trunkRoutes, selectedTrunkNums, trunkColorMode, liveTrafficAvgKmh, isZh]);

  // Render Planned & Under-Construction Railways and Roads (4 Categories — Light Grey Dashed Lines 淺灰色虛線)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (futureInfraLayerRef.current) {
      map.removeLayer(futureInfraLayerRef.current);
      futureInfraLayerRef.current = null;
    }
    const anyOn =
      overlays.rail_construction ||
      overlays.rail_planned ||
      overlays.road_construction ||
      overlays.road_planned;
    if (!anyOn || !futureInfraData?.items?.length) return;

    const CAT_STYLE = {
      rail_construction: {
        color: '#94a3b8',
        hoverColor: '#64748b',
        weight: 4.5,
        dashArray: '10 6',
        lineCap: 'round',
        zh: '興建中鐵路',
        en: 'Railway Under Construction',
        shortZh: '興建中鐵路',
        icon: '🚇',
        badgeBg: '#64748b',
      },
      rail_planned: {
        color: '#aeb7c4',
        hoverColor: '#64748b',
        weight: 3.6,
        dashArray: '5 6',
        lineCap: 'round',
        zh: '規劃中鐵路及集體運輸',
        en: 'Planned Railway / SGMTS',
        shortZh: '規劃中鐵路',
        icon: '🚈',
        badgeBg: '#94a3b8',
      },
      road_construction: {
        color: '#9ca3af',
        hoverColor: '#6b7280',
        weight: 4.5,
        dashArray: '14 6',
        lineCap: 'butt',
        zh: '興建中道路',
        en: 'Road Under Construction',
        shortZh: '興建中道路',
        icon: '🚧',
        badgeBg: '#6b7280',
      },
      road_planned: {
        color: '#b8c0cc',
        hoverColor: '#6b7280',
        weight: 3.6,
        dashArray: '4 6',
        lineCap: 'butt',
        zh: '規劃中道路',
        en: 'Planned Major Road',
        shortZh: '規劃中道路',
        icon: '🛣️',
        badgeBg: '#9ca3af',
      },
    };

    const group = L.layerGroup();

    futureInfraData.items.forEach((item) => {
      if (!overlays[item.category]) return;
      const st = CAT_STYLE[item.category];
      if (!st || !item.corridors?.length) return;

      const title = isZh ? item.zh : item.en;
      const subType = isZh ? item.subTypeZh : item.subTypeEn;
      const lenStr =
        item.lengthKm == null
          ? ''
          : typeof item.lengthKm === 'number'
          ? `${item.lengthKm} km`
          : item.lengthKm;
      const costStr = item.costB != null ? `HK$${item.costB}B` : '';
      const timeParts = [
        item.startYear ? (isZh ? `動工/階段：${item.startYear}` : `Start: ${item.startYear}`) : '',
        item.targetYear ? (isZh ? `目標通車：${item.targetYear}` : `Target: ${item.targetYear}`) : '',
      ].filter(Boolean);
      const stnListHtml = item.stations?.length
        ? `<div style="font-size:10.5px;color:#475569;margin-top:4px"><strong>${isZh ? '主要車站／節點：' : 'Key Stations/Nodes: '}</strong>${item.stations
            .map((x) => (isZh ? x.zh : x.en))
            .join(' · ')}</div>`
        : '';

      const popupHtml =
        `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">` +
        `<span style="background:${st.badgeBg};color:#fff;padding:1px 7px;border-radius:999px;font-weight:800;font-size:10px">${st.icon} ${isZh ? st.zh : st.en}</span>` +
        `<span style="font-size:10px;color:#64748b;font-weight:700">${subType || ''}</span></div>` +
        `<div style="font-weight:800;font-size:13px;color:#0f172a;margin-top:4px">${title}</div>` +
        `<div style="font-size:11px;color:#334155;margin-top:3px;line-height:1.45">${isZh ? item.descZh : item.descEn}</div>` +
        `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;font-size:10.5px;color:#475569;font-weight:600">` +
        (lenStr ? `<span>📏 ${lenStr}</span>` : '') +
        (costStr ? `<span>💰 ${costStr}</span>` : '') +
        (timeParts.length ? `<span>🗓️ ${timeParts.join(' · ')}</span>` : '') +
        `</div>` +
        stnListHtml +
        `<div style="font-size:10px;color:#94a3b8;margin-top:4px">${isZh ? `負責機構：${item.agencyZh}` : `Agency: ${item.agencyEn}`}</div>`;

      const selectFuturePoi = (e, focusLatLng) => {
        if (e) L.DomEvent.stopPropagation(e);
        const pt = focusLatLng || item.mid || item.corridors[0]?.[0];
        onSelectPoiRef.current?.({
          ...item,
          zh: item.zh,
          en: item.en,
          name_zh: item.zh,
          name_en: item.en,
          desc_zh: item.descZh,
          desc_en: item.descEn,
          lat: pt?.[0],
          lng: pt?.[1],
          overlayKey: item.category,
        });
      };

      const drawnLines = [];
      item.corridors.forEach((coords) => {
        if (!coords || coords.length < 2) return;
        // Matching dashed white halo so gaps stay transparent and light grey stays legible on all basemaps
        L.polyline(coords, {
          pane: 'mtrTrackPane',
          color: '#ffffff',
          weight: st.weight + 2.4,
          opacity: 0.78,
          dashArray: st.dashArray,
          lineCap: st.lineCap,
          interactive: false,
        }).addTo(group);

        const core = L.polyline(coords, {
          pane: 'mtrTrackPane',
          color: st.color,
          weight: st.weight,
          opacity: 0.94,
          dashArray: st.dashArray,
          lineCap: st.lineCap,
        });
        drawnLines.push(core);
        core.addTo(group);

        // Wide invisible hit-target makes clicking dashed corridors effortless on mobile & desktop
        const hit = L.polyline(coords, {
          pane: 'mtrTrackPane',
          color: '#000000',
          weight: 14,
          opacity: 0,
        });
        hit.bindTooltip(`${st.icon} ${isZh ? st.shortZh : st.en} · ${title}`, {
          sticky: true,
          direction: 'top',
          opacity: 0.94,
        });
        hit.bindPopup(popupHtml, { maxWidth: 310, autoPanPaddingTopLeft: [20, 118] });
        hit.on('mouseover', () => {
          drawnLines.forEach((l) => l.setStyle({ color: st.hoverColor, weight: st.weight + 1.5, opacity: 1 }));
        });
        hit.on('mouseout', () => {
          drawnLines.forEach((l) => l.setStyle({ color: st.color, weight: st.weight, opacity: 0.94 }));
        });
        hit.on('click', (ev) => selectFuturePoi(ev, ev.latlng ? [ev.latlng.lat, ev.latlng.lng] : item.mid));
        hit.addTo(group);
      });

      // Midpoint compact icon badge
      if (item.mid) {
        const isConst = item.category.endsWith('_construction');
        const midIcon = L.divIcon({
          className: 'hk-compact-divicon',
          html: `<div class="hk-future-pin ${isConst ? 'is-uc' : 'is-plan'}" title="${title}"><span>${st.icon}</span></div>`,
          iconSize: [0, 0],
        });
        L.marker(item.mid, { icon: midIcon, pane: 'mtrStationPane' })
          .bindTooltip(`${isZh ? st.shortZh : st.en}：${title}`, { direction: 'top', offset: [0, -10] })
          .bindPopup(popupHtml, { maxWidth: 310, autoPanPaddingTopLeft: [20, 118] })
          .on('click', (ev) => selectFuturePoi(ev, item.mid))
          .addTo(group);
      }

      // Future stations / key interchange nodes (hollow light-grey dashed/solid rings)
      (item.stations || []).forEach((stn) => {
        if (!Number.isFinite(stn.lat) || !Number.isFinite(stn.lng)) return;
        const stnName = isZh ? stn.zh : stn.en;
        const stnIcon = L.divIcon({
          className: 'hk-compact-divicon',
          html: `<div class="hk-future-stn-dot${stn.interchange ? ' interchange' : ''}" style="border-color:${st.color}"></div>`,
          iconSize: [0, 0],
        });
        const stnPopup =
          `<div style="font-size:10px;font-weight:800;color:${st.badgeBg}">${st.icon} ${isZh ? st.zh : st.en} · ${title}</div>` +
          `<div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:2px">${stnName}</div>` +
          (item.targetYear ? `<div style="font-size:11px;color:#475569;margin-top:3px">🗓️ ${isZh ? `目標：${item.targetYear}` : `Target: ${item.targetYear}`}</div>` : '') +
          `<div style="font-size:10.5px;color:#64748b;margin-top:3px">${isZh ? item.descZh : item.descEn}</div>`;
        L.marker([stn.lat, stn.lng], { icon: stnIcon, pane: 'mtrStationPane' })
          .bindTooltip(`${stnName} (${title})`, { direction: 'top', offset: [0, -7] })
          .bindPopup(stnPopup, { maxWidth: 290, autoPanPaddingTopLeft: [20, 118] })
          .on('click', (ev) => selectFuturePoi(ev, [stn.lat, stn.lng]))
          .addTo(group);
      });
    });

    group.addTo(map);
    futureInfraLayerRef.current = group;
  }, [
    overlays.rail_construction,
    overlays.rail_planned,
    overlays.road_construction,
    overlays.road_planned,
    futureInfraData,
    isZh,
  ]);

  // Render HKIA Hong Kong International Airport Facilities (13 Points — Diamond Aviation Pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (airportLayerRef.current) {
      map.removeLayer(airportLayerRef.current);
      airportLayerRef.current = null;
    }
    if (!overlays.airport || !airportData?.facilities?.length) return;

    const group = L.layerGroup();
    airportData.facilities.forEach((f) => {
      const m = L.marker([f.lat, f.lng], {
        icon: makeThemedBadgeIcon({
          cls: 'hk-pin-diamond',
          bg: '#0369a1',
          text: '✈',
          innerSpan: true,
          size: [22, 22],
        }),
        pane: 'mtrStationPane',
      });
      m.bindPopup(
        `<strong>✈️ ${isZh ? f.zh : f.en}</strong><br/>` +
          `<span style="color:#0369a1;font-weight:700;font-size:11.5px">${f.cat}</span><br/>` +
          `<div style="display:inline-block;margin:4px 0 2px;padding:2px 7px;border-radius:999px;background:#dcfce7;color:#15803d;font-weight:700;font-size:10.5px">🟢 ${f.hours}</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...f, overlayKey: 'airport' });
      });
      m.addTo(group);
    });

    group.addTo(map);
    airportLayerRef.current = group;
  }, [overlays.airport, airportData, isZh]);

  // Render All 12 HK Immigration Control Points (出入境口岸實時輪候與人流)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (borderLayerRef.current) {
      map.removeLayer(borderLayerRef.current);
      borderLayerRef.current = null;
    }
    if (!overlays.border_ports || !borderData?.controlPoints?.length) return;

    const group = L.layerGroup();
    borderData.controlPoints.forEach((cp) => {
      const isClosed = cp.status === 'closed' || cp.depQueue === 99;
      const depSt = getQueueBadge(cp.depQueue, isZh ? 'zh' : 'en', isClosed);
      const arrSt = getQueueBadge(cp.arrQueue, isZh ? 'zh' : 'en', isClosed);
      const depTot = cp.depPax?.total || 0;
      const arrTot = cp.arrPax?.total || 0;
      const badgeColor = isClosed ? '#dc2626' : depSt.dot || '#0f766e';

      const icon = L.divIcon({
        className: 'hospital-badge',
        html: `<div style="background:${badgeColor};color:#ffffff;border:2px solid #ffffff;border-radius:8px;padding:2px 7px;font-size:10.5px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.32)">🛂 ${isZh ? cp.zh.replace(/管制站|香港口岸|（.*?）/g, '') : cp.code}</div>`,
        iconSize: [0, 0],
        iconAnchor: [30, 12],
      });

      const m = L.marker([cp.lat, cp.lng], { icon, pane: 'mtrStationPane' });
      const transportsHtml = cp.transports?.length
        ? `<div style="margin-top:6px;padding:5px 7px;border-radius:7px;background:#f8fafc;border:1px solid #e2e8f0;max-height:175px;overflow-y:auto">` +
            `<div style="font-size:10px;font-weight:800;color:#0f172a;margin-bottom:3px">🚌 ${isZh ? '口岸全部接駁交通' : 'All Connecting Transport'}</div>` +
            cp.transports
              .map(
                (tr, idx) =>
                  `<div style="font-size:10px;line-height:1.38;padding-top:${idx > 0 ? 3 : 0}px;margin-top:${idx > 0 ? 3 : 0}px;border-top:${idx > 0 ? '1px dashed #e2e8f0' : 'none'}">` +
                    `<div style="display:flex;justify-content:space-between;gap:4px"><strong style="color:#0369a1">${tr.mode} ${tr.route}</strong>${tr.fare && tr.fare !== '—' ? `<span style="color:#0f766e;font-weight:700">${tr.fare}</span>` : ''}</div>` +
                    `<div style="color:#475569">${isZh ? tr.detailZh : tr.detailEn}</div>` +
                  `</div>`
              )
              .join('') +
          `</div>`
        : `<div style="font-size:10.5px;color:#0369a1;margin-top:5px;font-weight:600">🚌 ${isZh ? cp.transportZh : cp.transportEn}</div>`;

      m.bindPopup(
        `<div style="min-width:255px;max-width:315px">` +
          `<div style="font-weight:800;font-size:13px;color:#0f172a">🛂 ${isZh ? cp.zh : cp.en}</div>` +
          `<div style="font-size:10.5px;color:#64748b;margin-top:1px">🕒 ${isZh ? cp.hoursZh : cp.hoursEn}</div>` +
          `<div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px">` +
            `<div style="padding:3px 6px;border-radius:6px;background:${depSt.bg};color:${depSt.color};font-size:10.5px;font-weight:700">${isZh ? '出境' : 'Dep'}: ${depSt.text}</div>` +
            `<div style="padding:3px 6px;border-radius:6px;background:${arrSt.bg};color:${arrSt.color};font-size:10.5px;font-weight:700">${isZh ? '入境' : 'Arr'}: ${arrSt.text}</div>` +
          `</div>` +
          (depTot + arrTot > 0
            ? `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11px">` +
                `<strong style="color:#be123c">↗ ${isZh ? '出境' : 'Dep'} ${depTot.toLocaleString()}</strong> · <strong style="color:#15803d">↙ ${isZh ? '入境' : 'Arr'} ${arrTot.toLocaleString()}</strong>` +
                `<div style="font-size:10px;color:#64748b">${isZh ? '統計日期' : 'Date'}: ${borderData.paxDate || '—'}</div>` +
              `</div>`
            : '') +
          transportsHtml +
        `</div>`,
        { maxWidth: 330 }
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...cp, overlayKey: 'border_ports' });
      });
      m.addTo(group);
    });

    group.addTo(map);
    borderLayerRef.current = group;
  }, [overlays.border_ports, borderData, isZh]);

  // Render EV Chargers (Hexagon ⚡), AED Defibrillators (♥) & Pharmacies (Medical Cross)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (extraPoiLayerRef.current) {
      map.removeLayer(extraPoiLayerRef.current);
      extraPoiLayerRef.current = null;
    }
    if (!extraPois && !energyStations) return;
    if (!overlays.ev_chargers && !overlays.aed && !overlays.pharmacies) return;

    const group = L.layerGroup();
    const evList = energyStations?.ev_chargers?.length ? energyStations.ev_chargers : extraPois?.ev_chargers || [];

    if (overlays.ev_chargers && evList.length) {
      evList.forEach((p) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('ev_chargers', p, lang));
        const tarifStr = (isZh ? p.tariffZh : p.tariffEn) || p.sub || '';
        L.marker([p.lat, p.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-hex', bg: '#10b981', text: '⚡', size: [22, 20] }),
          pane: 'poiBadgePane',
        })
          .bindPopup(`<strong>⚡ ${isZh ? p.zh : p.en}</strong><br/><span style="color:#059669;font-weight:700;font-size:11.5px">${p.speed ? `${p.speed} · ` : ''}${tarifStr}</span><br/>${stHtml}`)
          .on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectPoiRef.current?.({ ...p, overlayKey: 'ev_chargers' });
          })
          .addTo(group);
      });
    }

    if (overlays.aed && extraPois?.aed?.length) {
      extraPois.aed.forEach((p) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('aed', p, lang));
        L.marker([p.lat, p.lng], {
          icon: makeThemedBadgeIcon({ cls: 'hk-pin-sq', bg: '#ef4444', borderColor: '#fde047', text: '♥', size: [20, 20] }),
          pane: 'poiBadgePane',
        })
          .bindPopup(`<strong>🫀 ${isZh ? p.zh : p.en}</strong><br/><span style="color:#dc2626;font-weight:700;font-size:11.5px">${p.sub}</span><br/>${stHtml}`)
          .on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectPoiRef.current?.({ ...p, overlayKey: 'aed' });
          })
          .addTo(group);
      });
    }

    if (overlays.pharmacies && extraPois?.pharmacies?.length) {
      extraPois.pharmacies.forEach((p) => {
        const stHtml = formatStatusPopupHtml(getFacilityOpenStatus('pharmacies', p, lang));
        L.marker([p.lat, p.lng], {
          icon: makeThemedBadgeIcon({
            cls: 'hk-pin-cross',
            bg: p.is24 ? '#047857' : '#059669',
            borderColor: p.is24 ? '#fde047' : undefined,
            text: '+',
            size: [19, 19],
          }),
          pane: 'poiBadgePane',
        })
          .bindPopup(`<strong>💊 ${isZh ? p.zh : p.en}</strong><br/><span style="color:#047857;font-weight:700;font-size:11.5px">${p.sub}</span><br/>${stHtml}`)
          .on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectPoiRef.current?.({ ...p, overlayKey: 'pharmacies' });
          })
          .addTo(group);
      });
    }

    group.addTo(map);
    extraPoiLayerRef.current = group;
  }, [overlays.ev_chargers, overlays.aed, overlays.pharmacies, extraPois, energyStations, lang, isZh]);

  // Render Green Minibus (GMB) Stops as 60fps Canvas Diamonds across HKI / KLN / NT
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (gmbLayerRef.current) {
      map.removeLayer(gmbLayerRef.current);
      gmbLayerRef.current = null;
    }
    if (!overlays.gmb_stops || !gmbStops?.length) return;

    const group = L.layerGroup();
    const renderer = canvasRendererRef.current;
    gmbStops.forEach((st) => {
      const m = createShapeMarker([st.lat, st.lng], {
        renderer,
        pane: 'poiPane',
        shape: 'diamond',
        radius: 5,
        fillColor: '#059669',
        color: '#ffffff',
        weight: 1.2,
        fillOpacity: 0.92,
      });
      const rBadges = (st.routes || []).slice(0, 5).map((r) => r.rno).join(' · ');
      m.bindPopup(`<strong>🚐 ${isZh ? st.zh : st.en}</strong><br/><span style="font-size:11px;color:#059669;font-weight:700">${isZh ? '途經小巴：' : 'GMB: '}${rBadges}</span>`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, name_zh: st.zh, name_en: st.en, overlayKey: 'gmb_stops' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    gmbLayerRef.current = group;
  }, [overlays.gmb_stops, gmbStops, isZh]);

  // Render Petrol & LPG Stations (211 · Rounded Square Badges with Consumer Council Official Fuel Pump Prices)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (petrolLayerRef.current) {
      map.removeLayer(petrolLayerRef.current);
      petrolLayerRef.current = null;
    }
    const list = energyStations?.petrol_stations;
    if (!overlays.petrol_stations || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((st) => {
      const brandInfo = cityLive?.fuelPrices?.byBrand?.[st.brand];
      const stdPrice = brandInfo?.fuels?.['Standard Petrol']?.price;
      const dslPrice = brandInfo?.fuels?.['Diesel']?.price;
      const priceHtml = stdPrice
        ? `<div style="font-size:11px;color:#ea580c;font-weight:700;margin-top:2px">${isZh ? '無鉛' : 'Std'} HK$${Number(stdPrice).toFixed(2)}/L · ${isZh ? '柴油' : 'Dsl'} HK$${Number(dslPrice || 0).toFixed(2)}/L</div>`
        : '';
      const m = L.marker([st.lat, st.lng], {
        icon: makeThemedBadgeIcon({
          cls: 'hk-pin-sq',
          bg: '#ea580c',
          text: '⛽',
          size: [20, 20],
          extraHtml: st.lpg
            ? '<span style="position:absolute;top:-3px;right:-3px;width:7px;height:7px;border-radius:50%;background:#1d4ed8;border:1.5px solid #fff"></span>'
            : '',
        }),
        pane: 'poiBadgePane',
      });
      m.bindPopup(`<strong>⛽ ${isZh ? st.zh : st.en}</strong>${st.lpg ? ' <span style="background:#dbeafe;color:#1d4ed8;padding:0 4px;border-radius:4px;font-size:10px">LPG</span>' : ''}${priceHtml}`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...st, name_zh: st.zh, name_en: st.en, overlayKey: 'petrol_stations' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    petrolLayerRef.current = group;
  }, [overlays.petrol_stations, energyStations, cityLive, isZh]);

  // Render Live Traffic Incidents, Accidents & Special Traffic News
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (incidentsLayerRef.current) {
      map.removeLayer(incidentsLayerRef.current);
      incidentsLayerRef.current = null;
    }
    const list = trafficData?.incidents;
    if (!overlays.traffic_incidents || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((it) => {
      if (!Number.isFinite(it.lat) || !Number.isFinite(it.lng)) return;
      const isCleared = it.kind === 'cleared';
      const bg = isCleared
        ? '#16a34a'
        : it.kind === 'accident'
        ? '#dc2626'
        : it.kind === 'water_burst'
        ? '#0284c7'
        : it.kind === 'closure'
        ? '#ea580c'
        : '#4f46e5';
      const svgType = isCleared
        ? 'cleared'
        : it.kind === 'accident'
        ? 'accident'
        : it.kind === 'water_burst'
        ? 'water'
        : it.kind === 'closure'
        ? 'roadworks'
        : 'notice';

      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({
          type: svgType,
          bg,
          size: 26,
          pulse: it.kind === 'accident' || it.kind === 'water_burst',
        }),
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      const m = L.marker([it.lat, it.lng], { icon, pane: 'mtrStationPane', zIndexOffset: isCleared ? 420 : 650 });
      const locLine = it.matchedLocation
        ? `<div style="font-size:10.5px;font-weight:700;color:#0f172a;margin-top:2px">${it.matchedLocation}</div>`
        : '';
      m.bindPopup(`<strong>${isZh ? it.zh : it.en}</strong>${locLine}<div style="font-size:11px;margin-top:3px;max-width:260px">${it.desc || ''}</div>`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...it, overlayKey: 'traffic_incidents' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    incidentsLayerRef.current = group;
  }, [overlays.traffic_incidents, trafficData, isZh]);

  // Render TD Official Roadworks & Closures (Modern Vector Barrier Pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (roadworksLayerRef.current) {
      map.removeLayer(roadworksLayerRef.current);
      roadworksLayerRef.current = null;
    }
    const list = trafficData?.roadworks;
    if (!overlays.roadworks || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((rw) => {
      if (!Number.isFinite(rw.lat) || !Number.isFinite(rw.lng)) return;
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({ type: 'roadworks', bg: '#d97706', size: 22 }),
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const m = L.marker([rw.lat, rw.lng], { icon, pane: 'poiBadgePane' });
      m.bindPopup(`<strong>${isZh ? rw.zh : rw.en}</strong><br/><span style="font-size:11px;color:#92400e">${isZh ? rw.locDetailZh : rw.locDetailEn}</span><br/><span style="font-size:10px;color:#64748b">${rw.start || ''} → ${rw.end || ''}</span>`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...rw, overlayKey: 'roadworks' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    roadworksLayerRef.current = group;
  }, [overlays.roadworks, trafficData, isZh]);

  // Render WSD Active Water Suspensions (Modern Vector Droplet Pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (waterLayerRef.current) {
      map.removeLayer(waterLayerRef.current);
      waterLayerRef.current = null;
    }
    const list = cityLive?.waterSuspensions;
    if (!overlays.water_suspensions || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((w) => {
      if (!Number.isFinite(w.lat) || !Number.isFinite(w.lng)) return;
      const isEmergency = w.natureEn === 'Emergency';
      const col = isEmergency ? '#dc2626' : '#0284c7';
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({ type: 'water', bg: col, size: 24, pulse: isEmergency }),
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const m = L.marker([w.lat, w.lng], { icon, pane: 'poiBadgePane' });
      m.bindPopup(`<strong>${isZh ? `${w.districtZh} · ${w.waterTypeZh}` : `${w.districtEn} · ${w.waterTypeEn}`}</strong><br/><span style="font-size:11px">${isZh ? w.addrZh : w.addrEn}</span><br/><span style="font-size:10.5px;color:#0284c7">${w.startTime || ''} → ${w.resumeTime || ''}</span>`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...w, zh: `${w.districtZh} ${w.waterTypeZh}停水`, en: `${w.districtEn} Water Suspension`, overlayKey: 'water_suspensions' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    waterLayerRef.current = group;
  }, [overlays.water_suspensions, cityLive, isZh]);

  // Render Power Outage Alerts (Modern Vector Bolt Pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (powerLayerRef.current) {
      map.removeLayer(powerLayerRef.current);
      powerLayerRef.current = null;
    }
    const list = cityLive?.powerOutages;
    if (!overlays.power_outages || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((p) => {
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({ type: 'power', bg: '#d97706', size: 26, pulse: true }),
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      const m = L.marker([p.lat, p.lng], { icon, pane: 'mtrStationPane', zIndexOffset: 650 });
      m.bindPopup(`<strong>${isZh ? p.zh : p.en}</strong><div style="font-size:11px;margin-top:3px">${p.desc || ''}</div>`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...p, overlayKey: 'power_outages' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    powerLayerRef.current = group;
  }, [overlays.power_outages, cityLive, isZh]);

  // Render Live HK News (RTHK / HKGov RSS) with Geocoded Occurrence Locations (Modern Vector Pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (liveNewsLayerRef.current) {
      map.removeLayer(liveNewsLayerRef.current);
      liveNewsLayerRef.current = null;
    }
    const list = (cityLive?.liveNews || []).filter((n) => n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng));
    if (!overlays.live_news || !list.length) return;

    const catCol = {
      breaking: '#dc2626',
      traffic: '#ea580c',
      weather: '#0284c7',
      medical: '#059669',
      civic: '#4f46e5',
    };
    const group = L.layerGroup();
    list.forEach((n) => {
      const bg = catCol[n.cat] || '#4f46e5';
      const svgType = n.cat === 'breaking' ? 'breaking' : 'news';
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({
          type: svgType,
          bg,
          size: 26,
          pulse: n.cat === 'breaking',
          label: n.locationZh ? n.locationZh.slice(0, 6) : '',
        }),
        iconSize: [0, 0],
        iconAnchor: [13, 13],
      });
      const m = L.marker([n.lat, n.lng], {
        icon,
        pane: 'poiBadgePane',
        zIndexOffset: n.cat === 'breaking' ? 680 : 520,
      });
      const extLink = n.link
        ? `<div style="margin-top:6px"><a href="${n.link}" target="_blank" rel="noreferrer" style="color:#4f46e5;font-weight:700;font-size:11px;text-decoration:none">${isZh ? '閱讀原文 ↗' : 'Read Source ↗'}</a></div>`
        : '';
      m.bindPopup(
        `<div style="max-width:260px">` +
          `<div style="font-size:10px;font-weight:800;color:${bg};margin-bottom:2px">${n.source}${n.locationZh ? ` · ${n.locationZh}` : ''}</div>` +
          `<div style="font-size:12.5px;font-weight:800;line-height:1.4;color:#0f172a">${n.title}</div>` +
          (n.desc && n.desc !== n.title ? `<div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.45">${n.desc.slice(0, 140)}${n.desc.length > 140 ? '…' : ''}</div>` : '') +
          extLink +
          `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...n, zh: n.title, en: n.title, overlayKey: 'live_news' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    liveNewsLayerRef.current = group;
  }, [overlays.live_news, cityLive, isZh]);

  // Render Curated HK Geology (12), Heritage Monuments (18) & History Timeline (10) Modern Vector SVG Pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (geoHistoryLayerRef.current) {
      map.removeLayer(geoHistoryLayerRef.current);
      geoHistoryLayerRef.current = null;
    }
    if (!overlays.hk_geology_history) return;

    const group = L.layerGroup();

    const addSite = ({ lat, lng, svgType, bg, tag, title, sub, desc, raw }) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({ type: svgType, bg, size: 24 }),
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const m = L.marker([lat, lng], { icon, pane: 'poiBadgePane', zIndexOffset: 380 });
      m.bindPopup(
        `<div style="max-width:265px">` +
          `<div style="font-size:10px;font-weight:800;color:${bg};margin-bottom:2px">${tag}${sub ? ` · ${sub}` : ''}</div>` +
          `<div style="font-size:12.5px;font-weight:800;color:#0f172a;line-height:1.35">${title}</div>` +
          `<div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.48">${desc}</div>` +
          `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...raw, zh: title, en: title, desc, overlayKey: 'hk_geology_history' });
      });
      m.addTo(group);
    };

    HK_GEOLOGY_ZONES.forEach((g) =>
      addSite({
        lat: g.lat,
        lng: g.lng,
        svgType: 'geology',
        bg: g.color || '#b45309',
        tag: isZh ? `地質 · ${g.eraZh}` : `Geology · ${g.eraEn}`,
        sub: isZh ? g.rockZh : g.rockEn,
        title: isZh ? g.zh : g.en,
        desc: isZh ? g.descZh : g.descEn,
        raw: { ...g, kind: 'geology' },
      })
    );

    HK_HERITAGE_HIGHLIGHTS.forEach((h) =>
      addSite({
        lat: h.lat,
        lng: h.lng,
        svgType: 'history',
        bg: '#be123c',
        tag: isZh ? `古蹟文物 · ${h.gradeZh}` : `Heritage · ${h.gradeEn}`,
        sub: isZh ? h.areaZh : h.areaEn,
        title: isZh ? h.zh : h.en,
        desc: isZh ? h.descZh : h.descEn,
        raw: { ...h, kind: 'heritage' },
      })
    );

    HK_HISTORY_TIMELINE.forEach((h) =>
      addSite({
        lat: h.lat,
        lng: h.lng,
        svgType: 'history',
        bg: '#4338ca',
        tag: isZh ? `歷史 · ${h.eraZh}` : `History · ${h.eraEn}`,
        sub: isZh ? h.locZh : h.locEn,
        title: isZh ? h.zh : h.en,
        desc: isZh ? h.descZh : h.descEn,
        raw: { ...h, kind: 'history' },
      })
    );

    group.addTo(map);
    geoHistoryLayerRef.current = group;
  }, [overlays.hk_geology_history, isZh]);

  // Lazy-load Official CEDD 1:100,000 HK Geological Map JSON only when enabled
  useEffect(() => {
    if (overlays.hk_geology_map && !geologyMapData) {
      fetch('./data/hk-geology-map.json?v=3')
        .then((r) => r.json())
        .then((d) => setGeologyMapData(d))
        .catch((err) => console.error('Failed to load CEDD geology map:', err));
    }
  }, [overlays.hk_geology_map, geologyMapData]);

  // Render Official CEDD 1:100,000 HK Geological Map (891 rock polygons + 6 post-2000 reclamations, 389 fault lines, 5 major mines)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (geologyMapLayerRef.current) {
      map.removeLayer(geologyMapLayerRef.current);
      geologyMapLayerRef.current = null;
    }
    if (!overlays.hk_geology_map || !geologyMapData) return;

    const group = L.layerGroup();

    // 1. Bedrock & Superficial Polygons (897 polygons including post-2000 reclamations)
    const filteredFeatures = (geologyMapData.geology?.features || []).filter((f) => {
      if (geoGroupFilter === 'all') return true;
      const meta = resolveGeologyUnit(f.properties?.Geol_Type);
      return meta.group === geoGroupFilter;
    });

    if (filteredFeatures.length > 0) {
      const geoLayer = L.geoJSON(
        { type: 'FeatureCollection', features: filteredFeatures },
        {
          pane: 'mtrTrackPane',
          style: (feat) => {
            const meta = resolveGeologyUnit(feat.properties?.Geol_Type);
            return {
              fillColor: meta.color,
              color: meta.color,
              weight: 0.4,
              opacity: 0.4,
              fillOpacity: 0.44,
            };
          },
          onEachFeature: (feat, layer) => {
            const meta = resolveGeologyUnit(feat.properties?.Geol_Type);
            const areaNote = feat.properties?.Area_Zh ? `<div style="font-size:11px;font-weight:800;color:#0b5cab;margin-top:2px">${feat.properties.Area_Zh}</div>` : '';
            layer.bindPopup(
              `<div style="max-width:270px">` +
                `<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">` +
                `<span style="background:${meta.color};color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:4px">${meta.code}</span>` +
                `<span style="font-size:10px;font-weight:700;color:#475569">${isZh ? meta.eraZh : meta.eraEn}</span>` +
                `</div>` +
                `<div style="font-size:12.5px;font-weight:800;color:#0f172a;line-height:1.35">${isZh ? meta.nameZh : meta.nameEn}</div>` +
                areaNote +
                `<div style="font-size:10.8px;font-weight:700;color:#92400e;margin-top:3px">${isZh ? '岩性：' : 'Lithology: '}${isZh ? meta.rockZh : meta.rockEn}</div>` +
                `<div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.48">${meta.descZh}</div>` +
                `<div style="font-size:9.5px;color:#94a3b8;margin-top:5px">${isZh ? '資料來源：土木工程拓展署 (CEDD) 1:100,000 官方地質圖' : 'Source: CEDD HKSAR 1:100,000 Geological Map'}</div>` +
                `</div>`
            );
            layer.on('click', (e) => {
              L.DomEvent.stopPropagation(e);
              const c = e.latlng || layer.getBounds?.().getCenter?.();
              onSelectPoiRef.current?.({
                id: `cedd-${meta.code}`,
                zh: `${meta.nameZh} (${meta.code})`,
                en: `${meta.nameEn} (${meta.code})`,
                lat: c?.lat || 22.32,
                lng: c?.lng || 114.17,
                desc: `${isZh ? meta.eraZh : meta.eraEn} · ${isZh ? meta.rockZh : meta.rockEn} — ${meta.descZh}`,
                overlayKey: 'hk_geology_map',
              });
            });
          },
        }
      );
      geoLayer.addTo(group);
    }

    // 2. Official CEDD Faults & Thrust Faults (389 lines)
    if (geoShowFaults && geologyMapData.faults?.features?.length) {
      L.geoJSON(geologyMapData.faults, {
        pane: 'mtrTrackPane',
        style: (feat) => ({
          color: feat.properties?.F_Type === 'T' ? '#7f1d1d' : '#991b1b',
          weight: feat.properties?.F_Type === 'T' ? 2.2 : 1.5,
          dashArray: feat.properties?.F_Type === 'T' ? '6 3' : '4 4',
          opacity: 0.85,
        }),
        onEachFeature: (feat, layer) => {
          const isThrust = feat.properties?.F_Type === 'T';
          layer.bindPopup(
            `<strong>${isThrust ? (isZh ? '逆斷層線 (Thrust Fault)' : 'Thrust Fault') : (isZh ? '地質斷層線 (Fault)' : 'Geological Fault')}</strong>` +
              `<div style="font-size:11px;color:#475569;margin-top:3px">${isZh ? '香港土木工程拓展署 1:100,000 官方構造斷層線。香港斷層大多形成於中生代地殼構造運動，現已趨穩定。' : 'Official CEDD tectonic fault line (mostly Mesozoic, now largely inactive).'}</div>`
          );
        },
      }).addTo(group);
    }

    // 3. Official CEDD 5 Major Historic Mines
    (geologyMapData.mines?.features || []).forEach((mf) => {
      const coords = mf.geometry?.coordinates;
      const pt = Array.isArray(coords?.[0]) ? coords[0] : coords;
      if (!pt || pt.length < 2) return;
      const code = mf.properties?.M_Code || '';
      const info = MINE_NAMES_ZH[code] || { zh: mf.properties?.MINERAL || '歷史礦場', en: mf.properties?.MINERAL || 'Historic Mine', noteZh: '' };
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({ type: 'geology', bg: '#0f172a', size: 24, label: isZh ? info.zh.slice(0, 5) : code }),
        iconSize: [0, 0],
        iconAnchor: [12, 12],
      });
      const m = L.marker([pt[1], pt[0]], { icon, pane: 'poiBadgePane', zIndexOffset: 410 });
      m.bindPopup(
        `<div style="max-width:250px">` +
          `<div style="font-size:10px;font-weight:800;color:#b45309">${isZh ? 'CEDD 官方古礦場遺址' : 'CEDD Historic Mine'} · ${mf.properties?.MINERAL || ''}</div>` +
          `<div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-top:2px">${isZh ? info.zh : info.en}</div>` +
          `<div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.45">${info.noteZh}</div>` +
          `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          id: `mine-${code}`,
          zh: info.zh,
          en: info.en,
          lat: pt[1],
          lng: pt[0],
          desc: info.noteZh,
          overlayKey: 'hk_geology_map',
        });
      });
      m.addTo(group);
    });

    group.addTo(map);
    geologyMapLayerRef.current = group;
  }, [overlays.hk_geology_map, geologyMapData, geoGroupFilter, geoShowFaults, isZh]);

  // Auto-play timer for 1841–2026 Animated Historical Map Timelapse
  useEffect(() => {
    if (!overlays.hk_history_timelapse) {
      setTimelapsePlaying(false);
      return;
    }
    if (!timelapsePlaying) return;
    const tid = setInterval(() => {
      setTimelapseIdx((prev) => (prev + 1) % HK_HISTORY_ERAS.length);
    }, 3400);
    return () => clearInterval(tid);
  }, [overlays.hk_history_timelapse, timelapsePlaying]);

  // Render Animated 1841–2026 HK Historical Map Evolution (Cumulative Reclamations, 1941 War Fronts, Railways & Milestones)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (timelapseLayerRef.current) {
      map.removeLayer(timelapseLayerRef.current);
      timelapseLayerRef.current = null;
    }
    if (!overlays.hk_history_timelapse) return;

    const era = HK_HISTORY_ERAS[timelapseIdx] || HK_HISTORY_ERAS[0];
    const group = L.layerGroup();

    // 1. Cumulative Reclamations (Past eras in cool cyan, current era's new reclamations highlighted in bright amber!)
    for (let i = 0; i <= timelapseIdx; i++) {
      const eItem = HK_HISTORY_ERAS[i];
      const isCurrent = i === timelapseIdx;
      (eItem.reclamations || []).forEach((rec) => {
        const poly = L.polygon(rec.coords, {
          pane: 'mtrTrackPane',
          color: isCurrent ? '#ea580c' : '#0284c7',
          weight: isCurrent ? 2.4 : 1.3,
          dashArray: isCurrent ? '5 3' : undefined,
          fillColor: isCurrent ? '#f59e0b' : '#38bdf8',
          fillOpacity: isCurrent ? 0.48 : 0.25,
        });
        poly.bindPopup(
          `<div style="max-width:240px">` +
            `<div style="font-size:10px;font-weight:800;color:${isCurrent ? '#ea580c' : '#0284c7'}">${eItem.year} · ${isZh ? '歷史填海演變' : 'Historic Reclamation'}</div>` +
            `<div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-top:2px">${isZh ? rec.nameZh : rec.nameEn}</div>` +
            `</div>`
        );
        poly.addTo(group);
      });
    }

    // 2. Era Historical Lines (1860 Boundary St, 1910 KCR, 1941 Battle of HK Gin Drinkers Line & Invasion Arrows, MTR, HZMB)
    (era.lines || []).forEach((ln) => {
      const line = L.polyline(ln.coords, {
        pane: 'mtrTrackPane',
        color: ln.color || era.themeColor,
        weight: ln.weight || 3.5,
        dashArray: ln.dash || undefined,
        opacity: 0.92,
      });
      line.bindPopup(`<strong>${era.year} · ${ln.nameZh}</strong>`);
      line.addTo(group);
    });

    // 3. Era Milestone Vector SVG Markers
    (era.markers || []).forEach((mk, mIdx) => {
      const icon = L.divIcon({
        className: '',
        html: buildVectorPinHtml({
          type: era.isWarEra ? 'accident' : 'history',
          bg: mk.color || era.themeColor,
          size: 26,
          pulse: Boolean(era.isWarEra),
          label: mk.zh.slice(0, 8),
        }),
        iconSize: [0, 0],
        iconAnchor: [13, 13],
      });
      const m = L.marker([mk.lat, mk.lng], { icon, pane: 'poiBadgePane', zIndexOffset: 560 });
      m.bindPopup(
        `<div style="max-width:250px">` +
          `<div style="font-size:10px;font-weight:800;color:${mk.color || era.themeColor}">${era.year} · ${isZh ? era.shortZh : era.shortEn}</div>` +
          `<div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-top:2px">${mk.zh}</div>` +
          `<div style="font-size:11px;color:#475569;margin-top:3px;line-height:1.45">${mk.noteZh}</div>` +
          `</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          id: `tl-${era.idx}-${mIdx}`,
          zh: `${era.year} ${mk.zh}`,
          en: `${era.year} ${mk.zh}`,
          lat: mk.lat,
          lng: mk.lng,
          desc: `${mk.noteZh}（${era.summaryZh}）`,
          overlayKey: 'hk_history_timelapse',
        });
      });
      m.addTo(group);
    });

    group.addTo(map);
    timelapseLayerRef.current = group;

    // Smooth animated fly-to for each historical era
    if (era.center) {
      map.flyTo(era.center, era.zoom || 12, { duration: 0.9 });
    }
  }, [overlays.hk_history_timelapse, timelapseIdx, isZh]);

  // Render Real-Time Sunlight Illumination, EMSD Solar Benchmark Zones, Shadow Ray & HK Dragon Veins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (windSunLayerRef.current) {
      map.removeLayer(windSunLayerRef.current);
      windSunLayerRef.current = null;
    }
    if (!overlays.wind_sun_fengshui) return;

    const group = L.layerGroup();
    const cfg = envSimConfig || { hour: 12, windDeg: 45, windKts: 16, lat: 22.3193, lng: 114.1694 };
    const polyCenter = solarPolygon?.length >= 3 ? computePolygonCentroid(solarPolygon) : null;
    const baseLat = polyCenter ? polyCenter[0] : (Number.isFinite(cfg.lat) ? cfg.lat : 22.3193);
    const baseLng = polyCenter ? polyCenter[1] : (Number.isFinite(cfg.lng) ? cfg.lng : 114.1694);

    // 1. HK Dragon Veins (風水龍脈走勢)
    HK_DRAGON_VEINS.forEach((v) => {
      const pts = v.coords || v.path;
      if (!Array.isArray(pts) || pts.length < 2) return;
      const poly = L.polyline(pts, {
        color: v.color || '#d97706',
        weight: 3.5,
        opacity: 0.85,
        dashArray: '8 5',
      });
      poly.bindPopup(
        `<div style="font-size:12px;line-height:1.5;max-width:240px">
          <div style="font-weight:800;color:#b45309">🐉 ${isZh ? v.zh : v.en}</div>
          <div style="color:#334155;margin-top:3px">${v.noteZh || v.descZh || ''}</div>
        </div>`
      );
      poly.addTo(group);
    });

    // 2. EMSD / HKO Regional Solar Irradiation Benchmark Zones (香港分區太陽輻照度熱點)
    HK_SOLAR_BENCHMARK_ZONES.forEach((z) => {
      const col = z.irr >= 1420 ? '#ea580c' : z.irr >= 1340 ? '#f59e0b' : '#eab308';
      L.circle([z.lat, z.lng], {
        radius: 1700,
        color: col,
        weight: 1.5,
        fillColor: col,
        fillOpacity: 0.14,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.5">
            <div style="font-weight:800;color:#b45309">☀️ ${isZh ? z.zh : z.en}</div>
            <div>${isZh ? `水平年平均太陽輻照度：<strong>${z.irr.toLocaleString()} kWh/m²/年</strong>` : `Annual Horizontal Irradiation: <strong>${z.irr} kWh/m²/yr</strong>`}</div>
          </div>`
        )
        .addTo(group);

      L.marker([z.lat, z.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:rgba(254,243,199,0.92);color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:1px 6px;font-size:9.5px;font-weight:800;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.18)">☀️ ${z.irr} kWh/m²</div>`,
          iconSize: [88, 18],
          iconAnchor: [44, 9],
        }),
        interactive: false,
      }).addTo(group);
    });

    // 3. Real-Time Sunlight Illumination Position, Sunbeam Sector & Shadow Projection Cone
    const baseDate = cfg.dateStr ? new Date(`${cfg.dateStr}T00:00:00+08:00`) : new Date();
    const hr = cfg.hour ?? 12;
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const iso = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+08:00`;
    const solar = computeSolarPosition(baseLat, baseLng, new Date(iso));

    // Anchor pin at illumination reference point
    const centerPin = L.circleMarker([baseLat, baseLng], {
      radius: 7,
      color: '#f59e0b',
      weight: 2.5,
      fillColor: '#ffffff',
      fillOpacity: 1,
    });
    centerPin.bindPopup(
      `<div style="font-size:12px;line-height:1.5">
        <div style="font-weight:800;color:#b45309">☀️ ${isZh ? `實時太陽光照射基準點 (${hhmm} HKT)` : `Live Sunlight Reference (${hhmm} HKT)`}</div>
        <div>${isZh ? `太陽方位角：${solar.azimuth.toFixed(1)}° (${degToCompassZh(solar.azimuth)}) · 仰角 ${solar.altitude.toFixed(1)}°` : `Sun Azimuth: ${solar.azimuth.toFixed(1)}° · Alt ${solar.altitude.toFixed(1)}°`}</div>
        <div>${isZh ? `日出 ${solar.sunrise} · 日落 ${solar.sunset} · 日照 ${solar.daylightLabel}` : `Sunrise ${solar.sunrise} · Sunset ${solar.sunset}`}</div>
      </div>`
    );
    centerPin.addTo(group);

    if (solar.altitude > 0) {
      const rayDist = 0.075;
      const azRad = (solar.azimuth * Math.PI) / 180;
      const sunEnd = [baseLat + Math.cos(azRad) * rayDist, baseLng + Math.sin(azRad) * rayDist];

      // 3a. Full-Day Solar Trajectory Arc (06:30 – 17:30 curved sky path)
      const arcPts = [];
      for (let hrStep = 6.5; hrStep <= 17.5; hrStep += 0.5) {
        const hh = Math.floor(hrStep);
        const mm = Math.round((hrStep - hh) * 60);
        const dIso = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+08:00`;
        const sp = computeSolarPosition(baseLat, baseLng, new Date(dIso));
        if (sp.altitude > 0.5) {
          const r = (sp.azimuth * Math.PI) / 180;
          arcPts.push([baseLat + Math.cos(r) * rayDist, baseLng + Math.sin(r) * rayDist]);
        }
      }
      if (arcPts.length >= 2) {
        L.polyline(arcPts, { color: '#f59e0b', weight: 2, opacity: 0.75, dashArray: '4 4' }).addTo(group);
      }

      // 3b. Wide 160° Sunlit Hemisphere Coverage Wash (陽光覆蓋範圍)
      const sunlitPts = [[baseLat, baseLng]];
      for (let d = -80; d <= 80; d += 10) {
        const r = ((solar.azimuth + d) * Math.PI) / 180;
        sunlitPts.push([baseLat + Math.cos(r) * rayDist * 1.15, baseLng + Math.sin(r) * rayDist * 1.15]);
      }
      L.polygon(sunlitPts, {
        color: '#f59e0b',
        weight: 1,
        opacity: 0.45,
        fillColor: '#fde047',
        fillOpacity: 0.16,
      }).addTo(group);

      // Direct Sunbeam Vector + Live Sun Position Orb Badge
      L.polyline([[baseLat, baseLng], sunEnd], { color: '#f59e0b', weight: 4, opacity: 0.95 }).addTo(group);
      L.marker(sunEnd, {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;border:2px solid #fff;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(234,88,12,0.45)">☀️ ${hhmm} · ${solar.azimuth.toFixed(0)}° (仰${solar.altitude.toFixed(0)}°)</div>`,
          iconSize: [148, 24],
          iconAnchor: [74, 12],
        }),
        interactive: false,
      }).addTo(group);

      // 3c. Dynamic Terrain Shadow Coverage Cast by 8 Iconic HK Peaks (山體實時陰影覆蓋範圍)
      const shRad = (solar.shadowAzimuth * Math.PI) / 180;
      const tanAlt = Math.max(0.14, Math.tan((solar.altitude * Math.PI) / 180));
      const HK_SHADOW_PEAKS = [
        { zh: '大帽山', lat: 22.4122, lng: 114.1235, hM: 957, wDeg: 0.016 },
        { zh: '鳳凰山', lat: 22.2519, lng: 113.9197, hM: 934, wDeg: 0.014 },
        { zh: '大東山', lat: 22.2572, lng: 113.9522, hM: 869, wDeg: 0.014 },
        { zh: '馬鞍山', lat: 22.4086, lng: 114.2528, hM: 702, wDeg: 0.012 },
        { zh: '飛鵝山', lat: 22.3450, lng: 114.2220, hM: 602, wDeg: 0.011 },
        { zh: '太平山', lat: 22.2758, lng: 114.1455, hM: 552, wDeg: 0.011 },
        { zh: '柏架山', lat: 22.2660, lng: 114.2190, hM: 532, wDeg: 0.010 },
        { zh: '獅子山', lat: 22.3526, lng: 114.1869, hM: 495, wDeg: 0.010 },
      ];
      const perpRad = shRad + Math.PI / 2;
      HK_SHADOW_PEAKS.forEach((pk) => {
        // Real physical shadow length in degrees (capped at 6.5km for low sun angles)
        const shadowMeters = Math.min(6500, pk.hM / tanAlt);
        const sDeg = shadowMeters / 111000;
        const p1 = [pk.lat + Math.cos(perpRad) * pk.wDeg, pk.lng + Math.sin(perpRad) * pk.wDeg];
        const p2 = [pk.lat - Math.cos(perpRad) * pk.wDeg, pk.lng - Math.sin(perpRad) * pk.wDeg];
        const tip = [pk.lat + Math.cos(shRad) * sDeg, pk.lng + Math.sin(shRad) * sDeg];
        L.polygon([p1, tip, p2], {
          color: '#1e293b',
          weight: 1,
          opacity: 0.5,
          fillColor: '#0f172a',
          fillOpacity: 0.34,
        })
          .bindTooltip(`${pk.zh} (${pk.hM}m) 實時陰影 ≈ ${(shadowMeters / 1000).toFixed(1)} km`, { sticky: true })
          .addTo(group);
      });

      // Reference Building Shadow Ray
      const shLen = Math.min(0.055, Math.max(0.014, 0.022 / tanAlt));
      L.polyline([[baseLat, baseLng], [baseLat + Math.cos(shRad) * shLen, baseLng + Math.sin(shRad) * shLen]], {
        color: '#334155',
        weight: 3.5,
        opacity: 0.8,
        dashArray: '6 5',
      }).addTo(group);
    } else {
      // Nighttime Full-HK Cool Night Wash + Badge
      L.rectangle([[22.14, 113.82], [22.58, 114.45]], {
        color: 'transparent',
        fillColor: '#0f172a',
        fillOpacity: 0.28,
        interactive: false,
      }).addTo(group);
      L.marker([baseLat + 0.015, baseLng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="background:#1e293b;color:#fde68a;border:1.5px solid #f59e0b;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.35)">🌙 ${hhmm} 香港夜間無直射陽光（日出 ${solar.sunrise}）</div>`,
          iconSize: [220, 24],
          iconAnchor: [110, 12],
        }),
        interactive: false,
      }).addTo(group);
    }

    group.addTo(map);
    windSunLayerRef.current = group;
  }, [overlays.wind_sun_fengshui, envSimConfig, solarPolygon, isZh]);

  // Interactive EMSD Rooftop Polygon Drawing Handler & Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    if (solarDrawMode) {
      container.style.cursor = 'crosshair';
      const onMapClick = (e) => {
        if (e?.latlng && Number.isFinite(e.latlng.lat) && Number.isFinite(e.latlng.lng)) {
          onAddSolarVertexRef.current?.([e.latlng.lat, e.latlng.lng]);
        }
      };
      map.on('click', onMapClick);
      return () => {
        container.style.cursor = '';
        map.off('click', onMapClick);
      };
    }
    container.style.cursor = '';
    return undefined;
  }, [solarDrawMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (solarPolyLayerRef.current) {
      map.removeLayer(solarPolyLayerRef.current);
      solarPolyLayerRef.current = null;
    }
    if (!Array.isArray(solarPolygon) || solarPolygon.length === 0) return;

    const group = L.layerGroup();
    if (solarPolygon.length >= 3) {
      L.polygon(solarPolygon, {
        color: '#ea580c',
        weight: 2.5,
        fillColor: '#f59e0b',
        fillOpacity: 0.35,
      }).addTo(group);
      const areaM2 = computePolygonAreaSqM(solarPolygon);
      const centroid = computePolygonCentroid(solarPolygon);
      if (centroid) {
        L.marker(centroid, {
          icon: L.divIcon({
            className: '',
            html: `<div style="background:#ea580c;color:#fff;border:2px solid #fff;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3)">☀️ ${areaM2.toFixed(1)} m² (${Math.round(areaM2 * 10.7639)} 呎)</div>`,
            iconSize: [140, 22],
            iconAnchor: [70, 11],
          }),
          interactive: false,
        }).addTo(group);
      }
    } else if (solarPolygon.length === 2) {
      L.polyline(solarPolygon, { color: '#ea580c', weight: 2.5, dashArray: '5 4' }).addTo(group);
    }

    solarPolygon.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: '#dc2626',
        fillOpacity: 1,
      })
        .bindTooltip(`#${idx + 1}`, { direction: 'top', offset: [0, -4] })
        .addTo(group);
    });

    group.addTo(map);
    solarPolyLayerRef.current = group;
  }, [solarPolygon]);

  // Fetch & Render Windy.com-Style Live HKO Multi-Element Weather Field (Wind / Temp / Humidity / Pressure / Rain)
  useEffect(() => {
    if (!overlays.live_wind_field) return undefined;
    let active = true;
    const load = async () => {
      try {
        const res = await fetchLiveHkoWindField();
        if (active && res?.stations?.length) setLiveWindData(res);
      } catch (e) {
        console.warn('HKO live wind fetch failed:', e);
      }
    };
    load();
    const tid = setInterval(load, 5 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(tid);
    };
  }, [overlays.live_wind_field]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (liveWindLayerRef.current) {
      map.removeLayer(liveWindLayerRef.current);
      liveWindLayerRef.current = null;
    }
    if (windyCanvasRef.current) {
      map.removeLayer(windyCanvasRef.current);
      windyCanvasRef.current = null;
    }
    if (!overlays.live_wind_field || !liveWindData?.stations?.length) return;

    // 1. Windy.com-style 60fps Animated Canvas Particle Streamline + Smooth IDW Color Field
    const canvasLayer = createWindyCanvasLayer({ weatherData: liveWindData, mode: windyMode });
    canvasLayer.addTo(map);
    windyCanvasRef.current = canvasLayer;

    // 2. Live HKO Station Value Badges matching active Windy mode
    const group = L.layerGroup();
    if (windyMode === 'wind' || windyMode === 'rain') {
      liveWindData.stations.forEach((st) => {
        const col = windSpeedToColor(st.speedKmh);
        const toDeg = st.deg != null ? (st.deg + 180) % 360 : 0;
        const arrow = st.deg != null ? `<span style="display:inline-block;transform:rotate(${toDeg}deg);font-size:10px;line-height:1">↑</span>` : '•';
        const mk = L.marker([st.lat, st.lng], {
          icon: L.divIcon({
            className: 'hk-compact-divicon',
            html: `<div style="display:inline-flex;align-items:center;gap:3px;width:max-content;transform:translate(-50%,-50%);background:rgba(15,23,42,0.82);color:#fff;border:1.5px solid ${col};border-radius:999px;padding:1.5px 6px;font-size:9.8px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.32)">${arrow} ${isZh ? st.nameZh : st.nameEn} <span style="color:#fde047">${st.speedKmh}</span></div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        });
        mk.bindPopup(
          `<div style="font-size:12px;line-height:1.55;min-width:190px">
            <div style="font-weight:800;color:${col}">🌬️ ${isZh ? st.nameZh : st.nameEn} (${isZh ? '天文台實時風站' : 'HKO Live Wind'})</div>
            <div>${isZh ? `10分鐘平均風向：<strong>${st.dirZh}風</strong>` : `10-min Dir: <strong>${st.dirZh}</strong>`}</div>
            <div>${isZh ? `平均風速：<strong>${st.speedKmh} km/h</strong>（${windSpeedToBeaufortZh(st.speedKmh)}）` : `Mean Speed: <strong>${st.speedKmh} km/h</strong>`}</div>
            <div>${isZh ? `最高陣風：<strong>${st.gustKmh} km/h</strong>` : `Max Gust: <strong>${st.gustKmh} km/h</strong>`}</div>
            <div style="font-size:10.5px;color:#64748b;margin-top:3px">${isZh ? `更新：${liveWindData.updatedAt} HKT` : `Updated: ${liveWindData.updatedAt} HKT`}</div>
          </div>`
        );
        mk.addTo(group);
      });
    } else {
      const list =
        windyMode === 'temp'
          ? liveWindData.temps || []
          : windyMode === 'humidity'
          ? liveWindData.humidities || []
          : liveWindData.pressures || [];
      const unit = windyMode === 'temp' ? '°C' : windyMode === 'humidity' ? '%' : ' hPa';
      list.forEach((pt) => {
        const mk = L.marker([pt.lat, pt.lng], {
          icon: L.divIcon({
            className: 'hk-compact-divicon',
            html: `<div style="display:inline-flex;align-items:center;gap:3px;width:max-content;transform:translate(-50%,-50%);background:rgba(15,23,42,0.84);color:#fff;border:1.5px solid #38bdf8;border-radius:999px;padding:1.5px 6px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.32)">${isZh ? pt.nameZh : pt.nameEn} <span style="color:#fde047">${pt.val}${unit}</span></div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        });
        mk.bindPopup(
          `<div style="font-size:12px;line-height:1.5">
            <div style="font-weight:800;color:#0284c7">${isZh ? pt.nameZh : pt.nameEn}</div>
            <div>${windyMode === 'temp' ? '實時氣溫' : windyMode === 'humidity' ? '實時相對濕度' : '實時海平面氣壓'}：<strong>${pt.val}${unit}</strong></div>
            <div style="font-size:10px;color:#64748b">香港天文台實時更新 · ${liveWindData.updatedAt} HKT</div>
          </div>`
        );
        mk.addTo(group);
      });
    }

    group.addTo(map);
    liveWindLayerRef.current = group;
  }, [overlays.live_wind_field, liveWindData, windyMode, isZh]);

  // Fetch & Render Live Weather Precipitation Radar + HKO Live Weather Map
  useEffect(() => {
    if (!overlays.live_weather_radar) {
      setRadarPlaying(false);
      return undefined;
    }
    let active = true;
    const load = async () => {
      try {
        const res = await fetchLiveRadarFrames();
        if (active && res?.frames?.length) {
          setRadarData(res);
          const latestPast = res.frames.filter((f) => !f.isForecast).length - 1;
          setRadarIdx(Math.max(0, latestPast));
        }
      } catch (e) {
        console.warn('Live radar fetch failed:', e);
      }
    };
    load();
    const tid = setInterval(load, 5 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(tid);
    };
  }, [overlays.live_weather_radar]);

  useEffect(() => {
    if (!radarPlaying || !overlays.live_weather_radar || !radarData?.frames?.length) return undefined;
    const tid = setInterval(() => {
      setRadarIdx((i) => (i + 1) % radarData.frames.length);
    }, 900);
    return () => clearInterval(tid);
  }, [radarPlaying, overlays.live_weather_radar, radarData]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (liveRadarTileRef.current) {
      map.removeLayer(liveRadarTileRef.current);
      liveRadarTileRef.current = null;
    }
    if (liveRadarInfoLayerRef.current) {
      map.removeLayer(liveRadarInfoLayerRef.current);
      liveRadarInfoLayerRef.current = null;
    }
    if (!overlays.live_weather_radar) return;

    const frame = radarData?.frames?.[radarIdx];
    if (frame && radarData?.host) {
      const tile = L.tileLayer(`${radarData.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`, {
        opacity: 0.65,
        maxNativeZoom: 7,
        maxZoom: 18,
        zIndex: 420,
      });
      tile.addTo(map);
      liveRadarTileRef.current = tile;
    }

    // Overlay compact HKO live station temperatures & rainfall on the Weather Map (skip duplicate pills if Windy layer is already active)
    const stations = liveData?.weatherStations || [];
    if (stations.length && !overlays.live_wind_field) {
      const infoGroup = L.layerGroup();
      stations.forEach((st) => {
        if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng) || st.temp == null) return;
        const rainMm = st.rain != null && st.rain > 0 ? ` 💧${st.rain}mm` : '';
        const bg = st.rain > 5 ? '#1d4ed8' : st.temp >= 31 ? '#dc2626' : st.temp <= 15 ? '#0284c7' : '#0f766e';
        L.marker([st.lat, st.lng], {
          icon: L.divIcon({
            className: 'hk-compact-divicon',
            html: `<div style="display:inline-flex;align-items:center;gap:2px;width:max-content;transform:translate(-50%,-50%);background:${bg};color:#fff;border:1.5px solid #fff;border-radius:999px;padding:1px 6px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.28)">${st.temp}°C${rainMm}</div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          interactive: false,
        }).addTo(infoGroup);
      });
      infoGroup.addTo(map);
      liveRadarInfoLayerRef.current = infoGroup;
    }
  }, [overlays.live_weather_radar, overlays.live_wind_field, radarData, radarIdx, liveData?.weatherStations]);

  // Render HKO Live Weather Webcams (13 verified camera views)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (camsLayerRef.current) {
      map.removeLayer(camsLayerRef.current);
      camsLayerRef.current = null;
    }
    const list = cityLive?.weatherCams;
    if (!overlays.weather_cams || !list?.length) return;

    const group = L.layerGroup();
    list.forEach((cam) => {
      if (!Number.isFinite(cam.lat) || !Number.isFinite(cam.lng)) return;
      const icon = L.divIcon({
        className: '',
        html: `<div style="background:#0891b2;color:#fff;border:1.5px solid #fff;border-radius:6px;padding:1px 4px;font-size:11px;font-weight:800;box-shadow:0 1px 4px rgba(0,0,0,0.35)">📷</div>`,
        iconSize: [24, 20],
        iconAnchor: [12, 10],
      });
      const m = L.marker([cam.lat, cam.lng], { icon, pane: 'mtrStationPane' });
      m.bindPopup(`<strong>📷 ${isZh ? cam.zh : cam.en}</strong><br/><img src="${cam.url}?t=${Date.now()}" style="width:220px;margin-top:4px;border-radius:6px;display:block" />`);
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({ ...cam, overlayKey: 'weather_cams' });
      });
      m.addTo(group);
    });
    group.addTo(map);
    camsLayerRef.current = group;
  }, [overlays.weather_cams, cityLive, isZh]);

  // Render Active Searched Route Polyline, Numbered Stops & Highlighted Current Stop
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeOverlayLayerRef.current) {
      map.removeLayer(routeOverlayLayerRef.current);
      routeOverlayLayerRef.current = null;
    }
    if (!activeRouteOverlay?.polyline?.length) {
      lastFitRouteKeyRef.current = '';
      return;
    }

    const group = L.layerGroup();
    const color = activeRouteOverlay.color || '#0b5cab';
    const lineGeom = activeRouteOverlay.polylines?.length
      ? activeRouteOverlay.polylines
      : activeRouteOverlay.polyline;
    L.polyline(lineGeom, {
      color: '#ffffff',
      weight: 8,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
      pane: 'mtrTrackPane',
    }).addTo(group);
    const poly = L.polyline(lineGeom, {
      color,
      weight: 4.5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
      pane: 'mtrTrackPane',
    }).addTo(group);

    const hlSet = new Set(
      [activeRouteOverlay.highlightStopId, ...(activeRouteOverlay.highlightStopIds || [])]
        .filter((v) => v != null && v !== '')
        .map((v) => String(v))
    );

    (activeRouteOverlay.stops || []).forEach((s, idx) => {
      const isHighlight =
        hlSet.has(String(s.id)) ||
        (s.parentStopId && hlSet.has(String(s.parentStopId))) ||
        (s.code && hlSet.has(String(s.code)));
      const isTerminal = idx === 0 || idx === activeRouteOverlay.stops.length - 1;
      const m = L.circleMarker([s.lat, s.lng], {
        pane: 'mtrStationPane',
        radius: isHighlight ? 8.5 : isTerminal ? 6.5 : 4.5,
        fillColor: isHighlight
          ? '#facc15'
          : idx === 0
          ? '#16a34a'
          : idx === activeRouteOverlay.stops.length - 1
          ? '#dc2626'
          : '#ffffff',
        color: isHighlight ? '#0f172a' : color,
        weight: isHighlight ? 2.8 : 2,
        fillOpacity: 1,
      });
      m.bindPopup(
        `<strong>${isHighlight ? '📍 ' : ''}#${s.seq || idx + 1} ${isZh ? s.zh : s.en}</strong>` +
          (isHighlight ? `<br/><span style="color:#0b5cab;font-weight:700;font-size:11px">${isZh ? '目前所在車站' : 'Current Station'}</span>` : '')
      );
      if (isHighlight) {
        m.bindTooltip(`📍 ${isZh ? s.zh : s.en}`, { direction: 'top', offset: [0, -8] });
      }
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
      });
      m.addTo(group);
    });

    // Render Live Inferred Vehicles along the active route polyline (ETA-chained)
    (activeRouteOverlay.inferredVehicles || []).forEach((v) => {
      if (!Number.isFinite(v.lat) || !Number.isFinite(v.lng)) return;
      const emoji = v.op === 'mtr' || v.op === 'lrt' ? '🚇' : '🚌';
      const vm = L.marker([v.lat, v.lng], {
        zIndexOffset: 900,
        icon: L.divIcon({
          className: 'hk-compact-divicon',
          html: `<div style="display:inline-flex;align-items:center;gap:3px;width:max-content;transform:translate(-50%,-50%);background:${v.color || color};color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:2px 7px;font-size:10.5px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(15,23,42,0.38)">${emoji} ${v.route} · ${v.etaMins <= 0 ? (isZh ? '到站' : 'Arr') : `${v.etaMins}m`}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      });
      vm.bindPopup(
        `<div style="font-size:12px;line-height:1.5;min-width:190px">
          <div style="font-weight:800;color:${v.color || color}">${emoji} ${v.route} → ${isZh ? v.destZh || activeRouteOverlay.destZh : v.destEn || activeRouteOverlay.destEn}</div>
          <div>${isZh ? `下一站：<strong>${v.nextStopZh}</strong>（約 ${v.etaMins} 分鐘）` : `Next stop: <strong>${v.nextStopEn}</strong> (~${v.etaMins} min)`}</div>
          <div style="font-size:10.5px;color:#64748b;margin-top:3px">${isZh ? '推算位置根據各站實時 ETA 串連計算，並非 GPS 定位' : 'Inferred from live stop-by-stop ETAs (not GPS)'}</div>
        </div>`
      );
      vm.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...v,
          zh: `${v.route} → ${v.destZh || activeRouteOverlay.destZh || ''}`,
          en: `${v.route} → ${v.destEn || activeRouteOverlay.destEn || ''}`,
          overlayKey: 'live_vehicles',
        });
      });
      vm.addTo(group);
    });

    group.addTo(map);
    routeOverlayLayerRef.current = group;

    const routeKey = `${activeRouteOverlay.op}|${activeRouteOverlay.route}|${activeRouteOverlay.directionIndex ?? 0}`;
    if (lastFitRouteKeyRef.current !== routeKey) {
      lastFitRouteKeyRef.current = routeKey;
      try {
        map.fitBounds(poly.getBounds(), { padding: [55, 55], maxZoom: 15 });
      } catch {
        // ignore invalid bounds
      }
    }
  }, [activeRouteOverlay, isZh]);

  // Render City Pulse Pinned Multi-Route Live Inferred Bus Markers on Map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pulseVehiclesLayerRef.current) {
      map.removeLayer(pulseVehiclesLayerRef.current);
      pulseVehiclesLayerRef.current = null;
    }
    if (!Array.isArray(pulseMapVehicles) || pulseMapVehicles.length === 0) return;

    const group = L.layerGroup();
    pulseMapVehicles.forEach((v) => {
      if (!Number.isFinite(v.lat) || !Number.isFinite(v.lng)) return;
      const vm = L.marker([v.lat, v.lng], {
        zIndexOffset: 860,
        icon: L.divIcon({
          className: 'hk-compact-divicon',
          html: `<div style="display:inline-flex;align-items:center;gap:3px;width:max-content;transform:translate(-50%,-50%);background:${v.color || '#dc2626'};color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:1.5px 7px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,0.34)">🚌 ${v.route} <span style="opacity:0.9">${v.etaMins <= 0 ? (isZh ? '到站' : 'Arr') : `${v.etaMins}m`}</span></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      });
      vm.bindPopup(
        `<div style="font-size:12px;line-height:1.5;min-width:190px">
          <div style="font-weight:800;color:${v.color || '#dc2626'}">🚌 ${v.route} 往 ${isZh ? v.destZh : v.destEn}</div>
          <div>${isZh ? `下一站：<strong>${v.nextStopZh}</strong>（約 ${v.etaMins} 分鐘）` : `Next: <strong>${v.nextStopEn}</strong> (~${v.etaMins}m)`}</div>
          <div style="font-size:10.5px;color:#64748b;margin-top:3px">${isZh ? '城市脈搏實時推算位置（並非 GPS）' : 'City Pulse inferred position (not GPS)'}</div>
        </div>`
      );
      vm.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...v,
          zh: `${v.route} → ${v.destZh || ''}`,
          en: `${v.route} → ${v.destEn || ''}`,
          overlayKey: 'live_vehicles',
        });
      });
      vm.addTo(group);
    });

    group.addTo(map);
    pulseVehiclesLayerRef.current = group;
  }, [pulseMapVehicles, isZh]);

  // Render Active Journey Planner Route & Legs (Real Footpaths, Streets & Curved Rail)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (journeyOverlayLayerRef.current) {
      map.removeLayer(journeyOverlayLayerRef.current);
      journeyOverlayLayerRef.current = null;
    }
    if (!activeJourneyOverlay?.origin || !activeJourneyOverlay?.dest) return;

    const { origin, dest, plan } = activeJourneyOverlay;
    const group = L.layerGroup();
    const allCoords = [];
    (plan?.legs || []).forEach((leg) => {
      if (!leg.coords?.length) return;
      leg.coords.forEach((c) => allCoords.push(c));
      if (leg.type !== 'walk') {
        L.polyline(leg.coords, {
          color: '#ffffff',
          weight: 8.5,
          opacity: 0.85,
          pane: 'mtrTrackPane',
        }).addTo(group);
      }
      L.polyline(leg.coords, {
        color: leg.color || '#0b5cab',
        weight: leg.type === 'walk' ? 4 : 5.2,
        dashArray: leg.type === 'walk' ? '6 6' : undefined,
        opacity: 0.94,
        pane: 'mtrTrackPane',
      }).addTo(group);
    });

    const railTransferCodes = new Set((plan?.railTransfers || []).map((t) => t.code));
    const transferPts = plan?.transferPoints || [];
    const nearAnyTransferPt = (lat, lng) =>
      transferPts.some((tp) => Math.abs(tp.lat - lat) < 0.0002 && Math.abs(tp.lng - lng) < 0.0002);

    const buildJourneyCapsule = (colors) => {
      const uniq = Array.from(new Set(colors.filter(Boolean))).slice(0, 4);
      const nodesHtml = uniq
        .map((c) => `<span class="hk-mtr-interchange-node" style="background:${c}"></span>`)
        .join('');
      return `<div class="hk-mtr-interchange-capsule lg">${nodesHtml}</div>`;
    };

    (plan?.mtrStops || []).forEach((st, idx, arr) => {
      if (!Number.isFinite(st?.lat) || !Number.isFinite(st?.lng)) return;
      if (railTransferCodes.has(st.code) || nearAnyTransferPt(st.lat, st.lng)) return;
      const isEnd = idx === 0 || idx === arr.length - 1;
      L.circleMarker([st.lat, st.lng], {
        radius: isEnd ? 5.5 : 3.8,
        fillColor: '#ffffff',
        color: st.lineColor || '#0075c2',
        weight: isEnd ? 2.6 : 2,
        fillOpacity: 1,
        pane: 'mtrStationPane',
      })
        .bindTooltip(isZh ? st.name_zh : st.name_en, { direction: 'top', offset: [0, -5] })
        .addTo(group);
    });

    (plan?.lrtStops || []).forEach((st) => {
      if (!Number.isFinite(st?.lat) || !Number.isFinite(st?.lng)) return;
      if (nearAnyTransferPt(st.lat, st.lng)) return;
      L.circleMarker([st.lat, st.lng], {
        radius: 5,
        fillColor: '#fffbeb',
        color: '#d97706',
        weight: 2.2,
        fillOpacity: 1,
        pane: 'mtrStationPane',
      })
        .bindTooltip(isZh ? `輕鐵 ${st.name_zh}` : `LRT ${st.name_en}`, { direction: 'top', offset: [0, -5] })
        .addTo(group);
    });

    (plan?.railTransfers || []).forEach((rt) => {
      if (!Number.isFinite(rt?.lat) || !Number.isFinite(rt?.lng)) return;
      const lbl = isZh ? `轉乘 ${rt.zh}站` : `Xfer ${rt.en}`;
      const xferIcon = L.divIcon({
        className: '',
        html: `<div class="hk-journey-xfer-wrap"><span class="hk-journey-xfer-label">${lbl}</span>${buildJourneyCapsule([rt.fromColor, rt.toColor])}</div>`,
        iconSize: [34, 24],
        iconAnchor: [17, 12],
      });
      L.marker([rt.lat, rt.lng], { icon: xferIcon, pane: 'mtrStationPane', zIndexOffset: 650 })
        .bindTooltip(
          isZh
            ? `${rt.zh}站轉線：${rt.fromNameZh} ⇄ ${rt.toNameZh}`
            : `Interchange at ${rt.en}: ${rt.fromNameEn} ⇄ ${rt.toNameEn}`,
          { direction: 'top', offset: [0, -14] }
        )
        .addTo(group);
    });

    transferPts.forEach((tp) => {
      if (!Number.isFinite(tp?.lat) || !Number.isFinite(tp?.lng)) return;
      const modeColorMap = {
        'lrt-mtr': '#d97706',
        'bus-mtr': '#dc2626',
        'mtr-bus': '#dc2626',
        'gmb-mtr': '#16a34a',
        'mtr-gmb': '#16a34a',
        'tram-mtr': '#047857',
      };
      const modeColor = modeColorMap[tp.type] || '#7c3aed';
      const isFreeLrt = tp.type === 'lrt-mtr';
      const lbl = isZh
        ? `${isFreeLrt ? '免費轉乘' : '轉乘'} ${tp.zh}站`
        : `${isFreeLrt ? 'Free Xfer' : 'Xfer'} ${tp.en}`;
      const lblBg = isFreeLrt ? '#15803d' : '#7c3aed';
      const xferIcon = L.divIcon({
        className: '',
        html: `<div class="hk-journey-xfer-wrap"><span class="hk-journey-xfer-label" style="background:${lblBg}">${lbl}</span>${buildJourneyCapsule([modeColor, tp.mtrColor || '#0075c2'])}</div>`,
        iconSize: [34, 24],
        iconAnchor: [17, 12],
      });
      L.marker([tp.lat, tp.lng], { icon: xferIcon, pane: 'mtrStationPane', zIndexOffset: 660 }).addTo(group);
    });

    const origIcon = L.divIcon({
      className: '',
      html: `<div style="background:#16a34a;color:#fff;padding:2px 6px;border-radius:999px;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)">起點</div>`,
      iconSize: [42, 22],
      iconAnchor: [21, 11],
    });
    const destIcon = L.divIcon({
      className: '',
      html: `<div style="background:#dc2626;color:#fff;padding:2px 6px;border-radius:999px;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)">終點</div>`,
      iconSize: [42, 22],
      iconAnchor: [21, 11],
    });
    L.marker([origin.lat, origin.lng], { icon: origIcon, pane: 'mtrStationPane' }).addTo(group);
    L.marker([dest.lat, dest.lng], { icon: destIcon, pane: 'mtrStationPane' }).addTo(group);
    allCoords.push([origin.lat, origin.lng], [dest.lat, dest.lng]);

    group.addTo(map);
    journeyOverlayLayerRef.current = group;
    if (allCoords.length >= 2) {
      try {
        map.fitBounds(L.latLngBounds(allCoords), { padding: [65, 65], maxZoom: 15 });
      } catch {
        // ignore bounds error
      }
    }
  }, [activeJourneyOverlay, isZh]);

  // Render Live Estimated Vehicle Positions Filtered Strictly by Enabled Transit Layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (liveVehiclesLayerRef.current) {
      map.removeLayer(liveVehiclesLayerRef.current);
      liveVehiclesLayerRef.current = null;
    }
    liveVehiclesStateRef.current = { vehicles: [], markerMap: new Map() };
    const enabledModes = {
      mtr: !!overlays.mtr,
      lrt: !!overlays.light_rail,
      ferry: !!overlays.ferry,
      tram: !!overlays.tram,
      bus: !!overlays.bus_stops,
      gmb: !!overlays.gmb_stops,
    };
    const anyModeEnabled = Object.values(enabledModes).some(Boolean);
    if (!overlays.live_vehicles || !anyModeEnabled) return;

    const group = L.layerGroup().addTo(map);
    liveVehiclesLayerRef.current = group;
    let cancelled = false;
    let moveTimer = null;

    const syncVehicles = async () => {
      if (cancelled) return;
      const list = await estimateAllLiveVehicles({
        mtrGeoJson,
        tramFerryData,
        lightRailData,
        busStops,
        gmbStops,
        mapBounds: map.getBounds(),
        zoom: map.getZoom(),
        lang,
        enabledModes,
        selectedMtrLines,
      });
      if (cancelled) return;
      group.clearLayers();
      const markerMap = new Map();
      list.forEach((v) => {
        const shortRoute = v.route ? String(v.route).slice(0, 6) : '';
        const icon = L.divIcon({
          className: '',
          html: `<div class="hk-live-vehicle" style="background:${v.color || '#0b5cab'}">${v.emoji}${shortRoute ? ` <span>${shortRoute}</span>` : ''}</div>`,
          iconSize: [shortRoute ? 52 : 24, 18],
          iconAnchor: [shortRoute ? 26 : 12, 9],
        });
        const m = L.marker([v.lat, v.lng], { icon, pane: 'mtrStationPane', zIndexOffset: 550 });
        m.bindPopup(`<strong>${v.label || v.route}</strong>${v.dest ? `<div style="font-size:11px;color:#475569">→ ${v.dest}</div>` : ''}<div style="font-size:10px;color:#64748b">${isZh ? '根據官方實時到站推算位置' : 'Estimated position from live ETAs'}</div>`);
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({
            id: v.id,
            zh: v.label || v.route || '實時車輛',
            en: v.label || v.route || 'Live Vehicle',
            lat: v.lat,
            lng: v.lng,
            ...v,
            route: v.route,
            dest: v.dest,
            mode: v.mode,
            desc: v.dest
              ? (isZh ? `往 ${v.dest} · 根據官方實時到站推算位置` : `To ${v.dest} · Estimated from live ETAs`)
              : (isZh ? '根據官方實時到站推算位置' : 'Estimated position from live ETAs'),
            overlayKey: 'live_vehicles',
          });
        });
        m.addTo(group);
        markerMap.set(v.id, m);
      });
      liveVehiclesStateRef.current = { vehicles: list, markerMap };
    };

    syncVehicles();
    const resyncTimer = setInterval(syncVehicles, 25000);
    const tickTimer = setInterval(() => {
      const state = liveVehiclesStateRef.current;
      if (!state?.vehicles?.length) return;
      const next = advanceVehiclesTick(state.vehicles, 2.0);
      next.forEach((nv) => {
        const m = state.markerMap.get(nv.id);
        if (m) m.setLatLng([nv.lat, nv.lng]);
      });
      liveVehiclesStateRef.current.vehicles = next;
    }, 2000);

    const onMoveEnd = () => {
      if (moveTimer) clearTimeout(moveTimer);
      moveTimer = setTimeout(syncVehicles, 700);
    };
    map.on('moveend', onMoveEnd);

    return () => {
      cancelled = true;
      clearInterval(resyncTimer);
      clearInterval(tickTimer);
      if (moveTimer) clearTimeout(moveTimer);
      map.off('moveend', onMoveEnd);
      if (liveVehiclesLayerRef.current) {
        map.removeLayer(liveVehiclesLayerRef.current);
        liveVehiclesLayerRef.current = null;
      }
      liveVehiclesStateRef.current = { vehicles: [], markerMap: new Map() };
    };
  }, [
    overlays.live_vehicles,
    overlays.mtr,
    overlays.light_rail,
    overlays.ferry,
    overlays.tram,
    overlays.bus_stops,
    overlays.gmb_stops,
    selectedMtrLines,
    mtrGeoJson,
    tramFerryData,
    lightRailData,
    busStops,
    gmbStops,
    lang,
    isZh,
  ]);

  // Render User Live GPS Marker + Accuracy Circle
  // Render User Live GPS Marker + Accuracy Circle + Heading Beacon
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userLocLayerRef.current) {
      map.removeLayer(userLocLayerRef.current);
      userLocLayerRef.current = null;
    }
    if (!userLocation) return;

    const group = L.layerGroup();
    if (userLocation.accuracy && userLocation.accuracy < 3000) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: Math.max(30, userLocation.accuracy),
        color: '#2563eb',
        weight: 1.2,
        fillColor: '#3b82f6',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(group);
    }

    const hasHeading = userLocation.heading != null && !Number.isNaN(userLocation.heading);
    const headingArrow = hasHeading
      ? `<span style="position:absolute;top:-7px;left:50%;transform:translateX(-50%) rotate(${Math.round(userLocation.heading)}deg);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:8px solid #1d4ed8;pointer-events:none"></span>`
      : '';

    const gpsIcon = L.divIcon({
      className: '',
      html: `<div class="hk-gps-beacon" style="position:relative">${headingArrow}<span class="hk-gps-ring"></span><span class="hk-gps-core"></span></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const m = L.marker([userLocation.lat, userLocation.lng], {
      icon: gpsIcon,
      zIndexOffset: 900,
    });
    if (userLocation.speed > 0.5) {
      m.bindTooltip(`${Math.round(userLocation.speed * 3.6)} km/h`, { direction: 'top', offset: [0, -10] });
    }
    m.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      onLocateMe(true);
    });
    m.addTo(group);

    group.addTo(map);
    userLocLayerRef.current = group;
  }, [userLocation, onLocateMe]);

  // Render 6 HK City Places Layers (Buildings w/ OC, Commercial Towers, Malls, FEHD Restaurants, Religious, Social Welfare)
  // Uses 60fps Canvas + viewport bounding on moveend so 49,415 buildings & 9,115 restaurants stay butter-smooth on all devices
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (cityPlacesLayerRef.current) {
      map.removeLayer(cityPlacesLayerRef.current);
      cityPlacesLayerRef.current = null;
    }

    const activeLayers = [
      'buildings',
      'commercial_buildings',
      'malls',
      'restaurants',
      'religious',
      'welfare',
      'gov_orgs',
      'sports_facilities',
    ].filter((k) => overlays[k] && cityPlacesData?.[k]?.length);

    if (!activeLayers.length) return;

    const group = L.layerGroup().addTo(map);
    cityPlacesLayerRef.current = group;
    const renderer = canvasRendererRef.current;

    const LAYER_CFG = {
      buildings: {
        cats: BUILDING_CATS,
        catFilterKey: 'buildingsCat',
        shape: 'roundedRect',
        r: 4.5,
        viewportBound: true,
      },
      commercial_buildings: {
        cats: COMMERCIAL_CATS,
        catFilterKey: 'commercialCat',
        shape: 'hexagon',
        r: 5.4,
        viewportBound: false,
      },
      malls: {
        cats: MALL_CATS,
        catFilterKey: 'mallsCat',
        shape: 'diamond',
        r: 5.8,
        viewportBound: false,
      },
      restaurants: {
        cats: RESTAURANT_CATS,
        catFilterKey: 'restaurantsCat',
        shape: 'roundedRect',
        r: 4.5,
        viewportBound: true,
      },
      religious: {
        cats: RELIGIOUS_CATS,
        catFilterKey: 'religiousCat',
        shape: 'triangle',
        r: 5.4,
        viewportBound: false,
      },
      welfare: {
        cats: WELFARE_CATS,
        catFilterKey: 'welfareCat',
        shape: 'house',
        r: 5.4,
        viewportBound: false,
      },
      gov_orgs: {
        cats: GOV_ORG_CATS,
        catFilterKey: 'govOrgsCat',
        shape: 'square',
        r: 5.8,
        viewportBound: false,
      },
      sports_facilities: {
        cats: SPORTS_FACILITY_CATS,
        catFilterKey: 'sportsFacCat',
        shape: 'emojiBadge',
        r: 9.5,
        viewportBound: true,
      },
    };

    const renderVisible = () => {
      group.clearLayers();
      const bounds = map.getBounds().pad(0.15);
      const zoom = map.getZoom();
      const cap = zoom >= 15 ? 3200 : zoom >= 14 ? 2200 : zoom >= 13 ? 1300 : 750;

      const sgNamesSet =
        overlays.sports_grounds && fitnessData?.sports_grounds?.length
          ? new Set(fitnessData.sports_grounds.map((s) => s.name_zh))
          : null;

      activeLayers.forEach((layerKey) => {
        const cfg = LAYER_CFG[layerKey];
        const rawList = cityPlacesData[layerKey] || [];
        const catFilter = cityPlaceFilters?.[cfg.catFilterKey] || 'all';
        const ocFilter = layerKey === 'buildings' ? (cityPlaceFilters?.buildingsOc || 'all') : 'all';

        const filtered = [];
        for (let i = 0; i < rawList.length; i++) {
          const it = rawList[i];
          if (!matchesMultiFilter(catFilter, it.cat)) continue;
          if (ocFilter !== 'all' && String(it.oc ?? 0) !== ocFilter) continue;
          // Prevent overlapping duplicate dots when dedicated Sports Grounds layer is ON
          if (layerKey === 'sports_facilities' && sgNamesSet && sgNamesSet.has(it.zh)) continue;
          if (cfg.viewportBound && !bounds.contains([it.lat, it.lng])) continue;
          filtered.push(it);
        }

        const stride = filtered.length > cap ? Math.ceil(filtered.length / cap) : 1;
        for (let i = 0; i < filtered.length; i += stride) {
          const it = filtered[i];
          const meta = cfg.cats[it.cat] || { zh: '', en: '', color: '#4f46e5', emoji: '📍' };
          const hasOc = it.oc === 1;
          const borderCol =
            layerKey === 'buildings' && hasOc
              ? '#16a34a'
              : layerKey === 'buildings' && it.oc === 2
              ? '#eab308'
              : '#ffffff';

          const m = createShapeMarker([it.lat, it.lng], {
            renderer,
            pane: 'poiPane',
            shape: cfg.shape,
            emoji: cfg.shape === 'emojiBadge' ? meta.emoji : undefined,
            radius: cfg.shape === 'emojiBadge' ? (zoom >= 15 ? 11 : zoom >= 13 ? 9.5 : 8.2) : (zoom >= 15 ? cfg.r + 1 : cfg.r),
            fillColor: meta.color,
            color: borderCol,
            weight: layerKey === 'buildings' && hasOc ? 1.8 : 1.3,
            fillOpacity: 0.9,
          });

          const ocBadgeHtml =
            layerKey === 'buildings' || layerKey === 'commercial_buildings'
              ? (() => {
                  const om = BUILDING_OC_META[it.oc ?? 0] || BUILDING_OC_META[0];
                  return `<div style="display:inline-block;margin:4px 0 2px;padding:1px 7px;border-radius:999px;background:${om.bg};color:${om.color};border:1px solid ${om.border};font-weight:700;font-size:10.5px">${isZh ? om.zh : om.en}${it.ocNo ? ` · ${it.ocNo}` : ''}</div><br/>`;
                })()
              : '';
          const licHtml =
            layerKey === 'restaurants' && it.lic
              ? `<div style="font-size:10.5px;color:#0f766e;font-weight:700;margin-top:2px">${it.lt === 'RR' ? (isZh ? '小食食肆牌照' : 'Light Refreshment') : (isZh ? '普通食肆牌照' : 'General Restaurant')} · #${it.lic}</div>`
              : '';
          const govHtml =
            layerKey === 'gov_orgs'
              ? `<div style="font-size:10.5px;color:#1e3a8a;margin-top:3px">⏰ ${isZh ? it.hoursZh : it.hoursEn}</div>` +
                (it.tel ? `<div style="font-size:10.5px;color:#0f766e;font-weight:700">📞 ${it.tel}</div>` : '')
              : '';
          const addrText = isZh ? (it.addrZh || it.addr || '') : (it.addrEn || it.addr || '');

          m.bindPopup(
            `<strong>${meta.emoji} ${isZh ? it.zh : it.en}</strong><br/>` +
              `<span style="color:${meta.color};font-weight:700;font-size:11px">${isZh ? meta.zh : meta.en}${it.st ? ` · ${it.st}${isZh ? '層' : 'F'}` : ''}</span><br/>` +
              ocBadgeHtml +
              licHtml +
              govHtml +
              (addrText ? `<div style="font-size:10.5px;color:#475569;margin-top:2px">${addrText}</div>` : '')
          );
          m.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectPoiRef.current?.({
              ...it,
              name_zh: it.zh,
              name_en: it.en,
              address_zh: it.addrZh || it.addr,
              address_en: it.addrEn || it.addr,
              overlayKey: layerKey,
            });
          });
          m.addTo(group);
        }
      });
    };

    renderVisible();

    let moveTid = null;
    const onMoveEnd = () => {
      if (moveTid) clearTimeout(moveTid);
      moveTid = setTimeout(renderVisible, 140);
    };
    if (overlays.buildings || overlays.restaurants) {
      map.on('moveend', onMoveEnd);
    }

    return () => {
      if (moveTid) clearTimeout(moveTid);
      map.off('moveend', onMoveEnd);
      if (cityPlacesLayerRef.current) {
        map.removeLayer(cityPlacesLayerRef.current);
        cityPlacesLayerRef.current = null;
      }
    };
  }, [
    overlays.buildings,
    overlays.commercial_buildings,
    overlays.malls,
    overlays.restaurants,
    overlays.religious,
    overlays.welfare,
    overlays.gov_orgs,
    overlays.sports_facilities,
    overlays.sports_grounds,
    fitnessData,
    cityPlacesData,
    cityPlaceFilters,
    isZh,
  ]);

  // Highlight Pin for Live HK Gov ALS Address Search Results
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (searchPinLayerRef.current) {
      map.removeLayer(searchPinLayerRef.current);
      searchPinLayerRef.current = null;
    }
    if (!selectedPoi || selectedPoi.overlayKey !== 'als_place') return;
    if (!Number.isFinite(selectedPoi.lat) || !Number.isFinite(selectedPoi.lng)) return;

    const group = L.layerGroup();
    const icon = makeThemedBadgeIcon({
      cls: 'hk-pin-drop',
      bg: '#0b5cab',
      borderColor: '#facc15',
      text: '📍',
      innerSpan: true,
      size: [26, 26],
    });
    const m = L.marker([selectedPoi.lat, selectedPoi.lng], {
      icon,
      pane: 'mtrStationPane',
      zIndexOffset: 750,
    });
    m.bindPopup(
      `<strong>📍 ${isZh ? selectedPoi.zh : selectedPoi.en}</strong><br/>` +
        `<span style="font-size:11px;color:#475569">${isZh ? (selectedPoi.addrZh || selectedPoi.addr || '') : (selectedPoi.addrEn || selectedPoi.addr || '')}</span>`
    );
    m.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
    });
    m.addTo(group);
    group.addTo(map);
    searchPinLayerRef.current = group;
  }, [selectedPoi, isZh]);

  // Major Events Layer (Grouped by Venue Coordinate, Clickable Canvas Markers on poiPane)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (eventsLayerRef.current) {
      map.removeLayer(eventsLayerRef.current);
      eventsLayerRef.current = null;
    }
    const list = eventsData?.events || [];
    if (!overlays.events || list.length === 0) return;

    const renderer = canvasRendererRef.current;
    const group = L.layerGroup().addTo(map);
    eventsLayerRef.current = group;

    const filtered = list.filter((ev) => matchesMultiFilter(eventCatFilter, ev.cat));

    // Group events by venue coordinate so overlapping venue events produce one rich clickable marker
    const byVenue = new Map();
    filtered.forEach((ev) => {
      if (!Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) return;
      const gk = `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`;
      if (!byVenue.has(gk)) byVenue.set(gk, []);
      byVenue.get(gk).push(ev);
    });

    byVenue.forEach((evs) => {
      const primary = evs[0];
      const cMeta = EVENT_CATS[primary.cat] || EVENT_CATS.culture;
      const tSt = getEventTimingStatus(primary);
      const crowd = CROWD_LEVEL_META[primary.crowdLevel] || CROWD_LEVEL_META.medium;
      const isUrgent = tSt.key === 'today' || tSt.key === 'live' || tSt.key === 'soon';

      const m = createShapeMarker([primary.lat, primary.lng], {
        renderer,
        pane: 'poiPane',
        shape: 'diamond',
        radius: isUrgent ? 8.5 : 7,
        fillColor: cMeta.color,
        color: isUrgent ? '#facc15' : '#ffffff',
        weight: isUrgent ? 2.4 : 1.6,
        fillOpacity: 0.94,
      });

      const moreHtml = evs.length > 1
        ? `<div style="margin-top:4px;font-size:10.5px;font-weight:700;color:#be185d">🎪 ${isZh ? `此場地共有 ${evs.length} 項近期及未來活動（點擊查看全部）` : `${evs.length} upcoming events here (click to view all)`}</div>`
        : '';

      m.bindPopup(
        `<strong>${cMeta.icon} ${isZh ? primary.titleZh : primary.titleEn}</strong><br/>` +
          `<span style="display:inline-block;margin:2px 0;padding:1px 6px;border-radius:999px;background:${tSt.bg};color:${tSt.color};font-weight:800;font-size:10px">${isZh ? tSt.zh : tSt.en}</span> ` +
          `<span style="display:inline-block;margin:2px 0;padding:1px 6px;border-radius:999px;background:${crowd.bg};color:${crowd.color};font-weight:700;font-size:10px">${crowd.icon} ${isZh ? crowd.zh : crowd.en}</span><br/>` +
          `<div style="font-size:11px;color:#0f172a;margin-top:2px">📅 ${formatEventDateRange(primary, isZh ? 'zh' : 'en')} · ⏰ ${isZh ? primary.timeZh : primary.timeEn}</div>` +
          `<div style="font-size:10.5px;color:#475569">📍 ${isZh ? primary.venueZh : primary.venueEn}</div>` +
          moreHtml
      );

      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...primary,
          name_zh: primary.titleZh,
          name_en: primary.titleEn,
          address_zh: primary.venueZh,
          address_en: primary.venueEn,
          overlayKey: 'events',
        });
      });
      m.addTo(group);
    });

    return () => {
      if (eventsLayerRef.current) {
        map.removeLayer(eventsLayerRef.current);
        eventsLayerRef.current = null;
      }
    };
  }, [overlays.events, eventsData, eventCatFilter, isZh]);

  // All 27 HK Tunnels & Road Bridges Layer (Live Flow Color + Current HKT Toll + Journey Time + Clickable Canvas Markers)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tunnelsBridgesLayerRef.current) {
      map.removeLayer(tunnelsBridgesLayerRef.current);
      tunnelsBridgesLayerRef.current = null;
    }
    if (!overlays.tunnels_bridges) return;

    const renderer = canvasRendererRef.current;
    const group = L.layerGroup().addTo(map);
    tunnelsBridgesLayerRef.current = group;
    const now = new Date();

    HK_TUNNELS_BRIDGES.forEach((it) => {
      const toll = computeLiveToll(it, now);
      const live = evaluateTunnelBridgeLive(it, trafficData);
      const cMeta = TUNNEL_BRIDGE_CATS[it.cat] || TUNNEL_BRIDGE_CATS.free_tunnel;
      const isInc = live.flowKey === 'incident';
      const isCong = live.flowKey === 'congested';
      const isMod = live.flowKey === 'moderate';

      const jtHtml = live.bestJt
        ? `<div style="font-size:10.5px;color:#0f172a;font-weight:700;margin-top:2px">⏱ ${isZh ? live.bestJt.labelZh : live.bestJt.labelEn}: ${live.bestJt.mins}${isZh ? ' 分鐘' : ' min'}</div>`
        : '';
      const incHtml = live.incidents.length > 0
        ? `<div style="font-size:10.5px;color:#b91c1c;font-weight:700;margin-top:2px">🚨 ${isZh ? live.incidents[0].msgZh : live.incidents[0].msgEn || live.incidents[0].msgZh}</div>`
        : '';
      const popupHtml =
        `<strong>${cMeta.icon} ${isZh ? it.zh : it.en}</strong><br/>` +
        `<span style="display:inline-block;margin:2px 0;padding:1px 6px;border-radius:999px;background:${live.flowBg};color:${live.flowColor};font-weight:800;font-size:10px">${live.flowIcon || ''} ${isZh ? live.flowZh : live.flowEn}</span> ` +
        `<span style="display:inline-block;margin:2px 0;padding:1px 6px;border-radius:999px;background:${toll.badgeBg};color:${toll.badgeColor};font-weight:800;font-size:10px">${isZh ? toll.labelZh : toll.labelEn}${toll.periodZh && toll.car > 0 ? ` (${isZh ? toll.periodZh : toll.periodEn})` : ''}</span><br/>` +
        `<div style="font-size:10.5px;color:#475569;margin-top:2px">🛣️ ${isZh ? it.connectsZh : it.connectsEn} · ${it.routeNum}</div>` +
        jtHtml +
        incHtml;

      const selectThisItem = () => {
        onSelectPoiRef.current?.({
          ...it,
          name_zh: it.zh,
          name_en: it.en,
          address_zh: `${it.connectsZh} (${it.routeNum})`,
          address_en: `${it.connectsEn} (${it.routeNum})`,
          overlayKey: 'tunnels_bridges',
        });
      };

      // Google Maps Traffic style: color the actual LandsD road polylines for highway sub-segments (no circular halos!)
      const segLines = it.cat === 'highway_seg' ? highwaySegPolys?.[it.id] : null;
      if (Array.isArray(segLines) && segLines.length > 0) {
        const roadColor = isInc ? '#dc2626' : isCong ? '#ea580c' : isMod ? '#f59e0b' : '#16a34a';
        const roadWeight = isInc ? 6.5 : isCong ? 6 : isMod ? 5.2 : 3.8;
        const roadOpacity = isInc || isCong ? 0.95 : isMod ? 0.9 : 0.72;
        if (isInc || isCong || isMod) {
          L.polyline(segLines, {
            color: '#ffffff',
            weight: roadWeight + 2.8,
            opacity: 0.92,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
            pane: 'mtrTrackPane',
          }).addTo(group);
        }
        const roadLayer = L.polyline(segLines, {
          color: roadColor,
          weight: roadWeight,
          opacity: roadOpacity,
          lineCap: 'round',
          lineJoin: 'round',
          pane: 'mtrTrackPane',
        });
        roadLayer.bindPopup(popupHtml);
        roadLayer.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          selectThisItem();
        });
        roadLayer.addTo(group);
      }

      // Modern minimalist vector SVG pin for tunnels/bridges (and fallback if highway polylines haven't loaded yet)
      let anchorMarker = null;
      if (it.cat !== 'highway_seg' || !segLines?.length) {
        const pinType = it.cat === 'bridge' ? 'bridge' : it.cat === 'highway_seg' ? 'highway' : 'tunnel';
        const pinSize = it.cat === 'cross_harbour' ? 24 : it.cat === 'highway_seg' ? 18 : 22;
        anchorMarker = L.marker([it.lat, it.lng], {
          icon: L.divIcon({
            className: '',
            html: buildVectorPinHtml({
              type: pinType,
              bg: live.flowColor,
              size: pinSize,
              pulse: isInc,
            }),
            iconSize: [pinSize, pinSize],
            iconAnchor: [pinSize / 2, pinSize / 2],
          }),
          pane: 'poiBadgePane',
          zIndexOffset: isInc ? 360 : isCong ? 290 : 180,
        });
        anchorMarker.bindPopup(popupHtml);
        anchorMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          selectThisItem();
        });
        anchorMarker.addTo(group);
      }

      // Crisp floating vector pill badge ONLY for abnormal segments (Accident / Congested / Slow / Roadworks) — NO circle range rings!
      if (isInc || isCong || isMod) {
        const shortName = (isZh ? it.zh : it.en).replace(/（.*?）|\(.*?\)/g, '').trim();
        const glyphType = isInc ? 'accident' : isCong ? 'congestion' : 'roadworks';
        const badgeIcon = L.divIcon({
          className: '',
          html:
            `<div style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;` +
            `padding:2px 7px 2px 5px;border-radius:999px;font-size:10px;font-weight:800;` +
            `background:${live.flowBg};color:${live.flowColor};border:1.5px solid ${live.flowColor};` +
            `box-shadow:0 2px 8px rgba(15,23,42,0.22);transform:translate(-50%,-145%);pointer-events:auto;cursor:pointer">` +
            renderSvgGlyph(glyphType, 11) +
            `<span>${shortName} · ${isZh ? live.flowZh : live.flowEn}</span>` +
            `</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const badgeMarker = L.marker([it.lat, it.lng], {
          icon: badgeIcon,
          pane: 'poiBadgePane',
          zIndexOffset: isInc ? 400 : isCong ? 330 : 250,
        });
        badgeMarker.bindPopup(popupHtml);
        badgeMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          selectThisItem();
        });
        badgeMarker.addTo(group);
      }
    });

    return () => {
      if (tunnelsBridgesLayerRef.current) {
        map.removeLayer(tunnelsBridgesLayerRef.current);
        tunnelsBridgesLayerRef.current = null;
      }
    };
  }, [overlays.tunnels_bridges, trafficData, highwaySegPolys, isZh]);

  // Upgraded EPD GREEN@COMMUNITY (1,152 Stations/Stores/585 Street Booths/Smart Bins),
  // Pure Community Recycling Points (169), and Separate FEHD Refuse Collection Points (587)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (greenRecyclingLayerRef.current) {
      map.removeLayer(greenRecyclingLayerRef.current);
      greenRecyclingLayerRef.current = null;
    }
    if (!greenRecyclingData) return;
    if (!overlays.green_stations && !overlays.recycling && !overlays.refuse_stations) return;

    const renderer = canvasRendererRef.current;
    const group = L.layerGroup().addTo(map);
    greenRecyclingLayerRef.current = group;
    const now = new Date();

    // 1. GREEN@COMMUNITY (4 sub-types: station, store, spot, smart_bin)
    if (overlays.green_stations) {
      const shapeByCat = { station: 'hexagon', store: 'house', spot: 'triangle', smart_bin: 'roundedRect' };
      const rByCat = { station: 8, store: 6.8, spot: 6.2, smart_bin: 5.2 };
      (greenRecyclingData.green_items || []).forEach((it) => {
        if (!matchesMultiFilter(greenCatFilter, it.cat)) return;
        const st = getGreenNextRecyclingStatus(it, now);
        if (greenTodayOnly && !st?.isToday) return;

        const gm = GREEN_CATS[it.cat] || GREEN_CATS.store;
        const m = createShapeMarker([it.lat, it.lng], {
          renderer,
          pane: 'poiPane',
          shape: shapeByCat[it.cat] || 'circle',
          radius: st?.isOpenNow ? (rByCat[it.cat] || 6) + 1 : (rByCat[it.cat] || 6),
          fillColor: gm.color,
          color: st?.isOpenNow ? '#facc15' : st?.isToday ? '#fb923c' : '#ffffff',
          weight: st?.isToday ? 2 : 1.3,
          fillOpacity: 0.92,
        });

        const stHtml = st
          ? `<div style="display:inline-block;margin:2px 0;padding:1px 6px;border-radius:999px;background:${st.bg};color:${st.color};font-weight:800;font-size:10px">${isZh ? st.badgeZh : st.badgeEn}</div>` +
            `<div style="font-size:10.5px;color:${st.color};font-weight:700">${isZh ? st.nextZh : st.nextEn}</div>`
          : '';
        const opHtml = it.cat === 'spot' || it.cat === 'smart_bin'
          ? `<div style="font-size:10.5px;color:#15803d;font-weight:700;margin-top:2px">🌿 ${isZh ? '營運：' : 'Operated by: '}${isZh ? it.opZh : it.opEn}</div>`
          : '';

        m.bindPopup(
          `<strong>${gm.emoji} ${isZh ? it.zh : it.en}</strong><br/>` +
            `<span style="color:${gm.color};font-weight:700;font-size:10.5px">${isZh ? `綠在區區 · ${gm.zh}` : `GREEN@COMMUNITY · ${gm.en}`}</span><br/>` +
            stHtml +
            opHtml +
            `<div style="font-size:10.5px;color:#334155;margin-top:2px">⏰ ${isZh ? it.hoursZh : it.hoursEn}</div>` +
            (it.itemsZh?.length ? `<div style="font-size:10px;color:#475569;margin-top:2px">♻️ ${it.itemsZh.slice(0, 6).join(' · ')}</div>` : '')
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({
            ...it,
            name_zh: it.zh,
            name_en: it.en,
            address_zh: it.addrZh,
            address_en: it.addrEn,
            overlayKey: 'green_stations',
          });
        });
        m.addTo(group);
      });
    }

    // 2. Pure Community Recycling Points (NGO / Street Corner Shops — NOT Refuse Stations)
    if (overlays.recycling) {
      (greenRecyclingData.community_recycling || []).forEach((it) => {
        const isNgo = it.cat === 'ngo';
        const m = createShapeMarker([it.lat, it.lng], {
          renderer,
          pane: 'poiPane',
          shape: 'diamond',
          radius: 5.5,
          fillColor: isNgo ? '#65a30d' : '#16a34a',
          color: '#ffffff',
          weight: 1.3,
          fillOpacity: 0.9,
        });
        m.bindPopup(
          `<strong>♻️ ${isZh ? it.zh : it.en}</strong><br/>` +
            `<span style="color:#15803d;font-weight:700;font-size:10.5px">${isNgo ? (isZh ? '社區 NGO 回收點（非垃圾站）' : 'NGO Recycling Point') : (isZh ? '街角回收店（非垃圾站）' : 'Street Recycling Shop')}</span><br/>` +
            `<div style="font-size:10.5px;color:#334155;margin-top:2px">⏰ ${isZh ? it.hoursZh : it.hoursEn}</div>` +
            (it.itemsZh?.length ? `<div style="font-size:10px;color:#475569;margin-top:2px">♻️ ${it.itemsZh.join(' · ')}</div>` : '')
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({
            ...it,
            name_zh: it.zh,
            name_en: it.en,
            address_zh: it.addrZh,
            address_en: it.addrEn,
            overlayKey: 'recycling',
          });
        });
        m.addTo(group);
      });
    }

    // 3. Separate FEHD Refuse Collection Points (食環署垃圾收集站)
    if (overlays.refuse_stations) {
      (greenRecyclingData.refuse_stations || []).forEach((it) => {
        const m = createShapeMarker([it.lat, it.lng], {
          renderer,
          pane: 'poiPane',
          shape: 'square',
          radius: 5.2,
          fillColor: '#475569',
          color: '#ffffff',
          weight: 1.3,
          fillOpacity: 0.88,
        });
        m.bindPopup(
          `<strong>🗑️ ${isZh ? it.zh : it.en}</strong><br/>` +
            `<span style="color:#475569;font-weight:700;font-size:10.5px">${isZh ? '食環署垃圾收集站（垃圾站）' : 'FEHD Refuse Collection Point (RCP)'}</span><br/>` +
            (it.hasRecycleBins ? `<div style="font-size:10.5px;color:#15803d;font-weight:700;margin-top:2px">♻️ ${isZh ? '站旁附設公眾回收桶' : 'Public recycling bins beside RCP'}</div>` : '') +
            `<div style="font-size:10px;color:#475569;margin-top:2px">${isZh ? it.addrZh : it.addrEn}</div>`
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectPoiRef.current?.({
            ...it,
            name_zh: it.zh,
            name_en: it.en,
            address_zh: it.addrZh,
            address_en: it.addrEn,
            overlayKey: 'refuse_stations',
          });
        });
        m.addTo(group);
      });
    }

    return () => {
      if (greenRecyclingLayerRef.current) {
        map.removeLayer(greenRecyclingLayerRef.current);
        greenRecyclingLayerRef.current = null;
      }
    };
  }, [
    overlays.green_stations,
    overlays.recycling,
    overlays.refuse_stations,
    greenRecyclingData,
    greenCatFilter,
    greenTodayOnly,
    isZh,
  ]);

  // Official HA Specialist Out-patient Clinics (49 clinics across 7 clusters)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (sopcLayerRef.current) {
      map.removeLayer(sopcLayerRef.current);
      sopcLayerRef.current = null;
    }
    if (!overlays.sopc_clinics || !sopcData?.clinics?.length) return;

    const group = L.layerGroup().addTo(map);
    sopcLayerRef.current = group;
    const clusterById = {};
    (sopcData.clusters || []).forEach((c) => {
      clusterById[c.id] = c;
    });

    const hospCoords = overlays.hospitals
      ? (liveData?.hospitals || []).map((h) => [h.lat, h.lng])
      : [];

    sopcData.clinics.forEach((cln) => {
      if (!Number.isFinite(cln.lat) || !Number.isFinite(cln.lng)) return;
      const cl = clusterById[cln.clusterId];
      // Offset marker slightly if overlapping a public hospital A&E pin so both remain clickable
      const overlapsHosp = hospCoords.some(
        ([hLat, hLng]) => Math.abs(hLat - cln.lat) < 0.0004 && Math.abs(hLng - cln.lng) < 0.0004
      );
      const drawLng = overlapsHosp ? cln.lng + 0.00028 : cln.lng;
      const m = L.circleMarker([cln.lat, drawLng], {
        pane: 'poiPane',
        radius: 6.5,
        color: '#ffffff',
        weight: 2,
        fillColor: '#0f766e',
        fillOpacity: 0.94,
      });
      m.bindPopup(
        `<strong>🩺 ${isZh ? cln.zh : cln.en}</strong><br/>` +
          `<span style="color:#0f766e;font-weight:700;font-size:10.5px">${cl ? (isZh ? cl.zh : cl.en) : ''}</span><br/>` +
          `<div style="font-size:10.5px;color:#475569;margin-top:2px">${isZh ? cln.addrZh : cln.addrEn}</div>` +
          `<div style="font-size:10px;color:#0369a1;font-weight:700;margin-top:3px">${isZh ? '點擊查看 8 大專科輪候時間 →' : 'Click for 8-specialty wait times →'}</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...cln,
          name_zh: cln.zh,
          name_en: cln.en,
          address_zh: cln.addrZh,
          address_en: cln.addrEn,
          overlayKey: 'sopc_clinics',
        });
      });
      m.addTo(group);
    });

    return () => {
      if (sopcLayerRef.current) {
        map.removeLayer(sopcLayerRef.current);
        sopcLayerRef.current = null;
      }
    };
  }, [overlays.sopc_clinics, overlays.hospitals, liveData, sopcData, isZh]);

  // Protected Areas with Real Polygon Boundary Frames (25 Country Parks, 8 Geopark, 9 Marine Parks, 12 Conservation, 174 Declared Monuments)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (protectedAreasLayerRef.current) {
      map.removeLayer(protectedAreasLayerRef.current);
      protectedAreasLayerRef.current = null;
    }
    if (!overlays.protected_areas || !protectedAreasGeo?.features?.length) return;

    const filteredFeatures = protectedAreasGeo.features.filter((f) =>
      matchesMultiFilter(protectedCatFilter, f.properties?.cat)
    );

    const geoLayer = L.geoJSON(
      { type: 'FeatureCollection', features: filteredFeatures },
      {
        pane: 'protectedPane',
        style: (feature) => {
          const meta = PROTECTED_AREA_CATS[feature.properties?.cat] || PROTECTED_AREA_CATS.country_park;
          return {
            color: meta.color,
            weight: meta.weight,
            opacity: 0.92,
            fillColor: meta.color,
            fillOpacity: meta.fillOpacity,
            dashArray: meta.dashArray || undefined,
          };
        },
        onEachFeature: (feature, layer) => {
          const p = feature.properties || {};
          const meta = PROTECTED_AREA_CATS[p.cat] || PROTECTED_AREA_CATS.country_park;
          const title = isZh ? p.zh : p.en || p.zh;
          const typeLabel = isZh ? meta.shortZh : meta.shortEn;
          const extra = p.areaHa
            ? `${Number(p.areaHa).toLocaleString()} ${isZh ? '公頃' : 'ha'}`
            : p.year
              ? `${p.year}`
              : '';
          layer.bindTooltip(
            `<strong>${meta.emoji} ${title}</strong><br/><span style="color:${meta.color};font-weight:700;font-size:10.5px">${typeLabel}${extra ? ` · ${extra}` : ''}</span>`,
            { sticky: true, direction: 'top', opacity: 0.96 }
          );
          layer.on({
            mouseover: (e) => {
              e.target.setStyle({
                weight: (meta.weight || 2.2) + 1.4,
                fillOpacity: Math.min(0.42, (meta.fillOpacity || 0.16) + 0.14),
              });
            },
            mouseout: (e) => {
              geoLayer.resetStyle(e.target);
            },
            click: (e) => {
              L.DomEvent.stopPropagation(e);
              const center = layer.getBounds ? layer.getBounds().getCenter() : null;
              onSelectPoiRef.current?.({
                ...p,
                lat: p.lat ?? center?.lat,
                lng: p.lng ?? center?.lng,
                name_zh: p.zh,
                name_en: p.en || p.zh,
                address_zh: p.addrZh || (isZh ? meta.shortZh : meta.shortEn),
                address_en: p.addrEn || meta.shortEn,
                overlayKey: 'protected_areas',
              });
            },
          });
        },
      }
    ).addTo(map);

    protectedAreasLayerRef.current = geoLayer;

    return () => {
      if (protectedAreasLayerRef.current) {
        map.removeLayer(protectedAreasLayerRef.current);
        protectedAreasLayerRef.current = null;
      }
    };
  }, [overlays.protected_areas, protectedAreasGeo, protectedCatFilter, isZh]);

  // All HK Mountains & Peaks (75 Survey & Mapping Peaks)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (peaksLayerRef.current) {
      map.removeLayer(peaksLayerRef.current);
      peaksLayerRef.current = null;
    }
    if (!overlays.hk_peaks || !peaksAttractionsData?.peaks?.length) return;

    const group = L.layerGroup().addTo(map);
    peaksLayerRef.current = group;

    peaksAttractionsData.peaks.forEach((pk) => {
      if (!Number.isFinite(pk.lat) || !Number.isFinite(pk.lng)) return;
      const elevMeta = getPeakElevationMeta(pk.ele);
      const radius = pk.ele >= 700 ? 7.5 : pk.ele >= 450 ? 6.2 : 5.4;
      const m = L.circleMarker([pk.lat, pk.lng], {
        pane: 'poiPane',
        radius,
        color: '#ffffff',
        weight: 2,
        fillColor: elevMeta.color,
        fillOpacity: 0.94,
      });
      m.bindPopup(
        `<strong>⛰️ ${isZh ? pk.zh : pk.en}</strong><br/>` +
          `<span style="color:${elevMeta.color};font-weight:800;font-size:11px">${pk.ele} m · ${pk.diffZh || ''}</span><br/>` +
          `<div style="font-size:10.5px;color:#475569;margin-top:2px">${pk.parkZh || pk.districtZh || ''}</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...pk,
          name_zh: pk.zh,
          name_en: pk.en || pk.zh,
          address_zh: pk.parkZh || pk.districtZh || '',
          address_en: pk.en || '',
          overlayKey: 'hk_peaks',
        });
      });
      m.addTo(group);
    });

    return () => {
      if (peaksLayerRef.current) {
        map.removeLayer(peaksLayerRef.current);
        peaksLayerRef.current = null;
      }
    };
  }, [overlays.hk_peaks, peaksAttractionsData, isZh]);

  // All HK Featured Attractions (306 Iconic Landmarks, Theme Parks, Museums, Viewpoints, Geopark & Heritage)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (attractionsLayerRef.current) {
      map.removeLayer(attractionsLayerRef.current);
      attractionsLayerRef.current = null;
    }
    if (!overlays.hk_attractions || !peaksAttractionsData?.attractions?.length) return;

    const group = L.layerGroup().addTo(map);
    attractionsLayerRef.current = group;

    peaksAttractionsData.attractions.forEach((at) => {
      if (!Number.isFinite(at.lat) || !Number.isFinite(at.lng)) return;
      if (!matchesMultiFilter(attractionCatFilter, at.cat)) return;
      const cm = ATTRACTION_CATS[at.cat] || ATTRACTION_CATS.landmark;
      const m = L.circleMarker([at.lat, at.lng], {
        pane: 'poiPane',
        radius: at.cat === 'theme' || at.cat === 'landmark' ? 7 : 5.6,
        color: '#ffffff',
        weight: 1.8,
        fillColor: cm.color,
        fillOpacity: 0.92,
      });
      m.bindPopup(
        `<strong>${cm.emoji} ${isZh ? at.zh : at.en || at.zh}</strong><br/>` +
          `<span style="color:${cm.color};font-weight:700;font-size:10.5px">${isZh ? cm.zh : cm.en}</span><br/>` +
          `<div style="font-size:10.5px;color:#475569;margin-top:2px">${at.addrZh || ''}</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...at,
          name_zh: at.zh,
          name_en: at.en || at.zh,
          address_zh: at.addrZh || '',
          address_en: at.en || '',
          overlayKey: 'hk_attractions',
        });
      });
      m.addTo(group);
    });

    return () => {
      if (attractionsLayerRef.current) {
        map.removeLayer(attractionsLayerRef.current);
        attractionsLayerRef.current = null;
      }
    };
  }, [overlays.hk_attractions, peaksAttractionsData, attractionCatFilter, isZh]);

  // All HK BBQ Sites & Live Open/Closed Status (198 Official AFCD & LCSD BBQ Sites)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (bbqSitesLayerRef.current) {
      map.removeLayer(bbqSitesLayerRef.current);
      bbqSitesLayerRef.current = null;
    }
    if (!overlays.bbq_sites || !bbqSitesData?.items?.length) return;

    const group = L.layerGroup().addTo(map);
    bbqSitesLayerRef.current = group;

    const selected = Array.isArray(bbqCatFilter)
      ? bbqCatFilter
      : bbqCatFilter && bbqCatFilter !== 'all'
        ? [bbqCatFilter]
        : [];
    const statusSel = selected.filter((k) => k === 'open' || k === 'closed');
    const opSel = selected.filter((k) => k === 'afcd' || k === 'lcsd');

    bbqSitesData.items.forEach((site) => {
      if (!Number.isFinite(site.lat) || !Number.isFinite(site.lng)) return;
      if (statusSel.length > 0 && !statusSel.includes(site.status)) return;
      if (opSel.length > 0 && !opSel.includes(site.cat)) return;

      const isClosed = site.status === 'closed';
      const fillColor = isClosed ? '#dc2626' : site.cat === 'lcsd' ? '#0284c7' : '#16a34a';
      const m = L.circleMarker([site.lat, site.lng], {
        pane: 'poiPane',
        radius: isClosed ? 6.8 : 5.8,
        color: '#ffffff',
        weight: 1.8,
        fillColor,
        fillOpacity: 0.94,
      });
      const stBadge = isClosed
        ? `<span style="color:#dc2626;font-weight:800">🔴 ${isZh ? site.statusZh || '暫時封閉' : site.statusEn || 'Closed'}</span>`
        : `<span style="color:#16a34a;font-weight:800">🟢 ${isZh ? site.statusZh || '正常開放' : site.statusEn || 'Open'}</span>`;
      m.bindPopup(
        `<strong>🔥 ${isZh ? site.zh : site.en}</strong><br/>` +
          `${stBadge} · <span style="font-size:10.5px;color:#475569">${site.cat === 'afcd' ? (isZh ? '漁護署郊野公園' : 'AFCD Country Park') : (isZh ? '康文署泳灘/公園' : 'LCSD Beach/Park')}</span><br/>` +
          `<div style="font-size:10.5px;color:#475569;margin-top:2px">${isZh ? site.addrZh : site.addrEn}</div>`
      );
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPoiRef.current?.({
          ...site,
          name_zh: site.zh,
          name_en: site.en,
          address_zh: site.addrZh,
          address_en: site.addrEn,
          overlayKey: 'bbq_sites',
        });
      });
      m.addTo(group);
    });

    return () => {
      if (bbqSitesLayerRef.current) {
        map.removeLayer(bbqSitesLayerRef.current);
        bbqSitesLayerRef.current = null;
      }
    };
  }, [overlays.bbq_sites, bbqSitesData, bbqCatFilter, isZh]);

  const handleResetView = () => {
    mapRef.current?.flyTo(HK_DEFAULT_CENTER, HK_DEFAULT_ZOOM, { duration: 0.65 });
  };

  return (
    <div className="map-stage">
      <div ref={mapElRef} className="leaflet-container" />

      {/* Streamlined Top-Left Map Quick Toolbar (Other Tools Moved to Restructured TopBar Dropdowns) */}
      <div className="map-toolbar-top">
        <button
          id="btn-my-location"
          className={`btn btn-sm hud-card ${showNearbyDrawer ? 'btn-active' : ''}`}
          onClick={() => onLocateMe(false)}
          disabled={locLoading}
        >
          <LocateFixed size={14} color={gpsTracking && !userLocation?.simulated ? '#16a34a' : '#2563eb'} className={locLoading ? 'spin' : ''} />
          <span>{isZh ? (gpsTracking && !userLocation?.simulated ? '即時位置 ●' : '我的位置') : (gpsTracking && !userLocation?.simulated ? 'Live GPS ●' : 'My Location')}</span>
        </button>

        <button
          id="btn-route-search"
          className={`btn btn-sm hud-card desktop-only-tool ${showRouteSearchDrawer ? 'btn-active' : ''}`}
          onClick={onOpenRouteSearch}
        >
          <Search size={14} color="#0b5cab" />
          <span>{isZh ? '搜尋路線' : 'Routes'}</span>
        </button>

        <button
          id="btn-journey-planner"
          className={`btn btn-sm hud-card ${showJourneyDrawer ? 'btn-active' : ''}`}
          onClick={onOpenJourneyPlanner}
        >
          <Compass size={14} color="#059669" />
          <span>{isZh ? '車程車資' : 'Journey'}</span>
        </button>

        <button
          id="btn-live-vehicles"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.live_vehicles ? 'btn-active' : ''}`}
          onClick={() => setOverlays((p) => ({ ...p, live_vehicles: !p.live_vehicles }))}
          title={isZh ? '推算實時車輛位置（僅顯示地圖上已開啟的交通圖層）' : 'Live estimated vehicles (follows active transit overlays)'}
        >
          <Radio size={14} color="#4f46e5" />
          <span>
            {isZh ? '實時車輛' : 'Live Vehicles'}
            {overlays.live_vehicles && (() => {
              const icons = [
                overlays.mtr && '🚇',
                overlays.light_rail && '🚊',
                overlays.bus_stops && '🚌',
                overlays.gmb_stops && '🚐',
                overlays.tram && '🚋',
                overlays.ferry && '⛴️',
              ].filter(Boolean);
              return icons.length ? ` ${icons.join('')}` : '';
            })()}
          </span>
        </button>

        <button
          id="btn-quick-trunks"
          className={`btn btn-sm hud-card desktop-only-tool ${overlays.trunk_routes ? 'btn-active' : ''}`}
          onClick={() => setOverlays((p) => ({ ...p, trunk_routes: !p.trunk_routes }))}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#facc15', color: '#0f172a', border: '1.5px solid #0f172a', borderRadius: 4, fontSize: 9.5, fontWeight: 900, padding: '0 4px', lineHeight: 1.2 }}>1-10</span>
          <span>{isZh ? '公路幹線' : 'Routes'}</span>
        </button>

        <button
          id="btn-quick-future-infra"
          className={`btn btn-sm hud-card desktop-only-tool ${
            overlays.rail_construction || overlays.rail_planned || overlays.road_construction || overlays.road_planned
              ? 'btn-active'
              : ''
          }`}
          onClick={() =>
            setOverlays((p) => {
              const any = p.rail_construction || p.rail_planned || p.road_construction || p.road_planned;
              return {
                ...p,
                rail_construction: !any,
                rail_planned: !any,
                road_construction: !any,
                road_planned: !any,
              };
            })
          }
          title={isZh ? '顯示/隱藏 4 類規劃及興建中鐵路與道路（淺灰色虛線）' : 'Toggle 4 categories of planned & under-construction railways & roads'}
        >
          <span style={{ width: 14, height: 0, borderTop: '2.5px dashed #94a3b8', display: 'inline-block' }} />
          <span>{isZh ? '規劃路網' : 'Future Net'}</span>
        </button>

        <button
          id="btn-reset-map"
          className="btn btn-sm hud-card"
          onClick={handleResetView}
        >
          <Compass size={14} />
          <span>{isZh ? '全港視圖' : 'Reset HK'}</span>
        </button>

        {overlays.live_vehicles &&
          !overlays.mtr &&
          !overlays.light_rail &&
          !overlays.ferry &&
          !overlays.tram &&
          !overlays.bus_stops &&
          !overlays.gmb_stops && (
            <div className="hud-card" style={{ padding: '4px 10px', fontSize: 11.5, color: '#4338ca', fontWeight: 700, background: '#eef2ff', borderColor: '#c7d2fe' }}>
              📡 {isZh ? '請在左側開啟至少一個交通圖層（港鐵/輕鐵/巴士/小巴/電車/渡輪）以顯示實時車輛' : 'Turn on a transit layer (MTR/LRT/Bus/GMB/Tram/Ferry) to show live vehicles'}
            </div>
          )}

        {tileFallbackActive && (
          <div className="hud-card" style={{ padding: '4px 10px', fontSize: 11.5, color: 'var(--warn-amber)' }}>
            {isZh ? '已自動切換 OSM 備用圖磚' : 'Auto OSM fallback'}
          </div>
        )}
      </div>

      {/* Floating On-Map Highway Trunk Route Selector Bar (MTR line selector lives on-demand inside LeftControlPanel) */}
      {overlays.trunk_routes && (
        <div className="map-selector-stack">
          <div className="trunk-selector-bar hud-card">
              <span style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                🛣️ {isZh ? '幹線：' : 'Routes:'}
              </span>
              <button
                type="button"
                className={`trunk-shield-btn ${(selectedTrunkNums?.length || 10) === 10 ? 'all-active' : ''}`}
                onClick={() => onSelectAllTrunks?.()}
              >
                {isZh ? '全部' : 'All'}
              </button>
              {[
                { num: 1, col: '#e11d48' },
                { num: 2, col: '#2563eb' },
                { num: 3, col: '#16a34a' },
                { num: 4, col: '#ea580c' },
                { num: 5, col: '#7c3aed' },
                { num: 6, col: '#0891b2' },
                { num: 7, col: '#ca8a04' },
                { num: 8, col: '#db2777' },
                { num: 9, col: '#4f46e5' },
                { num: 10, col: '#0d9488' },
              ].map(({ num, col }) => {
                const isSel = (selectedTrunkNums || []).includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    className="trunk-shield-btn"
                    onClick={() => onToggleTrunkNum?.(num)}
                    title={isZh ? `點擊顯示/切換 ${num}號幹線` : `Toggle Route ${num}`}
                    style={{
                      background: isSel ? col : '#f8fafc',
                      borderColor: isSel ? col : '#cbd5e1',
                      color: isSel ? '#ffffff' : '#64748b',
                      opacity: isSel ? 1 : 0.72,
                      boxShadow: isSel ? `0 1px 5px ${col}55` : 'none',
                    }}
                  >
                    {num}
                  </button>
                );
              })}
              <button
                type="button"
                className="trunk-shield-btn"
                onClick={() => setTrunkColorMode((m) => (m === 'route' ? 'speed' : 'route'))}
                title={isZh ? '切換：幹線專屬10色 / 實時車速顏色' : 'Toggle Distinct Route Colors vs Live Traffic Speed Colors'}
                style={{
                  background: trunkColorMode === 'speed' ? '#fef3c7' : '#f1f5f9',
                  borderColor: trunkColorMode === 'speed' ? '#f59e0b' : '#94a3b8',
                  color: '#0f172a',
                  fontSize: 10,
                  padding: '0 6px',
                }}
              >
                {trunkColorMode === 'route' ? (isZh ? '🎨10色' : '🎨10c') : (isZh ? '🚦車速' : '🚦Spd')}
              </button>
            </div>
        </div>
      )}

      {/* Floating On-Map 4-Category Future Railway & Road Selector / Legend Bar */}
      {(overlays.rail_construction || overlays.rail_planned || overlays.road_construction || overlays.road_planned) && (
        <div className="map-selector-stack" style={overlays.trunk_routes ? { top: 96 } : undefined}>
          <div className="trunk-selector-bar hud-card future-infra-bar">
            <span style={{ fontSize: 11, fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
              {isZh ? '未來路網 (4類)：' : 'Future Net (4):'}
            </span>
            {[
              { key: 'rail_construction', icon: '🚇', zh: '興建中鐵路', en: 'Rail U/C', dash: '#94a3b8', cnt: futureInfraData?.counts?.rail_construction ?? 8 },
              { key: 'rail_planned', icon: '🚈', zh: '規劃中鐵路', en: 'Rail Plan', dash: '#aeb7c4', cnt: futureInfraData?.counts?.rail_planned ?? 18 },
              { key: 'road_construction', icon: '🚧', zh: '興建中道路', en: 'Road U/C', dash: '#9ca3af', cnt: futureInfraData?.counts?.road_construction ?? 12 },
              { key: 'road_planned', icon: '🛣️', zh: '規劃中道路', en: 'Road Plan', dash: '#b8c0cc', cnt: futureInfraData?.counts?.road_planned ?? 16 },
            ].map((c) => {
              const on = !!overlays[c.key];
              return (
                <button
                  key={c.key}
                  type="button"
                  className={`future-cat-chip ${on ? 'active' : ''}`}
                  onClick={() => setOverlays((p) => ({ ...p, [c.key]: !p[c.key] }))}
                >
                  <span style={{ width: 13, height: 0, borderTop: `2.5px dashed ${on ? '#ffffff' : c.dash}`, display: 'inline-block' }} />
                  <span>{c.icon} {isZh ? c.zh : c.en}</span>
                  <span className="num" style={{ opacity: 0.8, fontSize: 9.5 }}>{c.cnt}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="future-cat-chip"
              onClick={() =>
                setOverlays((p) => {
                  const allOn = p.rail_construction && p.rail_planned && p.road_construction && p.road_planned;
                  return {
                    ...p,
                    rail_construction: !allOn,
                    rail_planned: !allOn,
                    road_construction: !allOn,
                    road_planned: !allOn,
                  };
                })
              }
            >
              {overlays.rail_construction && overlays.rail_planned && overlays.road_construction && overlays.road_planned
                ? (isZh ? '全關' : 'Hide')
                : (isZh ? '全選4類' : 'All 4')}
            </button>
          </div>
        </div>
      )}

      {/* Top-Right Hover HUD */}
      {hovered && (
        <div className="hud-card hover-hud">
          <div className="hover-hud-title">
            {isZh ? hovered.name_zh : hovered.name_en}
          </div>
          <div className="hover-hud-sub">
            {isZh ? hovered.name_en : hovered.name_zh}
            {hovered.tag_zh || hovered.tag_en
              ? ` · ${isZh ? hovered.tag_zh : hovered.tag_en}`
              : ''}
          </div>
          <div className="hover-hud-metric">
            <span style={{ color: 'var(--text-muted)' }}>
              {isZh ? metricDef.label_zh : metricDef.label_en}
            </span>
            <strong className="num">{metricDef.format(hovered[activeMetric])}</strong>
          </div>
          {hovered.malePct != null && (
            <div className="hover-hud-metric" style={{ borderTop: 'none', paddingTop: 3 }}>
              <span style={{ color: 'var(--text-muted)' }}>
                {isZh ? '男女比例 / 65+' : 'M:F / 65+'}
              </span>
              <span className="num">
                {hovered.malePct}:{hovered.femalePct}% · {hovered.elderlyPct}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Dynamic Choropleth Legend & Color Layer Switcher */}
      <div className={`hud-card map-legend ${activeMetric === 'none' ? 'legend-clean-hidden' : ''}`}>
        <div className="legend-title" style={{ gap: 6 }}>
          <select
            aria-label={isZh ? '選擇顏色圖層' : 'Select Color Layer'}
            value={activeMetric}
            onChange={(e) => setActiveMetric?.(e.target.value)}
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: '#0f172a',
              background: '#f8fafc',
              border: '1px solid var(--border-med)',
              borderRadius: 6,
              padding: '2px 5px',
              maxWidth: 162,
              cursor: 'pointer',
            }}
          >
            <option value="none">{isZh ? '🚫 無顏色填滿 (清晰地圖)' : '🚫 No Fill (Clean Map)'}</option>
            <option value="district_colors">{isZh ? '🎨 18 區分區色統' : '🎨 18-District Colors'}</option>
            {METRICS.map((m) => (
              <option key={m.key} value={m.key}>
                {isZh ? m.label_zh : m.label_en}
              </option>
            ))}
          </select>
          {activeMetric !== 'none' && activeMetric !== 'district_colors' && (
            <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontSize: 10 }}>
              {isZh ? metricDef.unit_zh : metricDef.unit_en}
            </span>
          )}
        </div>
        {activeMetric === 'district_colors' && (
          <div style={{ fontSize: 10, color: '#475569', marginTop: 3 }}>
            {isZh ? '18 區獨立專屬分區色統 · 點擊區域看詳情' : 'Distinct color per district · Click for details'}
          </div>
        )}
        {activeMetric !== 'none' && activeMetric !== 'district_colors' && (
          <>
            <div className="legend-ramp">
              {metricDef.palette.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
            <div className="legend-labels num">
              <span>{metricDef.format(minVal)}</span>
              <span>{metricDef.format((minVal + maxVal) / 2)}</span>
              <span>{metricDef.format(maxVal)}</span>
            </div>
          </>
        )}
      </div>

      {/* Measure Tool Active Banner */}
      {measureMode && (
        <div className="hud-card measure-banner">
          <div>
            <strong>{isZh ? '距離測量' : 'Distance'}: </strong>
            <span className="num">
              {totalMeasureKm < 1
                ? `${Math.round(totalMeasureKm * 1000)} m`
                : `${totalMeasureKm.toFixed(2)} km`}
            </span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: 11.5 }}>
              {measurePts.length === 0
                ? isZh
                  ? '點擊地圖以標記起點'
                  : 'Click map to place points'
                : `${measurePts.length} ${isZh ? '點' : 'pts'}`}
            </span>
          </div>
          {measurePts.length > 0 && (
            <button
              className="btn btn-sm"
              onClick={() => setMeasurePts([])}
              title="Clear points"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      )}

      {/* Floating Official CEDD 1:100,000 Geological Map Legend & Rock Filter */}
      {overlays.hk_geology_map && (
        <div
          className="hud-card"
          style={{
            position: 'absolute',
            left: 10,
            bottom: overlays.hk_history_timelapse ? 168 : 26,
            zIndex: 720,
            maxWidth: 'min(360px, calc(100vw - 64px))',
            padding: '8px 10px',
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 5 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#0f172a' }}>
              {isZh ? '香港官方地質圖（CEDD 1:100,000）' : 'Official HK Geological Map (CEDD)'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className={`pill-btn ${geoShowFaults ? 'active' : ''}`}
                onClick={() => setGeoShowFaults((v) => !v)}
                style={{ fontSize: 9.8, padding: '1px 6px' }}
              >
                {isZh ? '斷層線' : 'Faults'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '1px 4px', minHeight: 20 }}
                onClick={() => setOverlays((p) => ({ ...p, hk_geology_map: false }))}
                aria-label="Close geology map"
              >
                <X size={12} />
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setGeoGroupFilter('all')}
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: '2px 7px',
                borderRadius: 999,
                border: '1px solid #cbd5e1',
                background: geoGroupFilter === 'all' ? '#0f172a' : '#f8fafc',
                color: geoGroupFilter === 'all' ? '#ffffff' : '#334155',
                cursor: 'pointer',
              }}
            >
              {isZh ? '全部岩層 (891)' : 'All (891)'}
            </button>
            {GEOLOGY_GROUPS.map((g) => {
              const act = geoGroupFilter === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGeoGroupFilter(act ? 'all' : g.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 999,
                    border: `1.2px solid ${g.color}`,
                    background: act ? g.color : `${g.color}16`,
                    color: act ? '#ffffff' : '#0f172a',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: 999, background: act ? '#ffffff' : g.color }} />
                  <span>{(isZh ? g.zh : g.en).split('（')[0]}</span>
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 9.8, color: '#64748b', marginTop: 4 }}>
            {isZh ? '點擊地圖上任何顏色岩層、紅色虛線斷層或古礦場查閱詳細地質簡介。' : 'Tap any rock polygon, dashed fault line, or historic mine for details.'}
          </div>
        </div>
      )}

      {/* Floating 1841–2026 Animated Historical Map Evolution Player */}
      {overlays.hk_history_timelapse && (() => {
        const era = HK_HISTORY_ERAS[timelapseIdx] || HK_HISTORY_ERAS[0];
        return (
          <div
            className="hud-card"
            style={{
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              bottom: 14,
              zIndex: 740,
              width: 'min(480px, calc(100vw - 20px))',
              padding: '9px 12px',
              background: 'rgba(255,255,255,0.96)',
              backdropFilter: 'blur(10px)',
              borderColor: era.isWarEra ? '#dc2626' : '#cbd5e1',
              boxShadow: '0 8px 26px rgba(15,23,42,0.2)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span
                  className="num"
                  style={{
                    background: era.themeColor,
                    color: '#ffffff',
                    fontWeight: 900,
                    fontSize: 11.5,
                    padding: '2px 8px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {era.year}
                </span>
                <strong
                  style={{
                    fontSize: 12,
                    color: '#0f172a',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {isZh ? era.titleZh : era.titleEn}
                </strong>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '2px 5px', minHeight: 22, flexShrink: 0 }}
                onClick={() => {
                  setTimelapsePlaying(false);
                  setOverlays((p) => ({ ...p, hk_history_timelapse: false }));
                }}
                aria-label="Close history timelapse"
              >
                <X size={13} />
              </button>
            </div>

            <p style={{ fontSize: 11, color: '#334155', margin: '5px 0 7px', lineHeight: 1.45 }}>
              {isZh ? era.summaryZh : era.summaryEn}
            </p>

            {/* Playback Controls + Timeline Scrubber */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                style={{
                  padding: '4px 10px',
                  fontSize: 11,
                  gap: 4,
                  background: timelapsePlaying ? '#dc2626' : '#0f172a',
                  borderColor: timelapsePlaying ? '#dc2626' : '#0f172a',
                  flexShrink: 0,
                }}
                onClick={() => setTimelapsePlaying((v) => !v)}
              >
                {timelapsePlaying ? <Pause size={12} /> : <Play size={12} />}
                <span>{timelapsePlaying ? (isZh ? '暫停' : 'Pause') : (isZh ? '播放動畫' : 'Play')}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '4px 6px' }}
                onClick={() => {
                  setTimelapsePlaying(false);
                  setTimelapseIdx((i) => (i - 1 + HK_HISTORY_ERAS.length) % HK_HISTORY_ERAS.length);
                }}
                aria-label="Previous era"
              >
                <SkipBack size={12} />
              </button>
              <input
                type="range"
                min={0}
                max={HK_HISTORY_ERAS.length - 1}
                value={timelapseIdx}
                onChange={(e) => {
                  setTimelapsePlaying(false);
                  setTimelapseIdx(Number(e.target.value));
                }}
                style={{ flex: 1, accentColor: era.themeColor, cursor: 'pointer' }}
                aria-label="Historical era timeline"
              />
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '4px 6px' }}
                onClick={() => {
                  setTimelapsePlaying(false);
                  setTimelapseIdx((i) => (i + 1) % HK_HISTORY_ERAS.length);
                }}
                aria-label="Next era"
              >
                <SkipForward size={12} />
              </button>
            </div>

            {/* Quick Era Year Chips */}
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 6, paddingBottom: 1 }}>
              {HK_HISTORY_ERAS.map((eItem) => {
                const active = eItem.idx === timelapseIdx;
                return (
                  <button
                    key={eItem.year}
                    type="button"
                    onClick={() => {
                      setTimelapsePlaying(false);
                      setTimelapseIdx(eItem.idx);
                    }}
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 999,
                      border: `1px solid ${active ? eItem.themeColor : '#e2e8f0'}`,
                      background: active ? eItem.themeColor : '#f8fafc',
                      color: active ? '#ffffff' : eItem.isWarEra ? '#dc2626' : '#475569',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      cursor: 'pointer',
                    }}
                  >
                    {isZh ? eItem.shortZh : eItem.shortEn}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Live Weather Map & Doppler Precipitation Radar Timeline Bar */}
      {overlays.live_weather_radar && radarData?.frames?.length > 0 && (() => {
        const f = radarData.frames[radarIdx] || radarData.frames[0];
        const dt = new Date((f?.time || 0) * 1000);
        const hkt = new Date(dt.getTime() + (dt.getTimezoneOffset() + 480) * 60000);
        const hhmm = `${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}`;
        return (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: overlays.hk_history_timelapse ? 176 : 20,
              transform: 'translateX(-50%)',
              zIndex: 820,
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#f8fafc',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(148, 163, 184, 0.35)',
              borderRadius: 999,
              padding: '5px 11px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
              maxWidth: '94vw',
            }}
          >
            <button
              type="button"
              onClick={() => setRadarPlaying((p) => !p)}
              style={{
                border: 'none',
                borderRadius: 999,
                background: radarPlaying ? '#ef4444' : '#3b82f6',
                color: '#fff',
                padding: '3px 9px',
                fontSize: 11,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              {radarPlaying ? <Pause size={11} /> : <Play size={11} />}
              {radarPlaying ? (isZh ? '暫停' : 'Pause') : (isZh ? '播放雷達' : 'Play')}
            </button>
            <span style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap' }}>
              🌧️ {hhmm} HKT{' '}
              <span style={{ color: f?.isForecast ? '#fbbf24' : '#38bdf8' }}>
                ({f?.isForecast ? (isZh ? '推算預報' : 'Nowcast') : (isZh ? '實測雷達' : 'Live')})
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={radarData.frames.length - 1}
              value={radarIdx}
              onChange={(e) => {
                setRadarPlaying(false);
                setRadarIdx(Number(e.target.value));
              }}
              style={{ width: 92, accentColor: '#38bdf8', cursor: 'pointer' }}
              aria-label="Weather radar timeline"
            />
            <button
              type="button"
              onClick={() => setOverlays((p) => ({ ...p, live_weather_radar: false }))}
              style={{ border: 'none', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', padding: 2 }}
              aria-label="Close weather radar"
            >
              <X size={13} />
            </button>
          </div>
        );
      })()}

      {/* Windy.com-Style HKO Multi-Element Weather Switcher HUD */}
      {overlays.live_wind_field && (() => {
        const legendMap = {
          wind: { grad: 'linear-gradient(90deg,#0e7490,#10b981,#22c55e,#eab308,#f97316,#dc2626)', lo: '0', hi: '70+ km/h' },
          temp: { grad: 'linear-gradient(90deg,#2563eb,#06b6d4,#22c55e,#eab308,#f97316,#dc2626)', lo: '8°C', hi: '36°C' },
          humidity: { grad: 'linear-gradient(90deg,#f59e0b,#84cc16,#14b8a6,#0ea5e9,#2563eb)', lo: '35%', hi: '96%' },
          pressure: { grad: 'linear-gradient(90deg,#dc2626,#f97316,#eab308,#10b981,#2563eb)', lo: '995', hi: '1025 hPa' },
          rain: { grad: 'linear-gradient(90deg,#38bdf8,#2563eb,#7c3aed,#dc2626)', lo: isZh ? '微雨' : 'Light', hi: isZh ? '暴雨' : 'Heavy' },
        };
        const leg = legendMap[windyMode] || legendMap.wind;
        return (
          <div
            className="hk-windy-hud"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: overlays.live_weather_radar ? 64 : overlays.hk_history_timelapse ? 178 : 16,
              transform: 'translateX(-50%)',
              zIndex: 825,
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#f8fafc',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(56, 189, 248, 0.42)',
              borderRadius: 16,
              padding: '6px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              boxShadow: '0 8px 24px rgba(0,0,0,0.38)',
              maxWidth: 'calc(100% - 16px)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, overflowX: 'auto', scrollbarWidth: 'none' }}>
              {[
                { id: 'wind', zh: '🌬️ 風力場', en: 'Wind' },
                { id: 'temp', zh: '🌡️ 氣溫', en: 'Temp' },
                { id: 'humidity', zh: '💧 濕度', en: 'Humid' },
                { id: 'pressure', zh: '📊 氣壓', en: 'Press' },
                { id: 'rain', zh: '🌧️ 降雨雷達', en: 'Rain' },
              ].map((m) => {
                const active = windyMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setWindyMode(m.id);
                      if (m.id === 'rain') {
                        setOverlays((p) => ({ ...p, live_weather_radar: true }));
                      }
                    }}
                    style={{
                      border: 'none',
                      borderRadius: 999,
                      background: active ? '#0284c7' : 'rgba(255,255,255,0.06)',
                      color: active ? '#ffffff' : '#cbd5e1',
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {isZh ? m.zh : m.en}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setOverlays((p) => ({ ...p, live_wind_field: false }))}
                style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', padding: '2px 4px', marginLeft: 'auto' }}
                aria-label="Close Windy layer"
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 10, color: '#cbd5e1' }}>
              <span className="num" style={{ whiteSpace: 'nowrap' }}>
                {liveWindData?.stations?.length
                  ? (isZh
                      ? `HKO 實時 · ${liveWindData.stations.length}風站 · ${liveWindData.updatedAt || ''}`
                      : `HKO Live · ${liveWindData.stations.length} stns`)
                  : (isZh ? '載入天文台實時風場中…' : 'Loading HKO live field…')}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                <span className="num">{leg.lo}</span>
                <span style={{ width: 64, height: 6, borderRadius: 999, background: leg.grad, display: 'inline-block' }} />
                <span className="num">{leg.hi}</span>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
