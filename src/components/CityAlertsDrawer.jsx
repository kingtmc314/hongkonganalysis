import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Construction,
  Droplets,
  ExternalLink,
  Gauge,
  MapPin,
  Newspaper,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';

const NEWS_CAT_META = {
  breaking: { zh: '突發', en: 'Breaking', bg: '#fee2e2', color: '#dc2626' },
  traffic: { zh: '交通', en: 'Traffic', bg: '#ffedd5', color: '#ea580c' },
  weather: { zh: '天氣', en: 'Weather', bg: '#e0f2fe', color: '#0284c7' },
  medical: { zh: '醫療', en: 'Health', bg: '#dcfce7', color: '#059669' },
  civic: { zh: '民生', en: 'Local', bg: '#e0e7ff', color: '#4338ca' },
};

function formatNewsTime(pubDate) {
  if (!pubDate) return '';
  try {
    const d = new Date(pubDate);
    if (Number.isNaN(d.getTime())) return pubDate.slice(0, 16);
    const hkt = new Date(d.getTime() + (d.getTimezoneOffset() + 480) * 60000);
    return `${String(hkt.getMonth() + 1).padStart(2, '0')}/${String(hkt.getDate()).padStart(2, '0')} ${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export default function CityAlertsDrawer({
  lang,
  trafficData,
  cityLive,
  initialTab = 'news',
  onFocusPoi,
  onRefreshAll,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab || 'news'); // 'news' | 'incidents' | 'roadworks' | 'water' | 'power'
  const [newsLocOnly, setNewsLocOnly] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const liveNews = cityLive?.liveNews || [];
  const geoNewsCount = liveNews.filter((n) => n.hasLocation && Number.isFinite(n.lat)).length;
  const shownNews = newsLocOnly ? liveNews.filter((n) => n.hasLocation && Number.isFinite(n.lat)) : liveNews;

  const incidents = trafficData?.incidents || [];
  const roadworks = trafficData?.roadworks || [];
  const journeyTimes = trafficData?.journeyTimes || [];
  const waters = cityLive?.waterSuspensions || [];
  const outages = cityLive?.powerOutages || [];

  return (
    <aside className="inspector" aria-label="Live HK News, Traffic Accidents, Roadworks, Water & Power Alerts">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0f172a', fontWeight: 700 }}>
            <Newspaper size={13} color="#4f46e5" />
            {isZh ? '香港即時新聞 · 突發意外 · 工程停水電' : 'HK Live News · Traffic · Water & Power'}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-sm" onClick={onRefreshAll} style={{ padding: '2px 6px' }} title="Refresh">
              <RefreshCw size={12} />
            </button>
            <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '即時新聞與城市突發' : 'Live HK News & City Alerts'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'news', zh: `即時新聞 (${liveNews.length})`, en: `News (${liveNews.length})` },
            { id: 'incidents', zh: `意外 (${incidents.length})`, en: `Traffic (${incidents.length})` },
            { id: 'roadworks', zh: `工程 (${roadworks.length})`, en: `Works (${roadworks.length})` },
            { id: 'water', zh: `停水 (${waters.length})`, en: `Water (${waters.length})` },
            { id: 'power', zh: `停電 (${outages.length})`, en: `Power (${outages.length})` },
          ].map((t) => (
            <button
              key={t.id}
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 10.8, padding: '2px 8px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {tab === 'news' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`pill-btn ${!newsLocOnly ? 'active' : ''}`}
                  onClick={() => setNewsLocOnly(false)}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                >
                  {isZh ? `全部 (${liveNews.length})` : `All (${liveNews.length})`}
                </button>
                <button
                  type="button"
                  className={`pill-btn ${newsLocOnly ? 'active' : ''}`}
                  onClick={() => setNewsLocOnly(true)}
                  style={{ fontSize: 10.5, padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  <MapPin size={10} />
                  {isZh ? `有地圖位置 (${geoNewsCount})` : `On Map (${geoNewsCount})`}
                </button>
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {isZh ? '來源：RTHK 港台 · 政府新聞網' : 'RTHK · Gov News'}
              </span>
            </div>

            {shownNews.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '正在載入最新香港即時新聞…' : 'Loading live Hong Kong news…'}
              </div>
            ) : (
              shownNews.map((n) => {
                const cm = NEWS_CAT_META[n.cat] || NEWS_CAT_META.civic;
                const canLocate = Boolean(n.hasLocation && Number.isFinite(n.lat) && Number.isFinite(n.lng));
                const tStr = formatNewsTime(n.pubDate);
                return (
                  <div
                    key={n.id}
                    className="child-row"
                    onClick={() => {
                      if (canLocate) {
                        onFocusPoi(n.lat, n.lng, 'live_news', {
                          ...n,
                          zh: n.title,
                          en: n.title,
                          name_zh: n.title,
                          name_en: n.title,
                        });
                      }
                    }}
                    style={{
                      alignItems: 'flex-start',
                      textAlign: 'left',
                      cursor: canLocate ? 'pointer' : 'default',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', width: '100%' }}>
                      <span style={{ background: cm.bg, color: cm.color, fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                        {isZh ? cm.zh : cm.en}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>{n.source}</span>
                      {canLocate && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10, fontWeight: 800, color: '#0b5cab', background: '#eff6ff', padding: '1px 6px', borderRadius: 999 }}>
                          <MapPin size={9} />
                          {n.locationZh}
                        </span>
                      )}
                      {tStr && <span className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>{tStr}</span>}
                    </div>
                    <div style={{ fontSize: 12.2, fontWeight: 700, lineHeight: 1.4, color: 'var(--text-primary)' }}>
                      {n.title}
                    </div>
                    {n.desc && n.desc !== n.title && (
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        {n.desc.slice(0, 110)}{n.desc.length > 110 ? '…' : ''}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2 }}>
                      {canLocate && (
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0b5cab' }}>
                          {isZh ? '在地圖顯示位置 ›' : 'Show on map ›'}
                        </span>
                      )}
                      {n.link && (
                        <a
                          href={n.link}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, color: '#4f46e5', textDecoration: 'none' }}
                        >
                          {isZh ? '原文' : 'Source'} <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'incidents' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {incidents.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '現時運輸署特別交通消息一切正常' : 'No special traffic incidents reported'}
              </div>
            ) : (
              incidents.map((it) => {
                const isCleared = it.kind === 'cleared';
                const badgeCol = isCleared
                  ? '#16a34a'
                  : it.kind === 'accident'
                  ? '#dc2626'
                  : it.kind === 'water_burst'
                  ? '#0284c7'
                  : it.kind === 'closure'
                  ? '#ea580c'
                  : '#4f46e5';
                const badgeLbl = isCleared
                  ? isZh ? '✅ 已解封' : '✅ Re-opened'
                  : it.kind === 'accident'
                  ? isZh ? '🚨 交通意外' : '🚨 Accident'
                  : it.kind === 'water_burst'
                  ? isZh ? '💦 爆水管/封路' : '💦 Water Burst'
                  : it.kind === 'closure'
                  ? isZh ? '🚧 緊急維修/封路' : '🚧 Closure'
                  : isZh ? '📢 交通公告' : '📢 Notice';
                return (
                  <button
                    key={it.id}
                    className="child-row"
                    onClick={() => onFocusPoi(it.lat, it.lng, 'traffic_incidents', it)}
                    style={{ alignItems: 'flex-start', textAlign: 'left' }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                        <span style={{ background: `${badgeCol}18`, color: badgeCol, fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                          {badgeLbl}
                        </span>
                        {it.matchedLocation && (
                          <span style={{ fontSize: 10, fontWeight: 700, color: '#0f172a' }}>📍 {it.matchedLocation}</span>
                        )}
                        {it.refDate && <span className="num" style={{ fontSize: 10, color: 'var(--text-muted)' }}>{it.refDate}</span>}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.4 }}>{it.zh}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.45 }}>
                        {it.desc.slice(0, 120)}{it.desc.length > 120 ? '…' : ''}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {tab === 'roadworks' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {roadworks.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '暫無運輸署進行中道路工程座標資料' : 'No active TD roadworks'}
              </div>
            ) : (
              roadworks.map((rw) => (
                <button
                  key={rw.id}
                  className="child-row"
                  onClick={() => onFocusPoi(rw.lat, rw.lng, 'roadworks', rw)}
                  style={{ alignItems: 'flex-start', textAlign: 'left' }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Construction size={12} color="#ea580c" />
                      <strong style={{ fontSize: 12 }}>{isZh ? rw.roadZh : rw.roadEn}</strong>
                      <span style={{ fontSize: 10, background: '#ffedd5', color: '#9a3412', fontWeight: 700, padding: '0 6px', borderRadius: 999 }}>
                        {isZh ? rw.districtZh : rw.districtEn}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {isZh ? rw.worksTypeZh : rw.worksTypeEn} · {isZh ? rw.locDetailZh : rw.locDetailEn}
                    </div>
                    <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                      🕒 {rw.start} → {rw.end}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'water' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {waters.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: '#0f766e', background: '#f0fdfa' }}>
                🟢 {isZh ? '全港暫無水務署停水通告（或載入中）' : 'No active WSD water suspension notices'}
              </div>
            ) : (
              waters.map((w) => {
                const isEmg = /緊急|emergency/i.test(`${w.natureZh} ${w.natureEn}`);
                return (
                  <button
                    key={w.id}
                    className="child-row"
                    onClick={() =>
                      onFocusPoi(w.lat, w.lng, 'water_suspensions', {
                        ...w,
                        name_zh: `${w.districtZh} ${w.natureZh} (${w.waterTypeZh})`,
                        name_en: `${w.districtEn} ${w.natureEn} (${w.waterTypeEn})`,
                      })
                    }
                    style={{ alignItems: 'flex-start', textAlign: 'left' }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <Droplets size={12} color={isEmg ? '#dc2626' : '#0284c7'} />
                        <span style={{ fontWeight: 800, fontSize: 12 }}>{isZh ? w.districtZh : w.districtEn}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '0 6px', borderRadius: 999, background: isEmg ? '#fee2e2' : '#e0f2fe', color: isEmg ? '#b91c1c' : '#0369a1' }}>
                          {isZh ? `${w.natureZh} · ${w.waterTypeZh}` : `${w.natureEn} · ${w.waterTypeEn}`}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-primary)', marginTop: 3, lineHeight: 1.4 }}>
                        {isZh ? w.addrZh : w.addrEn}
                      </div>
                      <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                        🕒 {w.startTime} → {w.resumeTime} ({isZh ? w.statusZh : w.statusEn})
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {tab === 'power' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card">
              <div style={{ fontWeight: 800, fontSize: 12, color: '#b45309', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Zap size={13} />
                <span>{isZh ? '中電 / 港燈 供電及停電事故監察' : 'CLP & HK Electric Power Supply Monitor'}</span>
              </div>
              {outages.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {outages.map((o) => (
                    <button
                      key={o.id}
                      className="child-row"
                      onClick={() => onFocusPoi(o.lat, o.lng, 'power_outages', o)}
                      style={{ borderColor: '#fca5a5', background: '#fef2f2', textAlign: 'left' }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 12, color: '#991b1b' }}>⚡ {o.zh}</div>
                        <div style={{ fontSize: 11, color: '#7f1d1d', marginTop: 2 }}>{o.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11.5, color: '#15803d', background: '#f0fdf4', padding: '7px 9px', borderRadius: 7 }}>
                  🟢 {isZh ? '電網監察正常：過去 24 小時運輸署及政府新聞公報未錄得大規模停電或電力故障。' : 'Grid Monitor Normal: No active major power outages in Gov/TD feeds.'}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', fontSize: 11 }}>
                <a href="tel:27288333" className="btn btn-sm" style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}>
                  📞 {isZh ? '中電 24h 熱線 2728 8333' : 'CLP 2728 8333'}
                </a>
                <a href="tel:25554000" className="btn btn-sm" style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}>
                  📞 {isZh ? '港燈 24h 熱線 2555 4000' : 'HKE 2555 4000'}
                </a>
              </div>
            </div>

            {journeyTimes.length > 0 && (
              <div className="stat-card">
                <div style={{ fontWeight: 800, fontSize: 12, color: '#0369a1', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Gauge size={13} />
                  <span>{isZh ? '運輸署實時過海及主要隧道行車時間' : 'TD Live Tunnel & Highway Journey Times'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {journeyTimes.slice(0, 12).map((jt) => {
                    const col = jt.colorId === 1 ? '#dc2626' : jt.colorId === 2 ? '#d97706' : '#15803d';
                    const bg = jt.colorId === 1 ? '#fef2f2' : jt.colorId === 2 ? '#fffbeb' : '#f0fdf4';
                    return (
                      <div key={jt.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 8px', borderRadius: 7, background: bg, fontSize: 11.5 }}>
                        <span style={{ fontWeight: 600 }}>{isZh ? jt.labelZh : jt.labelEn}</span>
                        <strong className="num" style={{ color: col }}>{jt.mins} {isZh ? '分鐘' : 'min'}</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
