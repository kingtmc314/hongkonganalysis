import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Dumbbell,
  Footprints,
  Lock,
  MapPin,
  Mountain,
  X,
} from 'lucide-react';
import { REGION_BY_ID } from '../data/hkData';
import { getAqhiBadgeStyle, haversineKm } from '../utils/metrics';

function computeRunScore(temp, rain, aqhi) {
  let score = 100;
  if (rain != null && rain > 0) score -= Math.min(45, rain * 15);
  if (temp != null) {
    if (temp > 28) score -= Math.min(30, (temp - 28) * 5);
    else if (temp > 25) score -= (temp - 25) * 3;
    else if (temp < 12) score -= (12 - temp) * 4;
  }
  if (aqhi != null) {
    if (aqhi >= 7) score -= 35;
    else if (aqhi >= 5) score -= 12;
  }
  return Math.max(15, Math.min(100, Math.round(score)));
}

function ElevationSparkline({ profile, maxElevM }) {
  if (!profile?.length) return null;
  const w = 220;
  const h = 38;
  const maxV = Math.max(maxElevM || 100, ...profile, 100);
  const pts = profile.map((v, i) => {
    const x = (i / Math.max(1, profile.length - 1)) * w;
    const y = h - 4 - (v / maxV) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `0,${h} ${pts.join(' ')} ${w},${h}`;
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: 'block', marginTop: 4, borderRadius: 4, background: '#f0fdf4' }}>
      <polygon points={area} fill="rgba(22, 163, 74, 0.2)" />
      <polyline points={pts.join(' ')} fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SmartRunningDrawer({
  lang,
  fitnessData,
  supportData,
  hikingData,
  liveData,
  districts,
  userLocation,
  selectedRouteId,
  selectedHikeId,
  onSelectRoute,
  onSelectHike,
  onEnableRunnerKit,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [mode, setMode] = useState('run'); // 'run' | 'hike'
  const [regionFilter, setRegionFilter] = useState('all');
  const [distFilter, setDistFilter] = useState('all'); // 'all' | 'short' | 'long'
  const [trailFilter, setTrailFilter] = useState('all'); // 'all' | 'maclehose' | 'hktrail' | 'wilson' | 'lantau' | 'featured'
  const [hikeQuery, setHikeQuery] = useState('');

  const districtMap = useMemo(
    () => Object.fromEntries(districts.map((d) => [d.id, d])),
    [districts]
  );

  const enrichedRoutes = useMemo(() => {
    const routes = fitnessData?.running_routes || [];
    const waters = fitnessData?.water_stations || [];
    const lockers = fitnessData?.sports_lockers || [];
    const gyms = fitnessData?.fitness_247 || [];
    const toilets = supportData?.toilets || [];
    const supplies = supportData?.supply_stations || [];

    return routes
      .map((r) => {
        const d = districtMap[r.districtId] || {};
        const start = r.coords[0];
        const score = computeRunScore(d.liveTemp, d.liveRainfall, d.liveAqhi);

        const mid = r.coords[Math.floor(r.coords.length / 2)] || start;
        const nearWater = waters.filter((w) => haversineKm(mid, [w.lat, w.lng]) <= 1.6).length;
        const nearLockers = lockers.filter((l) => haversineKm(mid, [l.lat, l.lng]) <= 1.6).length;
        const nearGyms = gyms.filter((g) => haversineKm(mid, [g.lat, g.lng]) <= 1.6).length;
        const nearToilets = toilets.filter((t) => haversineKm(mid, [t.lat, t.lng]) <= 1.6).length;
        const nearSupplies = supplies.filter((s) => haversineKm(mid, [s.lat, s.lng]) <= 1.6).length;
        const distFromUser = userLocation
          ? haversineKm([userLocation.lat, userLocation.lng], start)
          : null;

        return {
          ...r,
          liveTemp: d.liveTemp ?? null,
          liveRainfall: d.liveRainfall ?? 0,
          liveAqhi: d.liveAqhi ?? null,
          runScore: score,
          nearWater,
          nearLockers,
          nearGyms,
          nearToilets,
          nearSupplies,
          distFromUser,
        };
      })
      .filter((r) => regionFilter === 'all' || r.regionId === regionFilter)
      .filter((r) =>
        distFilter === 'short'
          ? r.distKm <= 5.2
          : distFilter === 'long'
          ? r.distKm > 5.2
          : true
      )
      .sort((a, b) => {
        if (userLocation && a.distFromUser != null && b.distFromUser != null) {
          return b.runScore - a.runScore || a.distFromUser - b.distFromUser;
        }
        return b.runScore - a.runScore;
      });
  }, [fitnessData, supportData, districtMap, userLocation, regionFilter, distFilter]);

  const fullTrails = useMemo(() => {
    const list = hikingData || [];
    const defs = [
      { id: 'full-maclehose', trail: 'maclehose', zh: '麥理浩徑 全段 (第1–10段)', en: 'MacLehose Trail Full (Sec 1–10)', color: '#15803d', hours: '25–35h (多日)' },
      { id: 'full-hktrail', trail: 'hktrail', zh: '港島徑 全段 (第1–8段)', en: 'Hong Kong Trail Full (Sec 1–8)', color: '#0284c7', hours: '13–16h' },
      { id: 'full-wilson', trail: 'wilson', zh: '衛奕信徑 全段 (第1–10段)', en: 'Wilson Trail Full (Sec 1–10)', color: '#7c3aed', hours: '22–28h (多日)' },
      { id: 'full-lantau', trail: 'lantau', zh: '鳳凰徑 全段 (第1–12段)', en: 'Lantau Trail Full (Sec 1–12)', color: '#d97706', hours: '20–26h (多日)' },
    ];
    return defs.map((def) => {
      const segs = list.filter((h) => h.trail === def.trail);
      if (!segs.length) return null;
      const distKm = Math.round(segs.reduce((s, x) => s + (x.distKm || 0), 0) * 10) / 10;
      const maxElevM = Math.max(...segs.map((x) => x.maxElevM || 0));
      const gainM = segs.reduce((s, x) => s + (x.gainM || 0), 0);
      const allElev = segs.flatMap((x) => x.elevProfile || []);
      const step = Math.max(1, Math.floor(allElev.length / 28));
      const elevProfile = allElev.filter((_, i) => i % step === 0);
      const coords = segs.flatMap((x) => x.coords || []);
      return {
        id: def.id,
        trail: def.trail,
        isFullTrail: true,
        color: def.color,
        name_zh: def.zh,
        name_en: def.en,
        distKm,
        hours: def.hours,
        maxElevM,
        gainM,
        diff: 5,
        elevProfile,
        coords,
        segments: segs.map((x, i) => ({
          sec: i + 1,
          name_zh: x.name_zh,
          name_en: x.name_en,
          distKm: x.distKm,
          coords: x.coords || [],
        })),
        highlights_zh: `全段共 ${segs.length} 段，總長 ${distKm} km，累計爬升 +${gainM}m`,
        highlights_en: `Full ${segs.length} stages, total ${distKm} km, +${gainM}m gain`,
        exit_zh: '各分段起終點均設巴士/小巴撤退點',
        exit_en: 'Bus/minibus exits at every stage junction',
      };
    }).filter(Boolean);
  }, [hikingData]);

  const filteredHikes = useMemo(() => {
    const list = hikingData || [];
    const q = hikeQuery.trim().toLowerCase();
    return list
      .filter((h) => trailFilter === 'all' || h.trail === trailFilter)
      .filter((h) =>
        !q
          ? true
          : h.name_zh.toLowerCase().includes(q) ||
            h.name_en.toLowerCase().includes(q) ||
            (h.highlights_zh || '').toLowerCase().includes(q)
      )
      .map((h) => {
        const d = districtMap[h.districtId] || {};
        return {
          ...h,
          liveTemp: d.liveTemp ?? null,
          liveRainfall: d.liveRainfall ?? 0,
          liveAqhi: d.liveAqhi ?? null,
        };
      });
  }, [hikingData, trailFilter, hikeQuery, districtMap]);

  const topRoute = enrichedRoutes[0];
  const isIndoorRecommended = topRoute && topRoute.runScore < 65;
  const activeWarnings = liveData?.warnings || [];

  return (
    <aside className="inspector" aria-label="Smart Running & Hiking Hub">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: mode === 'hike' ? '#15803d' : '#ea580c' }}>
            {mode === 'hike' ? <Mountain size={13} /> : <Footprints size={13} />}
            {isZh ? '智能跑步與行山中心 · 實時天氣評估' : 'Smart Running & Hiking · Live Weather'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close running hub"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {mode === 'hike'
                ? isZh ? `全港所有行山徑 (${hikingData?.length || 52}條)` : `All HK Hiking Trails (${hikingData?.length || 52})`
                : isZh
                ? `全港智能跑步路線 (${fitnessData?.running_routes?.length || 22}條)`
                : `Smart HK Running (${fitnessData?.running_routes?.length || 22} Routes)`}
            </h2>
            <div className="inspector-subtitle">
              {mode === 'hike'
                ? isZh
                  ? '麥理浩徑全10段 · 港島徑全8段 · 衛奕信徑全10段 · 鳳凰徑全12段 · 精選郊遊徑'
                  : 'All 40 Stages of HK 4 Major Trails + 12 Iconic Country Trails'
                : isZh
                ? '點選任何路線即於地圖單獨顯示該路線＋沿線公廁、補給與水站'
                : 'Tap any route to display on map with toilets, supplies & water'}
            </div>
          </div>
        </div>

        {/* Mode Switcher: Running vs Hiking */}
        <div className="segmented-control" style={{ marginTop: 10 }}>
          <button
            className={`seg-btn ${mode === 'run' ? 'active' : ''}`}
            onClick={() => setMode('run')}
          >
            🏃 {isZh ? `智能跑步 (${fitnessData?.running_routes?.length || 22})` : `Running (${fitnessData?.running_routes?.length || 22})`}
          </button>
          <button
            className={`seg-btn ${mode === 'hike' ? 'active' : ''}`}
            onClick={() => setMode('hike')}
          >
            ⛰️ {isZh ? `全港行山徑 (${hikingData?.length || 52})` : `All Trails (${hikingData?.length || 52})`}
          </button>
        </div>

        {mode === 'run' && (
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-sm btn-primary"
              onClick={onEnableRunnerKit}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <Droplets size={13} />
              <span>
                {isZh
                  ? '一鍵顯示公廁 + 補給 + 水站 + Locker + 運動場 + 24/7'
                  : 'Show All Toilets + Supplies + Water + Lockers + 24/7'}
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="inspector-body">
        {/* Live HKO Warnings Alert (Crucial for Hiking & Outdoor Running!) */}
        {activeWarnings.length > 0 && (
          <div
            className="stat-card"
            style={{
              background: '#fef2f2',
              borderColor: '#ef4444',
              color: '#991b1b',
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
              <AlertTriangle size={14} />
              <span>
                {isZh ? '天文台現正生效警告：' : 'Active HKO Warnings: '}
                {activeWarnings.map((w) => (isZh ? w.name_zh || w.name : w.name)).join('、')}
              </span>
            </div>
          </div>
        )}

        {/* === RUNNING MODE === */}
        {mode === 'run' && (
          <>
            {topRoute && (
              <div
                className="stat-card"
                style={{
                  background: isIndoorRecommended ? 'var(--warn-amber-bg)' : 'var(--live-green-bg)',
                  borderColor: isIndoorRecommended ? '#f59e0b' : '#10b981',
                  fontSize: 12.5,
                }}
              >
                <div style={{ fontWeight: 700, color: isIndoorRecommended ? '#92400e' : '#065f46' }}>
                  {isIndoorRecommended
                    ? isZh
                      ? '☔ 現時戶外天氣或空氣欠佳 — 建議改去 24/7 Fitness (160間) 或室內體育館'
                      : '☔ Suboptimal outdoor conditions — consider 24/7 Fitness (160) or indoor sports centres'
                    : isZh
                    ? `🏃 當刻極佳適跑狀態！最高適跑評分 ${topRoute.runScore}/100`
                    : `🏃 Great conditions for outdoor running! Top score ${topRoute.runScore}/100`}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {[
                { id: 'all', zh: '全港', en: 'All HK' },
                { id: 'hki', zh: '港島', en: 'HKI' },
                { id: 'kln', zh: '九龍', en: 'KLN' },
                { id: 'nt', zh: '新界', en: 'NT' },
              ].map((r) => (
                <button
                  key={r.id}
                  className={`pill-btn ${regionFilter === r.id ? 'active' : ''}`}
                  onClick={() => setRegionFilter(r.id)}
                >
                  {isZh ? r.zh : r.en}
                </button>
              ))}
              <button
                className={`pill-btn ${distFilter === 'short' ? 'active' : ''}`}
                onClick={() => setDistFilter((d) => (d === 'short' ? 'all' : 'short'))}
              >
                {isZh ? '≤5km 輕鬆跑' : '≤5km Easy'}
              </button>
              <button
                className={`pill-btn ${distFilter === 'long' ? 'active' : ''}`}
                onClick={() => setDistFilter((d) => (d === 'long' ? 'all' : 'long'))}
              >
                {isZh ? '>5km 長課' : '>5km Long'}
              </button>
            </div>

            <div className="child-list" style={{ gap: 8 }}>
              {enrichedRoutes.map((r) => {
                const reg = REGION_BY_ID[r.regionId];
                const aqhiStyle = getAqhiBadgeStyle(r.liveAqhi);
                const isSel = selectedRouteId === r.id;
                return (
                  <button
                    key={r.id}
                    className="child-row"
                    onClick={() => onSelectRoute(r)}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 6,
                      borderColor: isSel ? '#ea580c' : undefined,
                      background: isSel ? '#fff7ed' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: reg?.color }}>
                          {isZh ? reg?.short_zh : reg?.short_en} · {r.distKm} km · {isZh ? r.level_zh : r.level_en}
                        </div>
                        <div className="child-name" style={{ fontSize: 13.5, marginTop: 1 }}>
                          {isZh ? r.name_zh : r.name_en}
                        </div>
                      </div>
                      <div
                        className="num"
                        style={{
                          background: r.runScore >= 80 ? '#dcfce7' : r.runScore >= 65 ? '#fef3c7' : '#fee2e2',
                          color: r.runScore >= 80 ? '#166534' : r.runScore >= 65 ? '#92400e' : '#991b1b',
                          fontWeight: 700,
                          fontSize: 12.5,
                          padding: '3px 7px',
                          borderRadius: 6,
                          flexShrink: 0,
                        }}
                      >
                        {r.runScore}分
                      </div>
                    </div>

                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      {isZh ? r.highlights_zh : r.highlights_en}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 11, color: 'var(--text-muted)' }} className="num">
                      <span>
                        {r.liveTemp ?? '—'}°C · {r.liveRainfall}mm · AQHI{' '}
                        <strong style={{ color: aqhiStyle.color }}>{r.liveAqhi ?? '—'}</strong>
                      </span>
                      <span title={isZh ? '附近公廁' : 'Nearby Toilets'}>🚻 {r.nearToilets}</span>
                      <span title={isZh ? '附近補給站' : 'Nearby Supply'}>🥤 {r.nearSupplies}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }} title={isZh ? '附近水站' : 'Nearby Water'}>
                        <Droplets size={11} color="#0284c7" /> {r.nearWater}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }} title={isZh ? '附近儲物櫃' : 'Nearby Lockers'}>
                        <Lock size={11} color="#7c3aed" /> {r.nearLockers}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }} title="24/7 Fitness">
                        <Dumbbell size={11} color="#111827" /> {r.nearGyms}
                      </span>
                      {r.distFromUser != null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: 'var(--accent-primary)', fontWeight: 600 }}>
                          <MapPin size={11} />
                          {r.distFromUser < 1
                            ? `${Math.round(r.distFromUser * 1000)}m`
                            : `${r.distFromUser.toFixed(1)}km`}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* === HIKING TRAILS MODE (ALL 52 HK TRAILS + ELEVATION PROFILE) === */}
        {mode === 'hike' && (
          <>
            <input
              type="text"
              className="search-input"
              style={{ paddingLeft: 10, fontSize: 12 }}
              value={hikeQuery}
              onChange={(e) => setHikeQuery(e.target.value)}
              placeholder={isZh ? '搜尋行山徑 (如 龍脊、獅子山、千島湖、大東山、麥理浩)…' : 'Search trail (Dragon Back, Lion Rock, Lantau…)'}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {[
                { id: 'all', zh: '全部 (52)', en: 'All (52)' },
                { id: 'maclehose', zh: '麥理浩徑 (10)', en: 'MacLehose (10)' },
                { id: 'hktrail', zh: '港島徑 (8)', en: 'HK Trail (8)' },
                { id: 'wilson', zh: '衛奕信徑 (10)', en: 'Wilson (10)' },
                { id: 'lantau', zh: '鳳凰徑 (12)', en: 'Lantau (12)' },
                { id: 'featured', zh: '精選郊遊徑 (12)', en: 'Featured (12)' },
              ].map((t) => (
                <button
                  key={t.id}
                  className={`pill-btn ${trailFilter === t.id ? 'active' : ''}`}
                  onClick={() => setTrailFilter(t.id)}
                >
                  {isZh ? t.zh : t.en}
                </button>
              ))}
            </div>

            {/* Optional Full-Trail Display Mode for the 4 Major HK Trails */}
            {trailFilter !== 'featured' && fullTrails.length > 0 && (
              <div className="ui-card" style={{ padding: 9, background: '#f8fafc', borderColor: '#cbd5e1' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#0f172a', marginBottom: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>🗺️ {isZh ? '四大長途徑 · 全段顯示（可選）' : '4 Major Trails · Full-Trail Mode (Optional)'}</span>
                  {selectedHikeId?.startsWith('full-') && (
                    <button
                      className="btn btn-sm"
                      style={{ padding: '1px 6px', fontSize: 10 }}
                      onClick={() => onSelectHike(null)}
                    >
                      {isZh ? '取消全段' : 'Clear'}
                    </button>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                  {fullTrails
                    .filter((ft) => trailFilter === 'all' || ft.trail === trailFilter)
                    .map((ft) => {
                      const isSel = selectedHikeId === ft.id;
                      return (
                        <button
                          key={ft.id}
                          onClick={() => onSelectHike(isSel ? null : ft)}
                          style={{
                            textAlign: 'left',
                            padding: '6px 8px',
                            borderRadius: 8,
                            border: `1.5px solid ${isSel ? ft.color : '#e2e8f0'}`,
                            background: isSel ? `${ft.color}14` : '#fff',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                          }}
                        >
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: isSel ? ft.color : '#0f172a', lineHeight: 1.25 }}>
                            {isZh ? ft.name_zh.split(' ')[0] : ft.name_en.split(' ')[0]} {isZh ? '全段' : 'Full'}
                          </div>
                          <div className="num" style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                            {ft.distKm} km · +{ft.gainM}m · {ft.segments.length}{isZh ? '段' : ' sec'}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="child-list" style={{ gap: 9 }}>
              {filteredHikes.map((h) => {
                const isSel = selectedHikeId === h.id;
                const stars = '★'.repeat(h.diff) + '☆'.repeat(5 - h.diff);
                return (
                  <button
                    key={h.id}
                    className="child-row"
                    onClick={() => onSelectHike(h)}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 5,
                      borderColor: isSel ? '#15803d' : undefined,
                      background: isSel ? '#f0fdf4' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                      <div>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#15803d' }}>
                          {h.distKm} km · {h.hours} · 最高 {h.maxElevM}m (爬升 +{h.gainM}m)
                        </div>
                        <div className="child-name" style={{ fontSize: 13.5, marginTop: 1 }}>
                          {isZh ? h.name_zh : h.name_en}
                        </div>
                      </div>
                      <span style={{ color: '#d97706', fontSize: 11.5, letterSpacing: 1, flexShrink: 0 }} title={isZh ? '難度' : 'Difficulty'}>
                        {stars}
                      </span>
                    </div>

                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      {isZh ? h.highlights_zh : h.highlights_en}
                    </div>

                    <ElevationSparkline profile={h.elevProfile} maxElevM={h.maxElevM} />

                    <div style={{ fontSize: 11, color: '#475569', display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div>
                        <strong>{isZh ? '🚪 撤退點：' : '🚪 Exits: '}</strong>
                        {isZh ? h.exit_zh : h.exit_en}
                      </div>
                      <div className="num" style={{ color: 'var(--text-muted)' }}>
                        {isZh ? '當區實時：' : 'Live: '}
                        {h.liveTemp ?? '—'}°C · {h.liveRainfall}mm · AQHI {h.liveAqhi ?? '—'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
