import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bus,
  MapPin,
  Navigation,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { ALL_MTR_LINES, MTR_LINE_BY_CODE, MTR_STATIONS } from '../data/mtrData';
import {
  classifyDestinationArea,
  fetchRouteFullDetails,
} from '../utils/liveTransportApi';
import { getBusRouteFare, LIGHT_RAIL_FARE, MTR_LINE_FARES } from '../utils/transportFares';

const OP_BADGE = {
  kmb: { zh: '九巴/龍運', en: 'KMB', bg: '#dc2626' },
  ctb: { zh: '城巴', en: 'CTB', bg: '#d97706' },
  gmb: { zh: '專線小巴', en: 'GMB', bg: '#16a34a' },
  mtr: { zh: '港鐵', en: 'MTR', bg: '#0075c2' },
  mtrb: { zh: '港鐵巴士', en: 'MTR Bus', bg: '#0284c7' },
  lrt: { zh: '輕鐵', en: 'Light Rail', bg: '#b45309' },
};

export default function RouteSearchDrawer({
  lang,
  routeIndex,
  gmbStops,
  activeRouteOverlay,
  onSetRouteOverlay,
  onFocusPoi,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [opFilter, setOpFilter] = useState('all'); // 'all' | 'kmb' | 'ctb' | 'gmb' | 'mtr' | 'mtrb' | 'lrt'
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [dirIdx, setDirIdx] = useState(0);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  const gmbCoordMap = useMemo(() => {
    const m = new Map();
    (gmbStops || []).forEach((s) => m.set(s.id, [s.lat, s.lng]));
    return m;
  }, [gmbStops]);

  const filtered = useMemo(() => {
    const list = routeIndex || [];
    const q = query.trim().toLowerCase();
    // Deduplicate KMB outbound/inbound pairs so each route shows once cleanly in search results
    const out = [];
    const seenKmb = new Set();
    for (const r of list) {
      if (opFilter !== 'all' && r.op !== opFilter) continue;
      if (r.op === 'kmb') {
        const key = `${r.route}`;
        if (seenKmb.has(key)) continue;
        seenKmb.add(key);
      }
      if (q) {
        const hay = `${r.route} ${r.labelZh || ''} ${r.labelEn || ''} ${r.origZh || ''} ${r.origEn || ''} ${r.destZh || ''} ${r.destEn || ''} ${r.reg || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(r);
      if (out.length >= 60) break;
    }
    return out;
  }, [routeIndex, query, opFilter]);

  const openRoute = async (item, dIdx = 0) => {
    setSelectedRoute(item);
    setDirIdx(dIdx);
    if (item.op === 'lrt') {
      setDetails({
        op: 'lrt',
        route: item.route,
        origZh: item.origZh,
        origEn: item.origEn,
        destZh: item.destZh,
        destEn: item.destEn,
        stops: [],
        etasBySeq: {},
      });
      return;
    }
    setLoading(true);
    const res = await fetchRouteFullDetails(item, dIdx, lang, {
      gmbCoordMap,
      gmbStops,
      mtrLineMap: MTR_LINE_BY_CODE,
      mtrStations: MTR_STATIONS,
    });
    setDetails(res);
    setLoading(false);
    if (res?.polyline?.length >= 2) {
      onSetRouteOverlay?.(res);
    }
  };

  const getFareLabel = (r) => {
    if (!r) return '';
    if (r.op === 'kmb' || r.op === 'ctb' || r.op === 'mtrb') {
      return getBusRouteFare(r.route, r.op.toUpperCase(), lang);
    }
    if (r.op === 'mtr') {
      const m = MTR_LINE_FARES[r.route];
      return m ? (isZh ? m.zh : m.en) : 'HK$4.9–$27.8';
    }
    if (r.op === 'lrt') return isZh ? LIGHT_RAIL_FARE.shortZh : LIGHT_RAIL_FARE.shortEn;
    if (r.op === 'gmb') {
      if (r.fare) return `HK$${r.fare}`;
      return isZh ? 'HK$4.2 – $15.8（視路段）' : 'HK$4.2 – $15.8';
    }
    return '—';
  };

  return (
    <aside className="inspector" aria-label="Search All Hong Kong Transit Routes">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)', fontWeight: 700 }}>
            <Bus size={13} />
            {isZh ? '全港交通路線搜尋 · 站點與車資' : 'All HK Route Search & Stops'}
          </span>
          <button
            className="btn btn-sm"
            onClick={() => {
              onSetRouteOverlay?.(null);
              onClose();
            }}
            style={{ padding: '2px 5px' }}
          >
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '🔍 搜尋巴士 / 小巴 / 港鐵路線' : '🔍 Search Bus / Minibus / MTR Routes'}
        </h2>

        {/* Search Input */}
        <div style={{ position: 'relative', marginTop: 8 }}>
          <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (selectedRoute) {
                setSelectedRoute(null);
                setDetails(null);
                onSetRouteOverlay?.(null);
              }
            }}
            placeholder={isZh ? '輸入路線號或地區，例如 968, A21, 44A, 元朗…' : 'Route # or area (e.g. 968, A21, 44A, Central)…'}
            style={{
              width: '100%',
              padding: '7px 10px 7px 29px',
              borderRadius: 8,
              border: '1px solid var(--border-med)',
              background: 'var(--bg-surface)',
              fontSize: 12.5,
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Operator Pills */}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'all', zh: '全部', en: 'All' },
            { id: 'kmb', zh: '九巴', en: 'KMB' },
            { id: 'ctb', zh: '城巴', en: 'CTB' },
            { id: 'gmb', zh: '小巴', en: 'GMB' },
            { id: 'mtr', zh: '港鐵', en: 'MTR' },
            { id: 'mtrb', zh: '港鐵巴士', en: 'MTR Bus' },
            { id: 'lrt', zh: '輕鐵', en: 'LRT' },
          ].map((o) => (
            <button
              key={o.id}
              className={`pill-btn ${opFilter === o.id ? 'active' : ''}`}
              onClick={() => {
                setOpFilter(o.id);
                setSelectedRoute(null);
                setDetails(null);
                onSetRouteOverlay?.(null);
              }}
              style={{ fontSize: 11, padding: '2px 7px' }}
            >
              {isZh ? o.zh : o.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {selectedRoute ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              className="btn btn-sm"
              onClick={() => {
                setSelectedRoute(null);
                setDetails(null);
                onSetRouteOverlay?.(null);
              }}
              style={{ alignSelf: 'flex-start' }}
            >
              ← {isZh ? '返回路線搜尋列表' : 'Back to route list'}
            </button>

            <div className="stat-card" style={{ borderColor: OP_BADGE[selectedRoute.op]?.bg || '#0b5cab' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span
                    style={{
                      background: OP_BADGE[selectedRoute.op]?.bg || '#0b5cab',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: 14,
                      padding: '2px 9px',
                      borderRadius: 6,
                    }}
                  >
                    {selectedRoute.route}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                    {isZh ? OP_BADGE[selectedRoute.op]?.zh : OP_BADGE[selectedRoute.op]?.en}
                    {selectedRoute.reg ? ` · ${selectedRoute.reg}` : ''}
                  </span>
                </div>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 7px', borderRadius: 999 }}>
                  💰 {getFareLabel(selectedRoute)}
                </span>
              </div>

              <div style={{ marginTop: 8, fontWeight: 700, fontSize: 13 }}>
                {isZh
                  ? `${details?.origZh || selectedRoute.origZh} → ${details?.destZh || selectedRoute.destZh}`
                  : `${details?.origEn || selectedRoute.origEn} → ${details?.destEn || selectedRoute.destEn}`}
              </div>

              {['kmb', 'ctb', 'gmb', 'mtr'].includes(selectedRoute.op) && (
                <button
                  className="btn btn-sm"
                  onClick={() => openRoute(selectedRoute, dirIdx === 0 ? 1 : 0)}
                  style={{ marginTop: 8, fontSize: 11 }}
                >
                  <ArrowLeftRight size={12} />
                  <span>{isZh ? '切換回程／反方向' : 'Switch Direction'}</span>
                </button>
              )}
            </div>

            {loading ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                🔄 {isZh ? '正在載入路線沿線所有車站及實時班次…' : 'Loading route stops & live ETAs…'}
              </div>
            ) : details?.stops?.length > 0 ? (
              <div>
                <div className="section-title">
                  <span>
                    <MapPin size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
                    {isZh ? `沿線共 ${details.stops.length} 個站（已於地圖繪製路線）` : `${details.stops.length} Stops (Shown on Map)`}
                  </span>
                </div>
                <div className="child-list">
                  {details.stops.map((st) => {
                    const etas = details.etasBySeq?.[st.seq] || [];
                    return (
                      <button
                        key={`${st.seq}-${st.id}`}
                        className="child-row"
                        onClick={() => {
                          if (selectedRoute.op === 'mtr') {
                            onSelectMtrStation(st.id);
                          } else {
                            onFocusPoi(st.lat, st.lng, selectedRoute.op === 'gmb' ? 'gmb_stops' : 'bus_stops', {
                              ...st,
                              name_zh: st.zh,
                              name_en: st.en,
                              op: selectedRoute.op,
                            });
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                          <span
                            className="num"
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              background: details.color || '#0b5cab',
                              color: '#fff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 10,
                              fontWeight: 800,
                              flexShrink: 0,
                            }}
                          >
                            {st.seq}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div className="child-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {isZh ? st.zh : st.en}
                            </div>
                            {etas.length > 0 && (
                              <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
                                {etas.map((e, i) => (
                                  <span key={i} className="num" style={{ fontSize: 10, fontWeight: 700, padding: '0 5px', borderRadius: 4, background: '#dcfce7', color: '#15803d' }}>
                                    {e.mins === 0 ? (isZh ? '即將到站' : 'Now') : `${e.mins}${isZh ? '分' : 'm'}`} ({e.clock})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>
                          {isZh ? '詳情 ›' : 'Info ›'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="stat-card" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '此路線暫時沒有額外分站詳情，可於地圖開啟相關交通圖層查看即時班次。' : 'Enable the corresponding map overlay to inspect live stop ETAs.'}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
              {isZh
                ? `顯示 ${filtered.length} 條路線（共收錄 ${(routeIndex || []).length.toLocaleString()} 條港九新界巴士/小巴/鐵路路線）`
                : `Showing ${filtered.length} of ${(routeIndex || []).length.toLocaleString()} HK transit routes`}
            </div>
            {filtered.map((r, idx) => {
              const badge = OP_BADGE[r.op] || OP_BADGE.kmb;
              const area = classifyDestinationArea(r.destZh || r.destEn);
              return (
                <button
                  key={`${r.op}-${r.route}-${r.rid || r.bound || idx}`}
                  className="child-row"
                  onClick={() => openRoute(r, 0)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ background: badge.bg, color: '#fff', fontWeight: 800, fontSize: 11.5, padding: '1px 6px', borderRadius: 5 }}>
                        {r.route}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: badge.bg }}>
                        {isZh ? badge.zh : badge.en}
                      </span>
                      <span style={{ fontSize: 9.5, fontWeight: 700, color: area.color, background: `${area.color}14`, padding: '0 5px', borderRadius: 4 }}>
                        {isZh ? area.zh : area.en}
                      </span>
                    </div>
                    <div className="child-name" style={{ fontSize: 12, marginTop: 3 }}>
                      {isZh
                        ? `${r.origZh} ↔ ${r.destZh}`
                        : `${r.origEn} ↔ ${r.destEn}`}
                    </div>
                    <div style={{ fontSize: 10, color: '#0f766e', fontWeight: 600, marginTop: 1 }}>
                      💰 {getFareLabel(r)}
                    </div>
                  </div>
                  <Navigation size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
