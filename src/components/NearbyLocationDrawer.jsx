import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Car,
  CloudSun,
  Cross,
  Footprints,
  HeartPulse,
  Landmark,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  TrainFront,
  Wind,
  X,
} from 'lucide-react';
import { DISTRICT_BY_ID } from '../data/hkData';
import { fetchMtrStationSchedule, MTR_STATION_LIST, MTR_STATIONS } from '../data/mtrData';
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
  getBusStopFareSummary,
  getFerryFare,
  getMtrStationFare,
  LIGHT_RAIL_FARE,
  TRAM_FARE,
} from '../utils/transportFares';

function formatDist(km) {
  if (km == null || Number.isNaN(km)) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

function topNearest(list, pt, n = 3, maxKm = 50) {
  if (!list?.length || !pt) return [];
  return list
    .map((item) => ({
      ...item,
      distKm: haversineKm(pt, [item.lat, item.lng]),
    }))
    .filter((item) => item.distKm <= maxKm)
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, n);
}

export default function NearbyLocationDrawer({
  lang,
  userLocation,
  locLoading,
  locError,
  gpsTracking,
  gpsFollow,
  onToggleGpsFollow,
  onLocateMe,
  onSimulateLocation,
  onPlanJourneyTo,
  districts,
  subdistricts,
  liveData,
  trafficData,
  weatherSuite,
  fitnessData,
  supportData,
  schoolsData,
  privateHospitalsData,
  gmbStops,
  energyStations,
  cityLive,
  onSelectEntity,
  onSelectMtrStation,
  onSelectRunRoute,
  onFocusPoi,
  onShowNearbyAlertLayers,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('all'); // 'all' | 'alerts' | 'transport' | 'fitness' | 'medical' | 'civic'
  const [extraData, setExtraData] = useState({
    civic: null,
    banks: null,
    lightRail: null,
    tramFerry: null,
    busStops: null,
    cctv: null,
    extraPois: null,
  });

  // Load civic POIs, HKMA banks, light rail, tram/ferry, KMB bus stops, TD CCTV & extra POIs
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch('./data/hk-civic-pois.json').then((r) => r.json()),
      fetch('./data/hk-banks.json').then((r) => r.json()),
      fetch('./data/hk-light-rail.json?v=3').then((r) => r.json()),
      fetch('./data/hk-tram-ferry.json?v=4').then((r) => r.json()),
      fetch('./data/hk-bus-stops.json?v=9').then((r) => r.json()),
      fetch('./data/hk-traffic-cctv.json').then((r) => r.json()),
      fetch('./data/hk-extra-pois.json').then((r) => r.json()),
    ]).then(([civic, banks, lightRail, tramFerry, busStops, cctv, extraPois]) => {
      if (!active) return;
      setExtraData({
        civic: civic.status === 'fulfilled' ? civic.value : null,
        banks: banks.status === 'fulfilled' ? banks.value : null,
        lightRail: lightRail.status === 'fulfilled' ? lightRail.value : null,
        tramFerry: tramFerry.status === 'fulfilled' ? tramFerry.value : null,
        busStops: busStops.status === 'fulfilled' ? busStops.value : null,
        cctv: cctv.status === 'fulfilled' ? cctv.value : null,
        extraPois: extraPois.status === 'fulfilled' ? extraPois.value : null,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const nearby = useMemo(() => {
    if (!userLocation) return null;
    const pt = [userLocation.lat, userLocation.lng];

    const inHK =
      userLocation.lat >= 22.12 &&
      userLocation.lat <= 22.58 &&
      userLocation.lng >= 113.80 &&
      userLocation.lng <= 114.45;

    const nearestSub = [...subdistricts]
      .map((s) => ({ ...s, distKm: haversineKm(pt, [s.lat, s.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestDistrict =
      (nearestSub && districts.find((d) => d.id === nearestSub.districtId)) ||
      [...districts]
        .map((d) => ({ ...d, distKm: haversineKm(pt, d.center) }))
        .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestWeather = topNearest(liveData?.weatherStations, pt, 1)[0];
    const nearestAqhi = topNearest(
      (liveData?.aqhiStations || []).filter((a) => a.aqhi != null),
      pt,
      1
    )[0];

    // Transport
    const nearestMtr = topNearest(MTR_STATION_LIST, pt, 3);
    const nearestLrt = topNearest(extraData.lightRail?.stations, pt, 3, 5);
    const nearestTram = topNearest(
      (extraData.tramFerry?.stops || []).filter((s) => s.mode === 'tram'),
      pt,
      2,
      3
    );
    const nearestFerry = topNearest(
      (extraData.tramFerry?.stops || []).filter((s) => s.mode === 'ferry'),
      pt,
      2,
      5
    );
    const nearestCarparks = topNearest(liveData?.carparks, pt, 3);
    const nearestBus = topNearest(
      (extraData.busStops || []).map((b) => ({ ...b, name_zh: b.zh, name_en: b.en })),
      pt,
      4
    );
    const nearestGmb = topNearest(
      (gmbStops || []).map((g) => ({ ...g, name_zh: g.zh, name_en: g.en })),
      pt,
      4
    );
    const nearestCctv = topNearest(
      (extraData.cctv || []).map((c) => ({ ...c, name_zh: c.zh, name_en: c.en })),
      pt,
      2
    );
    const evList = energyStations?.ev_chargers?.length ? energyStations.ev_chargers : extraData.extraPois?.ev_chargers || [];
    const nearestEv = topNearest(
      evList.map((p) => ({ ...p, name_zh: p.zh, name_en: p.en })),
      pt,
      3
    );
    const nearestPetrol = topNearest(
      (energyStations?.petrol_stations || []).map((p) => ({ ...p, name_zh: p.zh, name_en: p.en })),
      pt,
      3
    );
    const nearestAed = topNearest(
      (extraData.extraPois?.aed || []).map((p) => ({ ...p, name_zh: p.zh, name_en: p.en })),
      pt,
      2
    );
    const nearestPharmacies = topNearest(
      (extraData.extraPois?.pharmacies || []).map((p) => ({ ...p, name_zh: p.zh, name_en: p.en })),
      pt,
      2
    );

    // Running, Water, Gym, Lockers, Toilets, Supplies
    const nearestRunRoutes = (fitnessData?.running_routes || [])
      .map((r) => {
        const minD = Math.min(...(r.coords || []).map((c) => haversineKm(pt, c)));
        return { ...r, distKm: minD };
      })
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);

    const nearestToilets = topNearest(supportData?.toilets, pt, 3);
    const nearestSupplies = topNearest(supportData?.supply_stations, pt, 3);
    const nearestWaterFree = topNearest(
      (fitnessData?.water_stations || []).filter((w) => !w.paid),
      pt,
      3
    );
    const nearestWaterPaid = topNearest(
      (fitnessData?.water_stations || []).filter((w) => w.paid),
      pt,
      2
    );
    const nearestLockers = topNearest(fitnessData?.sports_lockers, pt, 3);
    const nearestSportsGrounds = topNearest(fitnessData?.sports_grounds, pt, 2);
    const nearestSportsCentres = topNearest(extraData.civic?.sports, pt, 2);
    const nearest247 = topNearest(fitnessData?.fitness_247, pt, 3);

    // Medical
    const nearestHospitals = topNearest(liveData?.hospitals, pt, 2);
    const nearestPrivateHospitals = topNearest(privateHospitalsData, pt, 3);
    const nearestClinics = topNearest(supportData?.clinics, pt, 3);

    // Civic, Environment & Banks
    const nearestBanks = topNearest(extraData.banks, pt, 3);
    const nearestGreen = topNearest(extraData.civic?.green_stations, pt, 2);
    const nearestRecycling = topNearest(extraData.civic?.recycling, pt, 2);
    const nearestLibraries = topNearest(extraData.civic?.libraries, pt, 2);
    const nearestMarkets = topNearest(extraData.civic?.markets, pt, 2);
    const nearestPost = topNearest(extraData.civic?.post_offices, pt, 2);
    const nearestSchools = topNearest(
      (schoolsData || []).map((s) => ({
        ...s,
        name_zh: s.zh,
        name_en: s.en,
      })),
      pt,
      3
    );
    const nearestNature = topNearest(extraData.civic?.nature, pt, 2);

    const dNameZh = nearestDistrict?.name_zh || '';
    const dNameEn = nearestDistrict?.name_en || '';

    const nearbyWater = (cityLive?.waterSuspensions || [])
      .map((w) => ({ ...w, distKm: haversineKm(pt, [w.lat, w.lng]) }))
      .filter((w) => w.distKm <= 3.5 || (dNameZh && w.districtZh === dNameZh) || (dNameEn && w.districtEn === dNameEn))
      .sort((a, b) => {
        const emDiff = (b.natureEn === 'Emergency' ? 1 : 0) - (a.natureEn === 'Emergency' ? 1 : 0);
        return emDiff !== 0 ? emDiff : a.distKm - b.distKm;
      })
      .slice(0, 14);

    const nearbyPower = (cityLive?.powerOutages || [])
      .map((p) => ({ ...p, distKm: haversineKm(pt, [p.lat, p.lng]) }))
      .filter((p) => p.distKm <= 5.0 || (dNameZh && String(p.desc || '').includes(dNameZh)))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 8);

    const nearbyIncidents = (trafficData?.incidents || [])
      .map((it) => ({ ...it, distKm: haversineKm(pt, [it.lat, it.lng]) }))
      .filter((it) => it.distKm <= 5.0 || (dNameZh && String(it.desc || '').includes(dNameZh)))
      .sort((a, b) => {
        const clDiff = (a.kind === 'cleared' ? 1 : 0) - (b.kind === 'cleared' ? 1 : 0);
        return clDiff !== 0 ? clDiff : a.distKm - b.distKm;
      })
      .slice(0, 10);

    const nearbyRoadworks = (trafficData?.roadworks || [])
      .map((rw) => ({ ...rw, distKm: haversineKm(pt, [rw.lat, rw.lng]) }))
      .filter((rw) => rw.distKm <= 3.0)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 8);

    const nearbyCams = topNearest(cityLive?.weatherCams, pt, 2, 14);
    const activeIncCount = nearbyIncidents.filter((it) => it.kind !== 'cleared').length;
    const nearbyAlertTotal = activeIncCount + nearbyWater.length + nearbyPower.length;

    return {
      inHK,
      nearestSub,
      nearestDistrict,
      nearestWeather,
      nearestAqhi,
      nearestMtr,
      nearestLrt,
      nearestBus,
      nearestGmb,
      nearestCctv,
      nearestEv,
      nearestPetrol,
      nearestTram,
      nearestFerry,
      nearestCarparks,
      nearestRunRoutes,
      nearestToilets,
      nearestSupplies,
      nearestWaterFree,
      nearestWaterPaid,
      nearestLockers,
      nearestSportsGrounds,
      nearestSportsCentres,
      nearest247,
      nearestHospitals,
      nearestPrivateHospitals,
      nearestClinics,
      nearestAed,
      nearestPharmacies,
      nearestBanks,
      nearestGreen,
      nearestRecycling,
      nearestLibraries,
      nearestMarkets,
      nearestPost,
      nearestSchools,
      nearestNature,
      nearbyWater,
      nearbyPower,
      nearbyIncidents,
      nearbyRoadworks,
      nearbyCams,
      nearbyAlertTotal,
    };
  }, [userLocation, districts, subdistricts, liveData, trafficData, fitnessData, supportData, schoolsData, privateHospitalsData, extraData, gmbStops, energyStations, cityLive]);

  const aqhiStyle = getAqhiBadgeStyle(nearby?.nearestAqhi?.aqhi);

  // Live Transport ETAs (MTR + Bus + GMB + Light Rail) directly inside "My Location"
  const [liveTransport, setLiveTransport] = useState({
    loading: false,
    updatedAt: '',
    mtr: {},
    bus: {},
    gmb: {},
    lrt: {},
  });
  const [expandedBusStops, setExpandedBusStops] = useState({});
  const [destAreaFilter, setDestAreaFilter] = useState('all');
  const [transportRefreshTick, setTransportRefreshTick] = useState(0);

  const visibleMtr = useMemo(() => {
    if (!nearby?.nearestMtr?.length) return [];
    return tab === 'all' ? nearby.nearestMtr.slice(0, 2) : nearby.nearestMtr;
  }, [nearby, tab]);

  const visibleBus = useMemo(() => {
    if (!nearby?.nearestBus?.length) return [];
    return tab === 'all' ? nearby.nearestBus.slice(0, 2) : nearby.nearestBus;
  }, [nearby, tab]);

  const visibleGmb = useMemo(() => {
    if (!nearby?.nearestGmb?.length) return [];
    return tab === 'all' ? nearby.nearestGmb.slice(0, 2) : nearby.nearestGmb;
  }, [nearby, tab]);

  const visibleLrt = useMemo(() => {
    if (!nearby?.nearestLrt?.length) return [];
    return tab === 'all' ? nearby.nearestLrt.slice(0, 2) : nearby.nearestLrt;
  }, [nearby, tab]);

  const busDestAreas = useMemo(() => {
    const counts = new Map();
    visibleBus.forEach((st) => {
      const cards = liveTransport.bus[st.id]?.cards || [];
      cards.forEach((c) => {
        const ar = classifyDestinationArea(c.dest);
        if (ar.id === 'other') return;
        const prev = counts.get(ar.id);
        if (prev) prev.count += 1;
        else counts.set(ar.id, { ...ar, count: 1 });
      });
    });
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [visibleBus, liveTransport.bus]);

  const transportTargetKey = useMemo(() => {
    const mKey = visibleMtr.map((s) => s.code).join(',');
    const bKey = visibleBus.map((s) => s.id).join(',');
    const gKey = visibleGmb.map((s) => s.id).join(',');
    const lKey = visibleLrt.map((s) => s.id).join(',');
    return `${mKey}|${bKey}|${gKey}|${lKey}|${lang}`;
  }, [visibleMtr, visibleBus, visibleGmb, visibleLrt, lang]);

  const fetchAllNearbyTransport = useCallback(async () => {
    if (tab !== 'all' && tab !== 'transport') return;
    if (!visibleMtr.length && !visibleBus.length && !visibleGmb.length && !visibleLrt.length) return;
    setLiveTransport((prev) => ({ ...prev, loading: true }));

    const [mtrResults, busResults, gmbResults, lrtResults] = await Promise.all([
      Promise.allSettled(
        visibleMtr.map(async (st) => ({
          code: st.code,
          lines: await fetchMtrStationSchedule(st.code, st.lines),
        }))
      ),
      Promise.allSettled(
        visibleBus.map(async (stop) => ({
          id: stop.id,
          data: await fetchBusStopLiveEtas(stop, lang),
        }))
      ),
      Promise.allSettled(
        visibleGmb.map(async (stop) => ({
          id: stop.id,
          data: await fetchGmbStopLiveEtas(stop, lang),
        }))
      ),
      Promise.allSettled(
        visibleLrt.map(async (st) => ({
          id: st.id,
          trains: await fetchLightRailLiveEtas(st.id),
        }))
      ),
    ]);

    const nextMtr = {};
    mtrResults.forEach((r) => {
      if (r.status === 'fulfilled') nextMtr[r.value.code] = r.value.lines;
    });
    const nextBus = {};
    busResults.forEach((r) => {
      if (r.status === 'fulfilled') nextBus[r.value.id] = r.value.data;
    });
    const nextGmb = {};
    gmbResults.forEach((r) => {
      if (r.status === 'fulfilled') nextGmb[r.value.id] = r.value.data;
    });
    const nextLrt = {};
    lrtResults.forEach((r) => {
      if (r.status === 'fulfilled') nextLrt[r.value.id] = r.value.trains;
    });

    const nowStr = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Hong_Kong',
    });

    setLiveTransport({
      loading: false,
      updatedAt: nowStr,
      mtr: nextMtr,
      bus: nextBus,
      gmb: nextGmb,
      lrt: nextLrt,
    });
  }, [tab, visibleMtr, visibleBus, visibleGmb, visibleLrt, lang]);

  useEffect(() => {
    if (tab !== 'all' && tab !== 'transport') return;
    fetchAllNearbyTransport();
    const timer = setInterval(fetchAllNearbyTransport, 30000);
    return () => clearInterval(timer);
  }, [transportTargetKey, tab, transportRefreshTick, fetchAllNearbyTransport]);

  const formatMtrDest = (destCode) => {
    const st = MTR_STATIONS[destCode];
    if (!st) return destCode;
    return isZh ? st.name_zh : st.name_en;
  };

  const renderPoiGroup = (titleZh, titleEn, emoji, color, overlayKey, items, subtitleFn) => {
    if (!items?.length) return null;
    const displayItems = tab === 'all' ? items.slice(0, 2) : items;
    const showHours = !['light_rail', 'tram', 'ferry', 'bus_stops', 'gmb_stops', 'petrol_stations', 'traffic_cctv'].includes(overlayKey);
    return (
      <div>
        <div className="section-title" style={{ marginBottom: 5 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color }}>
            <span>{emoji}</span>
            <span>{isZh ? titleZh : titleEn}</span>
          </span>
        </div>
        <div className="child-list">
          {displayItems.map((it, idx) => {
            const st = showHours ? getFacilityOpenStatus(overlayKey, it, lang) : null;
            return (
              <button
                key={`${overlayKey}-${idx}-${it.lat}-${it.lng}`}
                className="child-row"
                onClick={() => onFocusPoi(it.lat, it.lng, overlayKey, it)}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="child-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isZh ? it.name_zh || it.name : it.name_en || it.name}
                  </div>
                  {st && (
                    <div style={{ fontSize: 10.5, marginTop: 1, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          background: st.bg,
                          color: st.color,
                          fontWeight: 700,
                          padding: '0 5px',
                          borderRadius: 999,
                          fontSize: 10,
                        }}
                      >
                        {st.badge}
                      </span>
                      <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 165 }}>
                        {st.hours}
                      </span>
                    </div>
                  )}
                  {subtitleFn && (
                    <div className="child-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {subtitleFn(it)}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                  <div className="num" style={{ fontWeight: 700, fontSize: 12, color }}>
                    {formatDist(it.distKm)}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {isZh ? '地圖查看 ›' : 'Locate ›'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <aside className="inspector" aria-label="My Real-Time Location Snapshot">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)' }}>
            <Navigation size={13} />
            {isZh ? '實時定位 · 附近所有設施與數據' : 'Live GPS · All Nearby Data & POIs'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close location panel"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 className="inspector-title">
              {nearby?.nearestSub
                ? isZh
                  ? `${nearby.nearestSub.name_zh} 附近`
                  : `Near ${nearby.nearestSub.name_en}`
                : isZh
                ? '我的實時位置'
                : 'My Live Location'}
            </h2>
            <div className="inspector-subtitle num" style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              {gpsTracking && !userLocation?.simulated && (
                <span className="gps-live-badge">
                  ● {isZh ? '即時自動追蹤' : 'Live GPS'}
                </span>
              )}
              <span>
                {userLocation
                  ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}${
                      userLocation.accuracy ? ` (±${Math.round(userLocation.accuracy)}m)` : ''
                    }${userLocation.speed > 0.5 ? ` · ${(userLocation.speed * 3.6).toFixed(0)} km/h` : ''}${
                      userLocation.simulated ? (isZh ? ' · 模擬位置' : ' · Simulated') : ''
                    }`
                  : isZh
                  ? '點擊右方按鈕啟用自動追蹤定位'
                  : 'Tap Locate for live GPS'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {gpsTracking && !userLocation?.simulated && onToggleGpsFollow && (
              <button
                className={`btn btn-sm ${gpsFollow ? 'btn-active' : ''}`}
                onClick={onToggleGpsFollow}
                title={isZh ? '自動跟隨裝置移動地圖' : 'Auto-follow map'}
                style={{ fontSize: 11, padding: '4px 7px' }}
              >
                <span>{gpsFollow ? (isZh ? '跟隨中' : 'Following') : (isZh ? '跟隨地圖' : 'Follow')}</span>
              </button>
            )}
            <button
              className="btn btn-sm btn-primary"
              onClick={() => onLocateMe(false)}
              disabled={locLoading}
            >
              <LocateFixed size={13} className={locLoading ? 'spin' : ''} />
              <span>{isZh ? '重新定位' : 'Locate'}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div style={{ display: 'flex', gap: 4, marginTop: 10, flexWrap: 'wrap' }}>
          {[
            { id: 'all', zh: '全部最近', en: 'All' },
            { id: 'alerts', zh: '🚨 附近突發', en: '🚨 Alerts', count: nearby?.nearbyAlertTotal || 0 },
            { id: 'transport', zh: '交通泊車', en: 'Transport' },
            { id: 'fitness', zh: '跑步/廁所/水', en: 'Run/WC/Water' },
            { id: 'medical', zh: '醫院診所', en: 'Medical' },
            { id: 'civic', zh: '銀行/回收/社區', en: 'Civic/Bank' },
          ].map((t) => (
            <button
              key={t.id}
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11.5, padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <span>{isZh ? t.zh : t.en}</span>
              {t.count > 0 && (
                <span
                  className="num"
                  style={{
                    background: tab === t.id ? '#fff' : '#dc2626',
                    color: tab === t.id ? '#dc2626' : '#fff',
                    fontSize: 9.5,
                    fontWeight: 800,
                    padding: '0 5px',
                    borderRadius: 999,
                    lineHeight: 1.4,
                  }}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {locError && (
          <div
            className="stat-card"
            style={{
              background: 'var(--warn-amber-bg)',
              borderColor: '#f59e0b',
              color: 'var(--warn-amber)',
              fontSize: 12,
            }}
          >
            <strong>{isZh ? '定位提示：' : 'Location Note: '}</strong>
            {locError}
          </div>
        )}

        {nearby && !nearby.inHK && (
          <div
            className="stat-card"
            style={{
              background: 'var(--bg-active)',
              borderColor: 'var(--accent-primary)',
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {isZh
                ? '偵測到現時身處香港以外，可一鍵模擬香港地點查看附近全部設施：'
                : 'Outside Hong Kong — tap a spot to preview all nearby facilities:'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {[
                { zh: '中環', en: 'Central', lat: 22.2819, lng: 114.1582 },
                { zh: '旺角', en: 'Mong Kok', lat: 22.3193, lng: 114.1694 },
                { zh: '沙田', en: 'Sha Tin', lat: 22.3826, lng: 114.1872 },
                { zh: '將軍澳', en: 'TKO', lat: 22.3075, lng: 114.2598 },
                { zh: '屯門', en: 'Tuen Mun', lat: 22.3924, lng: 113.9736 },
              ].map((s) => (
                <button
                  key={s.en}
                  className="pill-btn"
                  onClick={() => onSimulateLocation(s.lat, s.lng)}
                >
                  <MapPin size={11} />
                  {isZh ? s.zh : s.en}
                </button>
              ))}
            </div>
          </div>
        )}

        {nearby && (
          <>
            {/* District Snapshot + Live Weather & AQHI (Always visible on 'all') */}
            {tab === 'all' && nearby.nearestDistrict && (
              <div className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {isZh ? '所屬行政區 · 最近分區' : 'District · Nearest Area'}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {isZh
                      ? `${nearby.nearestDistrict.name_zh} · ${nearby.nearestSub?.name_zh || ''}`
                      : `${nearby.nearestDistrict.name_en} · ${nearby.nearestSub?.name_en || ''}`}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                    {isZh ? '呎價' : 'Price'} HK${nearby.nearestDistrict.propertyPriceSqft.toLocaleString()} ·{' '}
                    {isZh ? `${nearby.nearestDistrict.schoolNet}校網` : `Net ${nearby.nearestDistrict.schoolNet}`} ·{' '}
                    {isZh ? '入息' : 'Inc'} ${(nearby.nearestDistrict.medianIncome / 1000).toFixed(1)}k
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => onSelectEntity(nearby.nearestDistrict)}>
                  {isZh ? '該區詳情' : 'Stats'}
                </button>
              </div>
            )}

            {tab === 'all' && (
              <div>
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CloudSun size={13} color="var(--accent-primary)" />
                    {isZh ? '當刻最近天氣與空氣質素' : 'Nearest Live Weather & AQHI'}
                  </span>
                  <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>
                </div>
                <div className="stat-grid">
                  <div className="live-card">
                    <div className="live-card-label">
                      {nearby.nearestWeather
                        ? `${isZh ? nearby.nearestWeather.name_zh : nearby.nearestWeather.place} (${formatDist(nearby.nearestWeather.distKm)})`
                        : isZh ? '實時氣溫' : 'Live Temp'}
                    </div>
                    <div className="live-card-value num">
                      {nearby.nearestWeather?.temp != null ? `${nearby.nearestWeather.temp}°C` : '—'}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {isZh ? '雨量' : 'Rain'}: {nearby.nearestDistrict?.liveRainfall ?? 0} mm
                    </div>
                  </div>
                  <div className="live-card">
                    <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Wind size={11} />
                      {nearby.nearestAqhi
                        ? `${isZh ? nearby.nearestAqhi.name_zh : nearby.nearestAqhi.station} (${formatDist(nearby.nearestAqhi.distKm)})`
                        : 'AQHI'}
                    </div>
                    <div className="live-card-value num">{nearby.nearestAqhi?.aqhi ?? '—'}</div>
                    <div style={{ fontSize: 10.5, fontWeight: 600, color: aqhiStyle.color }}>
                      {isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* === NEARBY SAFETY, UTILITY & TRAFFIC ALERTS (停水/停電/交通意外/工程) === */}
            {(tab === 'all' || tab === 'alerts') && (() => {
              const activeNearbyIncidents = nearby.nearbyIncidents.filter((it) => it.kind !== 'cleared');
              const showDetailed = tab === 'alerts';
              const waterList = showDetailed ? nearby.nearbyWater : nearby.nearbyWater.slice(0, 2);
              const incList = showDetailed ? nearby.nearbyIncidents : nearby.nearbyIncidents.slice(0, 2);
              const powerList = showDetailed ? nearby.nearbyPower : nearby.nearbyPower.slice(0, 2);
              const rwList = showDetailed ? nearby.nearbyRoadworks : nearby.nearbyRoadworks.slice(0, 2);

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* 4-Tile Safety Summary + 1-Click Map Alert Overlay Toggle */}
                  <div
                    className="stat-card"
                    style={{
                      padding: '9px 10px',
                      borderColor: nearby.nearbyAlertTotal > 0 ? '#fca5a5' : 'var(--border-subtle)',
                      background: nearby.nearbyAlertTotal > 0 ? '#fff7f7' : 'var(--bg-surface)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 7 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                        🛡️ {isZh ? '附近突發與停水電安全速覽' : 'Nearby Safety & Utility Status'}
                      </span>
                      {onShowNearbyAlertLayers && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={onShowNearbyAlertLayers}
                          style={{ padding: '2px 7px', fontSize: 10.5, fontWeight: 700, borderColor: '#fca5a5', color: '#b91c1c', background: '#fff' }}
                        >
                          🗺️ {isZh ? '地圖顯示影響範圍' : 'Show Zones on Map'}
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 5 }}>
                      {[
                        {
                          lbl: isZh ? '停水範圍' : 'Water',
                          icon: '🚰',
                          cnt: nearby.nearbyWater.length,
                          col: nearby.nearbyWater.length > 0 ? '#0284c7' : '#0f766e',
                          bg: nearby.nearbyWater.length > 0 ? '#e0f2fe' : '#f0fdf4',
                        },
                        {
                          lbl: isZh ? '停電事故' : 'Power',
                          icon: '⚡',
                          cnt: nearby.nearbyPower.length,
                          col: nearby.nearbyPower.length > 0 ? '#b45309' : '#0f766e',
                          bg: nearby.nearbyPower.length > 0 ? '#fef3c7' : '#f0fdf4',
                        },
                        {
                          lbl: isZh ? '交通意外' : 'Traffic',
                          icon: '🚨',
                          cnt: activeNearbyIncidents.length,
                          col: activeNearbyIncidents.length > 0 ? '#dc2626' : '#0f766e',
                          bg: activeNearbyIncidents.length > 0 ? '#fee2e2' : '#f0fdf4',
                        },
                        {
                          lbl: isZh ? '道路維修' : 'Works',
                          icon: '🚧',
                          cnt: nearby.nearbyRoadworks.length,
                          col: nearby.nearbyRoadworks.length > 0 ? '#b45309' : '#64748b',
                          bg: nearby.nearbyRoadworks.length > 0 ? '#fffbeb' : '#f8fafc',
                        },
                      ].map((tile) => (
                        <button
                          key={tile.lbl}
                          type="button"
                          onClick={() => setTab('alerts')}
                          style={{
                            border: `1px solid ${tile.col}33`,
                            background: tile.bg,
                            borderRadius: 8,
                            padding: '5px 4px',
                            textAlign: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontSize: 13 }}>{tile.icon}</div>
                          <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: tile.col, lineHeight: 1.15 }}>
                            {tile.cnt}
                          </div>
                          <div style={{ fontSize: 9.8, fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                            {tile.lbl}
                          </div>
                        </button>
                      ))}
                    </div>

                    {weatherSuite?.warnings?.length > 0 && (
                      <div style={{ marginTop: 6, padding: '4px 8px', borderRadius: 7, background: '#fef3c7', border: '1px solid #fde68a', fontSize: 11, fontWeight: 700, color: '#92400e' }}>
                        ⚠️ {isZh ? '天文台生效警告：' : 'HKO Warning: '}
                        {weatherSuite.warnings.map((w) => w.name).join(' · ')}
                      </div>
                    )}
                  </div>

                  {/* Nearby Traffic Incidents / Accidents / Burst Mains */}
                  {incList.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div className="section-title" style={{ marginBottom: 2 }}>
                        <span style={{ color: '#dc2626' }}>
                          🚨 {isZh ? `附近交通意外 / 特別交通消息 (${nearby.nearbyIncidents.length})` : `Nearby Traffic Incidents (${nearby.nearbyIncidents.length})`}
                        </span>
                      </div>
                      {incList.map((it) => {
                        const isCleared = it.kind === 'cleared';
                        const badgeCol = isCleared
                          ? '#16a34a'
                          : it.kind === 'accident'
                          ? '#dc2626'
                          : it.kind === 'water_burst'
                          ? '#0284c7'
                          : it.kind === 'closure'
                          ? '#ea580c'
                          : '#4f46e5';
                        const badgeLbl = isCleared
                          ? (isZh ? '✅ 已解封' : '✅ Re-opened')
                          : it.kind === 'accident'
                          ? (isZh ? '🚨 交通意外' : '🚨 Accident')
                          : it.kind === 'water_burst'
                          ? (isZh ? '💦 爆水管' : '💦 Water Burst')
                          : it.kind === 'closure'
                          ? (isZh ? '⛔ 封路/改道' : '⛔ Closure')
                          : (isZh ? '📢 交通消息' : '📢 Notice');
                        return (
                          <button
                            key={it.id}
                            type="button"
                            className="child-row"
                            onClick={() => onFocusPoi(it.lat, it.lng, 'traffic_incidents', it)}
                            style={{
                              alignItems: 'flex-start',
                              textAlign: 'left',
                              borderColor: isCleared ? '#bbf7d0' : '#fca5a5',
                              background: isCleared ? '#f0fdf4' : '#fef2f2',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                                <span style={{ background: `${badgeCol}1a`, color: badgeCol, fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                                  {badgeLbl}
                                </span>
                                <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: badgeCol }}>
                                  {formatDist(it.distKm)}
                                </span>
                              </div>
                              {it.matchedLocation && (
                                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
                                  📍 {it.matchedLocation}
                                </div>
                              )}
                              <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.4, color: '#1e293b' }}>
                                {isZh ? it.zh : it.en}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : showDetailed ? (
                    <div className="stat-card" style={{ fontSize: 11.5, color: '#15803d', background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                      🟢 {isZh ? '附近 5 公里內暫無嚴重交通意外或封路通報' : 'No active traffic accidents within 5 km'}
                    </div>
                  ) : null}

                  {/* Nearby WSD Water Suspensions (Full Affected Address & Range) */}
                  {waterList.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div className="section-title" style={{ marginBottom: 2 }}>
                        <span style={{ color: '#0284c7' }}>
                          🚰 {isZh ? `附近水務署停水範圍 (${nearby.nearbyWater.length})` : `Nearby Water Suspensions (${nearby.nearbyWater.length})`}
                        </span>
                      </div>
                      {waterList.map((w) => {
                        const isEm = w.natureEn === 'Emergency';
                        return (
                          <button
                            key={w.id}
                            type="button"
                            className="child-row"
                            onClick={() => onFocusPoi(w.lat, w.lng, 'water_suspensions', { ...w, zh: `${w.districtZh} ${w.waterTypeZh}停水`, en: `${w.districtEn} Water Suspension` })}
                            style={{
                              alignItems: 'flex-start',
                              textAlign: 'left',
                              borderColor: isEm ? '#fca5a5' : '#7dd3fc',
                              background: isEm ? '#fef2f2' : '#f0f9ff',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                                <span style={{ background: isEm ? '#dc2626' : '#0284c7', color: '#fff', fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                                  🚰 {isZh ? `${w.waterTypeZh || '食水'} · ${w.natureZh || '停水'}` : `${w.waterTypeEn || 'Water'} · ${w.natureEn || 'Suspension'}`}
                                </span>
                                <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: '#0369a1' }}>
                                  {formatDist(w.distKm)}
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0c4a6e', lineHeight: 1.45 }}>
                                {isZh ? `影響範圍：${w.addrZh}` : `Range: ${w.addrEn}`}
                              </div>
                              <div className="num" style={{ fontSize: 10.5, color: '#0369a1', marginTop: 2 }}>
                                ⏰ {w.startTime || '—'} → {w.resumeTime || (isZh ? '待更新' : 'TBA')} · {isZh ? w.statusZh : w.statusEn}
                              </div>
                              {w.causeZh && (
                                <div style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>
                                  {isZh ? `原因：${w.causeZh} · ` : `Cause: ${w.causeEn} · `}☎️ WSD 2824 5000
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : showDetailed ? (
                    <div className="stat-card" style={{ fontSize: 11.5, color: '#0369a1', background: '#f0f9ff', borderColor: '#bae6fd' }}>
                      💧 {isZh ? '附近暫無水務署停水範圍通知（24h 熱線 2824 5000）' : 'No WSD water suspensions nearby (Hotline: 2824 5000)'}
                    </div>
                  ) : null}

                  {/* Nearby Power Outages / Grid Monitor */}
                  {powerList.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div className="section-title" style={{ marginBottom: 2 }}>
                        <span style={{ color: '#b45309' }}>
                          ⚡ {isZh ? `附近電力事故 (${nearby.nearbyPower.length})` : `Nearby Power Outages (${nearby.nearbyPower.length})`}
                        </span>
                      </div>
                      {powerList.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="child-row"
                          onClick={() => onFocusPoi(p.lat, p.lng, 'power_outages', p)}
                          style={{ alignItems: 'flex-start', textAlign: 'left', borderColor: '#fde047', background: '#fefce8' }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                              <span style={{ fontWeight: 800, fontSize: 10.5, color: '#854d0e' }}>⚡ {p.provider || (isZh ? '供電事故' : 'Power Alert')}</span>
                              <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: '#b45309' }}>{formatDist(p.distKm)}</span>
                            </div>
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#713f12' }}>{isZh ? p.zh : p.en}</div>
                            {p.desc && <div style={{ fontSize: 10.5, color: '#854d0e', marginTop: 1 }}>{p.desc}</div>}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : showDetailed ? (
                    <div className="stat-card" style={{ fontSize: 11.5, color: '#854d0e', background: '#fefce8', borderColor: '#fde68a' }}>
                      <div style={{ fontWeight: 700 }}>
                        🟢 {isZh ? '附近供電網運作正常 · 暫無停電通報' : 'Power grid operating normally nearby'}
                      </div>
                      <div style={{ fontSize: 10.5, marginTop: 3 }}>
                        ☎️ {isZh ? '中電緊急熱線 ' : 'CLP '}<a href="tel:27288333" style={{ fontWeight: 700, color: '#854d0e' }}>2728 8333</a>
                        {' · '}
                        {isZh ? '港燈緊急熱線 ' : 'HKE '}<a href="tel:25554999" style={{ fontWeight: 700, color: '#854d0e' }}>2555 4999</a>
                      </div>
                    </div>
                  ) : null}

                  {/* Nearby TD Roadworks */}
                  {rwList.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div className="section-title" style={{ marginBottom: 2 }}>
                        <span style={{ color: '#b45309' }}>
                          🚧 {isZh ? `附近道路維修工程 (${nearby.nearbyRoadworks.length})` : `Nearby Roadworks (${nearby.nearbyRoadworks.length})`}
                        </span>
                      </div>
                      {rwList.map((rw) => (
                        <button
                          key={rw.id}
                          type="button"
                          className="child-row"
                          onClick={() => onFocusPoi(rw.lat, rw.lng, 'roadworks', rw)}
                          style={{ alignItems: 'flex-start', textAlign: 'left', borderColor: '#fcd34d', background: '#fffbeb' }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                              <span style={{ fontWeight: 700, fontSize: 11.5, color: '#78350f' }}>🚧 {isZh ? rw.zh : rw.en}</span>
                              <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: '#b45309' }}>{formatDist(rw.distKm)}</span>
                            </div>
                            {(rw.locDetailZh || rw.locDetailEn) && (
                              <div style={{ fontSize: 10.5, color: '#92400e' }}>{isZh ? rw.locDetailZh : rw.locDetailEn}</div>
                            )}
                            {(rw.start || rw.end) && (
                              <div className="num" style={{ fontSize: 10, color: '#78350f', marginTop: 1 }}>{rw.start || ''} → {rw.end || ''}</div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Nearest HKO Live Webcam (in Alerts view) */}
                  {showDetailed && nearby.nearbyCams?.[0] && (
                    <div className="stat-card" style={{ padding: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, fontWeight: 700, marginBottom: 5 }}>
                        <span>📷 {isZh ? `最近天文台實時鏡頭：${nearby.nearbyCams[0].zh}` : `Nearest HKO Cam: ${nearby.nearbyCams[0].en}`}</span>
                        <span className="num" style={{ fontSize: 10.5, color: '#0369a1' }}>{formatDist(nearby.nearbyCams[0].distKm)}</span>
                      </div>
                      <img
                        src={`${nearby.nearbyCams[0].url}?t=${Math.floor(Date.now() / 60000)}`}
                        alt={nearby.nearbyCams[0].zh}
                        style={{ width: '100%', height: 115, objectFit: 'cover', borderRadius: 7, display: 'block', background: '#0f172a' }}
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* === TRANSPORT (WITH DIRECT LIVE ROUTES & SCHEDULES) === */}
            {(tab === 'all' || tab === 'transport') && (
              <>
                {/* Live Transport Status Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 10,
                    background: 'var(--bg-active)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 11,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: 'var(--accent-primary)' }}>
                    <span className="live-tag" style={{ fontSize: 9.5 }}>{isZh ? '實時' : 'LIVE'}</span>
                    <span>
                      {liveTransport.loading
                        ? isZh ? '正在同步附近所有路線及班次…' : 'Syncing live routes & ETAs…'
                        : liveTransport.updatedAt
                        ? isZh
                          ? `附近交通實時班次 · ${liveTransport.updatedAt} 更新`
                          : `Nearby Live ETAs · ${liveTransport.updatedAt}`
                        : isZh
                        ? '附近交通路線及實時班次'
                        : 'Nearby Routes & Live ETAs'}
                    </span>
                  </span>
                  <button
                    className="btn btn-sm"
                    onClick={() => setTransportRefreshTick((t) => t + 1)}
                    disabled={liveTransport.loading}
                    style={{ padding: '2px 7px', fontSize: 10.5 }}
                    title={isZh ? '立即刷新全部班次' : 'Refresh all live ETAs'}
                  >
                    <RefreshCw size={11} className={liveTransport.loading ? 'spin' : ''} />
                    <span>{isZh ? '刷新' : 'Refresh'}</span>
                  </button>
                </div>

                {/* 1. Nearest MTR Stations with Direct Inline Live Next Trains */}
                {visibleMtr.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <TrainFront size={13} color="#0075c2" />
                        {isZh ? '最近港鐵站 · 實時列車班次' : 'Nearest MTR · Live Next Trains'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {visibleMtr.map((st) => {
                        const lineSchedules = liveTransport.mtr[st.code] || [];
                        return (
                          <div
                            key={st.code}
                            style={{
                              borderRadius: 10,
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--bg-surface)',
                              padding: '8px 10px',
                            }}
                          >
                            {/* Station Header */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: 8,
                                marginBottom: 6,
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span
                                    className="region-swatch"
                                    style={{ width: 9, height: 9, background: st.lines[0]?.color || '#0b5cab', flexShrink: 0 }}
                                  />
                                  <strong style={{ fontSize: 13 }}>
                                    {isZh ? `${st.name_zh}站` : `${st.name_en} Stn`}
                                  </strong>
                                  <span className="num" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)' }}>
                                    {formatDist(st.distKm)}
                                  </span>
                                </div>
                                <div style={{ fontSize: 10, color: '#0f766e', fontWeight: 600, marginTop: 2 }}>
                                  💰 {getMtrStationFare({ code: st.code, lines: st.lines.map((l) => l.code) }, lang)}
                                </div>
                              </div>
                              <button
                                className="btn btn-sm"
                                onClick={() => onSelectMtrStation(st.code)}
                                style={{ padding: '2px 7px', fontSize: 10.5, flexShrink: 0 }}
                              >
                                {isZh ? '全部月台 ›' : 'Full ›'}
                              </button>
                            </div>

                            {/* Inline Live Schedules by Line & Direction */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              {st.lines.map((line) => {
                                const sched = lineSchedules.find((s) => s.lineCode === line.code);
                                const dirs = [];
                                if (sched?.up?.length) dirs.push({ dir: 'UP', trains: sched.up });
                                if (sched?.down?.length) dirs.push({ dir: 'DOWN', trains: sched.down });
                                return (
                                  <div
                                    key={`${st.code}-${line.code}`}
                                    style={{
                                      padding: '5px 7px',
                                      borderRadius: 7,
                                      background: 'var(--bg-subtle)',
                                      borderLeft: `3px solid ${line.color}`,
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                                      <span
                                        style={{
                                          background: line.color,
                                          color: '#fff',
                                          fontSize: 10,
                                          fontWeight: 700,
                                          padding: '1px 6px',
                                          borderRadius: 999,
                                        }}
                                      >
                                        {isZh ? line.name_zh : line.name_en}
                                      </span>
                                      {sched?.isDelay && (
                                        <span style={{ fontSize: 10, fontWeight: 700, color: '#dc2626' }}>
                                          ⚠️ {isZh ? '班次延誤' : 'Delayed'}
                                        </span>
                                      )}
                                    </div>
                                    {dirs.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                        {dirs.map((d) => {
                                          const destName = formatMtrDest(d.trains[0].dest);
                                          return (
                                            <div
                                              key={d.dir}
                                              style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 6,
                                                flexWrap: 'wrap',
                                                fontSize: 11,
                                              }}
                                            >
                                              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                                → {destName}
                                              </span>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                                {d.trains.slice(0, 3).map((tr, i) => {
                                                  const n = Number(tr.ttnt);
                                                  const label =
                                                    Number.isNaN(n)
                                                      ? tr.ttnt
                                                      : n <= 0
                                                      ? isZh ? '即將到達' : 'Now'
                                                      : `${n}${isZh ? '分' : 'm'}`;
                                                  return (
                                                    <span
                                                      key={`${d.dir}-${i}`}
                                                      className="num"
                                                      style={{
                                                        padding: '1px 6px',
                                                        borderRadius: 6,
                                                        fontSize: 10.5,
                                                        fontWeight: 700,
                                                        background: i === 0 ? '#dcfce7' : 'var(--bg-surface)',
                                                        color: i === 0 ? '#15803d' : 'var(--text-secondary)',
                                                        border: i === 0 ? '1px solid #86efac' : '1px solid var(--border-subtle)',
                                                      }}
                                                    >
                                                      {label}
                                                      {tr.plat ? ` · P${tr.plat}` : ''}
                                                    </span>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                                        {liveTransport.loading
                                          ? isZh ? '載入實時班次中…' : 'Loading live trains…'
                                          : isZh ? '暫無實時列車班次（或非服務時段）' : 'No live trains right now'}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Nearest Bus Stops (KMB / CTB / NLB / MTR Bus) with HK Area Classification Pills & Direct Inline All Routes & Live ETAs */}
                {visibleBus.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#dc2626' }}>
                        <span>🚌</span>
                        <span>{isZh ? '最近巴士站 · 目的地地區分類與實時班次' : 'Nearest Bus Stops · Area Filter & Live ETAs'}</span>
                      </span>
                    </div>

                    {busDestAreas.length > 0 && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                        <button
                          type="button"
                          onClick={() => setDestAreaFilter('all')}
                          className={`pill-btn ${destAreaFilter === 'all' ? 'active' : ''}`}
                          style={{ fontSize: 10.5, padding: '2px 7px' }}
                        >
                          {isZh ? '全部方向' : 'All Areas'}
                        </button>
                        {busDestAreas.map((ar) => {
                          const isSel = destAreaFilter === ar.id;
                          return (
                            <button
                              key={ar.id}
                              type="button"
                              onClick={() => setDestAreaFilter(isSel ? 'all' : ar.id)}
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 999,
                                border: `1px solid ${ar.color}`,
                                background: isSel ? ar.color : 'var(--bg-surface)',
                                color: isSel ? '#fff' : ar.color,
                                cursor: 'pointer',
                              }}
                            >
                              {isZh ? ar.zh : ar.en} ({ar.count})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {visibleBus.map((stop) => {
                        const ops = stop.ops?.length ? stop.ops : [stop.op || 'kmb'];
                        const busData = liveTransport.bus[stop.id];
                        const allCards = busData?.cards || [];
                        const cards = destAreaFilter === 'all'
                          ? allCards
                          : allCards.filter((c) => classifyDestinationArea(c.dest).id === destAreaFilter);
                        const allInactive = busData?.inactiveRoutes || [];
                        const inactiveRoutes = destAreaFilter === 'all'
                          ? allInactive
                          : allInactive.filter((ir) => !ir.dest || classifyDestinationArea(ir.dest).id === destAreaFilter);
                        const isExpanded = tab === 'transport' || destAreaFilter !== 'all' || !!expandedBusStops[stop.id];
                        const shownCards = isExpanded ? cards : cards.slice(0, 5);
                        const hiddenCount = cards.length - shownCards.length;

                        return (
                          <div
                            key={stop.id}
                            style={{
                              borderRadius: 10,
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--bg-surface)',
                              padding: '8px 10px',
                            }}
                          >
                            {/* Bus Stop Header */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: 8,
                                marginBottom: 6,
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                  <strong style={{ fontSize: 12.5 }}>
                                    {isZh ? stop.name_zh : stop.name_en}
                                  </strong>
                                  {stop.dir != null && (
                                    <span style={{ fontSize: 9.5, fontWeight: 700, padding: '0 5px', borderRadius: 4, background: '#e0f2fe', color: '#0369a1' }}>
                                      {formatBearingDir(stop.dir, lang)}
                                    </span>
                                  )}
                                  <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#dc2626' }}>
                                    {formatDist(stop.distKm)}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                                  {ops.map((o) => {
                                    const meta = BUS_OP_META[o] || BUS_OP_META.kmb;
                                    return (
                                      <span
                                        key={o}
                                        style={{
                                          background: meta.bg,
                                          color: '#fff',
                                          fontSize: 9.5,
                                          fontWeight: 700,
                                          padding: '1px 5px',
                                          borderRadius: 999,
                                        }}
                                      >
                                        {isZh ? meta.zh : meta.en}
                                      </span>
                                    );
                                  })}
                                  {ops.length > 1 && (
                                    <span
                                      style={{
                                        background: '#f3e8ff',
                                        color: '#7e22ce',
                                        border: '1px solid #d8b4fe',
                                        fontSize: 9.5,
                                        fontWeight: 700,
                                        padding: '0 5px',
                                        borderRadius: 999,
                                      }}
                                    >
                                      {isZh ? '共用站' : 'Shared'}
                                    </span>
                                  )}
                                  {cards.length > 0 && (
                                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                      · {cards.length} {isZh ? '條實時路線' : 'live routes'}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                className="btn btn-sm"
                                onClick={() => onFocusPoi(stop.lat, stop.lng, 'bus_stops', stop)}
                                style={{ padding: '2px 7px', fontSize: 10.5, flexShrink: 0 }}
                              >
                                {isZh ? '詳情 ›' : 'Info ›'}
                              </button>
                            </div>

                            {/* Live Bus Route Cards */}
                            {shownCards.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                {shownCards.map((c, idx) => {
                                  const meta = BUS_OP_META[c.op] || BUS_OP_META.kmb;
                                  const fare = getBusRouteFare(c.route, c.op.toUpperCase(), lang);
                                  const rmkText = c.arrivals[0]?.rmk;
                                  const areaInfo = classifyDestinationArea(c.dest);
                                  return (
                                    <div
                                      key={`${stop.id}-${c.op}-${c.route}-${c.dest}-${idx}`}
                                      style={{
                                        padding: '5px 7px',
                                        borderRadius: 7,
                                        background: 'var(--bg-subtle)',
                                        border: '1px solid var(--border-subtle)',
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                                          <span
                                            style={{
                                              background: meta.bg,
                                              color: '#fff',
                                              padding: '1px 6px',
                                              borderRadius: 5,
                                              fontWeight: 800,
                                              fontSize: 11,
                                              flexShrink: 0,
                                            }}
                                          >
                                            {c.route}
                                          </span>
                                          <span
                                            style={{
                                              fontWeight: 700,
                                              fontSize: 11,
                                              color: 'var(--text-primary)',
                                              whiteSpace: 'nowrap',
                                              overflow: 'hidden',
                                              textOverflow: 'ellipsis',
                                            }}
                                          >
                                            → {c.dest}
                                          </span>
                                          {areaInfo.id !== 'other' && (
                                            <span
                                              style={{
                                                fontSize: 9,
                                                fontWeight: 700,
                                                color: areaInfo.color,
                                                background: '#fff',
                                                border: `1px solid ${areaInfo.color}44`,
                                                padding: '0 4px',
                                                borderRadius: 4,
                                                flexShrink: 0,
                                              }}
                                            >
                                              {isZh ? areaInfo.zh : areaInfo.en}
                                            </span>
                                          )}
                                        </div>
                                        <span
                                          style={{
                                            fontSize: 9.5,
                                            fontWeight: 700,
                                            color: '#0f766e',
                                            background: '#f0fdfa',
                                            border: '1px solid #99f6e4',
                                            padding: '0 5px',
                                            borderRadius: 999,
                                            flexShrink: 0,
                                          }}
                                        >
                                          {fare}
                                        </span>
                                      </div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                                        {c.arrivals.map((a, aIdx) => (
                                          <span
                                            key={aIdx}
                                            className="num"
                                            style={{
                                              padding: '1px 6px',
                                              borderRadius: 6,
                                              fontSize: 10.5,
                                              fontWeight: 700,
                                              background: aIdx === 0 ? '#dcfce7' : 'var(--bg-surface)',
                                              color: aIdx === 0 ? '#15803d' : 'var(--text-secondary)',
                                              border: aIdx === 0 ? '1px solid #86efac' : '1px solid var(--border-subtle)',
                                            }}
                                          >
                                            {a.mins === 0 ? (isZh ? '即將到站' : 'Now') : `${a.mins}${isZh ? '分' : 'm'}`}
                                            {a.clock && (
                                              <span style={{ opacity: 0.72, fontWeight: 500, marginLeft: 3 }}>
                                                ({a.clock})
                                              </span>
                                            )}
                                          </span>
                                        ))}
                                        {rmkText && (
                                          <span
                                            style={{
                                              fontSize: 9.5,
                                              color: '#b45309',
                                              background: '#fef3c7',
                                              padding: '0 5px',
                                              borderRadius: 4,
                                            }}
                                          >
                                            {rmkText}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}

                                {hiddenCount > 0 && (
                                  <button
                                    className="btn btn-sm"
                                    onClick={() =>
                                      setExpandedBusStops((prev) => ({ ...prev, [stop.id]: true }))
                                    }
                                    style={{ width: '100%', justifyContent: 'center', fontSize: 11, padding: '4px 8px' }}
                                  >
                                    {isZh
                                      ? `展開全部 ${cards.length} 條實時路線（尚有 ${hiddenCount} 條）▾`
                                      : `Show all ${cards.length} live routes (+${hiddenCount} more) ▾`}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '4px 0' }}>
                                {liveTransport.loading || !busData
                                  ? isZh ? '正在載入此站所有巴士路線及實時班次…' : 'Loading all routes & live ETAs…'
                                  : destAreaFilter !== 'all'
                                  ? isZh ? '此分站暫無該區方向的實時班次' : 'No live ETAs for selected destination area'
                                  : isZh ? '暫無實時班次（或非服務時段）' : 'No live arrivals right now'}
                              </div>
                            )}

                            {/* Other Known Routes at this Stop (Off-hours / No current ETA) */}
                            {inactiveRoutes.length > 0 && (
                              <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed var(--border-subtle)' }}>
                                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 3 }}>
                                  {isZh ? '其他途經路線（暫無班次／非服務時段）：' : 'Other routes (no active ETA):'}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  {inactiveRoutes.slice(0, 14).map((ir, idx) => {
                                    const meta = BUS_OP_META[ir.op] || BUS_OP_META.kmb;
                                    return (
                                      <span
                                        key={`${ir.op}-${ir.route}-${idx}`}
                                        title={ir.dest ? `→ ${ir.dest}${ir.rmk ? ` (${ir.rmk})` : ''}` : ''}
                                        style={{
                                          fontSize: 10,
                                          fontWeight: 700,
                                          padding: '1px 5px',
                                          borderRadius: 4,
                                          border: `1px solid ${meta.bg}`,
                                          color: meta.bg,
                                          background: 'var(--bg-surface)',
                                        }}
                                      >
                                        {ir.route}
                                        {ir.dest ? ` ${ir.dest}` : ''}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2b. Nearest Green Minibus (GMB) Stops with Direct Inline Live ETAs */}
                {visibleGmb.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#059669' }}>
                        <span>🚐</span>
                        <span>{isZh ? '最近綠色專線小巴站 · 實時班次' : 'Nearest Green Minibus (GMB) · Live ETA'}</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {visibleGmb.map((stop) => {
                        const gData = liveTransport.gmb[stop.id];
                        const cards = gData?.cards || [];
                        return (
                          <div
                            key={`gmb-${stop.id}`}
                            style={{
                              borderRadius: 10,
                              border: '1px solid #a7f3d0',
                              background: '#f0fdf4',
                              padding: '8px 10px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                  <strong style={{ fontSize: 12.5, color: '#065f46' }}>{isZh ? stop.name_zh : stop.name_en}</strong>
                                  <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>
                                    {formatDist(stop.distKm)}
                                  </span>
                                </div>
                              </div>
                              <button
                                className="btn btn-sm"
                                onClick={() => onFocusPoi(stop.lat, stop.lng, 'gmb_stops', stop)}
                                style={{ padding: '2px 7px', fontSize: 10.5, flexShrink: 0 }}
                              >
                                {isZh ? '詳情 ›' : 'Info ›'}
                              </button>
                            </div>
                            {cards.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {cards.slice(0, 4).map((c, idx) => (
                                  <div key={`${stop.id}-gmb-${c.route}-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, background: '#fff', borderRadius: 6, padding: '4px 7px', border: '1px solid #bbf7d0' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                                      <span style={{ background: '#059669', color: '#fff', padding: '0 6px', borderRadius: 4, fontWeight: 800, fontSize: 11, flexShrink: 0 }}>
                                        {c.route}
                                      </span>
                                      <span style={{ fontSize: 11, fontWeight: 600, color: '#065f46', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        → {c.dest}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                                      {c.arrivals.slice(0, 2).map((a, aIdx) => (
                                        <span key={aIdx} className="num" style={{ fontSize: 10.5, fontWeight: 700, padding: '0 5px', borderRadius: 5, background: aIdx === 0 ? '#059669' : '#ecfdf5', color: aIdx === 0 ? '#fff' : '#065f46' }}>
                                          {a.mins === 0 ? (isZh ? '即將' : 'Now') : `${a.mins}${isZh ? '分' : 'm'}`}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                {(stop.routes || []).slice(0, 6).map((r, i) => (
                                  <span key={`${r.rid}-${i}`} style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#fff', color: '#059669', border: '1px solid #86efac' }}>
                                    {r.rno} → {isZh ? r.destZh : r.destEn}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Nearest Light Rail Stops with Direct Inline Live Trains */}
                {visibleLrt.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#d97706' }}>
                        <span>🚊</span>
                        <span>{isZh ? '最近輕鐵站 · 實時班次' : 'Nearest Light Rail · Live Trains'}</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {visibleLrt.map((st) => {
                        const trains = liveTransport.lrt[st.id] || [];
                        return (
                          <div
                            key={st.id}
                            style={{
                              borderRadius: 10,
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--bg-surface)',
                              padding: '8px 10px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <strong style={{ fontSize: 12.5 }}>{isZh ? st.name_zh : st.name_en}</strong>
                                  <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#d97706' }}>
                                    {formatDist(st.distKm)}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                                  {(st.routes || []).map((r) => (
                                    <span
                                      key={r}
                                      style={{
                                        background: '#fef3c7',
                                        color: '#92400e',
                                        border: '1px solid #fcd34d',
                                        fontSize: 10,
                                        fontWeight: 700,
                                        padding: '0 5px',
                                        borderRadius: 4,
                                      }}
                                    >
                                      {r}
                                    </span>
                                  ))}
                                  <span style={{ fontSize: 10, color: '#0f766e', fontWeight: 600 }}>
                                    💰 {isZh ? LIGHT_RAIL_FARE.shortZh : LIGHT_RAIL_FARE.shortEn}
                                  </span>
                                </div>
                              </div>
                              <button
                                className="btn btn-sm"
                                onClick={() => onFocusPoi(st.lat, st.lng, 'light_rail', st)}
                                style={{ padding: '2px 7px', fontSize: 10.5, flexShrink: 0 }}
                              >
                                {isZh ? '詳情 ›' : 'Info ›'}
                              </button>
                            </div>

                            {trains.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                {trains.slice(0, 8).map((t, idx) => (
                                  <div
                                    key={`${st.id}-${t.platform}-${t.routeNo}-${idx}`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 6,
                                      padding: '3px 6px',
                                      borderRadius: 6,
                                      background: 'var(--bg-subtle)',
                                      fontSize: 11,
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                                      <span
                                        style={{
                                          background: '#d97706',
                                          color: '#fff',
                                          padding: '0 5px',
                                          borderRadius: 4,
                                          fontWeight: 800,
                                          fontSize: 10.5,
                                        }}
                                      >
                                        {t.routeNo}
                                      </span>
                                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        → {isZh ? t.destZh : t.destEn}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                      <span className="num" style={{ fontWeight: 700, color: '#15803d', fontSize: 11 }}>
                                        {isZh ? t.timeZh : t.timeEn}
                                      </span>
                                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                        P{t.platform} ({t.cars}{isZh ? '卡' : 'c'})
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                                {liveTransport.loading
                                  ? isZh ? '載入輕鐵實時班次中…' : 'Loading Light Rail ETA…'
                                  : isZh ? '暫無實時輕鐵班次' : 'No live Light Rail trains'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. Tram Stops & Ferry Piers with Route / Headway / Fare */}
                {renderPoiGroup(
                  '最近電車站 (路線及班次)',
                  'Nearest Tram Stops (Routes & Headway)',
                  '🚃',
                  '#047857',
                  'tram',
                  nearby.nearestTram,
                  (it) => `${getTramServiceSummary(it, lang)} · 💰 ${isZh ? TRAM_FARE.zh : TRAM_FARE.en}`
                )}
                {renderPoiGroup(
                  '最近渡輪碼頭 (航線及班次)',
                  'Nearest Ferry Piers (Routes & Headway)',
                  '⛴️',
                  '#0284c7',
                  'ferry',
                  nearby.nearestFerry,
                  (it) => `${getFerryServiceSummary(it, lang)} · 💰 ${getFerryFare(`${it.name_zh || ''} ${it.name_en || ''}`, lang)}`
                )}

                {/* 5. Live Carparks */}
                {nearby.nearestCarparks.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Car size={13} color="#0284c7" />
                        {isZh ? '最近實時空位停車場' : 'Nearest Live Carparks'}
                      </span>
                    </div>
                    <div className="child-list">
                      {(tab === 'all' ? nearby.nearestCarparks.slice(0, 2) : nearby.nearestCarparks).map((cp) => {
                        const color = cp.vacancy >= 30 ? '#0d9468' : cp.vacancy > 0 ? '#d97706' : '#dc2626';
                        return (
                          <button
                            key={cp.id}
                            className="child-row"
                            onClick={() => onFocusPoi(cp.lat, cp.lng, 'carparks', cp)}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="child-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {cp.name}
                              </div>
                              <div className="child-sub num">
                                {formatDist(cp.distKm)} · {cp.district || ''}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                              <strong className="num" style={{ color, fontSize: 14 }}>{cp.vacancy}</strong>
                              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '空位' : 'free'}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. Live Traffic CCTV & EV Chargers */}
                {renderPoiGroup(
                  '最近運輸署實時交通快拍 CCTV',
                  'Nearest Live Traffic CCTV',
                  '📹',
                  '#0284c7',
                  'traffic_cctv',
                  nearby.nearestCctv,
                  (it) => `${it.reg || ''} · ${isZh ? '點擊睇實時路況圖' : 'Tap for live snapshot'}`
                )}
                {renderPoiGroup('最近電動車充電站 (快充/中充)', 'Nearest EV Chargers', '⚡', '#10b981', 'ev_chargers', nearby.nearestEv, (it) => [it.speed, isZh ? it.tariffZh : it.tariffEn].filter(Boolean).join(' · ') || it.sub || '')}
                {renderPoiGroup('最近油站 / LPG 加氣站', 'Nearest Petrol / LPG Stations', '⛽', '#ea580c', 'petrol_stations', nearby.nearestPetrol, (it) => {
                  const brandInfo = cityLive?.fuelPrices?.byBrand?.[it.brand];
                  const stdPrice = brandInfo?.fuels?.['Standard Petrol']?.price;
                  const tags = [];
                  if (stdPrice) tags.push(`${isZh ? '無鉛' : 'Std'} HK$${Number(stdPrice).toFixed(2)}/L`);
                  if (it.lpg) tags.push('LPG');
                  if (it.is24) tags.push('24H');
                  return tags.join(' · ') || (isZh ? it.brandZh || it.brand : it.brand);
                })}
              </>
            )}

            {/* === FITNESS / RUNNING / TOILETS / WATER / SUPPLIES / LOCKERS / 24/7 === */}
            {(tab === 'all' || tab === 'fitness') && (
              <>
                {nearby.nearestRunRoutes.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#ea580c' }}>
                        <Footprints size={13} />
                        {isZh ? '最近智能跑步路線 (點擊顯示)' : 'Nearest Running Routes'}
                      </span>
                    </div>
                    <div className="child-list">
                      {(tab === 'all' ? nearby.nearestRunRoutes.slice(0, 2) : nearby.nearestRunRoutes).map((r) => (
                        <button
                          key={r.id}
                          className="child-row"
                          onClick={() => onSelectRunRoute(r)}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="child-name">{isZh ? r.name_zh : r.name_en}</div>
                            <div className="child-sub">{r.distKm} km · {isZh ? r.level_zh : r.level_en}</div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                            <div className="num" style={{ fontWeight: 700, fontSize: 12, color: '#ea580c' }}>
                              {formatDist(r.distKm)}
                            </div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isZh ? '顯示路線 ›' : 'Show ›'}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {renderPoiGroup('最近公廁 / 洗手間', 'Nearest Public Toilets', '🚻', '#0d9488', 'toilets', nearby.nearestToilets, (it) => it.access || (isZh ? '公眾洗手間' : 'Public Restroom'))}
                {renderPoiGroup('最近免費飲水機 / 加水站', 'Nearest Free Water', '💧', '#0284c7', 'water_free', nearby.nearestWaterFree)}
                {renderPoiGroup('最近付款智能加水站', 'Nearest Paid Water', '💧', '#4f46e5', 'water_paid', nearby.nearestWaterPaid)}
                {renderPoiGroup('最近補給站 / 便利店', 'Nearest Supply / 24h Store', '🥤', '#d97706', 'supply_stations', nearby.nearestSupplies, (it) => it.brand || '')}
                {renderPoiGroup('最近運動用 Locker / 淋浴', 'Nearest Sports Lockers', '🔐', '#7c3aed', 'sports_lockers', nearby.nearestLockers, (it) => it.fee || '')}
                {renderPoiGroup('最近田徑運動場 (400m)', 'Nearest Sports Grounds', '🏟️', '#dc2626', 'sports_grounds', nearby.nearestSportsGrounds, (it) => `${it.track} · ${isZh ? '設淋浴/水機' : 'Showers & Water'}`)}
                {renderPoiGroup('最近康文署體育館', 'Nearest Sports Centres', '🏢', '#0891b2', 'sports', nearby.nearestSportsCentres)}
                {renderPoiGroup('最近 24/7 Fitness', 'Nearest 24/7 Fitness', '🏋️', '#111827', 'fitness_247', nearby.nearest247, () => (isZh ? '24小時健身 · 淋浴儲物' : '24h Gym · Showers'))}
              </>
            )}

            {/* === MEDICAL: HOSPITALS, CLINICS, AED & PHARMACIES === */}
            {(tab === 'all' || tab === 'medical') && (
              <>
                {nearby.nearestHospitals.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#b91c1c' }}>
                        <Cross size={13} />
                        {isZh ? '最近公立醫院急症室 (實時輪候)' : 'Nearest Hospital A&E (Live Wait)'}
                      </span>
                    </div>
                    <div className="child-list">
                      {nearby.nearestHospitals.map((h) => {
                        const dName = DISTRICT_BY_ID[h.districtId];
                        return (
                          <button
                            key={h.apiName}
                            className="child-row"
                            onClick={() => onFocusPoi(h.lat, h.lng, 'hospitals', h)}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <div className="child-name">{isZh ? h.name_zh : h.apiName}</div>
                                <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#b91c1c', flexShrink: 0 }}>
                                  {formatDist(h.distKm)}
                                </span>
                              </div>
                              <div className="child-sub">
                                {dName ? (isZh ? dName.name_zh : dName.name_en) : ''}
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 4, fontSize: 10 }}>
                                <span style={{ background: '#fef2f2', color: '#991b1b', padding: '1px 5px', borderRadius: 4 }}>
                                  🔴 {isZh ? '危殆' : 'T1'}: <strong>{formatHaWait(h.t1wt, lang)}</strong>
                                </span>
                                <span style={{ background: '#fff7ed', color: '#9a3412', padding: '1px 5px', borderRadius: 4 }}>
                                  🟠 {isZh ? '危急' : 'T2'}: <strong>{formatHaWait(h.t2wt, lang)}</strong>
                                </span>
                                <span style={{ background: '#fefce8', color: '#92400e', padding: '1px 5px', borderRadius: 4 }}>
                                  🟡 {isZh ? '緊急' : 'T3'}: <strong>{formatHaWait(h.t3p50, lang)}</strong>{h.t3p95 ? ` (95% ${formatHaWait(h.t3p95, lang)})` : ''}
                                </span>
                                <span style={{ background: '#f0f9ff', color: '#b91c1c', padding: '1px 5px', borderRadius: 4 }}>
                                  🔵 {isZh ? '次/非急' : 'T4/5'}: <strong>{formatHaWait(h.t45p50, lang)}</strong>{h.t45p95 ? ` (95% ${formatHaWait(h.t45p95, lang)})` : ''}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {nearby.nearestPrivateHospitals?.length > 0 && (
                  <div>
                    <div className="section-title">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#7e22ce' }}>
                        <span>🏥</span>
                        <span>{isZh ? '最近私家醫院 (24h門診/急症)' : 'Nearest Private Hospitals'}</span>
                      </span>
                    </div>
                    <div className="child-list">
                      {(tab === 'all' ? nearby.nearestPrivateHospitals.slice(0, 2) : nearby.nearestPrivateHospitals).map((h) => {
                        const st = getFacilityOpenStatus('private_hospitals', h, lang);
                        return (
                          <button
                            key={h.id}
                            className="child-row"
                            onClick={() => onFocusPoi(h.lat, h.lng, 'private_hospitals', h)}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="child-name">{isZh ? h.zh : h.en}</div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2, flexWrap: 'wrap' }}>
                                <span style={{ padding: '0 6px', borderRadius: 999, fontSize: 10, fontWeight: 700, background: st.bg, color: st.color }}>
                                  {st.badge}
                                </span>
                                <span style={{ fontSize: 10.5, color: '#64748b' }}>📞 {h.phone}</span>
                              </div>
                              <div className="child-sub" style={{ color: '#6b21a8', marginTop: 2 }}>
                                💰 {isZh ? h.feeZh : h.feeEn}
                              </div>
                            </div>
                            <strong className="num" style={{ color: '#7e22ce', fontSize: 12, flexShrink: 0 }}>
                              {formatDist(h.distKm)}
                            </strong>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {renderPoiGroup('最近診所 / 普通科門診 (實時開診狀態)', 'Nearest Clinics (Live Open Status)', '🩺', '#16a34a', 'clinics', nearby.nearestClinics, (it) => {
                  const st = getClinicLiveStatus(it, lang);
                  return `${st.badge} · ${st.hours}`;
                })}
                {renderPoiGroup('最近 AED 自動心臟除顫器', 'Nearest Public AED', '🫀', '#ef4444', 'aed', nearby.nearestAed, (it) => it.sub || '')}
                {renderPoiGroup('最近社區 / 24小時藥房', 'Nearest Pharmacies', '💊', '#059669', 'pharmacies', nearby.nearestPharmacies, (it) => it.sub || '')}
              </>
            )}

            {/* === CIVIC, RECYCLING, BANKS & SCHOOLS === */}
            {(tab === 'all' || tab === 'civic') && (
              <>
                {renderPoiGroup('最近銀行分行 (HKMA)', 'Nearest Bank Branches', '🏦', '#b45309', 'banks', nearby.nearestBanks, (it) => `${it.bank || ''} · ${it.addr || ''}`)}
                {renderPoiGroup('最近綠在區區 回收站', 'Nearest GREEN@COMMUNITY', '♻️', '#16a34a', 'green_stations', nearby.nearestGreen)}
                {renderPoiGroup('最近社區回收點', 'Nearest Recycling Points', '♻️', '#65a30d', 'recycling', nearby.nearestRecycling)}
                {renderPoiGroup('最近公共圖書館', 'Nearest Public Libraries', '📚', '#7c3aed', 'libraries', nearby.nearestLibraries)}
                {renderPoiGroup('最近公眾街市', 'Nearest Public Markets', '🥬', '#ea580c', 'markets', nearby.nearestMarkets)}
                {renderPoiGroup('最近香港郵政局', 'Nearest Post Offices', '📮', '#059669', 'post_offices', nearby.nearestPost)}
                {renderPoiGroup('最近學校 / 大學 / HD (教育局)', 'Nearest Schools / Univ. (EDB)', '🎓', '#2563eb', 'schools', nearby.nearestSchools, (it) => `${it.cat || ''}${it.net ? ` · ${isZh ? '校網' : 'Net'} ${it.net}` : ''}`)}
                {renderPoiGroup('最近郊野公園 / 泳灘', 'Nearest Parks & Beaches', '🏖️', '#15803d', 'nature', nearby.nearestNature)}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
