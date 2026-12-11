import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bus,
  LocateFixed,
  MapPin,
  Monitor,
  Navigation,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { MTR_LINE_BY_CODE, MTR_STATIONS, MTR_STATION_LIST } from '../data/mtrData';
import {
  inferRouteLiveSnapshot,
  loadPinnedPulseRoutes,
  savePinnedPulseRoutes,
} from '../utils/enrouteLiveEngine';
import { clipLrtSegmentToTracks } from '../utils/journeyPlanner';
import {
  classifyDestinationArea,
  fetchRouteFullDetails,
} from '../utils/liveTransportApi';
import { haversineKm } from '../utils/metrics';
import { getBusRouteFare, LIGHT_RAIL_FARE, MTR_LINE_FARES } from '../utils/transportFares';

const OP_BADGE = {
  kmb: { zh: '九巴/龍運', en: 'KMB', bg: '#dc2626' },
  ctb: { zh: '城巴', en: 'CTB', bg: '#d97706' },
  gmb: { zh: '專線小巴', en: 'GMB', bg: '#16a34a' },
  nlb: { zh: '嶼巴', en: 'NLB', bg: '#059669' },
  mtr: { zh: '港鐵', en: 'MTR', bg: '#0075c2' },
  mtrb: { zh: '港鐵巴士', en: 'MTR Bus', bg: '#0284c7' },
  lrt: { zh: '輕鐵', en: 'Light Rail', bg: '#b45309' },
};

const MTR_META_BY_CODE = Object.fromEntries(MTR_STATION_LIST.map((s) => [s.code, s]));

export default function RouteSearchDrawer({
  lang,
  routeIndex,
  gmbStops,
  busStops,
  lightRailData,
  mtrGeoJson,
  userLocation,
  requestedRoute,
  returnContext,
  onReturnBack,
  activeRouteOverlay,
  onSetRouteOverlay,
  onOpenPulseDrawer,
  onFocusPoi,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [opFilter, setOpFilter] = useState('all'); // 'all' | 'kmb' | 'ctb' | 'gmb' | 'nlb' | 'mtr' | 'mtrb' | 'lrt'
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [dirIdx, setDirIdx] = useState(0);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeReqMeta, setActiveReqMeta] = useState(null);
  const [sheetMode, setSheetMode] = useState('normal'); // 'normal' | 'compact' | 'peek'
  const [pinnedList, setPinnedList] = useState(() => loadPinnedPulseRoutes());
  const [nearestStopSeq, setNearestStopSeq] = useState(null);

  const reqSeqRef = useRef(0);
  const highlightedStopRef = useRef(null);

  const gmbCoordMap = useMemo(() => {
    const m = new Map();
    (gmbStops || []).forEach((s) => m.set(s.id, [s.lat, s.lng]));
    return m;
  }, [gmbStops]);

  const gmbById = useMemo(() => {
    const m = new Map();
    (gmbStops || []).forEach((s) => m.set(String(s.id), s));
    return m;
  }, [gmbStops]);

  const lrtById = useMemo(() => {
    const m = new Map();
    (lightRailData?.stations || []).forEach((s) => {
      m.set(String(s.id), s);
      if (s.code) m.set(String(s.code), s);
    });
    return m;
  }, [lightRailData]);

  // Also index NLB routes present inside unified busStops so the NLB pill & search always find them
  const combinedRouteIndex = useMemo(() => {
    const base = routeIndex || [];
    const hasNlbInIndex = base.some((r) => r.op === 'nlb');
    if (hasNlbInIndex || !busStops?.length) return base;
    const nlbMap = new Map();
    busStops.forEach((st) => {
      const subs = st.subStops?.length ? st.subStops : [{ op: st.op, id: st.id, rid: st.rid, rno: st.rno }];
      subs.forEach((sub) => {
        if (sub.op === 'nlb' && sub.rno && !nlbMap.has(String(sub.rno))) {
          nlbMap.set(String(sub.rno), {
            op: 'nlb',
            route: String(sub.rno),
            rid: sub.rid ? String(sub.rid) : undefined,
            origZh: st.zh || '',
            origEn: st.en || '',
            destZh: '大嶼山 / 口岸',
            destEn: 'Lantau / Port',
          });
        }
      });
    });
    return [...base, ...Array.from(nlbMap.values())];
  }, [routeIndex, busStops]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = [];
    const seenKmb = new Set();
    for (const r of combinedRouteIndex) {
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
  }, [combinedRouteIndex, query, opFilter]);

  const openRoute = useCallback(
    async (item, dIdx = 0, reqMeta = null) => {
      if (!item?.op || !item?.route) return;
      const mySeq = ++reqSeqRef.current;
      const mergedItem = reqMeta
        ? {
            ...item,
            rid: item.rid ?? reqMeta.rid,
            seq: item.seq ?? reqMeta.seq,
            reg: item.reg ?? reqMeta.reg,
            highlightStopId: reqMeta.stopId,
            highlightStopIds: reqMeta.stopIds,
            preferredDest: reqMeta.preferredDest,
          }
        : item;

      setSelectedRoute(mergedItem);
      setActiveReqMeta(reqMeta);
      setLoading(true);
      try {
        const res = await fetchRouteFullDetails(mergedItem, dIdx, lang, {
          gmbCoordMap,
          gmbStops,
          busStops,
          lightRailData,
          mtrLineMap: MTR_LINE_BY_CODE,
          mtrStations: MTR_STATIONS,
          mtrGeoJson,
          clipLrtSegmentToTracks,
        });
        if (mySeq !== reqSeqRef.current) return;
        const resolvedIdx = Number.isFinite(Number(res?.directionIndex))
          ? Number(res.directionIndex)
          : Number(dIdx) || 0;
        const inferred = res?.stops?.length
          ? inferRouteLiveSnapshot({
              stops: res.stops,
              etasBySeq: res.etasBySeq || {},
              op: mergedItem.op,
              route: mergedItem.route,
              color: res.color || OP_BADGE[mergedItem.op]?.bg || '#0c5496',
              destZh: res.destZh || mergedItem.destZh || '',
              destEn: res.destEn || mergedItem.destEn || '',
            })
          : null;
        setDirIdx(resolvedIdx);
        setNearestStopSeq(null);
        setDetails(res ? { ...res, liveSnap: inferred } : null);
        setLoading(false);
        if (res?.polyline?.length >= 2) {
          onSetRouteOverlay?.({
            ...res,
            inferredVehicles: inferred?.vehicles || [],
            highlightStopId: res.highlightStopId || reqMeta?.stopId || null,
            highlightStopIds: reqMeta?.stopIds || null,
          });
        } else {
          onSetRouteOverlay?.(null);
        }
      } catch {
        if (mySeq !== reqSeqRef.current) return;
        setLoading(false);
      }
    },
    [lang, gmbCoordMap, gmbStops, busStops, lightRailData, mtrGeoJson, onSetRouteOverlay]
  );

  // Auto-refresh active route live ETAs & inferred positions every 30s
  useEffect(() => {
    if (!selectedRoute) return undefined;
    const tid = setInterval(() => {
      openRoute(selectedRoute, dirIdx, activeReqMeta);
    }, 30000);
    return () => clearInterval(tid);
  }, [selectedRoute, dirIdx, activeReqMeta, openRoute]);

  const isPinnedInPulse = useMemo(
    () =>
      Boolean(
        selectedRoute &&
          pinnedList.some((p) => p.op === selectedRoute.op && String(p.route) === String(selectedRoute.route))
      ),
    [selectedRoute, pinnedList]
  );

  const handleTogglePinPulse = () => {
    if (!selectedRoute) return;
    if (isPinnedInPulse) {
      const next = pinnedList.filter(
        (p) => !(p.op === selectedRoute.op && String(p.route) === String(selectedRoute.route))
      );
      setPinnedList(next);
      savePinnedPulseRoutes(next);
    } else {
      const next = [
        ...pinnedList.slice(0, 7),
        {
          op: selectedRoute.op,
          route: selectedRoute.route,
          origZh: details?.origZh || selectedRoute.origZh || '',
          destZh: details?.destZh || selectedRoute.destZh || '',
          origEn: details?.origEn || selectedRoute.origEn || '',
          destEn: details?.destEn || selectedRoute.destEn || '',
        },
      ];
      setPinnedList(next);
      savePinnedPulseRoutes(next);
    }
  };

  const handleJumpNearestStop = () => {
    if (!details?.stops?.length) return;
    const refPt = userLocation?.lat && userLocation?.lng ? [userLocation.lat, userLocation.lng] : null;
    if (!refPt) return;
    let best = null;
    let bestD = Infinity;
    details.stops.forEach((st) => {
      const d = haversineKm(refPt, [st.lat, st.lng]);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    });
    if (best) {
      setNearestStopSeq(best.seq);
      const el = document.getElementById(`route-stop-row-${best.seq}`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  // Drill-down entry point when triggered from PoiDetailDrawer or MtrLiveDrawer
  useEffect(() => {
    if (!requestedRoute?.ts || !requestedRoute?.route) return;
    const matched =
      combinedRouteIndex.find(
        (r) =>
          r.op === requestedRoute.op &&
          String(r.route).toUpperCase() === String(requestedRoute.route).toUpperCase() &&
          (!requestedRoute.rid || !r.rid || String(r.rid) === String(requestedRoute.rid))
      ) ||
      combinedRouteIndex.find(
        (r) =>
          r.op === requestedRoute.op &&
          String(r.route).toUpperCase() === String(requestedRoute.route).toUpperCase()
      ) || {
        op: requestedRoute.op,
        route: String(requestedRoute.route),
        rid: requestedRoute.rid,
        seq: requestedRoute.seq,
        reg: requestedRoute.reg,
        origZh: '',
        origEn: '',
        destZh: requestedRoute.preferredDest || '',
        destEn: requestedRoute.preferredDest || '',
      };

    openRoute(matched, 'auto', requestedRoute);
  }, [requestedRoute?.ts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Smoothly scroll highlighted boarding stop into view when route finishes loading
  useEffect(() => {
    if (!loading && details?.stops?.length && highlightedStopRef.current) {
      highlightedStopRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [loading, details]);

  const highlightSet = useMemo(() => {
    const s = new Set();
    if (details?.highlightStopId) s.add(String(details.highlightStopId));
    if (activeReqMeta?.stopId) s.add(String(activeReqMeta.stopId));
    (activeReqMeta?.stopIds || []).forEach((id) => {
      if (id != null && id !== '') s.add(String(id));
    });
    return s;
  }, [details?.highlightStopId, activeReqMeta]);

  const handleStopClick = (st) => {
    const op = selectedRoute?.op;
    if (op === 'mtr') {
      onSelectMtrStation(st.id);
      return;
    }
    if (op === 'lrt') {
      const full = lrtById.get(String(st.id)) || lrtById.get(String(st.code));
      onFocusPoi(
        st.lat,
        st.lng,
        'light_rail',
        full || {
          id: st.id,
          code: st.code,
          zh: st.zh,
          en: st.en,
          name_zh: st.zh,
          name_en: st.en,
          lat: st.lat,
          lng: st.lng,
          routes: st.routes || [selectedRoute.route],
        }
      );
      return;
    }
    if (op === 'gmb') {
      const full = gmbById.get(String(st.id));
      onFocusPoi(
        full?.lat ?? st.lat,
        full?.lng ?? st.lng,
        'gmb_stops',
        full
          ? { ...full, name_zh: full.zh, name_en: full.en }
          : {
              ...st,
              name_zh: st.zh,
              name_en: st.en,
              op: 'gmb',
              routes: details?.rid ? [{ rid: details.rid, rno: selectedRoute.route, destZh: details.destZh, destEn: details.destEn }] : [],
            }
      );
      return;
    }

    // KMB / CTB / MTRB / NLB: enrich against full unified busStops so merged shared stops & live ETAs appear cleanly
    let fullBus = null;
    if (busStops?.length) {
      fullBus =
        busStops.find(
          (b) =>
            String(b.id) === String(st.id) ||
            (st.parentStopId && String(b.id) === String(st.parentStopId)) ||
            (b.subStops || []).some(
              (sub) =>
                String(sub.id) === String(st.id) ||
                (sub.mtrStops || []).some((ms) => String(ms.id) === String(st.id))
            )
        ) || null;

      if (!fullBus) {
        let bestD = 0.048; // ~48m fallback
        busStops.forEach((b) => {
          const ops = b.ops || [b.op];
          if (!ops.includes(op)) return;
          const d = haversineKm([st.lat, st.lng], [b.lat, b.lng]);
          if (d < bestD) {
            bestD = d;
            fullBus = b;
          }
        });
      }
    }

    const fallbackBus = {
      ...st,
      name_zh: st.zh,
      name_en: st.en,
      op,
      ops: [op],
      rid: details?.rid || selectedRoute?.rid,
      rno: op === 'nlb' ? selectedRoute?.route : undefined,
      mtrStops: op === 'mtrb' ? [{ r: selectedRoute?.route, id: st.id }] : undefined,
      routes: op === 'ctb' ? [selectedRoute?.route] : undefined,
    };

    const payload = fullBus ? { ...fullBus, name_zh: fullBus.zh, name_en: fullBus.en } : fallbackBus;
    onFocusPoi(payload.lat, payload.lng, 'bus_stops', payload);
  };

  const getFareLabel = (r) => {
    if (!r) return '';
    if (details?.fareLabel && selectedRoute?.route === r.route && selectedRoute?.op === r.op) {
      return details.fareLabel;
    }
    if (r.op === 'kmb' || r.op === 'ctb' || r.op === 'mtrb') {
      return getBusRouteFare(r.route, r.op.toUpperCase(), lang);
    }
    if (r.op === 'nlb') {
      return isZh ? 'HK$3.4 – $52.3 (按路段/假日)' : 'HK$3.4 – $52.3 (by section)';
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

  let highlightedAssigned = false;

  const effectiveSheetMode =
    sheetMode === 'peek'
      ? 'sheet-peek'
      : sheetMode === 'compact' || (selectedRoute && sheetMode === 'normal')
      ? 'sheet-compact'
      : '';

  const cycleSheetMode = () => {
    setSheetMode((prev) => {
      if (prev === 'peek') return 'compact';
      if (prev === 'compact') return selectedRoute ? 'peek' : 'normal';
      return 'peek';
    });
  };

  return (
    <aside className={`inspector ${effectiveSheetMode}`} aria-label="Search All Hong Kong Transit Routes">
      <div
        className="sheet-handle"
        onClick={cycleSheetMode}
        title={isZh ? '點擊縮細／展開版面以查看地圖路線' : 'Tap to shrink or expand sheet'}
      />
      <div className="inspector-header" style={selectedRoute ? { padding: '8px 12px 9px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)', fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <Bus size={13} style={{ flexShrink: 0 }} />
            {selectedRoute ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                <span
                  style={{
                    background: details?.color || OP_BADGE[selectedRoute.op]?.bg || '#0f172a',
                    color: '#fff',
                    fontWeight: 800,
                    fontSize: 11,
                    padding: '1px 6px',
                    borderRadius: 5,
                    flexShrink: 0,
                  }}
                >
                  {selectedRoute.route}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isZh
                    ? `${details?.origZh || selectedRoute.origZh || ''} → ${details?.destZh || selectedRoute.destZh || ''}`
                    : `${details?.origEn || selectedRoute.origEn || ''} → ${details?.destEn || selectedRoute.destEn || ''}`}
                </span>
              </span>
            ) : (
              <span>{isZh ? '全港交通路線搜尋 · 站點與車資' : 'All HK Route Search & Stops'}</span>
            )}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSheetMode((m) => (m === 'peek' ? 'compact' : 'peek'))}
              style={{
                padding: '2px 7px',
                fontSize: 11,
                fontWeight: 700,
                background: sheetMode === 'peek' ? '#0f172a' : '#eff6ff',
                color: sheetMode === 'peek' ? '#ffffff' : '#1d4ed8',
                borderColor: sheetMode === 'peek' ? '#0f172a' : '#93c5fd',
              }}
              title={isZh ? '縮細版面方便查看地圖上真實路線' : 'Shrink panel to inspect route on map'}
            >
              {sheetMode === 'peek'
                ? (isZh ? '展開 ▴' : 'Expand ▴')
                : (isZh ? '🗺️ 縮細睇路線' : '🗺️ Shrink')}
            </button>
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
        </div>

        {/* Hide bulky search box & operator pills while inspecting a selected route so map & stops have maximum space */}
        {!selectedRoute && sheetMode !== 'peek' && (
          <>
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
                    setActiveReqMeta(null);
                    onSetRouteOverlay?.(null);
                  }
                }}
                placeholder={isZh ? '輸入路線號或地區，例如 968, A21, K51, 507, 44A…' : 'Route # or area (e.g. 968, A21, K51, 507)…'}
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
                { id: 'nlb', zh: '嶼巴', en: 'NLB' },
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
                    setActiveReqMeta(null);
                    onSetRouteOverlay?.(null);
                  }}
                  style={{ fontSize: 11, padding: '2px 7px' }}
                >
                  {isZh ? o.zh : o.en}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="inspector-body">
        {selectedRoute ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {returnContext && onReturnBack && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={onReturnBack}
                  style={{ fontSize: 11 }}
                >
                  <ArrowLeft size={12} />
                  <span>{isZh ? `返回「${returnContext.label}」` : `Back to ${returnContext.label}`}</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSelectedRoute(null);
                  setDetails(null);
                  setActiveReqMeta(null);
                  onSetRouteOverlay?.(null);
                }}
                style={{ fontSize: 11 }}
              >
                ← {isZh ? '搜尋其他路線' : 'Back to route list'}
              </button>
            </div>

            <div className="stat-card" style={{ borderColor: details?.color || OP_BADGE[selectedRoute.op]?.bg || '#0b5cab' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span
                    style={{
                      background: details?.color || OP_BADGE[selectedRoute.op]?.bg || '#0b5cab',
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

              {/* EnRoute-Style Live Route KPI Strip (Active Fleet · Headway · Est Journey) */}
              {details?.liveSnap && (
                <div className="route-live-kpis">
                  <div className="route-live-kpi">
                    <span className="route-live-kpi-val num" style={{ color: '#0c5496' }}>
                      {details.liveSnap.activeCount}
                    </span>
                    <span className="route-live-kpi-lbl">
                      {isZh
                        ? selectedRoute.op === 'mtr' || selectedRoute.op === 'lrt'
                          ? '列行駛中（推算）'
                          : '架行駛中（推算）'
                        : 'Live (Inferred)'}
                    </span>
                  </div>
                  <div className="route-live-kpi">
                    <span className="route-live-kpi-val num" style={{ color: '#0f766e' }}>
                      {details.liveSnap.avgHeadwayMins != null ? `${details.liveSnap.avgHeadwayMins}分` : '—'}
                    </span>
                    <span className="route-live-kpi-lbl">
                      {isZh ? '實時平均班距' : 'Avg Headway'}
                    </span>
                  </div>
                  <div className="route-live-kpi">
                    <span className="route-live-kpi-val num" style={{ color: '#b45309' }}>
                      {details.liveSnap.estJourneyMins != null ? `~${details.liveSnap.estJourneyMins}分` : '—'}
                    </span>
                    <span className="route-live-kpi-lbl">
                      {isZh
                        ? `全程約${details.liveSnap.totalKm ? ` (${details.liveSnap.totalKm}km)` : ''}`
                        : `Full Ride${details.liveSnap.totalKm ? ` (${details.liveSnap.totalKm}km)` : ''}`}
                    </span>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 8 }}>
                {details?.hasReverse !== false &&
                  ['kmb', 'ctb', 'gmb', 'mtr', 'mtrb', 'nlb', 'lrt'].includes(selectedRoute.op) && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openRoute(selectedRoute, dirIdx === 0 ? 1 : 0, activeReqMeta)}
                      style={{ fontSize: 11 }}
                    >
                      <ArrowLeftRight size={12} />
                      <span>{isZh ? '切換方向' : 'Reverse'}</span>
                    </button>
                  )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openRoute(selectedRoute, dirIdx, activeReqMeta)}
                  disabled={loading}
                  style={{ fontSize: 11 }}
                >
                  <RefreshCw size={11} className={loading ? 'spin' : ''} />
                  <span>{isZh ? '刷新' : 'Refresh'}</span>
                </button>
                {['kmb', 'ctb'].includes(selectedRoute.op) && (
                  <button
                    type="button"
                    className={`btn btn-sm ${isPinnedInPulse ? 'btn-active' : ''}`}
                    onClick={handleTogglePinPulse}
                    style={{ fontSize: 11 }}
                    title={isZh ? '加入／移出「城市脈搏」8 條自選監察路線' : 'Pin/unpin in City Pulse monitor'}
                  >
                    <Star size={11} fill={isPinnedInPulse ? '#0c5496' : 'none'} />
                    <span>{isPinnedInPulse ? (isZh ? '已監察' : 'Pinned') : isZh ? '加入脈搏' : 'Pin'}</span>
                  </button>
                )}
                {userLocation && details?.stops?.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={handleJumpNearestStop}
                    style={{ fontSize: 11 }}
                  >
                    <LocateFixed size={11} color="#0c5496" />
                    <span>{isZh ? '最近站' : 'Nearest'}</span>
                  </button>
                )}
                {onOpenPulseDrawer && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenPulseDrawer('board')}
                    style={{ fontSize: 11 }}
                  >
                    <Monitor size={11} />
                    <span>{isZh ? '顯示屏' : 'LED Board'}</span>
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                🔄 {isZh ? '正在載入路線沿線所有車站、走線及實時班次…' : 'Loading route stops, geometry & live ETAs…'}
              </div>
            ) : details?.stops?.length > 0 ? (
              <div>
                <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span>
                    <MapPin size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
                    {(() => {
                      const n = details.stops.length;
                      const src = details.geometrySource;
                      if (src === 'csdi') {
                        return isZh ? `沿線共 ${n} 站（官方路面走線）` : `${n} Stops (Official Road)`;
                      }
                      if (src === 'osrm') {
                        return isZh ? `沿線共 ${n} 站（真實路面走線）` : `${n} Stops (Real Road)`;
                      }
                      if (src === 'track') {
                        return isZh ? `沿線共 ${n} 站（真實軌道）` : `${n} Stops (Real Track)`;
                      }
                      return isZh ? `沿線共 ${n} 站（地圖已繪製）` : `${n} Stops (Mapped)`;
                    })()}
                  </span>
                  <span style={{ fontSize: 9.8, fontWeight: 600, color: 'var(--text-muted)' }}>
                    {isZh ? '推算位置・每30秒更新' : 'Inferred · 30s auto'}
                  </span>
                </div>
                <div className="child-list">
                  {details.stops.map((st) => {
                    const etas = details.etasBySeq?.[st.seq] || [];
                    const liveVehHere = details.liveSnap?.vehiclesBySeq?.[st.seq] || null;
                    const isNearest = nearestStopSeq === st.seq;
                    const isHighlighted =
                      isNearest ||
                      highlightSet.has(String(st.id)) ||
                      (st.parentStopId && highlightSet.has(String(st.parentStopId))) ||
                      (st.code && highlightSet.has(String(st.code))) ||
                      Boolean(
                        activeReqMeta?.stopName &&
                          (st.zh === activeReqMeta.stopName || `${st.zh}站` === activeReqMeta.stopName)
                      );
                    const assignRef = isHighlighted && !highlightedAssigned;
                    if (assignRef) highlightedAssigned = true;

                    const mtrMeta = selectedRoute.op === 'mtr' ? MTR_META_BY_CODE[st.id] : null;
                    const xferLines = (mtrMeta?.lines || st.lines || []).filter((l) => l.code !== selectedRoute.route);

                    return (
                      <div key={`${st.seq}-${st.id}`} id={`route-stop-row-${st.seq}`} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        {liveVehHere && (
                          <button
                            type="button"
                            className="route-inline-vehicle"
                            onClick={() =>
                              onFocusPoi?.(liveVehHere.lat, liveVehHere.lng, 'als_place', {
                                zh: `${selectedRoute.route} 推算行駛位置`,
                                en: `${selectedRoute.route} Inferred Position`,
                              })
                            }
                          >
                            <span className="route-veh-dot" style={{ background: details.color || '#dc2626' }} />
                            <span style={{ fontWeight: 800 }}>
                              {selectedRoute.op === 'mtr' || selectedRoute.op === 'lrt' ? '🚇' : '🚌'}{' '}
                              {isZh ? '行駛中（推算位置）' : 'Live Vehicle (Inferred)'}
                            </span>
                            <span className="num" style={{ marginLeft: 'auto', fontWeight: 800 }}>
                              {liveVehHere.etaMins <= 0
                                ? isZh
                                  ? '即將抵站'
                                  : 'Arriving'
                                : isZh
                                ? `距此站 ${liveVehHere.etaMins} 分`
                                : `${liveVehHere.etaMins}m away`}
                            </span>
                          </button>
                        )}
                        <button
                          ref={assignRef ? highlightedStopRef : undefined}
                          className="child-row"
                          onClick={() => handleStopClick(st)}
                          style={
                            isHighlighted
                              ? {
                                  border: '1.5px solid #0c5496',
                                  background: '#eff6ff',
                                }
                              : undefined
                          }
                        >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                          <span
                            className="num"
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              background: isHighlighted ? '#0b5cab' : details.color || '#0b5cab',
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
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                              <span className="child-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {isZh ? st.zh : st.en}
                              </span>
                              {isHighlighted && (
                                <span
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 800,
                                    padding: '0 5px',
                                    borderRadius: 999,
                                    background: '#0b5cab',
                                    color: '#ffffff',
                                  }}
                                >
                                  📍 {isZh ? '目前車站' : 'Here'}
                                </span>
                              )}
                            </div>

                            {xferLines.length > 0 && (
                              <div style={{ display: 'flex', gap: 3, marginTop: 3, flexWrap: 'wrap' }}>
                                {xferLines.map((xl) => (
                                  <span
                                    key={xl.code}
                                    style={{
                                      fontSize: 9.5,
                                      fontWeight: 700,
                                      padding: '0 5px',
                                      borderRadius: 999,
                                      background: xl.color,
                                      color: '#fff',
                                    }}
                                  >
                                    {isZh ? `轉${xl.name_zh}` : xl.code}
                                  </span>
                                ))}
                              </div>
                            )}

                            {selectedRoute.op === 'lrt' && (st.routes || []).filter((rn) => rn !== selectedRoute.route).length > 0 && (
                              <div style={{ display: 'flex', gap: 3, marginTop: 3, flexWrap: 'wrap' }}>
                                {(st.routes || [])
                                  .filter((rn) => rn !== selectedRoute.route)
                                  .map((rn) => (
                                    <span
                                      key={rn}
                                      style={{
                                        fontSize: 9.5,
                                        fontWeight: 700,
                                        padding: '0 4px',
                                        borderRadius: 4,
                                        background: '#fef3c7',
                                        color: '#92400e',
                                        border: '1px solid #fcd34d',
                                      }}
                                    >
                                      {rn}
                                    </span>
                                  ))}
                              </div>
                            )}

                            {etas.length > 0 && (
                              <div style={{ display: 'flex', gap: 4, marginTop: 3, flexWrap: 'wrap' }}>
                                {etas.map((e, i) => (
                                  <span key={i} className="num" style={{ fontSize: 10, fontWeight: 700, padding: '0 5px', borderRadius: 4, background: '#dcfce7', color: '#15803d' }}>
                                    {e.mins === 0 ? (isZh ? '即將到站' : 'Now') : `${e.mins}${isZh ? '分' : 'm'}`}
                                    {e.clock ? ` (${e.clock})` : ''}
                                    {e.rmk ? ` ${e.rmk}` : ''}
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
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="stat-card" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '此路線暫時沒有額外分站詳情，可於地圖開啟相關交通圖層查看即時班次。' : 'No extra stop details available right now.'}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
              {isZh
                ? `顯示 ${filtered.length} 條路線（共收錄 ${combinedRouteIndex.length.toLocaleString()} 條港九新界巴士/小巴/鐵路路線）`
                : `Showing ${filtered.length} of ${combinedRouteIndex.length.toLocaleString()} HK transit routes`}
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
