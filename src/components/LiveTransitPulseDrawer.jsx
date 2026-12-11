import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bus,
  Check,
  Copy,
  LocateFixed,
  Maximize2,
  Minimize2,
  Monitor,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  TrainFront,
  X,
} from 'lucide-react';
import { ALL_MTR_LINES, MTR_STATION_LIST, fetchMtrStationSchedule } from '../data/mtrData';
import {
  computeCommuteReadinessIndex,
  fetchMtrLineLiveStatus,
  fetchSingleRoutePulse,
  loadPinnedPulseRoutes,
  resolveEmergencyPosition,
  savePinnedPulseRoutes,
} from '../utils/enrouteLiveEngine';
import { fetchBusStopLiveEtas, fetchLightRailLiveEtas } from '../utils/liveTransportApi';
import { haversineKm } from '../utils/metrics';

const OP_META = {
  kmb: { zh: '九巴/龍運', en: 'KMB', bg: '#dc2626' },
  ctb: { zh: '城巴', en: 'CTB', bg: '#d97706' },
  gmb: { zh: '專線小巴', en: 'GMB', bg: '#16a34a' },
  nlb: { zh: '嶼巴', en: 'NLB', bg: '#059669' },
  mtr: { zh: '港鐵', en: 'MTR', bg: '#0075c2' },
  mtrb: { zh: '港鐵巴士', en: 'MTR Bus', bg: '#0284c7' },
  lrt: { zh: '輕鐵', en: 'LRT', bg: '#b45309' },
};

export default function LiveTransitPulseDrawer({
  lang,
  initialTab = 'pulse', // 'pulse' | 'mtr' | 'board' | 'stats'
  routeIndex,
  busStops,
  gmbStops,
  lightRailData,
  userLocation,
  weatherSuite,
  liveData,
  trafficData,
  cityLive,
  territorySummary,
  onLocateMe,
  onInspectRoute,
  onSelectMtrStation,
  onFocusPoi,
  onSetPulseMapVehicles,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab || 'pulse');

  // --- Tab 1: City Pulse Multi-Route Monitor (up to 8 pinned routes) ---
  const [pinnedRoutes, setPinnedRoutes] = useState(() => loadPinnedPulseRoutes());
  const [pulseRows, setPulseRows] = useState([]);
  const [pulseLoading, setPulseLoading] = useState(false);
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [showOnMap, setShowOnMap] = useState(true);

  // --- Tab 2: Live 10-Line MTR Schematic Train Positions ---
  const [mtrLineCode, setMtrLineCode] = useState('TWL');
  const [mtrDirFilter, setMtrDirFilter] = useState('all'); // 'all' | 'up' | 'down'
  const [mtrLive, setMtrLive] = useState(null);
  const [mtrLoading, setMtrLoading] = useState(false);

  // --- Tab 3: Station LED Display Board ---
  const [boardQuery, setBoardQuery] = useState('');
  const [boardTarget, setBoardTarget] = useState(null); // { kind: 'bus'|'mtr'|'lrt'|'nearby', item, label }
  const [boardRows, setBoardRows] = useState([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardFullscreen, setBoardFullscreen] = useState(false);
  const [hktClock, setHktClock] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Hong_Kong' })
  );

  // --- Tab 4: Emergency SOS Lamppost Locator ---
  const [sosLoading, setSosLoading] = useState(false);
  const [sosInfo, setSosInfo] = useState(null);
  const [copiedSos, setCopiedSos] = useState(false);

  const pulseSeqRef = useRef(0);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  // Live HKT ticking clock for Station Display Board
  useEffect(() => {
    if (tab !== 'board') return undefined;
    const tid = setInterval(() => {
      setHktClock(
        new Date().toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Asia/Hong_Kong',
        })
      );
    }, 1000);
    return () => clearInterval(tid);
  }, [tab]);

  // Refresh City Pulse pinned routes
  const loadCityPulse = useCallback(async () => {
    const seq = ++pulseSeqRef.current;
    setPulseLoading(true);
    try {
      const results = await Promise.all(
        pinnedRoutes.map((pin) => fetchSingleRoutePulse(pin, busStops || [], lang))
      );
      if (seq !== pulseSeqRef.current) return;
      setPulseRows(results);
      if (showOnMap) {
        const allVeh = results.flatMap((r) => r.vehicles || []);
        onSetPulseMapVehicles?.(allVeh);
      }
    } finally {
      if (seq === pulseSeqRef.current) setPulseLoading(false);
    }
  }, [pinnedRoutes, busStops, lang, showOnMap, onSetPulseMapVehicles]);

  useEffect(() => {
    if (tab !== 'pulse') return undefined;
    loadCityPulse();
    const tid = setInterval(loadCityPulse, 30000);
    return () => clearInterval(tid);
  }, [tab, loadCityPulse]);

  useEffect(() => {
    if (!showOnMap) {
      onSetPulseMapVehicles?.([]);
    } else if (pulseRows.length) {
      onSetPulseMapVehicles?.(pulseRows.flatMap((r) => r.vehicles || []));
    }
  }, [showOnMap, pulseRows, onSetPulseMapVehicles]);

  // Clear pulse map pins when drawer unmounts
  useEffect(() => {
    return () => {
      onSetPulseMapVehicles?.([]);
    };
  }, [onSetPulseMapVehicles]);

  const totalRunningBuses = useMemo(
    () => pulseRows.reduce((acc, r) => acc + (r.totalActive || 0), 0),
    [pulseRows]
  );

  // Add/Remove pinned routes
  const addRouteCandidates = useMemo(() => {
    const q = addQuery.trim().toLowerCase();
    const list = (routeIndex || []).filter((r) => ['kmb', 'ctb'].includes(r.op));
    const seen = new Set();
    const out = [];
    for (const r of list) {
      const key = `${r.op}|${r.route}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (q) {
        const hay = `${r.route} ${r.origZh || ''} ${r.destZh || ''} ${r.origEn || ''} ${r.destEn || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(r);
      if (out.length >= 24) break;
    }
    return out;
  }, [routeIndex, addQuery]);

  const handleAddPinned = (r) => {
    if (pinnedRoutes.length >= 8) return;
    if (pinnedRoutes.some((p) => p.op === r.op && String(p.route) === String(r.route))) return;
    const next = [
      ...pinnedRoutes,
      { op: r.op, route: r.route, origZh: r.origZh || '', destZh: r.destZh || '', origEn: r.origEn || '', destEn: r.destEn || '' },
    ];
    setPinnedRoutes(next);
    savePinnedPulseRoutes(next);
    setShowAddRoute(false);
    setAddQuery('');
  };

  const handleRemovePinned = (op, route) => {
    const next = pinnedRoutes.filter((p) => !(p.op === op && String(p.route) === String(route)));
    setPinnedRoutes(next);
    savePinnedPulseRoutes(next);
  };

  // --- Tab 2: Live MTR 10-Line Loader ---
  const loadMtrLine = useCallback(async () => {
    setMtrLoading(true);
    try {
      const res = await fetchMtrLineLiveStatus(mtrLineCode, lang);
      setMtrLive(res);
    } finally {
      setMtrLoading(false);
    }
  }, [mtrLineCode, lang]);

  useEffect(() => {
    if (tab !== 'mtr') return undefined;
    loadMtrLine();
    const tid = setInterval(loadMtrLine, 30000);
    return () => clearInterval(tid);
  }, [tab, loadMtrLine]);

  // --- Tab 3: Station LED Board Loader ---
  const boardSearchHits = useMemo(() => {
    const q = boardQuery.trim().toLowerCase();
    if (q.length < 1) return [];
    const hits = [];
    MTR_STATION_LIST.filter(
      (s) => s.name_zh.toLowerCase().includes(q) || s.name_en.toLowerCase().includes(q) || s.code.toLowerCase() === q
    )
      .slice(0, 6)
      .forEach((s) =>
        hits.push({ kind: 'mtr', id: s.code, labelZh: `${s.name_zh}站（港鐵）`, labelEn: `${s.name_en} MTR`, item: s })
      );
    (lightRailData?.stations || [])
      .filter((s) => `${s.zh || ''} ${s.en || ''}`.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((s) =>
        hits.push({ kind: 'lrt', id: s.id, labelZh: `${s.zh}（輕鐵）`, labelEn: `${s.en} LRT`, item: s })
      );
    (busStops || [])
      .filter((s) => `${s.zh || ''} ${s.en || ''}`.toLowerCase().includes(q))
      .slice(0, 10)
      .forEach((s) =>
        hits.push({ kind: 'bus', id: s.id, labelZh: `${s.zh}（巴士站）`, labelEn: `${s.en} Bus Stop`, item: s })
      );
    return hits.slice(0, 16);
  }, [boardQuery, busStops, lightRailData]);

  const loadBoardData = useCallback(async () => {
    setBoardLoading(true);
    try {
      const rows = [];
      if (boardTarget?.kind === 'mtr' && boardTarget.item) {
        const st = boardTarget.item;
        const lineResults = await Promise.all(
          (st.lines || []).map(async (ln) => {
            const sched = await fetchMtrStationSchedule(ln.code, st.code, lang).catch(() => null);
            return { ln, sched };
          })
        );
        lineResults.forEach(({ ln, sched }) => {
          ['up', 'down'].forEach((dir) => {
            (sched?.[dir] || []).slice(0, 2).forEach((t) => {
              const destMeta = MTR_STATION_LIST.find((m) => m.code === t.dest);
              rows.push({
                badge: isZh ? ln.name_zh.replace('綫', '') : ln.code,
                color: ln.color,
                dest: destMeta ? (isZh ? destMeta.name_zh : destMeta.name_en) : t.dest,
                plat: t.plat ? `${t.plat}號月台` : '',
                mins: Number(t.ttnt),
                stopLabel: isZh ? `${st.name_zh}站` : st.name_en,
              });
            });
          });
        });
      } else if (boardTarget?.kind === 'lrt' && boardTarget.item) {
        const res = await fetchLightRailLiveEtas(boardTarget.item.id);
        (res?.trains || []).forEach((t) => {
          const mNum = parseInt(String(t.time || '').replace(/[^\d]/g, ''), 10);
          rows.push({
            badge: t.routeNo,
            color: '#b45309',
            dest: isZh ? t.destZh : t.destEn,
            plat: t.platform ? `${t.platform}號月台` : '',
            mins: Number.isFinite(mNum) ? mNum : 0,
            stopLabel: isZh ? boardTarget.item.zh : boardTarget.item.en,
          });
        });
      } else if (boardTarget?.kind === 'bus' && boardTarget.item) {
        const res = await fetchBusStopLiveEtas(boardTarget.item, lang);
        (res?.cards || []).forEach((c) => {
          const meta = OP_META[c.op] || OP_META.kmb;
          rows.push({
            badge: c.route,
            color: meta.bg,
            dest: c.dest,
            plat: isZh ? meta.zh : meta.en,
            mins: c.arrivals?.[0]?.mins ?? 99,
            extraMins: (c.arrivals || []).slice(1, 3).map((a) => a.mins),
            stopLabel: isZh ? boardTarget.item.zh : boardTarget.item.en,
          });
        });
      } else if (userLocation?.lat && userLocation?.lng) {
        // Default Nearby 500m Live Concourse Board (nearest MTR + top 4 nearest bus stops)
        const uPt = [userLocation.lat, userLocation.lng];
        const nearBus = (busStops || [])
          .map((s) => ({ s, d: haversineKm(uPt, [s.lat, s.lng]) }))
          .filter((x) => x.d <= 0.55)
          .sort((a, b) => a.d - b.d)
          .slice(0, 4);
        const nearMtr = MTR_STATION_LIST
          .map((s) => ({ s, d: haversineKm(uPt, [s.lat, s.lng]) }))
          .filter((x) => x.d <= 0.65)
          .sort((a, b) => a.d - b.d)
          .slice(0, 1);

        const [busResList, mtrResList] = await Promise.all([
          Promise.all(nearBus.map(({ s }) => fetchBusStopLiveEtas(s, lang).then((r) => ({ s, r })).catch(() => null))),
          Promise.all(
            nearMtr.flatMap(({ s }) =>
              (s.lines || []).slice(0, 2).map((ln) =>
                fetchMtrStationSchedule(ln.code, s.code, lang)
                  .then((sched) => ({ s, ln, sched }))
                  .catch(() => null)
              )
            )
          ),
        ]);

        mtrResList.filter(Boolean).forEach(({ s, ln, sched }) => {
          ['up', 'down'].forEach((dir) => {
            const first = sched?.[dir]?.[0];
            if (!first) return;
            const destMeta = MTR_STATION_LIST.find((m) => m.code === first.dest);
            rows.push({
              badge: isZh ? ln.name_zh.replace('綫', '') : ln.code,
              color: ln.color,
              dest: destMeta ? (isZh ? destMeta.name_zh : destMeta.name_en) : first.dest,
              plat: `${first.plat || ''}號月台`,
              mins: Number(first.ttnt),
              stopLabel: isZh ? `${s.name_zh}站` : s.name_en,
            });
          });
        });

        busResList.filter(Boolean).forEach(({ s, r }) => {
          (r?.cards || []).slice(0, 6).forEach((c) => {
            const meta = OP_META[c.op] || OP_META.kmb;
            rows.push({
              badge: c.route,
              color: meta.bg,
              dest: c.dest,
              plat: isZh ? meta.zh : meta.en,
              mins: c.arrivals?.[0]?.mins ?? 99,
              extraMins: (c.arrivals || []).slice(1, 3).map((a) => a.mins),
              stopLabel: isZh ? s.zh : s.en,
            });
          });
        });
      }

      rows.sort((a, b) => (a.mins ?? 99) - (b.mins ?? 99));
      setBoardRows(rows.slice(0, 24));
    } finally {
      setBoardLoading(false);
    }
  }, [boardTarget, userLocation, busStops, lang, isZh]);

  useEffect(() => {
    if (tab !== 'board') return undefined;
    loadBoardData();
    const tid = setInterval(loadBoardData, 20000);
    return () => clearInterval(tid);
  }, [tab, loadBoardData]);

  // --- Tab 4: Commute Readiness + Network Stats + SOS ---
  const readiness = useMemo(
    () =>
      computeCommuteReadinessIndex({
        weatherSuite,
        liveData,
        trafficData,
        cityLive,
        territorySummary,
        lang,
      }),
    [weatherSuite, liveData, trafficData, cityLive, territorySummary, lang]
  );

  const networkStats = useMemo(() => {
    const counts = { kmb: 0, ctb: 0, gmb: 0, nlb: 0, mtr: 0, mtrb: 0, lrt: 0 };
    const seen = new Set();
    (routeIndex || []).forEach((r) => {
      const k = `${r.op}|${r.route}`;
      if (seen.has(k)) return;
      seen.add(k);
      if (counts[r.op] != null) counts[r.op]++;
    });
    const totalRoutes = Object.values(counts).reduce((a, b) => a + b, 0);
    const totalStops = (busStops?.length || 0) + (gmbStops?.length || 0) + MTR_STATION_LIST.length + (lightRailData?.stations?.length || 0);
    return { counts, totalRoutes, totalStops };
  }, [routeIndex, busStops, gmbStops, lightRailData]);

  const handleResolveSos = async () => {
    let lat = userLocation?.lat;
    let lng = userLocation?.lng;
    setSosLoading(true);
    try {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        if (navigator.geolocation) {
          const pos = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000 })
          );
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        }
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setSosInfo({ error: isZh ? '未能讀取裝置定位，請先允許瀏覽器定位權限。' : 'Unable to read GPS location.' });
        return;
      }
      const res = await resolveEmergencyPosition(lat, lng);
      setSosInfo({ lat, lng, ...res });
    } catch {
      setSosInfo({ error: isZh ? '未能讀取裝置定位，請檢查定位權限。' : 'GPS access denied.' });
    } finally {
      setSosLoading(false);
    }
  };

  const handleCopySos = () => {
    if (!sosInfo?.lat) return;
    const msg = [
      `【緊急求助報位】`,
      `WGS84 座標：${sosInfo.lat.toFixed(6)}, ${sosInfo.lng.toFixed(6)}`,
      sosInfo.lamppost ? `最近官方街燈編號：${sosInfo.lamppost.lampNo}（約 ${sosInfo.lamppost.distM} 米）` : null,
      sosInfo.address ? `附近位置：${sosInfo.address}` : null,
      `Google Map：https://maps.google.com/?q=${sosInfo.lat.toFixed(6)},${sosInfo.lng.toFixed(6)}`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(msg).then(() => {
      setCopiedSos(true);
      setTimeout(() => setCopiedSos(false), 2000);
    });
  };

  return (
    <aside className={`inspector ${boardFullscreen && tab === 'board' ? 'pulse-fullscreen-board' : ''}`} style={{ width: boardFullscreen && tab === 'board' ? '100%' : 430 }}>
      <div className="inspector-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <Activity size={17} color="#0c5496" />
            <div style={{ minWidth: 0 }}>
              <h2 className="inspector-title" style={{ margin: 0, fontSize: 15 }}>
                {isZh ? '實時交通脈搏中心' : 'Live Transit Pulse'}
              </h2>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? '行駛班次・港鐵實況・車站顯示屏・求助報位' : 'Live Fleet · MTR Schematic · LED Board · SOS'}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close" style={{ padding: '4px 6px' }}>
            <X size={15} />
          </button>
        </div>

        {/* 4 Mode Tabs */}
        <div className="pulse-tab-strip">
          {[
            { id: 'pulse', icon: Bus, zh: '城市脈搏', en: 'Bus Pulse' },
            { id: 'mtr', icon: TrainFront, zh: '港鐵實況', en: 'MTR Live' },
            { id: 'board', icon: Monitor, zh: '車站顯示屏', en: 'LED Board' },
            { id: 'stats', icon: ShieldAlert, zh: '出門/報位', en: 'Score/SOS' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`pulse-tab-btn ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={13} />
                <span>{isZh ? t.zh : t.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* ================= TAB 1: CITY PULSE MULTI-ROUTE MONITOR ================= */}
        {tab === 'pulse' && (
          <>
            <div className="pulse-hero-counter">
              <div>
                <div style={{ fontSize: 11, opacity: 0.85, fontWeight: 600 }}>
                  {isZh ? `自選監察 ${pinnedRoutes.length}/8 條路線 · 實時推算` : `Monitoring ${pinnedRoutes.length}/8 Routes`}
                </div>
                <div className="num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15, marginTop: 2 }}>
                  {totalRunningBuses}{' '}
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {isZh ? '架巴士行駛中' : 'buses running'}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)', fontSize: 11 }}
                  onClick={loadCityPulse}
                  disabled={pulseLoading}
                >
                  <RefreshCw size={12} className={pulseLoading ? 'spin' : ''} />
                  <span>{isZh ? '刷新班次' : 'Refresh'}</span>
                </button>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={showOnMap} onChange={(e) => setShowOnMap(e.target.checked)} />
                  <span>{isZh ? '地圖標示推算位置' : 'Plot on map'}</span>
                </label>
              </div>
            </div>

            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', background: '#f8fafc', border: '1px solid var(--border-light)', borderRadius: 8, padding: '5px 8px' }}>
              {isZh
                ? '推算位置根據運輸署及營辦商各站實時到站時間 (ETA) 串連計算，並非 GPS 實時定位；每 30 秒自動更新。'
                : 'Positions are inferred by chaining official stop-by-stop live ETAs (not GPS); auto-refreshes every 30s.'}
            </div>

            {/* Add Route Button & Inline Picker */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                {isZh ? `已選監察路線 (${pinnedRoutes.length}/8)` : `Pinned Routes (${pinnedRoutes.length}/8)`}
              </span>
              {pinnedRoutes.length < 8 && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ fontSize: 11 }}
                  onClick={() => setShowAddRoute((v) => !v)}
                >
                  <Plus size={12} />
                  <span>{isZh ? '自選加入路線' : 'Add Route'}</span>
                </button>
              )}
            </div>

            {showAddRoute && (
              <div className="ui-card" style={{ background: '#f8fafc' }}>
                <div className="search-wrap" style={{ marginBottom: 6 }}>
                  <Search size={13} className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    style={{ fontSize: 12, padding: '6px 8px 6px 28px' }}
                    value={addQuery}
                    onChange={(e) => setAddQuery(e.target.value)}
                    placeholder={isZh ? '輸入九巴/城巴號碼（如 960、101、E23、268C）…' : 'Enter KMB/CTB route number…'}
                  />
                </div>
                <div style={{ maxHeight: 170, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {addRouteCandidates.map((r) => {
                    const meta = OP_META[r.op] || OP_META.kmb;
                    const already = pinnedRoutes.some((p) => p.op === r.op && String(p.route) === String(r.route));
                    return (
                      <button
                        key={`${r.op}-${r.route}`}
                        type="button"
                        className="child-row"
                        disabled={already}
                        style={{ padding: '5px 8px', opacity: already ? 0.5 : 1 }}
                        onClick={() => handleAddPinned(r)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <span style={{ background: meta.bg, color: '#fff', fontSize: 11, fontWeight: 800, padding: '1px 6px', borderRadius: 5 }}>
                            {r.route}
                          </span>
                          <span style={{ fontSize: 11.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isZh ? `${r.origZh} ↔ ${r.destZh}` : `${r.origEn} ↔ ${r.destEn}`}
                          </span>
                        </div>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0c5496', flexShrink: 0 }}>
                          {already ? (isZh ? '已加入' : 'Added') : '+ 加入'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pinned Route Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {pinnedRoutes.map((pin) => {
                const live = pulseRows.find((r) => r.op === pin.op && String(r.route) === String(pin.route));
                const meta = OP_META[pin.op] || OP_META.kmb;
                return (
                  <div key={`${pin.op}-${pin.route}`} className="ui-card" style={{ padding: '9px 11px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ background: meta.bg, color: '#fff', fontWeight: 800, fontSize: 13, padding: '2px 8px', borderRadius: 6 }}>
                          {pin.route}
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: meta.bg }}>
                          {isZh ? meta.zh : meta.en}
                        </span>
                        <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#0c5496', background: '#e0f2fe', padding: '1px 7px', borderRadius: 999 }}>
                          {live ? (isZh ? `${live.totalActive} 架行駛中` : `${live.totalActive} live`) : '…'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ fontSize: 10.5, padding: '2px 7px' }}
                          onClick={() => onInspectRoute?.({ op: pin.op, route: pin.route })}
                        >
                          <Navigation size={11} />
                          <span>{isZh ? '路線詳情' : 'Route'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '2px 5px', color: '#94a3b8' }}
                          onClick={() => handleRemovePinned(pin.op, pin.route)}
                          aria-label="Remove pinned route"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Outbound & Inbound Live Breakdown */}
                    <div style={{ display: 'grid', gridTemplateColumns: live?.inbound ? '1fr 1fr' : '1fr', gap: 6, marginTop: 7 }}>
                      {live?.outbound && (
                        <button
                          type="button"
                          className="pulse-dir-box"
                          onClick={() => onInspectRoute?.({ op: pin.op, route: pin.route, preferredDest: live.outbound.destZh })}
                        >
                          <div className="pulse-dir-dest">
                            {isZh ? `往 ${live.outbound.destZh || pin.destZh}` : `To ${live.outbound.destEn || pin.destEn}`}
                          </div>
                          <div className="pulse-dir-stats num">
                            <strong>{live.outbound.activeCount} {isZh ? '架' : 'bus'}</strong>
                            {live.outbound.avgHeadwayMins && (
                              <span> · {isZh ? `約${live.outbound.avgHeadwayMins}分/班` : `~${live.outbound.avgHeadwayMins}m`}</span>
                            )}
                          </div>
                        </button>
                      )}
                      {live?.inbound && (
                        <button
                          type="button"
                          className="pulse-dir-box"
                          onClick={() => onInspectRoute?.({ op: pin.op, route: pin.route, preferredDest: live.inbound.destZh })}
                        >
                          <div className="pulse-dir-dest">
                            {isZh ? `往 ${live.inbound.destZh || pin.origZh}` : `To ${live.inbound.destEn || pin.origEn}`}
                          </div>
                          <div className="pulse-dir-stats num">
                            <strong>{live.inbound.activeCount} {isZh ? '架' : 'bus'}</strong>
                            {live.inbound.avgHeadwayMins && (
                              <span> · {isZh ? `約${live.inbound.avgHeadwayMins}分/班` : `~${live.inbound.avgHeadwayMins}m`}</span>
                            )}
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ================= TAB 2: LIVE 10-LINE MTR SCHEMATIC ================= */}
        {tab === 'mtr' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {ALL_MTR_LINES.map((ln) => {
                const act = mtrLineCode === ln.code;
                return (
                  <button
                    key={ln.code}
                    type="button"
                    onClick={() => setMtrLineCode(ln.code)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      border: `1.5px solid ${ln.color}`,
                      background: act ? ln.color : '#ffffff',
                      color: act ? '#ffffff' : ln.color,
                      cursor: 'pointer',
                    }}
                  >
                    {isZh ? ln.name_zh : ln.code}
                  </button>
                );
              })}
            </div>

            {mtrLive && (
              <div className="ui-card" style={{ borderLeft: `4px solid ${mtrLive.line.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: mtrLive.line.color }}>
                      {isZh ? mtrLive.line.name_zh : mtrLive.line.name_en}
                    </div>
                    <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {isZh
                        ? `更新於 ${mtrLive.updatedAt} HKT · 共 ${mtrLive.totalTrains} 列列車行駛中（推算）`
                        : `Updated ${mtrLive.updatedAt} · ${mtrLive.totalTrains} live trains (inferred)`}
                    </div>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={loadMtrLine} disabled={mtrLoading}>
                    <RefreshCw size={12} className={mtrLoading ? 'spin' : ''} />
                  </button>
                </div>

                {/* Direction Filter Pills */}
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                  {[
                    { id: 'all', label: isZh ? `全部 (${mtrLive.totalTrains})` : `All (${mtrLive.totalTrains})` },
                    { id: 'up', label: isZh ? `→ 往 ${mtrLive.upLabelZh} (${mtrLive.upTrains.length})` : `→ ${mtrLive.upLabelEn} (${mtrLive.upTrains.length})` },
                    { id: 'down', label: isZh ? `← 往 ${mtrLive.downLabelZh} (${mtrLive.downTrains.length})` : `← ${mtrLive.downLabelEn} (${mtrLive.downTrains.length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip-pill ${mtrDirFilter === f.id ? 'active' : ''}`}
                      style={{ fontSize: 10.5, padding: '2px 8px' }}
                      onClick={() => setMtrDirFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mtrLoading && !mtrLive ? (
              <div className="ui-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '正在連線港鐵官方實時列車系統…' : 'Connecting to live MTR API…'}
              </div>
            ) : mtrLive ? (
              <div className="ui-card" style={{ padding: '10px 8px' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 8 }}>
                  {isZh
                    ? '橫向滑動檢視全線車站與實時列車位置；點擊任何車站即開完整月台班次：'
                    : 'Scroll horizontally to see live train positions; tap any station for full schedules:'}
                </div>
                <div className="mtr-schematic-scroll">
                  <div className="mtr-schematic-track" style={{ '--mtr-line-col': mtrLive.line.color }}>
                    {mtrLive.stations.map((st) => {
                      const upHere = mtrDirFilter !== 'down' ? mtrLive.upTrains.filter((t) => t.stationCode === st.code) : [];
                      const dnHere = mtrDirFilter !== 'up' ? mtrLive.downTrains.filter((t) => t.stationCode === st.code) : [];
                      const stData = mtrLive.byStation?.[st.code];
                      const nextUp = stData?.up?.[0];
                      const nextDn = stData?.down?.[0];
                      return (
                        <button
                          key={st.code}
                          type="button"
                          className="mtr-schematic-node"
                          onClick={() => onSelectMtrStation?.(st.code)}
                        >
                          {/* UP direction live train badge */}
                          <div className="mtr-train-slot">
                            {upHere.map((tr) => (
                              <span key={tr.id} className="mtr-train-pill up num" title={`${tr.destZh} (${tr.mins}分)`}>
                                🚇→ {tr.mins === 0 ? (isZh ? '到站' : 'Arr') : `${tr.mins}m`}
                              </span>
                            ))}
                          </div>

                          <span className="mtr-schematic-dot" style={{ borderColor: mtrLive.line.color }} />
                          <span className="mtr-schematic-name">{isZh ? st.name_zh : st.code}</span>

                          {/* Next ETA mini readout */}
                          <span className="mtr-schematic-eta num">
                            {nextUp ? `↑${nextUp.ttnt}m` : ''} {nextDn ? `↓${nextDn.ttnt}m` : ''}
                          </span>

                          {/* DOWN direction live train badge */}
                          <div className="mtr-train-slot">
                            {dnHere.map((tr) => (
                              <span key={tr.id} className="mtr-train-pill down num" title={`${tr.destZh} (${tr.mins}分)`}>
                                ←🚇 {tr.mins === 0 ? (isZh ? '到站' : 'Arr') : `${tr.mins}m`}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* ================= TAB 3: STATION LED DISPLAY BOARD ================= */}
        {tab === 'board' && (
          <>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <div className="search-wrap" style={{ flex: 1 }}>
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  style={{ fontSize: 12, padding: '6px 8px 6px 28px' }}
                  value={boardQuery}
                  onChange={(e) => setBoardQuery(e.target.value)}
                  placeholder={isZh ? '搜尋任何巴士站、港鐵站或輕鐵站…' : 'Search any bus, MTR, or LRT stop…'}
                />
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setBoardTarget(null);
                  setBoardQuery('');
                  if (!userLocation) onLocateMe?.();
                  else loadBoardData();
                }}
                title={isZh ? '顯示附近 500 米車站' : 'Nearby 500m stops'}
              >
                <LocateFixed size={13} color="#0c5496" />
                <span>{isZh ? '附近' : 'Near'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setBoardFullscreen((v) => !v)}
                title={isZh ? '全屏電子顯示牌模式' : 'Toggle fullscreen board'}
                style={{ padding: '5px 7px' }}
              >
                {boardFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>

            {boardSearchHits.length > 0 && (
              <div className="search-results" style={{ maxHeight: 180 }}>
                {boardSearchHits.map((h) => (
                  <button
                    key={`${h.kind}-${h.id}`}
                    type="button"
                    className="search-result-row"
                    onClick={() => {
                      setBoardTarget(h);
                      setBoardQuery('');
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{isZh ? h.labelZh : h.labelEn}</span>
                    <span className="search-tag">{h.kind.toUpperCase()}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Authentic High-Contrast Transit LED Board */}
            <div className="led-board-shell">
              <div className="led-board-header">
                <div>
                  <div className="led-board-title">
                    {boardTarget
                      ? isZh
                        ? boardTarget.labelZh
                        : boardTarget.labelEn
                      : userLocation
                      ? isZh
                        ? '附近 500 米實時車站顯示屏'
                        : 'Nearby 500m Live Departure Board'
                      : isZh
                      ? '全港實時電子報站顯示屏'
                      : 'HK Live Station Display Board'}
                  </div>
                  <div className="led-board-sub">
                    {isZh ? '每 20 秒自動同步官方實時到站' : 'Auto-syncs official ETAs every 20s'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="led-clock num">{hktClock}</span>
                  <button
                    type="button"
                    onClick={loadBoardData}
                    style={{ border: '1px solid #334155', background: '#1e293b', color: '#e2e8f0', borderRadius: 6, padding: '4px 6px', cursor: 'pointer' }}
                    aria-label="Refresh board"
                  >
                    <RefreshCw size={12} className={boardLoading ? 'spin' : ''} />
                  </button>
                </div>
              </div>

              <div className="led-board-rows">
                {!boardTarget && !userLocation ? (
                  <div className="led-empty">
                    <p>{isZh ? '開啟定位即可自動顯示附近 500 米所有巴士／港鐵實時班次，或於上方搜尋任何車站。' : 'Enable GPS for nearby 500m stops, or search any stop above.'}</p>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onLocateMe?.()}>
                      <LocateFixed size={13} />
                      <span>{isZh ? '開啟我的位置' : 'Use My Location'}</span>
                    </button>
                  </div>
                ) : boardLoading && boardRows.length === 0 ? (
                  <div className="led-empty">{isZh ? '正在載入實時電子報站…' : 'Loading live departures…'}</div>
                ) : boardRows.length === 0 ? (
                  <div className="led-empty">{isZh ? '此站暫無即將開出班次（或正值非服務時段）。' : 'No upcoming departures right now.'}</div>
                ) : (
                  boardRows.map((row, idx) => (
                    <div key={`${row.badge}-${row.dest}-${idx}`} className="led-row">
                      <span className="led-route-badge num" style={{ background: row.color }}>
                        {row.badge}
                      </span>
                      <div className="led-dest-col">
                        <div className="led-dest-name">{row.dest || '—'}</div>
                        <div className="led-dest-stop">
                          {row.stopLabel} {row.plat ? `· ${row.plat}` : ''}
                        </div>
                      </div>
                      <div className="led-eta-col num">
                        <span className={`led-eta-main ${row.mins <= 1 ? 'arriving' : ''}`}>
                          {row.mins <= 0 ? (isZh ? '即將到站' : 'ARR') : `${row.mins} ${isZh ? '分' : 'min'}`}
                        </span>
                        {row.extraMins?.length > 0 && (
                          <span className="led-eta-next">
                            {row.extraMins.map((m) => `${m}m`).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 4: COMMUTE INDEX, STATS & SOS LAMPPOST ================= */}
        {tab === 'stats' && (
          <>
            {/* Commute Readiness Score (1-10) */}
            <div className="ui-card" style={{ borderLeft: `4px solid ${readiness.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                    {isZh ? '今日香港出門指數（實時計算）' : 'HK Commute Readiness Index'}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: readiness.color, marginTop: 2 }}>
                    {isZh ? `出門指數：${readiness.statusZh}` : `Status: ${readiness.statusEn}`}
                  </div>
                </div>
                <div
                  className="num"
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: readiness.bg,
                    color: readiness.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                    fontWeight: 900,
                  }}
                >
                  {readiness.score}
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.45 }}>
                {readiness.summary}
              </div>
            </div>

            {/* Emergency SOS & Official Street Lamppost Locator */}
            <div className="ui-card" style={{ borderColor: '#fecaca', background: '#fffbfb' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: '#b91c1c' }}>
                  <ShieldAlert size={15} />
                  <span>{isZh ? '求助報位（定位＋官方街燈編號）' : 'Emergency SOS & Lamppost Locator'}</span>
                </div>
                <span style={{ fontSize: 10, fontWeight: 700, color: '#991b1b', background: '#fee2e2', padding: '1px 6px', borderRadius: 999 }}>
                  999 / SMS 992
                </span>
              </div>
              <p style={{ margin: '0 0 8px', fontSize: 11.5, color: '#64748b', lineHeight: 1.45 }}>
                {isZh
                  ? '行山或街頭遇緊急情況時，一按即讀取 GPS 座標、路政署最近街燈編號 (LAMP_NO) 及附近地址，方便即時向 999 或 992 報位。'
                  : 'Locate your GPS coordinates, nearest official HK street lamppost number (LAMP_NO), and address for emergency reporting.'}
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: '#dc2626', borderColor: '#dc2626', color: '#fff', fontWeight: 700 }}
                  onClick={handleResolveSos}
                  disabled={sosLoading}
                >
                  <LocateFixed size={13} className={sosLoading ? 'spin' : ''} />
                  <span>{sosLoading ? (isZh ? '定位查燈柱中…' : 'Locating…') : isZh ? '取得位置與最近燈柱' : 'Get Position & Lamppost'}</span>
                </button>
                <a href="tel:999" className="btn btn-sm" style={{ textDecoration: 'none', color: '#b91c1c', borderColor: '#fca5a5', fontWeight: 700 }}>
                  <PhoneCall size={12} />
                  <span>{isZh ? '撥打 999' : 'Call 999'}</span>
                </a>
                <a href="sms:992" className="btn btn-sm" style={{ textDecoration: 'none', color: '#334155', fontWeight: 600 }}>
                  <span>SMS 992</span>
                </a>
              </div>

              {sosInfo?.error && (
                <div style={{ marginTop: 8, fontSize: 11.5, color: '#b91c1c' }}>{sosInfo.error}</div>
              )}
              {sosInfo?.lat && (
                <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: '#ffffff', border: '1px solid #fecaca', fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div className="num">
                    <strong>WGS84：</strong>
                    {sosInfo.lat.toFixed(6)}, {sosInfo.lng.toFixed(6)}
                  </div>
                  <div>
                    <strong>{isZh ? '最近官方街燈：' : 'Nearest Lamppost: '}</strong>
                    {sosInfo.lamppost ? (
                      <span style={{ color: '#b91c1c', fontWeight: 800 }}>
                        {sosInfo.lamppost.lampNo}（約 {sosInfo.lamppost.distM} 米）
                      </span>
                    ) : (
                      <span style={{ color: '#64748b' }}>{isZh ? '350 米內未見街燈（郊野請提供上方座標）' : 'None within 350m — use coordinates'}</span>
                    )}
                  </div>
                  {sosInfo.address && (
                    <div>
                      <strong>{isZh ? '附近位置：' : 'Nearby: '}</strong>
                      {sosInfo.address}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <button type="button" className="btn btn-sm" onClick={handleCopySos}>
                      {copiedSos ? <Check size={12} color="#15803d" /> : <Copy size={12} />}
                      <span>{copiedSos ? (isZh ? '已複製報位資料' : 'Copied') : isZh ? '複製完整報位文字' : 'Copy SOS Text'}</span>
                    </button>
                    {sosInfo.lamppost && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onFocusPoi?.(sosInfo.lamppost.lat, sosInfo.lamppost.lng, 'als_place', { zh: `街燈 ${sosInfo.lamppost.lampNo}`, en: `Lamp ${sosInfo.lamppost.lampNo}` })}
                      >
                        {isZh ? '地圖標示燈柱' : 'Show on Map'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Live HK Transit Network Statistics Summary */}
            <div className="ui-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {isZh ? '全港公共交通網絡實時統計' : 'HK Public Transit Network Stats'}
                </span>
                <span className="num" style={{ fontSize: 11, fontWeight: 700, color: '#0c5496' }}>
                  {networkStats.totalRoutes.toLocaleString()} {isZh ? '線' : 'routes'} · {networkStats.totalStops.toLocaleString()} {isZh ? '站' : 'stops'}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {Object.entries(networkStats.counts)
                  .filter(([, cnt]) => cnt > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([op, cnt]) => {
                    const meta = OP_META[op] || OP_META.kmb;
                    const pct = Math.max(4, Math.round((cnt / Math.max(1, networkStats.totalRoutes)) * 100));
                    return (
                      <div key={op} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                          <span style={{ fontWeight: 700, color: meta.bg }}>{isZh ? meta.zh : meta.en}</span>
                          <span className="num" style={{ fontWeight: 700 }}>{cnt} {isZh ? '條路線' : 'routes'}</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: meta.bg, borderRadius: 999 }} />
                        </div>
                      </div>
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
