import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bus,
  ExternalLink,
  GitCompareArrows,
  LocateFixed,
  MapPin,
  MapPinned,
  Navigation,
  RefreshCw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { MTR_STATION_LIST, MTR_STATIONS } from '../data/mtrData';
import { HOSPITALS } from '../data/hkData';
import { HK_DEST_AREAS, classifyDestinationArea, fetchBusStopLiveEtas } from '../utils/liveTransportApi';
import { haversineKm } from '../utils/metrics';

/**
 * 港脈通 Transit Guide — EnRoute-style reference pages, all backed by official open data:
 *  1. 路線目錄  Route Directory (2,296 routes, by operator & area)
 *  2. 路線改動  Route Changes (new / withdrawn KMB·CTB routes + GovHK / TD transport notices)
 *  3. 交通月報  Monthly Traffic & Transport Digest (TD data.gov.hk CSV)
 *  4. 十八區    18 District transit & livelihood profiles
 *  5. 點去      Landmark "How to get there" guide (nearest MTR, bus stops w/ live ETA, journey planner)
 */

const OP_FILTERS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'kmb', zh: '九巴/龍運', en: 'KMB/LWB', color: '#dc2626' },
  { id: 'ctb', zh: '城巴', en: 'Citybus', color: '#f59e0b' },
  { id: 'gmb', zh: '專線小巴', en: 'GMB', color: '#16a34a' },
  { id: 'mtrb', zh: '港鐵巴士', en: 'MTR Bus', color: '#0284c7' },
  { id: 'lrt', zh: '輕鐵', en: 'LRT', color: '#d97706' },
  { id: 'mtr', zh: '港鐵', en: 'MTR', color: '#0075c2' },
];
const OP_COLOR = Object.fromEntries(OP_FILTERS.map((o) => [o.id, o.color || '#475569']));
const OP_LABEL = Object.fromEntries(OP_FILTERS.map((o) => [o.id, o]));

const LANDMARK_CATS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'landmark', zh: '地標', en: 'Landmarks' },
  { id: 'theme', zh: '主題樂園', en: 'Theme Parks' },
  { id: 'museum', zh: '博物館/文化', en: 'Museums' },
  { id: 'heritage', zh: '古蹟', en: 'Heritage' },
  { id: 'viewpoint', zh: '觀景點', en: 'Viewpoints' },
  { id: 'geo', zh: '地質公園', en: 'Geopark' },
  { id: 'island', zh: '離島', en: 'Islands' },
  { id: 'peak', zh: '山峰', en: 'Peaks' },
  { id: 'mall', zh: '大型商場', en: 'Malls' },
  { id: 'hospital', zh: '公立醫院', en: 'Hospitals' },
];
const CAT_COLOR = {
  landmark: '#0c5496', theme: '#db2777', museum: '#7c3aed', heritage: '#a16207', viewpoint: '#0891b2',
  geo: '#65a30d', island: '#0d9488', peak: '#15803d', mall: '#ea580c', hospital: '#dc2626',
};

const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const fmtYm = (ym, isZh) => (ym ? (isZh ? `${ym.slice(0, 4)}年${Number(ym.slice(4, 6))}月` : `${ym.slice(4, 6)}/${ym.slice(0, 4)}`) : '—');
const pctBadge = (v) => {
  if (v == null) return null;
  const up = v >= 0;
  return (
    <span style={{ fontSize: 10, fontWeight: 700, color: up ? '#059669' : '#dc2626' }}>
      {up ? '▲' : '▼'} {Math.abs(v).toFixed(1)}%
    </span>
  );
};

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

function findDistrictId(lat, lng, geo, districts) {
  if (geo?.features) {
    for (const f of geo.features) {
      const g = f.geometry;
      if (!g) continue;
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      if (polys.some((p) => p[0] && pointInRing(lng, lat, p[0]))) return f.properties?.id;
    }
  }
  let best = null;
  let bestD = Infinity;
  (districts || []).forEach((d) => {
    if (!d.center) return;
    const dd = haversineKm([lat, lng], d.center);
    if (dd < bestD) {
      bestD = dd;
      best = d.id;
    }
  });
  return best;
}

function Sparkline({ values = [], color = '#0c5496', width = 90, height = 24 }) {
  const vals = values.filter((v) => Number.isFinite(v));
  if (vals.length < 2) return null;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pts = vals
    .map((v, i) => `${(i / (vals.length - 1)) * width},${height - ((v - min) / (max - min || 1)) * (height - 3) - 1.5}`)
    .join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export default function TransitGuideDrawer({
  lang,
  initialTab = 'directory',
  routeIndex,
  busStops,
  districts,
  peaksAttractions,
  userLocation,
  onInspectRoute,
  onSelectDistrict,
  onSelectMtrStation,
  onFocusPoi,
  onPlanJourneyTo,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab || 'directory');
  const [digest, setDigest] = useState(null);
  const [digestErr, setDigestErr] = useState(false);
  const [districtGeo, setDistrictGeo] = useState(null);
  const [malls, setMalls] = useState(null);

  // Directory state
  const [opFilter, setOpFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [dirQuery, setDirQuery] = useState('');
  const [dirLimit, setDirLimit] = useState(120);

  // Changes state
  const [changeFilter, setChangeFilter] = useState('all'); // all | diff | notice

  // Districts state
  const [districtSort, setDistrictSort] = useState('population');
  const [openDistrict, setOpenDistrict] = useState(null);

  // Landmarks state
  const [lmCat, setLmCat] = useState('all');
  const [lmQuery, setLmQuery] = useState('');
  const [lmDistrict, setLmDistrict] = useState('all');
  const [lmLimit, setLmLimit] = useState(60);
  const [openLm, setOpenLm] = useState(null);
  const [lmEtas, setLmEtas] = useState({});

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    fetch(`./data/hk-transit-digest.json?t=${Math.floor(Date.now() / 600000)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('digest'))))
      .then(setDigest)
      .catch(() => setDigestErr(true));
  }, []);

  useEffect(() => {
    if ((tab === 'landmarks' || tab === 'districts') && !districtGeo) {
      fetch('./data/hk-18-districts.geojson?v=1')
        .then((r) => r.json())
        .then(setDistrictGeo)
        .catch(() => setDistrictGeo({ features: [] }));
    }
    if (tab === 'landmarks' && !malls) {
      fetch('./data/hk-malls.json?v=1')
        .then((r) => r.json())
        .then((arr) => setMalls(Array.isArray(arr) ? arr : []))
        .catch(() => setMalls([]));
    }
  }, [tab, districtGeo, malls]);

  const districtById = useMemo(() => Object.fromEntries((districts || []).map((d) => [d.id, d])), [districts]);

  // ---------------- 1. ROUTE DIRECTORY ----------------
  const directoryRoutes = useMemo(() => {
    const seen = new Set();
    const out = [];
    (routeIndex || []).forEach((r) => {
      const key = `${r.op}|${r.route}|${r.destZh || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      const area = classifyDestinationArea(`${r.destZh || ''} ${r.destEn || ''}`);
      const origArea = classifyDestinationArea(`${r.origZh || ''} ${r.origEn || ''}`);
      out.push({ ...r, areaId: area.id, origAreaId: origArea.id, areaColor: area.color });
    });
    const natural = (a, b) => {
      const na = parseInt(String(a.route).replace(/^\D+/, ''), 10);
      const nb = parseInt(String(b.route).replace(/^\D+/, ''), 10);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      return String(a.route).localeCompare(String(b.route), 'en', { numeric: true });
    };
    return out.sort(natural);
  }, [routeIndex]);

  const opCounts = useMemo(() => {
    const c = { all: 0 };
    const seen = new Set();
    directoryRoutes.forEach((r) => {
      const k = `${r.op}|${r.route}`;
      if (seen.has(k)) return;
      seen.add(k);
      c.all++;
      c[r.op] = (c[r.op] || 0) + 1;
    });
    return c;
  }, [directoryRoutes]);

  const filteredDirectory = useMemo(() => {
    const q = dirQuery.trim().toLowerCase();
    return directoryRoutes.filter((r) => {
      if (opFilter !== 'all' && r.op !== opFilter) return false;
      if (areaFilter !== 'all' && r.areaId !== areaFilter && r.origAreaId !== areaFilter) return false;
      if (!q) return true;
      return `${r.route} ${r.labelZh || ''} ${r.origZh || ''} ${r.destZh || ''} ${r.origEn || ''} ${r.destEn || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [directoryRoutes, opFilter, areaFilter, dirQuery]);

  useEffect(() => setDirLimit(120), [opFilter, areaFilter, dirQuery]);

  const openRoute = (r) =>
    onInspectRoute?.({
      op: r.op,
      route: r.route,
      preferredDest: r.destZh || r.destEn,
      preferredDestZh: r.destZh,
      preferredDestEn: r.destEn,
    });

  // ---------------- 2. ROUTE CHANGES ----------------
  const changeItems = useMemo(() => {
    const diff = (digest?.routeDiff || []).map((d) => ({ ...d, type: 'diff' }));
    const notices = (digest?.notices || []).map((n) => ({ ...n, type: 'notice' }));
    const all = [...diff, ...notices].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (changeFilter === 'all') return all;
    return all.filter((x) => x.type === changeFilter);
  }, [digest, changeFilter]);

  // ---------------- 4. 18 DISTRICTS ----------------
  const mtrByDistrict = useMemo(() => {
    const m = {};
    Object.values(MTR_STATIONS).forEach((s) => {
      if (!s.districtId) return;
      (m[s.districtId] = m[s.districtId] || []).push(s);
    });
    return m;
  }, []);

  const stopsByDistrict = useMemo(() => {
    if (!busStops?.length || !districts?.length) return {};
    const counts = {};
    busStops.forEach((s) => {
      let best = null;
      let bestD = Infinity;
      districts.forEach((d) => {
        if (!d.center) return;
        const dd = (d.center[0] - s.lat) ** 2 + (d.center[1] - s.lng) ** 2;
        if (dd < bestD) {
          bestD = dd;
          best = d.id;
        }
      });
      if (best) counts[best] = (counts[best] || 0) + 1;
    });
    return counts;
  }, [busStops, districts]);

  const routesByDistrict = useMemo(() => {
    const c = {};
    (districts || []).forEach((d) => {
      const names = [d.name_zh?.replace(/區$/, ''), d.name_en].filter(Boolean);
      c[d.id] = 0;
      const re = new RegExp(names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
      directoryRoutes.forEach((r) => {
        if (re.test(`${r.origZh} ${r.destZh} ${r.origEn} ${r.destEn}`)) c[d.id]++;
      });
    });
    return c;
  }, [districts, directoryRoutes]);

  const sortedDistricts = useMemo(() => {
    const arr = [...(districts || [])];
    const key = districtSort;
    arr.sort((a, b) => {
      if (key === 'mtr') return (mtrByDistrict[b.id]?.length || 0) - (mtrByDistrict[a.id]?.length || 0);
      if (key === 'stops') return (stopsByDistrict[b.id] || 0) - (stopsByDistrict[a.id] || 0);
      return (b[key] ?? 0) - (a[key] ?? 0);
    });
    return arr;
  }, [districts, districtSort, mtrByDistrict, stopsByDistrict]);

  // ---------------- 5. LANDMARKS 點去 ----------------
  const landmarks = useMemo(() => {
    const out = [];
    (peaksAttractions?.attractions || []).forEach((a) =>
      out.push({ id: a.id, cat: a.cat, zh: a.zh, en: a.en, lat: a.lat, lng: a.lng, desc: a.descZh, addr: a.addrZh, url: a.url, overlay: 'attractions' })
    );
    (peaksAttractions?.peaks || []).forEach((p) =>
      out.push({ id: p.id, cat: 'peak', zh: p.zh, en: p.en, lat: p.lat, lng: p.lng, desc: `${p.ele ? `海拔 ${p.ele}m · ` : ''}${p.descZh || ''}`, addr: p.parkZh, overlay: 'peaks' })
    );
    (malls || [])
      .filter((m) => m.cat === 'mega')
      .forEach((m) => out.push({ id: m.id, cat: 'mall', zh: m.zh, en: m.en, lat: m.lat, lng: m.lng, addr: m.addr, url: m.url, overlay: 'malls' }));
    HOSPITALS.forEach((h, i) =>
      out.push({ id: `hosp-${i}`, cat: 'hospital', zh: h.name_zh, en: h.apiName, lat: h.lat, lng: h.lng, addr: '', overlay: 'hospitals' })
    );
    return out
      .filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lng))
      .map((l) => {
        let nearest = null;
        let nd = Infinity;
        MTR_STATION_LIST.forEach((s) => {
          const d = haversineKm([l.lat, l.lng], [s.lat, s.lng]);
          if (d < nd) {
            nd = d;
            nearest = s;
          }
        });
        return {
          ...l,
          districtId: findDistrictId(l.lat, l.lng, districtGeo, districts),
          mtr: nearest,
          mtrKm: nd,
          distUser: userLocation ? haversineKm([userLocation.lat, userLocation.lng], [l.lat, l.lng]) : null,
        };
      });
  }, [peaksAttractions, malls, districtGeo, districts, userLocation]);

  const filteredLandmarks = useMemo(() => {
    const q = lmQuery.trim().toLowerCase();
    const arr = landmarks.filter((l) => {
      if (lmCat !== 'all' && l.cat !== lmCat) return false;
      if (lmDistrict !== 'all' && l.districtId !== lmDistrict) return false;
      if (!q) return true;
      return `${l.zh} ${l.en} ${l.addr || ''}`.toLowerCase().includes(q);
    });
    if (userLocation) arr.sort((a, b) => (a.distUser ?? 999) - (b.distUser ?? 999));
    return arr;
  }, [landmarks, lmCat, lmDistrict, lmQuery, userLocation]);

  useEffect(() => setLmLimit(60), [lmCat, lmDistrict, lmQuery]);

  const nearbyStopsFor = (l) =>
    (busStops || [])
      .map((s) => ({ s, d: haversineKm([l.lat, l.lng], [s.lat, s.lng]) }))
      .filter((x) => x.d <= 0.45)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);

  const toggleLandmark = async (l) => {
    if (openLm === l.id) {
      setOpenLm(null);
      return;
    }
    setOpenLm(l.id);
    const stops = nearbyStopsFor(l);
    setLmEtas((prev) => ({ ...prev, [l.id]: { loading: true, stops } }));
    const results = await Promise.all(
      stops.map(({ s }) => fetchBusStopLiveEtas(s, lang).catch(() => null))
    );
    setLmEtas((prev) => ({
      ...prev,
      [l.id]: { loading: false, stops, results },
    }));
  };

  const walkMins = (km) => Math.max(1, Math.round((km * 1.3 * 1000) / 80));

  // ---------------- RENDER ----------------
  const monthly = digest?.monthly;
  const patronage = monthly?.patronage;
  const maxOp = Math.max(1, ...(patronage?.operators || []).map((o) => o.dailyK));
  const maxTunnel = Math.max(1, ...(monthly?.tunnels || []).map((t) => t.dailyVeh));

  return (
    <aside className="inspector" style={{ width: 440 }}>
      <div className="inspector-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <BookOpen size={17} color="#0c5496" />
            <div style={{ minWidth: 0 }}>
              <h2 className="inspector-title" style={{ margin: 0, fontSize: 15 }}>
                {isZh ? '交通指南・資料庫' : 'Transit Guide & Data'}
              </h2>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? '路線目錄・路線改動・交通月報・十八區・點去' : 'Directory · Changes · Monthly Digest · Districts · Landmarks'}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close" style={{ padding: '4px 6px' }}>
            <X size={15} />
          </button>
        </div>
        <div className="pulse-tab-strip" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
          {[
            { id: 'directory', icon: Bus, zh: '路線目錄', en: 'Routes' },
            { id: 'changes', icon: GitCompareArrows, zh: '路線改動', en: 'Changes' },
            { id: 'report', icon: BarChart3, zh: '交通月報', en: 'Digest' },
            { id: 'districts', icon: MapPinned, zh: '十八區', en: 'Districts' },
            { id: 'landmarks', icon: MapPin, zh: '點去', en: 'Get There' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" className={`pulse-tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                <Icon size={12} />
                <span>{isZh ? t.zh : t.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* ===================== 1. ROUTE DIRECTORY ===================== */}
        {tab === 'directory' && (
          <>
            <div className="guide-search">
              <Search size={13} />
              <input
                value={dirQuery}
                onChange={(e) => setDirQuery(e.target.value)}
                placeholder={isZh ? '路線號碼 / 起點 / 終點，例如 1A、機場、沙田' : 'Route no. / origin / destination'}
              />
            </div>
            <div className="guide-chip-row">
              {OP_FILTERS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={`guide-chip ${opFilter === o.id ? 'active' : ''}`}
                  style={opFilter === o.id && o.color ? { background: o.color, borderColor: o.color } : undefined}
                  onClick={() => setOpFilter(o.id)}
                >
                  {isZh ? o.zh : o.en}
                  <span className="guide-chip-count">{fmtNum(opCounts[o.id] || 0)}</span>
                </button>
              ))}
            </div>
            <select className="guide-select" value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)}>
              {HK_DEST_AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {isZh ? `經過/往返：${a.zh}` : `Serving: ${a.en}`}
                </option>
              ))}
            </select>
            <div className="guide-meta">
              {isZh ? `共 ${fmtNum(filteredDirectory.length)} 個路線方向・按號碼排序・點擊查看實時班次` : `${fmtNum(filteredDirectory.length)} route directions · tap for live ETA`}
            </div>
            <div className="guide-list">
              {filteredDirectory.slice(0, dirLimit).map((r) => (
                <button key={`${r.op}-${r.route}-${r.destZh}-${r.bound || ''}`} type="button" className="guide-route-row" onClick={() => openRoute(r)}>
                  <span className="guide-route-badge" style={{ background: r.color || OP_COLOR[r.op] }}>
                    {r.op === 'mtr' ? (isZh ? r.labelZh?.replace('綫', '').replace('線', '') : r.route) : r.route}
                  </span>
                  <span className="guide-route-text">
                    <span className="guide-route-dest">
                      {isZh ? `往 ${r.destZh || r.destEn}` : `To ${r.destEn || r.destZh}`}
                    </span>
                    <span className="guide-route-orig">
                      {isZh ? `由 ${r.origZh || r.origEn || '—'}` : `From ${r.origEn || r.origZh || '—'}`}
                    </span>
                  </span>
                  <span className="guide-route-op" style={{ color: OP_COLOR[r.op] }}>
                    {isZh ? OP_LABEL[r.op]?.zh : OP_LABEL[r.op]?.en}
                  </span>
                </button>
              ))}
              {filteredDirectory.length > dirLimit && (
                <button type="button" className="btn btn-sm" onClick={() => setDirLimit((n) => n + 200)}>
                  {isZh ? `顯示更多（尚餘 ${fmtNum(filteredDirectory.length - dirLimit)}）` : `Show more (${filteredDirectory.length - dirLimit} left)`}
                </button>
              )}
              {!routeIndex && <div className="guide-meta">{isZh ? '正在載入路線資料庫…' : 'Loading route index…'}</div>}
            </div>
          </>
        )}

        {/* ===================== 2. ROUTE CHANGES ===================== */}
        {tab === 'changes' && (
          <>
            <div className="guide-kpi-grid">
              <div className="guide-kpi">
                <div className="guide-kpi-num" style={{ color: '#059669' }}>
                  {(digest?.routeDiff || []).filter((d) => d.change === 'new').length}
                </div>
                <div className="guide-kpi-label">{isZh ? '新增路線 (90日)' : 'New routes (90d)'}</div>
              </div>
              <div className="guide-kpi">
                <div className="guide-kpi-num" style={{ color: '#dc2626' }}>
                  {(digest?.routeDiff || []).filter((d) => d.change === 'withdrawn').length}
                </div>
                <div className="guide-kpi-label">{isZh ? '取消/暫停路線' : 'Withdrawn'}</div>
              </div>
              <div className="guide-kpi">
                <div className="guide-kpi-num">{(digest?.notices || []).length}</div>
                <div className="guide-kpi-label">{isZh ? '交通安排公告 (60日)' : 'Notices (60d)'}</div>
              </div>
            </div>
            <div className="guide-chip-row">
              {[
                { id: 'all', zh: '全部', en: 'All' },
                { id: 'diff', zh: '路線增減', en: 'Route diff' },
                { id: 'notice', zh: '政府/運輸署公告', en: 'Gov notices' },
              ].map((f) => (
                <button key={f.id} type="button" className={`guide-chip ${changeFilter === f.id ? 'active' : ''}`} onClick={() => setChangeFilter(f.id)}>
                  {isZh ? f.zh : f.en}
                </button>
              ))}
            </div>
            <div className="guide-meta">
              {isZh
                ? `每小時比對九巴/龍運及城巴官方路線清單，並收集政府新聞公報及運輸署特別交通消息。${digest?.routeCounts?.kmb ? `現行九巴 ${digest.routeCounts.kmb}・城巴 ${digest.routeCounts.ctb} 條路線方向。` : ''}`
                : 'Hourly diff of official KMB/LWB & Citybus route lists plus GovHK press releases & TD special traffic news.'}
            </div>
            {digestErr && <div className="guide-meta">{isZh ? '未能載入路線改動資料。' : 'Failed to load digest.'}</div>}
            <div className="guide-list">
              {changeItems.slice(0, 120).map((c, i) =>
                c.type === 'diff' ? (
                  <button
                    key={`d-${c.op}-${c.route}-${c.change}-${i}`}
                    type="button"
                    className="guide-change-row"
                    onClick={() => c.change === 'new' && openRoute(c)}
                  >
                    <span className={`guide-change-tag ${c.change}`}>{c.change === 'new' ? (isZh ? '新增' : 'NEW') : (isZh ? '取消' : 'OFF')}</span>
                    <span className="guide-route-badge" style={{ background: OP_COLOR[c.op] }}>{c.route}</span>
                    <span className="guide-route-text">
                      <span className="guide-route-dest">{c.origZh} → {c.destZh}</span>
                      <span className="guide-route-orig">{c.date} · {isZh ? OP_LABEL[c.op]?.zh : OP_LABEL[c.op]?.en}</span>
                    </span>
                  </button>
                ) : (
                  <a key={`n-${c.id}`} className="guide-change-row" href={c.url} target="_blank" rel="noreferrer">
                    <span className={`guide-change-tag ${c.kind === 'route' ? 'route' : 'traffic'}`}>
                      {c.kind === 'route' ? (isZh ? '路線' : 'Route') : (isZh ? '交通' : 'Traffic')}
                    </span>
                    <span className="guide-route-text">
                      <span className="guide-route-dest" style={{ whiteSpace: 'normal' }}>{c.title}</span>
                      <span className="guide-route-orig">{c.date} · {c.source}</span>
                    </span>
                    <ExternalLink size={12} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                  </a>
                )
              )}
              {digest && !changeItems.length && <div className="guide-meta">{isZh ? '暫無記錄。' : 'No records.'}</div>}
            </div>
          </>
        )}

        {/* ===================== 3. MONTHLY DIGEST ===================== */}
        {tab === 'report' && (
          <>
            {!digest && !digestErr && (
              <div className="guide-meta">
                <RefreshCw size={12} className="spin" /> {isZh ? '載入運輸署月報…' : 'Loading TD digest…'}
              </div>
            )}
            {patronage && (
              <>
                <div className="pulse-hero-counter">
                  <div>
                    <div style={{ fontSize: 11, opacity: 0.85, fontWeight: 600 }}>
                      {isZh ? `運輸署交通運輸資料月報 · ${fmtYm(patronage.latestMonth, true)}` : `TD Monthly Digest · ${fmtYm(patronage.latestMonth, false)}`}
                    </div>
                    <div className="num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15, marginTop: 2 }}>
                      {(patronage.totalK / 1000).toFixed(2)}
                      <span style={{ fontSize: 13, fontWeight: 600 }}> {isZh ? '百萬人次／日' : 'M trips / day'}</span>
                    </div>
                  </div>
                  <Sparkline values={(patronage.trend || []).map((t) => t.totalK)} color="#ffffff" width={100} height={30} />
                </div>

                <div className="guide-kpi-grid">
                  {[
                    ['rail', isZh ? '鐵路' : 'Rail', '#0075c2'],
                    ['bus', isZh ? '巴士' : 'Bus', '#dc2626'],
                    ['minibus', isZh ? '小巴' : 'Minibus', '#16a34a'],
                    ['taxi', isZh ? '的士' : 'Taxi', '#e11d48'],
                    ['ferry', isZh ? '渡輪' : 'Ferry', '#0369a1'],
                  ].map(([k, label, color]) => (
                    <div key={k} className="guide-kpi">
                      <div className="guide-kpi-num" style={{ color }}>
                        {patronage.byMode?.[k] != null ? `${((patronage.byMode[k] / patronage.totalK) * 100).toFixed(1)}%` : '—'}
                      </div>
                      <div className="guide-kpi-label">{label} · {fmtNum(Math.round((patronage.byMode?.[k] || 0)))}k</div>
                    </div>
                  ))}
                </div>

                <div className="guide-section-title">{isZh ? '各營辦商平均每日乘客（千人次）' : 'Avg daily passengers by operator (k)'}</div>
                <div className="guide-bars">
                  {patronage.operators.map((o) => (
                    <div key={o.key} className="guide-bar-row">
                      <span className="guide-bar-label">{isZh ? o.zh : o.en}</span>
                      <span className="guide-bar-track">
                        <span className="guide-bar-fill" style={{ width: `${(o.dailyK / maxOp) * 100}%`, background: o.color }} />
                      </span>
                      <span className="guide-bar-val">{fmtNum(Math.round(o.dailyK))}</span>
                      <span className="guide-bar-pct">{pctBadge(o.yoyPct)}</span>
                    </div>
                  ))}
                </div>
                <div className="guide-meta">{isZh ? '▲▼ 為按年變幅（與去年同月比較）' : '▲▼ year-on-year change'}</div>
              </>
            )}

            {monthly?.tunnels?.length > 0 && (
              <>
                <div className="guide-section-title">{isZh ? '隧道及橋樑平均每日車流' : 'Tunnel & bridge avg daily flow'}</div>
                <div className="guide-bars">
                  {monthly.tunnels.map((t) => (
                    <div key={t.id} className="guide-bar-row">
                      <span className="guide-bar-label">{isZh ? t.zh : t.en}</span>
                      <span className="guide-bar-track">
                        <span className="guide-bar-fill" style={{ width: `${(t.dailyVeh / maxTunnel) * 100}%`, background: '#0f766e' }} />
                      </span>
                      <span className="guide-bar-val">{fmtNum(t.dailyVeh)}</span>
                      <span className="guide-bar-pct">{pctBadge(t.yoyPct)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {monthly?.accidents?.length > 0 && (() => {
              const last = monthly.accidents[monthly.accidents.length - 1];
              return (
                <>
                  <div className="guide-section-title">
                    {isZh ? `道路交通意外 · ${fmtYm(last.ym, true)}` : `Road accidents · ${fmtYm(last.ym, false)}`}
                  </div>
                  <div className="guide-kpi-grid">
                    <div className="guide-kpi"><div className="guide-kpi-num">{fmtNum(last.total)}</div><div className="guide-kpi-label">{isZh ? '總宗數' : 'Total'}</div></div>
                    <div className="guide-kpi"><div className="guide-kpi-num" style={{ color: '#991b1b' }}>{last.fatal}</div><div className="guide-kpi-label">{isZh ? '致命' : 'Fatal'}</div></div>
                    <div className="guide-kpi"><div className="guide-kpi-num" style={{ color: '#ea580c' }}>{last.serious}</div><div className="guide-kpi-label">{isZh ? '嚴重' : 'Serious'}</div></div>
                    <div className="guide-kpi"><div className="guide-kpi-num">{last.vehPed}</div><div className="guide-kpi-label">{isZh ? '車撞行人' : 'Veh-ped'}</div></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, color: 'var(--text-muted)' }}>
                    <span>{isZh ? '近13個月走勢' : '13-month trend'}</span>
                    <Sparkline values={monthly.accidents.map((a) => a.total)} color="#dc2626" width={160} height={26} />
                  </div>
                </>
              );
            })()}

            {monthly?.vehicles?.items?.length > 0 && (
              <>
                <div className="guide-section-title">
                  {isZh ? `領牌車輛 · 共 ${fmtNum(monthly.vehicles.total)} 架` : `Licensed vehicles · ${fmtNum(monthly.vehicles.total)}`}
                </div>
                <div className="guide-table">
                  {monthly.vehicles.items.slice(0, 8).map((v) => (
                    <div key={v.type} className="guide-table-row">
                      <span>{isZh ? v.zh : v.en}</span>
                      <span className="num">{fmtNum(v.licensed)}</span>
                      <span className="num" style={{ color: 'var(--text-muted)' }}>+{fmtNum(v.firstReg)} {isZh ? '新登記' : 'new'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {monthly?.drivingTestWait?.items?.length > 0 && (
              <>
                <div className="guide-section-title">{isZh ? '政府駕駛考試輪候日數' : 'Driving test waiting days'}</div>
                <div className="guide-table">
                  {monthly.drivingTestWait.items.slice(0, 8).map((w) => (
                    <div key={w.test} className="guide-table-row">
                      <span>{isZh ? w.testZh || w.test : w.test}</span>
                      <span className="num">{w.waitDays} {isZh ? '日' : 'd'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {monthly?.keyStats?.length > 0 && (
              <>
                <div className="guide-section-title">{isZh ? '歷年主要指標' : 'Key annual indicators'}</div>
                <div className="guide-table">
                  <div className="guide-table-row head">
                    <span>{isZh ? '年份' : 'Year'}</span>
                    <span>{isZh ? '每日乘客' : 'Daily trips'}</span>
                    <span>{isZh ? '道路(km)' : 'Road km'}</span>
                    <span>{isZh ? '私家車/千人' : 'Cars/1k'}</span>
                  </div>
                  {monthly.keyStats.map((k) => (
                    <div key={k.year} className="guide-table-row">
                      <span>{k.year}</span>
                      <span className="num">{k.dailyPassengers ? `${(k.dailyPassengers / 1e6).toFixed(2)}M` : '—'}</span>
                      <span className="num">{fmtNum(k.roadKm)}</span>
                      <span className="num">{k.carPer1000}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            <a className="guide-meta" href="https://data.gov.hk/tc-data/dataset/hk-td-tis_17-monthly-traffic-and-transport-digest-csv" target="_blank" rel="noreferrer">
              {isZh ? '資料來源：運輸署《交通運輸資料月報》(DATA.GOV.HK)' : 'Source: Transport Department Monthly Digest (DATA.GOV.HK)'} <ExternalLink size={10} />
            </a>
          </>
        )}

        {/* ===================== 4. 18 DISTRICTS ===================== */}
        {tab === 'districts' && (
          <>
            <select className="guide-select" value={districtSort} onChange={(e) => setDistrictSort(e.target.value)}>
              <option value="population">{isZh ? '按人口排序' : 'Sort by population'}</option>
              <option value="density">{isZh ? '按人口密度' : 'By density'}</option>
              <option value="transitScore">{isZh ? '按交通便利指數' : 'By transit score'}</option>
              <option value="mtr">{isZh ? '按港鐵站數目' : 'By MTR stations'}</option>
              <option value="stops">{isZh ? '按巴士站數目' : 'By bus stops'}</option>
              <option value="medianIncome">{isZh ? '按住戶入息中位數' : 'By median income'}</option>
              <option value="propertyPriceSqft">{isZh ? '按呎價' : 'By price/sqft'}</option>
            </select>
            <div className="guide-district-grid">
              {sortedDistricts.map((d) => {
                const stations = mtrByDistrict[d.id] || [];
                const isOpen = openDistrict === d.id;
                const lmCount = landmarks.filter((l) => l.districtId === d.id).length;
                return (
                  <div key={d.id} className={`guide-district-card ${isOpen ? 'open' : ''}`}>
                    <button type="button" className="guide-district-head" onClick={() => setOpenDistrict(isOpen ? null : d.id)}>
                      <span className="guide-district-name">{isZh ? d.name_zh : d.name_en}</span>
                      <span className="guide-district-score" title={isZh ? '交通便利指數' : 'Transit score'}>
                        {d.transitScore ?? '—'}
                      </span>
                    </button>
                    <div className="guide-district-stats">
                      <span>👥 {fmtNum(d.population)}</span>
                      <span>🚇 {stations.length}</span>
                      <span>🚌 {fmtNum(stopsByDistrict[d.id] || 0)}</span>
                      {d.liveTemp != null && <span>🌡 {d.liveTemp}°</span>}
                      {d.liveAqhi != null && <span>AQHI {d.liveAqhi}</span>}
                    </div>
                    {isOpen && (
                      <div className="guide-district-body">
                        <div className="guide-table">
                          <div className="guide-table-row"><span>{isZh ? '面積' : 'Area'}</span><span className="num">{d.areaKm2} km²</span></div>
                          <div className="guide-table-row"><span>{isZh ? '人口密度' : 'Density'}</span><span className="num">{fmtNum(d.density)}/km²</span></div>
                          <div className="guide-table-row"><span>{isZh ? '住戶入息中位數' : 'Median income'}</span><span className="num">${fmtNum(d.medianIncome)}</span></div>
                          <div className="guide-table-row"><span>{isZh ? '平均呎價' : 'Price/sqft'}</span><span className="num">${fmtNum(d.propertyPriceSqft)}</span></div>
                          <div className="guide-table-row"><span>{isZh ? '公屋比例' : 'Public housing'}</span><span className="num">{d.publicHousingPct}%</span></div>
                          <div className="guide-table-row"><span>{isZh ? '長者比例' : 'Elderly'}</span><span className="num">{d.elderlyPct}%</span></div>
                          <div className="guide-table-row"><span>{isZh ? '相關巴士/小巴路線' : 'Routes serving'}</span><span className="num">{routesByDistrict[d.id] || 0}</span></div>
                          <div className="guide-table-row"><span>{isZh ? '景點地標' : 'Landmarks'}</span><span className="num">{lmCount}</span></div>
                          {d.liveAedWaitHrs != null && (
                            <div className="guide-table-row"><span>{isZh ? '急症室輪候' : 'A&E wait'}</span><span className="num">{d.liveAedWaitHrs} h</span></div>
                          )}
                        </div>
                        {stations.length > 0 && (
                          <div className="guide-chip-row" style={{ marginTop: 6 }}>
                            {stations.map((s) => (
                              <button key={s.code} type="button" className="guide-chip" onClick={() => onSelectMtrStation?.(s.code)}>
                                <TrainFront size={10} /> {isZh ? s.name_zh : s.name_en}
                              </button>
                            ))}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => onSelectDistrict?.(d)}>
                            <MapPinned size={12} /> {isZh ? '地圖及詳細數據' : 'Map & details'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setLmDistrict(d.id);
                              setLmCat('all');
                              setTab('landmarks');
                            }}
                          >
                            <MapPin size={12} /> {isZh ? '該區點去' : 'Landmarks here'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              const area = HK_DEST_AREAS.find((a) => a.rx && a.rx.test(d.name_zh));
                              setAreaFilter(area?.id || 'all');
                              setDirQuery(area ? '' : d.name_zh.replace(/區$/, ''));
                              setOpFilter('all');
                              setTab('directory');
                            }}
                          >
                            <Bus size={12} /> {isZh ? '該區路線' : 'Routes'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ===================== 5. LANDMARKS 點去 ===================== */}
        {tab === 'landmarks' && (
          <>
            <div className="guide-search">
              <Search size={13} />
              <input value={lmQuery} onChange={(e) => setLmQuery(e.target.value)} placeholder={isZh ? '搜尋地標、景點、商場、醫院…' : 'Search landmarks…'} />
            </div>
            <div className="guide-chip-row">
              {LANDMARK_CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`guide-chip ${lmCat === c.id ? 'active' : ''}`}
                  style={lmCat === c.id && CAT_COLOR[c.id] ? { background: CAT_COLOR[c.id], borderColor: CAT_COLOR[c.id] } : undefined}
                  onClick={() => setLmCat(c.id)}
                >
                  {isZh ? c.zh : c.en}
                  <span className="guide-chip-count">{c.id === 'all' ? landmarks.length : landmarks.filter((l) => l.cat === c.id).length}</span>
                </button>
              ))}
            </div>
            <select className="guide-select" value={lmDistrict} onChange={(e) => setLmDistrict(e.target.value)}>
              <option value="all">{isZh ? '全港十八區' : 'All 18 districts'}</option>
              {(districts || []).map((d) => (
                <option key={d.id} value={d.id}>{isZh ? d.name_zh : d.name_en}</option>
              ))}
            </select>
            <div className="guide-meta">
              {isZh
                ? `${filteredLandmarks.length} 個地點${userLocation ? '・按與你距離排序' : ''}・點擊查看最近港鐵站、附近巴士實時班次及一鍵規劃路線`
                : `${filteredLandmarks.length} places · tap for nearest MTR, live bus ETAs & journey planning`}
            </div>
            <div className="guide-list">
              {filteredLandmarks.slice(0, lmLimit).map((l) => {
                const open = openLm === l.id;
                const eta = lmEtas[l.id];
                const dist = districtById[l.districtId];
                return (
                  <div key={l.id} className={`guide-lm-card ${open ? 'open' : ''}`}>
                    <button type="button" className="guide-lm-head" onClick={() => toggleLandmark(l)}>
                      <span className="guide-lm-dot" style={{ background: CAT_COLOR[l.cat] || '#64748b' }} />
                      <span className="guide-route-text">
                        <span className="guide-route-dest">{isZh ? l.zh : l.en || l.zh}</span>
                        <span className="guide-route-orig">
                          {dist ? (isZh ? dist.name_zh : dist.name_en) : ''}
                          {l.mtr ? ` · 🚇 ${isZh ? l.mtr.name_zh : l.mtr.name_en} ${l.mtrKm < 2.5 ? `${isZh ? '步行' : 'walk'} ${walkMins(l.mtrKm)}′` : `${l.mtrKm.toFixed(1)}km`}` : ''}
                        </span>
                      </span>
                      {l.distUser != null && <span className="guide-route-op">{l.distUser < 1 ? `${Math.round(l.distUser * 1000)}m` : `${l.distUser.toFixed(1)}km`}</span>}
                    </button>
                    {open && (
                      <div className="guide-lm-body">
                        {l.desc && <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{l.desc}</div>}
                        {l.addr && <div className="guide-meta">📍 {l.addr}</div>}
                        <div className="guide-section-title" style={{ marginTop: 4 }}>{isZh ? '點去？' : 'How to get there'}</div>
                        {l.mtr && (
                          <button type="button" className="guide-route-row" onClick={() => onSelectMtrStation?.(l.mtr.code)}>
                            <span className="guide-route-badge" style={{ background: '#0075c2' }}><TrainFront size={11} /></span>
                            <span className="guide-route-text">
                              <span className="guide-route-dest">{isZh ? `港鐵${l.mtr.name_zh}站` : `${l.mtr.name_en} Station`}</span>
                              <span className="guide-route-orig">
                                {isZh ? `距離約 ${Math.round(l.mtrKm * 1000)}m・步行約 ${walkMins(l.mtrKm)} 分鐘` : `${Math.round(l.mtrKm * 1000)}m · ~${walkMins(l.mtrKm)} min walk`}
                              </span>
                            </span>
                          </button>
                        )}
                        {eta?.loading && <div className="guide-meta"><RefreshCw size={11} className="spin" /> {isZh ? '讀取附近巴士站實時班次…' : 'Loading nearby bus ETAs…'}</div>}
                        {eta && !eta.loading && eta.stops.length === 0 && (
                          <div className="guide-meta">{isZh ? '450米內沒有專營巴士站。' : 'No franchised bus stop within 450m.'}</div>
                        )}
                        {eta && !eta.loading &&
                          eta.stops.map(({ s, d }, idx) => {
                            const cards = eta.results?.[idx]?.cards || [];
                            return (
                              <div key={s.id} className="guide-lm-stop">
                                <div className="guide-lm-stop-name">
                                  🚏 {isZh ? s.zh : s.en} <span style={{ color: 'var(--text-muted)' }}>· {Math.round(d * 1000)}m</span>
                                </div>
                                <div className="guide-chip-row">
                                  {cards.slice(0, 10).map((c) => (
                                    <button
                                      key={`${c.op}-${c.route}-${c.dest}`}
                                      type="button"
                                      className="guide-eta-chip"
                                      onClick={() => onInspectRoute?.({ op: c.op, route: c.route, preferredDest: c.dest })}
                                      title={c.dest}
                                    >
                                      <b style={{ color: OP_COLOR[c.op] || '#dc2626' }}>{c.route}</b>
                                      <span>{c.arrivals?.[0]?.mins != null ? `${c.arrivals[0].mins}′` : '—'}</span>
                                    </button>
                                  ))}
                                  {!cards.length && <span className="guide-meta">{isZh ? '暫無班次' : 'No ETA'}</span>}
                                </div>
                              </div>
                            );
                          })}
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => onPlanJourneyTo?.({ lat: l.lat, lng: l.lng, zh: l.zh, en: l.en || l.zh })}>
                            <Navigation size={12} /> {isZh ? '規劃路線去這裡' : 'Plan journey'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onFocusPoi?.(l.lat, l.lng, null, { name_zh: l.zh, name_en: l.en, zh: l.zh, en: l.en, desc: l.desc, address: l.addr, url: l.url, type: l.cat })}
                          >
                            <LocateFixed size={12} /> {isZh ? '地圖位置' : 'On map'}
                          </button>
                          {l.url && (
                            <a className="btn btn-sm" href={l.url} target="_blank" rel="noreferrer">
                              <ExternalLink size={12} /> {isZh ? '官網' : 'Website'}
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredLandmarks.length > lmLimit && (
                <button type="button" className="btn btn-sm" onClick={() => setLmLimit((n) => n + 80)}>
                  {isZh ? `顯示更多（尚餘 ${filteredLandmarks.length - lmLimit}）` : `Show more (${filteredLandmarks.length - lmLimit})`}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
