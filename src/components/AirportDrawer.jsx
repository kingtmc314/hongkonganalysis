import { useEffect, useMemo, useState } from 'react';
import {
  Bus,
  CloudSun,
  ExternalLink,
  MapPin,
  Plane,
  RefreshCw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { getFacilityOpenStatus } from '../utils/clinicHours';
import { MTR_LINE_FARES } from '../utils/transportFares';

const BUS_CATS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'A-CTB', zh: '城巴 A線', en: 'Cityflyer A' },
  { id: 'A-LWB', zh: '龍運 A線', en: 'Long Win A' },
  { id: 'E', zh: '平價 E線', en: 'Budget E' },
  { id: 'S', zh: '穿梭 S線', en: 'Shuttle S' },
  { id: 'N', zh: '通宵 N/NA', en: 'Overnight' },
];

export default function AirportDrawer({
  lang,
  airportData,
  liveData,
  onFocusPoi,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [activeTab, setActiveTab] = useState('buses'); // 'buses' | 'facilities'
  const [busCat, setBusCat] = useState('all');
  const [busQuery, setBusQuery] = useState('');
  const [aelData, setAelData] = useState(null);
  const [loadingAel, setLoadingAel] = useState(true);
  const [lwbEtas, setLwbEtas] = useState({}); // { route: ['3分', '18分'] }
  const [ctbEtas, setCtbEtas] = useState({}); // { route: ['5分', '20分'] | 'loading' | 'none' }

  const lwbStopId = airportData?.gtcStops?.lwb || '7CB61EFB024D9025';
  const ctbStopId = airportData?.gtcStops?.ctb || '001837';

  const formatMins = (iso) => {
    if (!iso) return null;
    const diff = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
    if (Number.isNaN(diff) || diff < -1) return null;
    return diff <= 0 ? (isZh ? '即將開出' : 'Now') : `${diff}${isZh ? '分' : 'm'}`;
  };

  const loadLiveTransport = async () => {
    setLoadingAel(true);
    try {
      const [aelRes, lwbRes] = await Promise.allSettled([
        fetch('https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=AEL&sta=AIR').then(r => r.json()),
        fetch(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${lwbStopId}`).then(r => r.json()),
      ]);
      if (aelRes.status === 'fulfilled') {
        const entry = aelRes.value?.data?.['AEL-AIR'] || {};
        setAelData({ down: entry.DOWN || [], up: entry.UP || [] });
      }
      if (lwbRes.status === 'fulfilled') {
        const rows = lwbRes.value?.data || [];
        const grouped = {};
        for (const row of rows) {
          const rt = row.route;
          const m = formatMins(row.eta);
          if (!rt || !m) continue;
          if (!grouped[rt]) grouped[rt] = [];
          if (grouped[rt].length < 3 && !grouped[rt].includes(m)) grouped[rt].push(m);
        }
        setLwbEtas(grouped);
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingAel(false);
    }
  };

  useEffect(() => {
    loadLiveTransport();
  }, []);

  const fetchCtbRouteEta = async (route) => {
    setCtbEtas(prev => ({ ...prev, [route]: 'loading' }));
    try {
      const res = await fetch(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${ctbStopId}/${route}`);
      const json = await res.json();
      const times = (json?.data || [])
        .map(x => formatMins(x.eta))
        .filter(Boolean)
        .slice(0, 3);
      setCtbEtas(prev => ({ ...prev, [route]: times.length ? times : 'none' }));
    } catch {
      setCtbEtas(prev => ({ ...prev, [route]: 'none' }));
    }
  };

  const airportWeather = useMemo(() => {
    const stations = liveData?.weatherStations || [];
    return (
      stations.find((w) => /Chek Lap Kok|赤鱲角/i.test(`${w.place} ${w.name_zh}`)) ||
      stations[0] ||
      null
    );
  }, [liveData]);

  const filteredBuses = useMemo(() => {
    const all = airportData?.busRoutes || [];
    const q = busQuery.trim().toLowerCase();
    return all.filter((b) => {
      if (busCat !== 'all' && b.cat !== busCat) return false;
      if (q) {
        const hay = `${b.route} ${b.destZh} ${b.destEn} ${b.op}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [airportData, busCat, busQuery]);

  const downTrains = aelData?.down || [];
  const upTrains = aelData?.up || [];

  return (
    <aside className="inspector" aria-label="Hong Kong International Airport Hub">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0369a1' }}>
            <Plane size={13} />
            {isZh ? 'HKIA 香港國際機場 · 航空與全港巴士樞紐' : 'HKIA Hong Kong Airport · Flight & Bus Hub'}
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
                ? `三跑道系統 · ${airportData?.busRoutes?.length || 65} 條機場巴士 · 機場快綫 · 海天中轉`
                : `3RS · ${airportData?.busRoutes?.length || 65} Airport Buses · AEL · SkyPier`}
            </div>
          </div>
          <button className="btn btn-sm" onClick={loadLiveTransport} disabled={loadingAel} title={isZh ? '刷新實時班次' : 'Refresh Live'}>
            <RefreshCw size={12} className={loadingAel ? 'spin' : ''} />
          </button>
        </div>

        {/* Official Live Flight Boards Quick Links */}
        <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
          <a
            href={isZh ? 'https://www.hongkongairport.com/tc/flights/arrivals/passenger.page' : 'https://www.hongkongairport.com/en/flights/arrivals/passenger.page'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-primary"
            style={{ flex: 1, justifyContent: 'center', textDecoration: 'none' }}
          >
            <Plane size={12} />
            <span>{isZh ? '實時抵港航班' : 'Live Arrivals'}</span>
            <ExternalLink size={11} />
          </a>
          <a
            href={isZh ? 'https://www.hongkongairport.com/tc/flights/departures/passenger.page' : 'https://www.hongkongairport.com/en/flights/departures/passenger.page'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
            style={{ flex: 1, justifyContent: 'center', textDecoration: 'none' }}
          >
            <Plane size={12} />
            <span>{isZh ? '實時離港航班' : 'Live Departures'}</span>
            <ExternalLink size={11} />
          </a>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="segmented" style={{ marginTop: 9 }}>
          <button
            className={activeTab === 'buses' ? 'active' : ''}
            onClick={() => setActiveTab('buses')}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            <Bus size={12} style={{ marginRight: 4 }} />
            {isZh ? `全部機場巴士 (${airportData?.busRoutes?.length || 65})` : `All Buses (${airportData?.busRoutes?.length || 65})`}
          </button>
          <button
            className={activeTab === 'facilities' ? 'active' : ''}
            onClick={() => setActiveTab('facilities')}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            <Plane size={12} style={{ marginRight: 4 }} />
            {isZh ? `機場設施與快綫 (${airportData?.facilities?.length || 14})` : `Terminals & AEL (${airportData?.facilities?.length || 14})`}
          </button>
        </div>
      </div>

      <div className="inspector-body">
        {/* Live Chek Lap Kok Weather + AEL Fare & Next Train */}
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
              {loadingAel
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

        {activeTab === 'buses' ? (
          <>
            {/* Search & Category Filter for ALL Airport Buses */}
            <div className="ui-card" style={{ padding: 10 }}>
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={busQuery}
                  onChange={(e) => setBusQuery(e.target.value)}
                  placeholder={isZh ? '搜尋路線或地區 (如 A21, 銅鑼灣, 沙田, 屯門)...' : 'Search route or district (e.g. A21, Central, Sha Tin)...'}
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
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6 }}>
                {isZh
                  ? `顯示 ${filteredBuses.length} 條路線 · 龍運 LWB 自動載入實時班次，城巴 CTB 點擊路線查實時到站`
                  : `Showing ${filteredBuses.length} routes · Live ETA for LWB auto-loaded, tap CTB routes for live ETA`}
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
                const liveTimes = isCtb ? ctbEtas[b.route] : lwbEtas[b.route];

                return (
                  <div
                    key={b.route}
                    className="transport-card"
                    onClick={() => isCtb && fetchCtbRouteEta(b.route)}
                    style={{ cursor: isCtb ? 'pointer' : 'default' }}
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
                            <span>· 🕒 {b.hours}</span>
                          </div>
                        </div>
                      </div>
                      <span className="fare-pill num" style={{ flexShrink: 0 }}>
                        HK${b.fare.toFixed(1)}
                      </span>
                    </div>

                    {/* Live ETA Row */}
                    <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {isZh ? '機場總站實時開出：' : 'Live GTC Departure:'}
                      </span>
                      {liveTimes === 'loading' ? (
                        <span style={{ color: '#0284c7', fontWeight: 600 }}>{isZh ? '載入中…' : 'Loading…'}</span>
                      ) : Array.isArray(liveTimes) && liveTimes.length > 0 ? (
                        <span className="num" style={{ color: '#15803d', fontWeight: 700 }}>
                          🟢 {liveTimes.join(' · ')}
                        </span>
                      ) : liveTimes === 'none' ? (
                        <span style={{ color: '#94a3b8' }}>{isZh ? '暫無班次（非服務時段）' : 'No upcoming bus'}</span>
                      ) : isCtb ? (
                        <span style={{ color: '#0284c7', fontWeight: 600 }}>
                          {isZh ? '點擊查實時班次 ›' : 'Tap for Live ETA ›'}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>{isZh ? '暫無即時班次' : 'No live ETA'}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {/* Live Airport Express Next Trains + Exact Fares */}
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

            {/* Airport Facilities Directory */}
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
                      onClick={() => onFocusPoi(f.lat, f.lng, 'airport')}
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
