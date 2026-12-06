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
import { DISTRICT_BY_ID } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { formatHaWait } from '../services/realtimeApi';
import { getClinicLiveStatus, getFacilityOpenStatus } from '../utils/clinicHours';
import {
  BUS_OP_META,
  fetchBusStopLiveEtas,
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

const CATEGORY_META = {
  bus_stops: { emoji: '🚌', zh: '巴士站', en: 'Bus Stop', color: '#dc2626' },
  light_rail: { emoji: '🚊', zh: '輕鐵站', en: 'Light Rail', color: '#d97706' },
  tram: { emoji: '🚃', zh: '電車站', en: 'Tram Stop', color: '#047857' },
  ferry: { emoji: '⛴️', zh: '渡輪碼頭', en: 'Ferry Pier', color: '#0284c7' },
  carparks: { emoji: '🅿️', zh: '實時空位停車場', en: 'Live Carpark', color: '#0284c7' },
  traffic_cctv: { emoji: '📹', zh: '運輸署實時交通快拍', en: 'Live Traffic CCTV', color: '#0284c7' },
  ev_chargers: { emoji: '⚡', zh: '電動車充電站', en: 'EV Charger', color: '#10b981' },
  hospitals: { emoji: '🏥', zh: '公立醫院急症室', en: 'Public Hospital A&E', color: '#b91c1c' },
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
  hasReturnDrawer,
  onSelectMtrStation,
  onSimulateLocation,
  onRecenter,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [busLive, setBusLive] = useState({ loading: false, cards: [], inactiveRoutes: [], updatedAt: '' });
  const [lrtLive, setLrtLive] = useState({ loading: false, trains: [], updatedAt: '' });
  const [cctvTick, setCctvTick] = useState(0);

  const key = poi?.overlayKey || 'poi';
  const meta = CATEGORY_META[key] || { emoji: '📍', zh: '地點詳情', en: 'Location Details', color: '#0b5cab' };

  const lat = Number(poi?.lat);
  const lng = Number(poi?.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const titleZh = poi?.name_zh || poi?.zh || poi?.name || poi?.title_zh || poi?.apiName || poi?.place || poi?.station || '';
  const titleEn = poi?.name_en || poi?.en || poi?.name || poi?.title_en || poi?.apiName || poi?.place || poi?.station || titleZh;
  const primaryTitle = isZh ? titleZh || titleEn : titleEn || titleZh;
  const secondaryTitle = isZh ? (titleEn !== titleZh ? titleEn : '') : (titleZh !== titleEn ? titleZh : '');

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

  // Open / Maintenance status
  const openStatus = useMemo(() => {
    if (!poi) return null;
    if (key === 'clinics') return getClinicLiveStatus(poi, lang);
    if (['bus_stops', 'light_rail', 'tram', 'ferry', 'traffic_cctv', 'weather', 'aqhi', 'trunk_routes', 'border_ports'].includes(key)) {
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
    if (key === 'bus_stops') {
      loadBusEtas();
      const t = setInterval(loadBusEtas, 30000);
      return () => clearInterval(t);
    }
    if (key === 'light_rail') {
      loadLrtEtas();
      const t = setInterval(loadLrtEtas, 20000);
      return () => clearInterval(t);
    }
  }, [key, poi?.id, loadBusEtas, loadLrtEtas]);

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

            {busLive.cards.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {busLive.cards.map((c, idx) => {
                  const m = BUS_OP_META[c.op] || BUS_OP_META.kmb;
                  const fare = getBusRouteFare(c.route, c.op.toUpperCase(), lang);
                  const rmkText = c.arrivals[0]?.rmk;
                  return (
                    <div
                      key={`${c.op}-${c.route}-${c.dest}-${idx}`}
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
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 6px', borderRadius: 999, flexShrink: 0 }}>
                          {fare}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 5 }}>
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
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="stat-card" style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                {busLive.loading
                  ? isZh ? '正在同步所有巴士路線實時到站…' : 'Loading live bus arrivals…'
                  : isZh ? '暫無實時班次（或非服務時段）' : 'No live arrivals right now'}
              </div>
            )}

            {busLive.inactiveRoutes.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {isZh ? '其他途經路線（暫無班次／非服務時段）：' : 'Other routes at this stop:'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {busLive.inactiveRoutes.map((ir, idx) => {
                    const m = BUS_OP_META[ir.op] || BUS_OP_META.kmb;
                    return (
                      <span
                        key={`${ir.op}-${ir.route}-${idx}`}
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 5,
                          border: `1px solid ${m.bg}`,
                          color: m.bg,
                          background: 'var(--bg-surface)',
                        }}
                      >
                        {ir.route}
                        {ir.dest ? ` → ${ir.dest}` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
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
                <span key={r} style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 5 }}>
                  {r}
                </span>
              ))}
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 7px', borderRadius: 999 }}>
                💰 {isZh ? LIGHT_RAIL_FARE.zh : LIGHT_RAIL_FARE.en}
              </span>
            </div>
            {lrtLive.trains.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {lrtLive.trains.map((t, idx) => (
                  <div
                    key={`${t.platform}-${t.routeNo}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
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
                    </div>
                  </div>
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

        {/* 8. BORDER CONTROL POINT */}
        {key === 'border_ports' && (
          <div className="stat-card" style={{ fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontWeight: 700 }}>{isZh ? '過關輪候狀況' : 'Queue Status'}</span>
              <span style={{ fontWeight: 700, color: '#0369a1' }}>{isZh ? (poi.queueZh || '正常') : (poi.queueEn || 'Normal')}</span>
            </div>
            {(poi.arrTotal != null || poi.depTotal != null) && (
              <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 6 }}>
                {isZh ? '全日入境' : 'Arr'}: {(poi.arrTotal || 0).toLocaleString()} · {isZh ? '出境' : 'Dep'}: {(poi.depTotal || 0).toLocaleString()}
              </div>
            )}
            {poi.transports?.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 11 }}>{isZh ? '接駁交通：' : 'Connecting Transport:'}</div>
                {poi.transports.map((t, i) => (
                  <div key={i} style={{ fontSize: 11, padding: '3px 6px', borderRadius: 6, background: 'var(--bg-subtle)' }}>
                    <strong>{isZh ? t.modeZh : t.modeEn}</strong> · {isZh ? t.routesZh : t.routesEn}
                    {t.fareZh && <span style={{ color: '#0f766e', marginLeft: 4 }}>({isZh ? t.fareZh : t.fareEn})</span>}
                  </div>
                ))}
              </div>
            )}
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

        {/* Nearest MTR Connection around this Point */}
        {geoContext?.nearestMtr && (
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
