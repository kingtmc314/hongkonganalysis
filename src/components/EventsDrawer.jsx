import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  TrainFront,
  AlertTriangle,
  Users,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import {
  EVENT_CATS,
  CROWD_LEVEL_META,
  getTodayHktIso,
  getEventTimingStatus,
  formatEventDateRange,
  matchEventLiveTraffic,
} from '../data/eventsMeta';

const TIME_SCOPES = [
  { id: 'all', zh: '全部未來', en: 'All Upcoming' },
  { id: 'today', zh: '🔥 今日/進行中', en: '🔥 Live/Today' },
  { id: '7d', zh: '⚡ 7日內', en: '⚡ Next 7d' },
  { id: '30d', zh: '🗓️ 30日內', en: '🗓️ Next 30d' },
];

export default function EventsDrawer({
  lang,
  eventsData,
  trafficData,
  onFocusEvent,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [catFilter, setCatFilter] = useState('all');
  const [timeScope, setTimeScope] = useState('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [sheetPeek, setSheetPeek] = useState(false);

  const todayIso = useMemo(() => getTodayHktIso(), []);
  const allEvents = useMemo(() => eventsData?.events || [], [eventsData]);

  const catCounts = useMemo(() => {
    const c = { all: allEvents.length };
    allEvents.forEach((ev) => {
      c[ev.cat] = (c[ev.cat] || 0) + 1;
    });
    return c;
  }, [allEvents]);

  const liveTodayCount = useMemo(
    () =>
      allEvents.filter((ev) => {
        const st = getEventTimingStatus(ev, todayIso);
        return st.key === 'today' || st.key === 'live';
      }).length,
    [allEvents, todayIso]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (catFilter !== 'all' && ev.cat !== catFilter) return false;
      const st = getEventTimingStatus(ev, todayIso);
      if (st.key === 'past') return false;
      if (timeScope === 'today' && st.key !== 'today' && st.key !== 'live') return false;
      if (timeScope === '7d' && st.daysAway > 7) return false;
      if (timeScope === '30d' && st.daysAway > 30) return false;
      if (q) {
        const hay = `${ev.titleZh} ${ev.titleEn} ${ev.venueZh} ${ev.venueEn} ${ev.districtZh} ${ev.subTag || ''} ${ev.organizer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEvents, catFilter, timeScope, query, todayIso]);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Hong Kong Major Events">
      <div
        className="sheet-handle"
        onClick={() => setSheetPeek((v) => !v)}
        title={isZh ? '點擊縮細／展開版面' : 'Tap to shrink or expand'}
      />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#db2777', fontWeight: 800 }}>
            🎪 {isZh ? `全港大型活動 · 自動更新 (${allEvents.length})` : `HK Major Events · Auto (${allEvents.length})`}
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
                background: sheetPeek ? '#0f172a' : '#fdf2f8',
                color: sheetPeek ? '#ffffff' : '#be185d',
                borderColor: sheetPeek ? '#0f172a' : '#fbcfe8',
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
              {isZh ? '🎤 演唱會 · 🏃 跑步/越野賽 · 🏆 體育盛事' : '🎤 Concerts · 🏃 Running/Trail · 🏆 Sports'}
            </h2>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
              <span>
                {isZh
                  ? `今日／進行中 ${liveTodayCount} 項 · 當刻至未來共 ${allEvents.length} 項`
                  : `${liveTodayCount} live/today · ${allEvents.length} upcoming`}
              </span>
              {eventsData?.updatedAt && (
                <span>
                  {isZh ? '自動更新：' : 'Auto: '}
                  {String(eventsData.updatedAt).slice(0, 16).replace('T', ' ')}
                </span>
              )}
            </div>

            {/* Search */}
            <div style={{ position: 'relative', marginTop: 7 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜尋演唱會、馬拉松、HK100、紅館、啟德、大帽山…' : 'Search concert, marathon, HK100, Coliseum, Kai Tak…'}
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
                {isZh ? `全部 (${catCounts.all || 0})` : `All (${catCounts.all || 0})`}
              </button>
              {Object.entries(EVENT_CATS).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  className={`pill-btn ${catFilter === key ? 'active' : ''}`}
                  onClick={() => setCatFilter(key)}
                  style={{
                    fontSize: 10.5,
                    padding: '2px 7px',
                    borderColor: catFilter === key ? meta.color : undefined,
                    background: catFilter === key ? meta.color : undefined,
                  }}
                >
                  {meta.icon} {isZh ? meta.zh : meta.en} ({catCounts[key] || 0})
                </button>
              ))}
            </div>

            {/* Time scope pills */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
              {TIME_SCOPES.map((ts) => (
                <button
                  key={ts.id}
                  type="button"
                  onClick={() => setTimeScope(ts.id)}
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 999,
                    border: `1px solid ${timeScope === ts.id ? '#0f172a' : 'var(--border-subtle)'}`,
                    background: timeScope === ts.id ? '#0f172a' : 'var(--bg-surface)',
                    color: timeScope === ts.id ? '#ffffff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  {isZh ? ts.zh : ts.en}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.length === 0 ? (
          <div className="ui-card" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, padding: 18 }}>
            {isZh ? '沒有符合條件的活動，可切換時間範圍或分類。' : 'No matching events found. Try another category or timeframe.'}
          </div>
        ) : (
          filtered.slice(0, 120).map((ev) => {
            const cMeta = EVENT_CATS[ev.cat] || EVENT_CATS.culture;
            const tSt = getEventTimingStatus(ev, todayIso);
            const crowd = CROWD_LEVEL_META[ev.crowdLevel] || CROWD_LEVEL_META.medium;
            const liveTraffic = matchEventLiveTraffic(ev, trafficData);
            const isExpanded = expandedId === ev.id;

            return (
              <div
                key={ev.id}
                className="ui-card"
                style={{
                  padding: '9px 10px',
                  borderLeft: `3.5px solid ${cMeta.color}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                {/* Top badges row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: cMeta.bg,
                        color: cMeta.color,
                        border: `1px solid ${cMeta.border}`,
                      }}
                    >
                      {cMeta.icon} {isZh ? cMeta.zh : cMeta.en}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: tSt.bg,
                        color: tSt.color,
                      }}
                    >
                      {isZh ? tSt.zh : tSt.en}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: crowd.bg,
                        color: crowd.color,
                      }}
                    >
                      {crowd.icon} {isZh ? crowd.zh : crowd.en}
                    </span>
                  </div>
                  {liveTraffic.length > 0 && (
                    <span style={{ fontSize: 9.8, fontWeight: 800, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', padding: '1px 5px', borderRadius: 6 }}>
                      🚧 {isZh ? `周邊交通消息 (${liveTraffic.length})` : `Live Traffic (${liveTraffic.length})`}
                    </span>
                  )}
                </div>

                {/* Event title */}
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  {isZh ? ev.titleZh : ev.titleEn || ev.titleZh}
                </div>

                {/* Core Date, Time & Venue */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.2, color: 'var(--text-secondary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={12} color={cMeta.color} style={{ flexShrink: 0 }} />
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formatEventDateRange(ev, lang)}</span>
                    {ev.subTag && (
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>· {ev.subTag}</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} color="#64748b" style={{ flexShrink: 0 }} />
                    <span>{isZh ? ev.timeZh : ev.timeEn || ev.timeZh}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={12} color="#dc2626" style={{ flexShrink: 0 }} />
                    <span style={{ fontWeight: 600 }}>
                      {isZh ? ev.venueZh : ev.venueEn || ev.venueZh}
                      {ev.districtZh ? ` (${isZh ? ev.districtZh : ev.districtEn})` : ''}
                    </span>
                  </div>
                </div>

                {/* Action Row */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onFocusEvent?.(ev)}
                    style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe', fontWeight: 700, fontSize: 11 }}
                  >
                    📍 {isZh ? '地圖定位＋詳情' : 'Locate & Details'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                    style={{ fontSize: 11 }}
                  >
                    {isExpanded ? (isZh ? '收起交通/封路/人流 ▴' : 'Hide Info ▴') : (isZh ? '交通 · 封路 · 人流 ▾' : 'Transit · Closures · Crowd ▾')}
                  </button>
                  {ev.mtr && onSelectMtrStation && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectMtrStation(ev.mtr)}
                      style={{ fontSize: 10.5 }}
                    >
                      🚇 {isZh ? '最近港鐵' : 'Nearest MTR'}
                    </button>
                  )}
                </div>

                {/* Expanded Transport, Road Closures, Crowd & Official Link */}
                {isExpanded && (
                  <div style={{ marginTop: 4, paddingTop: 6, borderTop: '1px dashed var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.2, lineHeight: 1.45 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                      <TrainFront size={13} color="#0284c7" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong style={{ color: '#0369a1' }}>{isZh ? '公共交通：' : 'Transport: '}</strong>
                        {isZh ? ev.transportZh : ev.transportEn}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                      <AlertTriangle size={13} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong style={{ color: '#b45309' }}>{isZh ? '封路及交通安排：' : 'Road Closures: '}</strong>
                        {isZh ? ev.roadClosureZh : ev.roadClosureEn}
                      </div>
                    </div>
                    {liveTraffic.length > 0 && (
                      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 7, padding: '5px 7px', color: '#991b1b', fontSize: 10.8 }}>
                        <strong>🚨 {isZh ? '運輸署實時周邊交通／封路消息：' : 'Live TD Nearby Traffic Alerts:'}</strong>
                        {liveTraffic.map((lt, idx) => (
                          <div key={idx} style={{ marginTop: 2 }}>• {isZh ? lt.textZh : lt.textEn || lt.textZh}</div>
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                      <Users size={13} color={crowd.color} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong style={{ color: crowd.color }}>{isZh ? '人流評估：' : 'Crowd Advisory: '}</strong>
                        {isZh ? ev.crowdZh : ev.crowdEn}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: 10.5, color: 'var(--text-muted)' }}>
                      <span>{ev.price ? `${isZh ? '票價／組別：' : 'Fee/Dist: '}${ev.price}` : ev.organizer}</span>
                      {ev.url && (
                        <a
                          href={ev.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2563eb', fontWeight: 700, textDecoration: 'none' }}
                        >
                          {isZh ? '官方詳情' : 'Official Link'} <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {filtered.length > 120 && (
          <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', padding: '4px 0 8px' }}>
            {isZh ? `已顯示首 120 項（共 ${filtered.length} 項），請使用搜尋或分類篩選查看更多。` : `Showing first 120 of ${filtered.length} events. Use search or filters to narrow down.`}
          </div>
        )}
      </div>
    </aside>
  );
}
