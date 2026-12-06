import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bus,
  CloudSun,
  ExternalLink,
  LocateFixed,
  MapPin,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  RefreshCw,
  Search,
  ShieldCheck,
  TrainFront,
  X,
} from 'lucide-react';
import { getFacilityOpenStatus, getHktNow } from '../utils/clinicHours';
import { MTR_LINE_FARES } from '../utils/transportFares';
import { getAirlineName, getCityLabel } from '../utils/airportCodes';

const BUS_CATS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'A-CTB', zh: '城巴 A線', en: 'Cityflyer A' },
  { id: 'A-LWB', zh: '龍運 A線', en: 'Long Win A' },
  { id: 'E', zh: '平價 E線', en: 'Budget E' },
  { id: 'S', zh: '穿梭 S線', en: 'Shuttle S' },
  { id: 'N', zh: '通宵 N/NA', en: 'Overnight' },
];

function getFlightStatusStyle(status = '') {
  const s = String(status);
  if (/取消|Cancel/i.test(s)) return { bg: '#fee2e2', color: '#991b1b' };
  if (/延誤|Delay/i.test(s)) return { bg: '#ffedd5', color: '#c2410c' };
  if (/登機|最後召集|Boarding|Final/i.test(s)) return { bg: '#fef3c7', color: '#b45309' };
  if (/啟航|已抵港|到閘口|Dep|Landed|At gate/i.test(s)) return { bg: '#dcfce7', color: '#15803d' };
  return { bg: '#e0f2fe', color: '#0369a1' };
}

function parseTimeToMins(t = '') {
  const [h, m] = String(t).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export default function AirportDrawer({
  lang,
  airportData,
  flightsData,
  liveData,
  onRefreshFlights,
  onFocusPoi,
  onSelectMtrStation,
  onInspectRoute,
  onOpenBorderDrawer,
  onSimulateLocation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [activeTab, setActiveTab] = useState('departures'); // 'departures' | 'arrivals' | 'buses' | 'facilities'
  const [flightQuery, setFlightQuery] = useState('');
  const [flightWindow, setFlightWindow] = useState('upcoming'); // 'upcoming' | 'all'
  const [busCat, setBusCat] = useState('all');
  const [busQuery, setBusQuery] = useState('');
  const [aelData, setAelData] = useState(null);
  const [loadingLive, setLoadingLive] = useState(true);
  const [busEtas, setBusEtas] = useState({}); // { route: ['3分', '18分'] }
  const [loadingBuses, setLoadingBuses] = useState(false);

  const formatMins = useCallback(
    (iso) => {
      if (!iso) return null;
      const diff = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
      if (Number.isNaN(diff) || diff < -1 || diff > 120) return null;
      return diff <= 0 ? (isZh ? '即將開出' : 'Now') : `${diff}${isZh ? '分' : 'm'}`;
    },
    [isZh]
  );

  // Batch-load live ETAs for ALL 67 Airport Bus Routes (19 LWB stops + all active CTB routes)
  const loadAllBusEtas = useCallback(async () => {
    const routes = airportData?.busRoutes || [];
    if (!routes.length) return;
    setLoadingBuses(true);
    try {
      const { mins: nowMins } = getHktNow();
      const isOvernightWindow = nowMins <= 345 || nowMins >= 1425; // 23:45 - 05:45 HKT

      // 1. Fetch all unique LWB airport stops in parallel
      const lwbStopIds =
        airportData?.lwbStopIds?.length
          ? airportData.lwbStopIds
          : [...new Set(routes.filter((r) => r.op === 'LWB' && r.stopId).map((r) => r.stopId))];

      const ctbTargets = routes.filter(
        (r) => r.op === 'CTB' && (r.cat !== 'N' || isOvernightWindow)
      );

      const [lwbResults, ctbResults] = await Promise.all([
        Promise.allSettled(
          lwbStopIds.map((sid) =>
            fetch(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${sid}`)
              .then((r) => r.json())
              .then((j) => ({ sid, rows: j?.data || [] }))
          )
        ),
        Promise.allSettled(
          ctbTargets.map((b) =>
            fetch(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${b.stopId || '001837'}/${b.route}`)
              .then((r) => r.json())
              .then((j) => ({ route: b.route, dir: b.dir, rows: j?.data || [] }))
          )
        ),
      ]);

      const nextEtas = {};

      // Index LWB results by (route, stopId) and fallback by route
      const lwbByStop = {};
      const lwbByRoute = {};
      lwbResults.forEach((res) => {
        if (res.status !== 'fulfilled') return;
        const { sid, rows } = res.value;
        rows.forEach((row) => {
          const m = formatMins(row.eta);
          if (!row.route || !m) return;
          const k = `${row.route}__${sid}`;
          if (!lwbByStop[k]) lwbByStop[k] = [];
          if (lwbByStop[k].length < 3 && !lwbByStop[k].includes(m)) lwbByStop[k].push(m);
          if (!lwbByRoute[row.route]) lwbByRoute[row.route] = [];
          if (lwbByRoute[row.route].length < 3 && !lwbByRoute[row.route].includes(m)) {
            lwbByRoute[row.route].push(m);
          }
        });
      });

      routes.forEach((b) => {
        if (b.op === 'LWB') {
          const exact = lwbByStop[`${b.route}__${b.stopId}`];
          nextEtas[b.route] = exact?.length ? exact : lwbByRoute[b.route] || [];
        }
      });

      ctbResults.forEach((res) => {
        if (res.status !== 'fulfilled') return;
        const { route, dir, rows } = res.value;
        // Prefer matching direction from airport, fallback to any direction with valid ETA
        const dirRows = dir ? rows.filter((x) => !x.dir || x.dir === dir) : rows;
        const source = dirRows.length ? dirRows : rows;
        const times = [];
        source.forEach((x) => {
          const m = formatMins(x.eta);
          if (m && times.length < 3 && !times.includes(m)) times.push(m);
        });
        nextEtas[route] = times;
      });

      setBusEtas(nextEtas);
    } catch {
      // ignore transient error
    } finally {
      setLoadingBuses(false);
    }
  }, [airportData, formatMins]);

  const loadLiveTransport = useCallback(async () => {
    setLoadingLive(true);
    try {
      const [aelRes] = await Promise.allSettled([
        fetch('https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=AEL&sta=AIR').then((r) => r.json()),
        loadAllBusEtas(),
        onRefreshFlights ? onRefreshFlights() : Promise.resolve(),
      ]);
      if (aelRes.status === 'fulfilled') {
        const entry = aelRes.value?.data?.['AEL-AIR'] || {};
        setAelData({ down: entry.DOWN || [], up: entry.UP || [] });
      }
    } finally {
      setLoadingLive(false);
    }
  }, [loadAllBusEtas, onRefreshFlights]);

  useEffect(() => {
    loadLiveTransport();
    const timer = setInterval(loadAllBusEtas, 45000);
    return () => clearInterval(timer);
  }, [loadLiveTransport, loadAllBusEtas]);

  const airportWeather = useMemo(() => {
    const stations = liveData?.weatherStations || [];
    return (
      stations.find((w) => /Chek Lap Kok|赤鱲角/i.test(`${w.place} ${w.name_zh}`)) ||
      stations[0] ||
      null
    );
  }, [liveData]);

  const filteredFlights = useMemo(() => {
    const isArr = activeTab === 'arrivals';
    const raw = isArr ? (flightsData?.arrivals || []) : (flightsData?.departures || []);
    const q = flightQuery.trim().toLowerCase();
    const { mins: nowMins } = getHktNow();

    let list = raw;
    if (q) {
      list = list.filter((f) => {
        const city = getCityLabel(f.iata, lang).toLowerCase();
        const airline = getAirlineName(f.no).toLowerCase();
        const hay = `${f.no} ${(f.cs || []).join(' ')} ${f.iata} ${city} ${airline} ${f.status} ${f.gate || ''} ${f.bag || ''}`.toLowerCase();
        return hay.includes(q);
      });
    } else if (flightWindow === 'upcoming') {
      const windowed = list.filter((f) => {
        const fm = parseTimeToMins(f.time);
        return fm >= nowMins - 60 && fm <= nowMins + 360;
      });
      list = windowed.length > 0 ? windowed : list.slice(-40);
    }

    return list.slice(0, 80);
  }, [flightsData, activeTab, flightQuery, flightWindow, lang]);

  const filteredBuses = useMemo(() => {
    const all = airportData?.busRoutes || [];
    const q = busQuery.trim().toLowerCase();
    return all.filter((b) => {
      if (busCat !== 'all' && b.cat !== busCat) return false;
      if (q) {
        const hay = `${b.route} ${b.destZh} ${b.destEn} ${b.op} ${b.stopZh || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [airportData, busCat, busQuery]);

  const downTrains = aelData?.down || [];
  const upTrains = aelData?.up || [];
  const depCount = flightsData?.departures?.length || 0;
  const arrCount = flightsData?.arrivals?.length || 0;
  const { mins: nowMins } = getHktNow();
  const isNightNow = nowMins <= 330 || nowMins >= 1440;
  const activeLiveBusCount = Object.values(busEtas).filter((arr) => arr?.length > 0).length;

  return (
    <aside className="inspector" aria-label="Hong Kong International Airport Hub">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0369a1' }}>
            <Plane size={13} />
            {isZh ? 'HKIA 香港國際機場 · 航班與全港巴士實時樞紐' : 'HKIA Hong Kong Airport · Live Flights & Buses'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close airport hub"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {isZh ? '香港國際機場 (HKG)' : 'Hong Kong Intl Airport (HKG)'}
            </h2>
            <div className="inspector-subtitle">
              {isZh
                ? `今日 ${depCount} 離港 / ${arrCount} 抵港 · ${activeLiveBusCount} 條巴士線實時到站中`
                : `${depCount} Dep / ${arrCount} Arr · ${activeLiveBusCount} Live Bus Routes`}
            </div>
          </div>
          <button
            className="btn btn-sm"
            onClick={loadLiveTransport}
            disabled={loadingLive || loadingBuses}
            title={isZh ? '刷新航班及全港機場巴士實時班次' : 'Refresh Live Flights & Buses'}
          >
            <RefreshCw size={12} className={loadingLive || loadingBuses ? 'spin' : ''} />
          </button>
        </div>

        {/* Cross-Hub Quick Links (機場 ↔ 口岸人流 ↔ 機場快綫 ↔ 周邊配套) */}
        <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
          {onOpenBorderDrawer && (
            <button type="button" className="connect-pill" onClick={onOpenBorderDrawer}>
              <ShieldCheck size={12} color="#0f766e" />
              <span>{isZh ? '機場/港珠澳口岸人流' : 'Border Queue'}</span>
            </button>
          )}
          <button type="button" className="connect-pill" onClick={() => onSelectMtrStation('AIR')}>
            <TrainFront size={12} color="#00888a" />
            <span>{isZh ? '機場快綫實時' : 'AEL Live'}</span>
          </button>
          {onSimulateLocation && (
            <button type="button" className="connect-pill" onClick={() => onSimulateLocation(22.3156, 113.9364)}>
              <LocateFixed size={12} color="#2563eb" />
              <span>{isZh ? '機場周邊配套' : 'Nearby Hub'}</span>
            </button>
          )}
        </div>

        {/* 4-Tab Navigation: Departures | Arrivals | Airport Buses | Facilities */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, marginTop: 9 }}>
          {[
            { id: 'departures', icon: PlaneTakeoff, zh: '離港航班', en: 'Depart' },
            { id: 'arrivals', icon: PlaneLanding, zh: '抵港航班', en: 'Arrive' },
            { id: 'buses', icon: Bus, zh: `巴士(${airportData?.busRoutes?.length || 65})`, en: 'Buses' },
            { id: 'facilities', icon: Plane, zh: '設施/快綫', en: 'Hub' },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  padding: '6px 3px',
                  borderRadius: 8,
                  border: `1.5px solid ${active ? '#0369a1' : 'var(--border-subtle)'}`,
                  background: active ? '#e0f2fe' : 'var(--bg-surface)',
                  color: active ? '#0369a1' : 'var(--text-secondary)',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} />
                <span>{isZh ? t.zh : t.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="inspector-body">
        {/* Live Chek Lap Kok Weather + AEL Next Train */}
        <div className="stat-grid">
          <div className="live-card">
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <CloudSun size={12} color="#0284c7" />
              {isZh ? '赤鱲角實時氣溫' : 'Chek Lap Kok Temp'}
            </div>
            <div className="live-card-value num">
              {airportWeather?.temp != null ? `${airportWeather.temp}°C` : '—'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {isZh ? '天文台機場站' : 'HKO Airport Stn'}
            </div>
          </div>

          <div className="live-card">
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <TrainFront size={12} color="#00888a" />
              {isZh ? '機場快綫 (往中環)' : 'Airport Express'}
            </div>
            <div className="live-card-value num" style={{ color: '#00888a' }}>
              {loadingLive
                ? '…'
                : downTrains[0]
                ? downTrains[0].ttnt === '0'
                  ? isZh ? '即將開出' : 'Now'
                  : `${downTrains[0].ttnt}${isZh ? '分' : 'm'}`
                : '—'}
            </div>
            <button
              className="btn btn-sm"
              style={{ marginTop: 3, padding: '1px 6px', fontSize: 10.5 }}
              onClick={() => onSelectMtrStation('AIR')}
            >
              {isZh ? '車費 $73–$115 · 詳情 ›' : 'HK$73–$115 · Live ›'}
            </button>
          </div>
        </div>

        {/* === TAB 1 & 2: LIVE DEPARTURES & ARRIVALS FLIGHT BOARD === */}
        {(activeTab === 'departures' || activeTab === 'arrivals') && (
          <>
            <div className="ui-card" style={{ padding: 10 }}>
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={flightQuery}
                  onChange={(e) => setFlightQuery(e.target.value)}
                  placeholder={isZh ? '搜尋航班編號、航空公司或城市 (如 CX, UO, 東京, 台北, LHR)...' : 'Search flight, airline, or city (CX, UO, Tokyo, LHR)...'}
                  style={{
                    width: '100%',
                    padding: '6px 10px 6px 28px',
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    fontSize: 12,
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    className={`chip-pill ${flightWindow === 'upcoming' ? 'active' : ''}`}
                    onClick={() => setFlightWindow('upcoming')}
                  >
                    {isZh ? '現時前後班次' : 'Around Now'}
                  </button>
                  <button
                    className={`chip-pill ${flightWindow === 'all' ? 'active' : ''}`}
                    onClick={() => setFlightWindow('all')}
                  >
                    {isZh ? `全日 (${activeTab === 'departures' ? depCount : arrCount})` : `All Today (${activeTab === 'departures' ? depCount : arrCount})`}
                  </button>
                </div>
                <a
                  href={
                    activeTab === 'departures'
                      ? (isZh ? 'https://www.hongkongairport.com/tc/flights/departures/passenger.page' : 'https://www.hongkongairport.com/en/flights/departures/passenger.page')
                      : (isZh ? 'https://www.hongkongairport.com/tc/flights/arrivals/passenger.page' : 'https://www.hongkongairport.com/en/flights/arrivals/passenger.page')
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'none' }}
                >
                  <span>{isZh ? '機管局官網' : 'HKIA Official'}</span>
                  <ExternalLink size={10} />
                </a>
              </div>
            </div>

            <div className="child-list" style={{ gap: 7 }}>
              {filteredFlights.length === 0 ? (
                <div className="ui-card" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, padding: 18 }}>
                  {isZh ? '找不到符合條件的航班' : 'No matching flights found'}
                </div>
              ) : (
                filteredFlights.map((f, idx) => {
                  const stStyle = getFlightStatusStyle(f.status);
                  const airlineZh = getAirlineName(f.no);
                  const isArr = activeTab === 'arrivals';
                  return (
                    <div key={`${f.no}-${f.time}-${idx}`} className="transport-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            className="num"
                            style={{
                              fontWeight: 800,
                              fontSize: 13.5,
                              color: '#0f172a',
                              background: '#f1f5f9',
                              padding: '3px 7px',
                              borderRadius: 7,
                              flexShrink: 0,
                            }}
                          >
                            {f.time}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 13, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                              <span>{f.no}</span>
                              {airlineZh && <span style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b' }}>{airlineZh}</span>}
                            </div>
                            <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--text-primary)', marginTop: 1 }}>
                              {isArr ? '↙ ' : '↗ '}
                              {getCityLabel(f.iata, lang)}
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: stStyle.bg,
                            color: stStyle.color,
                            fontSize: 10.5,
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {f.status || (isZh ? '準時' : 'On Time')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6, paddingTop: 5, borderTop: '1px dashed var(--border-subtle)', fontSize: 10.5, color: 'var(--text-secondary)' }}>
                        {isArr ? (
                          <>
                            <span>🏢 {isZh ? '接機大堂' : 'Hall'}: <strong>{f.hall || '—'}</strong></span>
                            <span>🧳 {isZh ? '行李轉盤' : 'Baggage'}: <strong>{f.bag || '—'}</strong></span>
                          </>
                        ) : (
                          <>
                            <span>🏢 {f.term || 'T1'}</span>
                            <span>🛂 {isZh ? '登記行段' : 'Aisle'}: <strong>{f.aisle || '—'}</strong></span>
                            <span>🚪 {isZh ? '閘口' : 'Gate'}: <strong>{f.gate || '—'}</strong></span>
                          </>
                        )}
                        {f.cs?.length > 0 && (
                          <span style={{ color: 'var(--text-muted)' }}>
                            {isZh ? '共享：' : 'CS: '}{f.cs.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* === TAB 3: ALL AIRPORT BUSES WITH AUTO-LOADED MULTI-STOP LIVE ETA === */}
        {activeTab === 'buses' && (
          <>
            <div className="ui-card" style={{ padding: 10 }}>
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={busQuery}
                  onChange={(e) => setBusQuery(e.target.value)}
                  placeholder={isZh ? '搜尋路線或地區 (如 A21, A31, E21, S1, 銅鑼灣, 沙田, 屯門)...' : 'Search route or district (A21, A31, S1, Central, Sha Tin)...'}
                  style={{
                    width: '100%',
                    padding: '6px 10px 6px 28px',
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    fontSize: 12,
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {BUS_CATS.map((c) => (
                  <button
                    key={c.id}
                    className={`chip-pill ${busCat === c.id ? 'active' : ''}`}
                    onClick={() => setBusCat(c.id)}
                  >
                    {isZh ? c.zh : c.en}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 10.5, color: '#0f766e', fontWeight: 600, marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>
                  {loadingBuses
                    ? isZh ? '🔄 正在同步全港城巴及龍運 19 個機場月台實時班次…' : '🔄 Syncing all CTB & LWB airport bays…'
                    : isZh
                    ? `🟢 已自動連接城巴 CTB 及龍運 LWB 全機場月台實時 API (${activeLiveBusCount} 線有車)`
                    : `🟢 Connected to all CTB & LWB airport bay live APIs (${activeLiveBusCount} active)`}
                </span>
              </div>
            </div>

            <div className="child-list">
              {filteredBuses.map((b) => {
                const isCtb = b.op === 'CTB';
                const badgeColor =
                  b.cat === 'A-CTB' ? '#b91c1c'
                  : b.cat === 'A-LWB' ? '#ea580c'
                  : b.cat === 'E' ? '#0284c7'
                  : b.cat === 'S' ? '#16a34a'
                  : '#6d28d9';
                const liveTimes = busEtas[b.route] || [];
                const isOvernightRoute = b.cat === 'N';
                const isTungChungShuttle = b.cat === 'S' && b.route !== 'S52';

                const openBusRouteDetails = () => {
                  onInspectRoute?.({
                    op: isCtb ? 'ctb' : 'kmb',
                    route: b.route,
                    preferredDest: isZh ? b.destZh : b.destEn,
                  });
                };

                return (
                  <div
                    key={b.route}
                    className="transport-card"
                    onClick={onInspectRoute ? openBusRouteDetails : undefined}
                    style={{ cursor: onInspectRoute ? 'pointer' : 'default' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span
                          className="route-badge num"
                          style={{ background: badgeColor, color: '#fff', minWidth: 46, textAlign: 'center' }}
                        >
                          {b.route}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                            {isZh ? b.destZh : b.destEn}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 3, fontSize: 10.5, color: 'var(--text-muted)' }}>
                            <span>{isCtb ? (isZh ? '城巴 CTB' : 'Citybus') : (isZh ? '龍運 LWB' : 'Long Win')}</span>
                            <span>· 📍 {b.stopZh || (isZh ? '機場地面運輸中心' : 'Airport GTC')}</span>
                            <span>· 🕒 {b.hours}</span>
                          </div>
                        </div>
                      </div>
                      <span className="fare-pill num" style={{ flexShrink: 0 }}>
                        HK${b.fare.toFixed(1)}
                      </span>
                    </div>

                    <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 11, flexWrap: 'wrap' }}>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {isZh ? '機場實時班次：' : 'Live Departure:'}
                      </span>

                      {loadingBuses && liveTimes.length === 0 ? (
                        <span style={{ color: '#0284c7', fontWeight: 600 }}>{isZh ? '同步中…' : 'Syncing…'}</span>
                      ) : liveTimes.length > 0 ? (
                        <span className="num" style={{ color: '#15803d', fontWeight: 800 }}>
                          🟢 {liveTimes.join(' · ')}
                        </span>
                      ) : isOvernightRoute && !isNightNow ? (
                        <span style={{ color: '#6d28d9', fontWeight: 600, fontSize: 10.5 }}>
                          🌙 {isZh ? `通宵線（${b.hours} 服務）` : `Overnight (${b.hours})`}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b', fontSize: 10.5 }}>
                          🕒 {isZh ? `非服務時段／尾班已過 (${b.hours})` : `Outside service window (${b.hours})`}
                        </span>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 'auto' }}>
                        {isTungChungShuttle && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '1px 6px', fontSize: 10 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMtrStation('TUC');
                            }}
                          >
                            🚆 {isZh ? '轉東涌站港鐵 ›' : 'Tung Chung MTR ›'}
                          </button>
                        )}
                        {onInspectRoute && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '2px 7px', fontSize: 10.2, fontWeight: 700, color: '#0369a1', borderColor: '#bae6fd', background: '#f0f9ff' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              openBusRouteDetails();
                            }}
                          >
                            🗺️ {isZh ? '路線/站點詳情 ›' : 'Route & Stops ›'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* === TAB 4: AIRPORT FACILITIES & AEL === */}
        {activeTab === 'facilities' && (
          <>
            <div className="ui-card" style={{ background: 'var(--bg-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#00888a' }}>
                  🚆 {isZh ? '機場快綫實時到站 (機場站)' : 'Airport Express Live Departures'}
                </span>
                <span className="fare-pill num">HK$73–$115</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>
                💰 {isZh ? MTR_LINE_FARES.AEL.detailZh : MTR_LINE_FARES.AEL.detailEn}
              </div>
              {(downTrains.length > 0 || upTrains.length > 0) ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }} className="num">
                  {downTrains.slice(0, 3).map((t, i) => (
                    <div key={`d-${i}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>→ {isZh ? '香港 / 九龍 / 青衣' : 'Hong Kong / Kowloon'} (P{t.plat})</span>
                      <strong style={{ color: '#00888a' }}>
                        {t.ttnt === '0' ? (isZh ? '即將開出' : 'Departing') : `${t.ttnt} ${isZh ? '分鐘' : 'min'}`}
                      </strong>
                    </div>
                  ))}
                  {upTrains.slice(0, 2).map((t, i) => (
                    <div key={`u-${i}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>→ {isZh ? '博覽館 (HK$6)' : 'AsiaWorld-Expo (HK$6)'} (P{t.plat})</span>
                      <strong style={{ color: '#0284c7' }}>
                        {t.ttnt === '0' ? (isZh ? '即將開出' : 'Departing') : `${t.ttnt} ${isZh ? '分鐘' : 'min'}`}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {isZh ? '服務時間 05:54–00:48，暫無即時班次' : 'Service hours 05:54–00:48'}
                </div>
              )}
            </div>

            <div>
              <div className="section-title">
                <span>{isZh ? `機場設施與交通樞紐 (${airportData?.facilities?.length || 14})` : 'Airport Terminals & Hubs'}</span>
              </div>
              <div className="child-list">
                {(airportData?.facilities || []).map((f, idx) => {
                  const st = getFacilityOpenStatus('hospitals', f, lang);
                  return (
                    <button
                      key={idx}
                      className="child-row"
                      onClick={() => onFocusPoi(f.lat, f.lng, 'airport', f)}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="child-name">{isZh ? f.zh : f.en}</div>
                        <div className="child-sub" style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', marginTop: 2 }}>
                          <span style={{ color: '#0369a1', fontWeight: 600 }}>{f.cat}</span>
                          <span style={{ padding: '1px 6px', borderRadius: 999, background: st.bg, color: st.color, fontSize: 10, fontWeight: 700 }}>
                            {st.badge}
                          </span>
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          🕒 {f.hours}
                        </div>
                        {st.notice && (
                          <div style={{ fontSize: 10.5, color: '#b45309', marginTop: 2 }}>
                            ⚠️ {st.notice}
                          </div>
                        )}
                      </div>
                      <MapPin size={14} color="#0369a1" style={{ flexShrink: 0 }} />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
