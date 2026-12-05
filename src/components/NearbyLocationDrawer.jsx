import { useEffect, useMemo, useState } from 'react';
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
  TrainFront,
  Wind,
  X,
} from 'lucide-react';
import { DISTRICT_BY_ID } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { getClinicLiveStatus, getFacilityOpenStatus } from '../utils/clinicHours';
import { getAqhiBadgeStyle, haversineKm } from '../utils/metrics';
import {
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
  onLocateMe,
  onSimulateLocation,
  districts,
  subdistricts,
  liveData,
  fitnessData,
  supportData,
  schoolsData,
  privateHospitalsData,
  onSelectEntity,
  onSelectMtrStation,
  onSelectRunRoute,
  onFocusPoi,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('all'); // 'all' | 'transport' | 'fitness' | 'medical' | 'civic'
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
      fetch('./data/hk-light-rail.json').then((r) => r.json()),
      fetch('./data/hk-tram-ferry.json').then((r) => r.json()),
      fetch('./data/hk-bus-stops.json?v=4').then((r) => r.json()),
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
      3
    );
    const nearestCctv = topNearest(
      (extraData.cctv || []).map((c) => ({ ...c, name_zh: c.zh, name_en: c.en })),
      pt,
      2
    );
    const nearestEv = topNearest(
      (extraData.extraPois?.ev_chargers || []).map((p) => ({ ...p, name_zh: p.zh, name_en: p.en })),
      pt,
      2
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

    return {
      inHK,
      nearestSub,
      nearestDistrict,
      nearestWeather,
      nearestAqhi,
      nearestMtr,
      nearestLrt,
      nearestBus,
      nearestCctv,
      nearestEv,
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
    };
  }, [userLocation, districts, subdistricts, liveData, fitnessData, supportData, schoolsData, privateHospitalsData, extraData]);

  const aqhiStyle = getAqhiBadgeStyle(nearby?.nearestAqhi?.aqhi);

  const renderPoiGroup = (titleZh, titleEn, emoji, color, overlayKey, items, subtitleFn) => {
    if (!items?.length) return null;
    const displayItems = tab === 'all' ? items.slice(0, 2) : items;
    const showHours = !['light_rail', 'tram', 'ferry', 'bus_stops', 'traffic_cctv'].includes(overlayKey);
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
                onClick={() => onFocusPoi(it.lat, it.lng, overlayKey)}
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
          <div>
            <h2 className="inspector-title">
              {nearby?.nearestSub
                ? isZh
                  ? `${nearby.nearestSub.name_zh} 附近`
                  : `Near ${nearby.nearestSub.name_en}`
                : isZh
                ? '我的實時位置'
                : 'My Live Location'}
            </h2>
            <div className="inspector-subtitle num">
              {userLocation
                ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}${
                    userLocation.accuracy ? ` (±${Math.round(userLocation.accuracy)}m)` : ''
                  }${userLocation.simulated ? (isZh ? ' · 模擬位置' : ' · Simulated') : ''}`
                : isZh
                ? '點擊右方按鈕啟用 GPS 定位'
                : 'Tap Locate to enable GPS'}
            </div>
          </div>
          <button
            className="btn btn-sm btn-primary"
            onClick={onLocateMe}
            disabled={locLoading}
          >
            <LocateFixed size={13} className={locLoading ? 'spin' : ''} />
            <span>{isZh ? '重新定位' : 'Locate'}</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div style={{ display: 'flex', gap: 4, marginTop: 10, flexWrap: 'wrap' }}>
          {[
            { id: 'all', zh: '全部最近', en: 'All' },
            { id: 'transport', zh: '交通泊車', en: 'Transport' },
            { id: 'fitness', zh: '跑步/廁所/水', en: 'Run/WC/Water' },
            { id: 'medical', zh: '醫院診所', en: 'Medical' },
            { id: 'civic', zh: '銀行/回收/社區', en: 'Civic/Bank' },
          ].map((t) => (
            <button
              key={t.id}
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11.5, padding: '3px 8px' }}
            >
              {isZh ? t.zh : t.en}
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

            {/* === TRANSPORT === */}
            {(tab === 'all' || tab === 'transport') && (
              <>
                <div>
                  <div className="section-title">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <TrainFront size={13} color="#0075c2" />
                      {isZh ? '最近港鐵站 (點擊即睇實時到站)' : 'Nearest MTR Stations (Live ETA)'}
                    </span>
                  </div>
                  <div className="child-list">
                    {(tab === 'all' ? nearby.nearestMtr.slice(0, 2) : nearby.nearestMtr).map((st) => (
                      <button
                        key={st.code}
                        className="child-row"
                        onClick={() => onSelectMtrStation(st.code)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            className="region-swatch"
                            style={{ width: 10, height: 10, background: st.lines[0]?.color || '#0b5cab', flexShrink: 0 }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div className="child-name">{isZh ? `${st.name_zh}站` : `${st.name_en} Stn`}</div>
                            <div className="child-sub">
                              {st.lines.map((l) => (isZh ? l.name_zh : l.code)).join(' · ')}
                            </div>
                            <div style={{ fontSize: 10, color: '#0f766e', fontWeight: 600, marginTop: 1 }}>
                              💰 {getMtrStationFare({ code: st.code, lines: st.lines.map((l) => l.code) }, lang)}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div className="num" style={{ fontWeight: 700, fontSize: 12, color: 'var(--accent-primary)' }}>
                            {formatDist(st.distKm)}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            {isZh ? '實時班次 ›' : 'Live ETA ›'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {renderPoiGroup(
                  '最近巴士站 (九巴/城巴/嶼巴/港鐵巴士 · 實時到站)',
                  'Nearest Bus Stops (KMB/CTB/NLB/MTR Bus Live ETA)',
                  '🚌',
                  '#dc2626',
                  'bus_stops',
                  nearby.nearestBus,
                  (it) => {
                    const ops = it.ops?.length ? it.ops : [it.op || 'kmb'];
                    const opLabel = ops
                      .map((o) =>
                        o === 'ctb'
                          ? isZh ? '城巴' : 'CTB'
                          : o === 'nlb'
                          ? isZh ? '嶼巴' : 'NLB'
                          : o === 'mtrb'
                          ? isZh ? '港鐵巴士' : 'MTR Bus'
                          : isZh ? '九巴' : 'KMB'
                      )
                      .join('+');
                    const sharedTag = ops.length > 1 ? (isZh ? ' 共用站' : ' Shared') : '';
                    return `${opLabel}${sharedTag} · 💰 ${getBusStopFareSummary(it, lang)}`;
                  }
                )}

                {renderPoiGroup(
                  '最近運輸署實時交通快拍 CCTV',
                  'Nearest Live Traffic CCTV',
                  '📹',
                  '#0284c7',
                  'traffic_cctv',
                  nearby.nearestCctv,
                  (it) => `${it.reg || ''} · ${isZh ? '點擊睇實時路況圖' : 'Tap for live snapshot'}`
                )}

                {renderPoiGroup('最近電動車充電站 (快充/中充)', 'Nearest EV Chargers', '⚡', '#10b981', 'ev_chargers', nearby.nearestEv, (it) => it.sub || '')}

                {renderPoiGroup(
                  '最近輕鐵站 (點擊可查實時班次)',
                  'Nearest Light Rail Stops',
                  '🚊',
                  '#d97706',
                  'light_rail',
                  nearby.nearestLrt,
                  (it) => `${it.routes ? `${isZh ? '路線' : 'Routes'}: ${it.routes.join('/')} · ` : ''}💰 ${isZh ? LIGHT_RAIL_FARE.shortZh : LIGHT_RAIL_FARE.shortEn}`
                )}

                {renderPoiGroup(
                  '最近電車站',
                  'Nearest Tram Stops',
                  '🚃',
                  '#047857',
                  'tram',
                  nearby.nearestTram,
                  () => `💰 ${isZh ? TRAM_FARE.zh : TRAM_FARE.en}`
                )}
                {renderPoiGroup(
                  '最近渡輪碼頭',
                  'Nearest Ferry Piers',
                  '⛴️',
                  '#0284c7',
                  'ferry',
                  nearby.nearestFerry,
                  (it) => `💰 ${getFerryFare(`${it.name_zh || ''} ${it.name_en || ''}`, lang)}`
                )}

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
                            onClick={() => onFocusPoi(cp.lat, cp.lng, 'carparks')}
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
                            onClick={() => onFocusPoi(h.lat, h.lng, 'hospitals')}
                          >
                            <div>
                              <div className="child-name">{isZh ? h.name_zh : h.apiName}</div>
                              <div className="child-sub num">
                                {formatDist(h.distKm)} · {dName ? (isZh ? dName.name_zh : dName.name_en) : ''}
                              </div>
                            </div>
                            <strong className="num" style={{ color: '#b91c1c', fontSize: 12.5 }}>
                              {h.t45p50 || '—'}
                            </strong>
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
                            onClick={() => onFocusPoi(h.lat, h.lng, 'private_hospitals')}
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
