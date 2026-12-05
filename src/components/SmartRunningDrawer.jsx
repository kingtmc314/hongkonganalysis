import { useMemo, useState } from 'react';
import {
  Droplets,
  Dumbbell,
  Footprints,
  Lock,
  MapPin,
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

export default function SmartRunningDrawer({
  lang,
  fitnessData,
  supportData,
  districts,
  userLocation,
  selectedRouteId,
  onSelectRoute,
  onEnableRunnerKit,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [regionFilter, setRegionFilter] = useState('all');
  const [distFilter, setDistFilter] = useState('all'); // 'all' | 'short' | 'long'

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

        // Count nearby water stations, toilets, supplies, lockers, and 24/7 Fitness within 1.6km of route midpoint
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

  const topRoute = enrichedRoutes[0];
  const isIndoorRecommended = topRoute && topRoute.runScore < 65;

  return (
    <aside className="inspector" aria-label="Smart Running Hub">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#ea580c' }}>
            <Footprints size={13} />
            {isZh ? '智能跑步地方 · 實時天氣適跑評分' : 'Smart Running Hub · Live Conditions'}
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
              {isZh
                ? `全港智能跑步路線 (${fitnessData?.running_routes?.length || 22}條)`
                : `Smart HK Running (${fitnessData?.running_routes?.length || 22} Routes)`}
            </h2>
            <div className="inspector-subtitle">
              {isZh
                ? '點選任何路線即於地圖單獨顯示該路線＋沿線公廁、補給與水站'
                : 'Tap any route to display it on map with nearby toilets, supplies & water'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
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
      </div>

      <div className="inspector-body">
        {/* Live Weather Verdict Banner */}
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
                  ? '☔ 現時戶外天氣或空氣欠佳 — 建議改去 24/7 Fitness 或室內體育館'
                  : '☔ Suboptimal outdoor conditions — consider 24/7 Fitness or indoor sports centres'
                : isZh
                ? `🏃 當刻極佳適跑狀態！最高適跑評分 ${topRoute.runScore}/100`
                : `🏃 Great conditions for outdoor running! Top score ${topRoute.runScore}/100`}
            </div>
          </div>
        )}

        {/* Quick Filters */}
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

        {/* Ranked Running Route Cards */}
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
      </div>
    </aside>
  );
}
