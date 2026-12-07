import React, { useMemo, useState } from 'react';
import { AlertTriangle, Clock, MapPin, Search, X } from 'lucide-react';
import {
  HK_TUNNELS_BRIDGES,
  TUNNEL_BRIDGE_CATS,
  computeLiveToll,
  evaluateTunnelBridgeLive,
} from '../data/tunnelsBridgesData';

const TRUNK_ROUTE_FILTERS = [
  { key: '1號幹線', zh: '1號幹線', en: 'Route 1' },
  { key: '2號幹線', zh: '2號幹線', en: 'Route 2' },
  { key: '3號幹線', zh: '3號幹線', en: 'Route 3' },
  { key: '4號幹線', zh: '4號幹線', en: 'Route 4' },
  { key: '5號幹線', zh: '5號幹線', en: 'Route 5' },
  { key: '7號幹線', zh: '7號幹線', en: 'Route 7' },
  { key: '8號幹線', zh: '8號幹線', en: 'Route 8' },
  { key: '9號幹線', zh: '9號幹線', en: 'Route 9' },
  { key: '10號幹線', zh: '10號幹線', en: 'Route 10' },
  { key: '青山公路', zh: '青山公路', en: 'Castle Peak Rd' },
  { key: '大埔公路', zh: '大埔公路', en: 'Tai Po Rd' },
  { key: '西貢公路', zh: '西貢公路', en: 'Sai Kung Hwy' },
];

export default function TunnelsBridgesDrawer({
  lang,
  trafficData,
  onFocusCrossing,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [catFilter, setCatFilter] = useState('all');
  const [selectedRoutes, setSelectedRoutes] = useState([]);
  const [query, setQuery] = useState('');
  const [sheetPeek, setSheetPeek] = useState(false);

  const toggleRoute = (routeKey) => {
    setSelectedRoutes((prev) =>
      prev.includes(routeKey) ? prev.filter((r) => r !== routeKey) : [...prev, routeKey]
    );
  };

  const enriched = useMemo(() => {
    const now = new Date();
    return HK_TUNNELS_BRIDGES.map((item) => ({
      ...item,
      toll: computeLiveToll(item, now),
      live: evaluateTunnelBridgeLive(item, trafficData),
    }));
  }, [trafficData]);

  const crossHarbour = useMemo(
    () => enriched.filter((x) => x.cat === 'cross_harbour'),
    [enriched]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((it) => {
      if (catFilter !== 'all' && it.cat !== catFilter) return false;
      if (selectedRoutes.length > 0) {
        const rn = String(it.routeNum || '');
        if (!selectedRoutes.some((r) => rn.includes(r))) return false;
      }
      if (q) {
        const hay = `${it.zh} ${it.en} ${it.connectsZh} ${it.connectsEn} ${it.routeNum}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, catFilter, selectedRoutes, query]);

  const incidentCount = useMemo(
    () => enriched.filter((x) => x.live.flowKey === 'incident').length,
    [enriched]
  );
  const congestedCount = useMemo(
    () => enriched.filter((x) => x.live.flowKey === 'congested').length,
    [enriched]
  );

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="HK Tunnels & Bridges Live Status">
      <div
        className="sheet-handle"
        onClick={() => setSheetPeek((v) => !v)}
        title={isZh ? '點擊縮細／展開版面' : 'Tap to shrink or expand'}
      />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            🌉 {isZh ? `全港隧道、大橋及公路幹線 (${enriched.length})` : `HK Tunnels, Bridges & Highways (${enriched.length})`}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSheetPeek((v) => !v)}
              style={{
                padding: '2px 7px',
                fontSize: 11,
                fontWeight: 700,
                background: sheetPeek ? '#0f172a' : '#eff6ff',
                color: sheetPeek ? '#ffffff' : '#1d4ed8',
                borderColor: sheetPeek ? '#0f172a' : '#93c5fd',
              }}
            >
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : (isZh ? '🗺️ 縮細睇地圖' : '🗺️ Shrink')}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <>
            <h2 className="inspector-title" style={{ fontSize: 16 }}>
              {isZh ? '🚇 實時車流 · 分時段收費 · 易通行 · 幹線分段' : '🚇 Live Flow · Time-Varying Tolls · Highway Segs'}
            </h2>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {isZh
                ? `🚨 ${incidentCount} 段意外 · 🔴 ${congestedCount} 段擠塞 · 涵蓋 39 條細分公路幹線`
                : `🚨 ${incidentCount} Accident · 🔴 ${congestedCount} Congested · 39 highway sub-segments`}
            </div>

            {/* Search */}
            <div style={{ position: 'relative', marginTop: 7 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋紅隧、大欖、屯門公路、吐露港、青山公路、龍翔道…' : 'Search CHT, Tai Lam, Tuen Mun Rd, Tolo, Castle Peak…'}
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 28px',
                  borderRadius: 8,
                  border: '1px solid var(--border-med)',
                  background: 'var(--bg-surface)',
                  fontSize: 12,
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Category filter pills */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
              <button
                type="button"
                className={`pill-btn ${catFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCatFilter('all')}
                style={{ fontSize: 10.5, padding: '2px 7px' }}
              >
                {isZh ? `全部 (${enriched.length})` : `All (${enriched.length})`}
              </button>
              {Object.entries(TUNNEL_BRIDGE_CATS).map(([k, m]) => {
                const cnt = enriched.filter((x) => x.cat === k).length;
                return (
                  <button
                    key={k}
                    type="button"
                    className={`pill-btn ${catFilter === k ? 'active' : ''}`}
                    onClick={() => setCatFilter(k)}
                    style={{
                      fontSize: 10.5,
                      padding: '2px 7px',
                      borderColor: catFilter === k ? m.color : undefined,
                      background: catFilter === k ? m.color : undefined,
                    }}
                  >
                    {m.icon} {isZh ? m.zh : m.en} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Multi-select Trunk Route / Highway checkboxes */}
            <div style={{ marginTop: 7, paddingTop: 6, borderTop: '1px dashed var(--border-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  🛣️ {isZh ? `勾選幹線／公路（可多選 · 顯示 ${filtered.length} 項）` : `Filter Trunk Routes (${filtered.length})`}
                </span>
                {selectedRoutes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedRoutes([])}
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#dc2626',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '0 2px',
                    }}
                  >
                    {isZh ? '清除勾選' : 'Clear'}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {TRUNK_ROUTE_FILTERS.map((rf) => {
                  const checked = selectedRoutes.includes(rf.key);
                  return (
                    <button
                      key={rf.key}
                      type="button"
                      onClick={() => toggleRoute(rf.key)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        border: `1px solid ${checked ? '#0f766e' : 'var(--border-med)'}`,
                        background: checked ? '#0f766e' : 'var(--bg-surface)',
                        color: checked ? '#ffffff' : 'var(--text-secondary)',
                      }}
                    >
                      <span>{checked ? '☑' : '☐'}</span>
                      <span>{isZh ? rf.zh : rf.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* Live Cross-Harbour 3-Tunnel Comparison Card */}
        {catFilter === 'all' && !query.trim() && (
          <div className="ui-card" style={{ padding: '8px 9px', background: '#f8fafc', borderColor: '#cbd5e1' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
              🌊 {isZh ? '過海三隧即時收費及車流對比（當刻香港時間）' : 'Cross-Harbour 3-Tunnel Live Comparison'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {crossHarbour.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onFocusCrossing?.(t)}
                  style={{
                    textAlign: 'left',
                    padding: '6px 7px',
                    borderRadius: 8,
                    border: `1.5px solid ${t.live.flowColor}55`,
                    background: '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a' }}>
                    {isZh ? t.zh.split(' ')[0].replace('海底隧道', '隧').replace('東區隧', '東隧').replace('西區隧', '西隧').replace('紅磡隧', '紅隧') : t.en.match(/\(([^)]+)\)/)?.[1] || t.en}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#0b5cab' }} className="num">
                    {t.toll.labelZh}
                  </div>
                  <span style={{ fontSize: 9.5, fontWeight: 800, padding: '1px 5px', borderRadius: 999, background: t.live.flowBg, color: t.live.flowColor, alignSelf: 'flex-start' }}>
                    {isZh ? t.live.flowZh : t.live.flowEn}
                  </span>
                  {t.live.bestJt && (
                    <div style={{ fontSize: 9.8, color: '#475569', fontWeight: 700 }} className="num">
                      ⏱ {t.live.bestJt.mins} {isZh ? '分鐘' : 'min'}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Full List */}
        {filtered.map((it) => {
          const cMeta = TUNNEL_BRIDGE_CATS[it.cat] || TUNNEL_BRIDGE_CATS.free_tunnel;
          return (
            <div
              key={it.id}
              className="ui-card"
              style={{
                padding: '9px 10px',
                borderLeft: `3.5px solid ${it.live.flowColor}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: cMeta.bg, color: cMeta.color, border: `1px solid ${cMeta.border}` }}>
                    {cMeta.icon} {isZh ? cMeta.zh : cMeta.en}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: it.live.flowBg, color: it.live.flowColor }}>
                    {isZh ? it.live.flowZh : it.live.flowEn}
                  </span>
                  {it.hketoll && (
                    <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 5px', borderRadius: 999, background: '#ecfeff', color: '#0e7490', border: '1px solid #a5f3fc' }}>
                      易通行
                    </span>
                  )}
                </div>
                <span
                  className="num"
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '1px 7px',
                    borderRadius: 7,
                    background: it.toll.badgeBg,
                    color: it.toll.badgeColor,
                  }}
                >
                  {isZh ? it.toll.labelZh : it.toll.labelEn}
                  {it.toll.periodZh && it.toll.car > 0 ? ` · ${isZh ? it.toll.periodZh : it.toll.periodEn}` : ''}
                </span>
              </div>

              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>
                {isZh ? it.zh : it.en}
              </div>

              <div style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                <span>🛣️ {isZh ? it.connectsZh : it.connectsEn}</span>
                <span className="num" style={{ color: 'var(--text-muted)' }}>
                  {it.routeNum} · {it.lengthKm}km · {it.speedLimit}km/h
                </span>
              </div>

              {it.live.journeyTimes.length > 0 && (
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', fontSize: 10.5 }}>
                  {it.live.journeyTimes.slice(0, 2).map((jt) => (
                    <span key={jt.id} style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 6, fontWeight: 700, color: '#0f172a' }}>
                      <Clock size={10} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      {isZh ? jt.labelZh : jt.labelEn}: <strong>{jt.mins}{isZh ? '分' : 'm'}</strong>
                    </span>
                  ))}
                </div>
              )}

              {it.live.incidents.length > 0 && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 7, padding: '4px 7px', fontSize: 10.5, color: '#991b1b' }}>
                  <AlertTriangle size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                  {isZh ? it.live.incidents[0].msgZh : it.live.incidents[0].msgEn || it.live.incidents[0].msgZh}
                </div>
              )}

              <div style={{ fontSize: 10.5, color: '#475569', lineHeight: 1.4 }}>
                {isZh ? it.toll.scheduleZh : it.toll.scheduleEn}
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onFocusCrossing?.(it)}
                  style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe', fontWeight: 700, fontSize: 11 }}
                >
                  <MapPin size={11} />
                  <span>{isZh ? '地圖定位＋實時詳情' : 'Locate & Live Details'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
