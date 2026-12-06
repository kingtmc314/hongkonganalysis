import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  LocateFixed,
  MapPin,
  Plane,
  RefreshCw,
  ShieldCheck,
  TrainFront,
  Users,
  X,
} from 'lucide-react';

export function getQueueBadge(q, lang = 'zh', closedOverride = false) {
  const isZh = lang === 'zh';
  if (closedOverride || q === 99) {
    return {
      text: isZh ? '⛔ 暫停／非辦公' : '⛔ Closed',
      color: '#991b1b',
      bg: '#fee2e2',
      dot: '#dc2626',
    };
  }
  if (q === 0) {
    return {
      text: isZh ? '🟢 正常 (<15分)' : '🟢 Normal (<15m)',
      color: '#15803d',
      bg: '#dcfce7',
      dot: '#16a34a',
    };
  }
  if (q === 1) {
    return {
      text: isZh ? '🟡 繁忙 (15–30分)' : '🟡 Busy (15–30m)',
      color: '#b45309',
      bg: '#fef3c7',
      dot: '#f59e0b',
    };
  }
  if (q === 2) {
    return {
      text: isZh ? '🔴 非常繁忙 (>30分)' : '🔴 Very Busy (>30m)',
      color: '#be123c',
      bg: '#ffe4e6',
      dot: '#e11d48',
    };
  }
  return {
    text: isZh ? '🔵 正常運作' : '🔵 Operating',
    color: '#0369a1',
    bg: '#e0f2fe',
    dot: '#0284c7',
  };
}

const PORT_MTR_LINKS = {
  LWS: { code: 'LOW', zh: '羅湖站港鐵實時', en: 'Lo Wu MTR Live' },
  LSC: { code: 'LMC', zh: '落馬洲站港鐵實時', en: 'Lok Ma Chau MTR Live' },
  HGP: { code: 'AUS', zh: '柯士甸站港鐵實時', en: 'Austin MTR Live' },
  AIR: { code: 'AIR', zh: '機場快綫實時', en: 'AEL Live' },
  MAC: { code: 'SHW', zh: '上環站港鐵實時', en: 'Sheung Wan MTR Live' },
  CFT: { code: 'TST', zh: '尖沙咀站港鐵實時', en: 'TST MTR Live' },
};

const CAT_FILTERS = [
  { id: 'all', zh: '全部口岸', en: 'All Ports' },
  { id: 'rail', zh: '鐵路口岸', en: 'Rail' },
  { id: 'road', zh: '陸路口岸', en: 'Land' },
  { id: 'air_sea', zh: '機場 / 碼頭', en: 'Air & Sea' },
];

export default function BorderDrawer({
  lang,
  borderData,
  onRefreshBorder,
  refreshing,
  onFocusPoi,
  onSelectMtrStation,
  onOpenAirportDrawer,
  onSimulateLocation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [cat, setCat] = useState('all');

  const points = useMemo(() => {
    const all = borderData?.controlPoints || [];
    return all
      .filter((p) => {
        if (cat === 'all') return true;
        if (cat === 'air_sea') return p.type === 'air' || p.type === 'sea';
        return p.type === cat;
      })
      .sort((a, b) => {
        const totA = (a.depPax?.total || 0) + (a.arrPax?.total || 0);
        const totB = (b.depPax?.total || 0) + (b.arrPax?.total || 0);
        return totB - totA;
      });
  }, [borderData, cat]);

  const summary = borderData?.summary || {};

  return (
    <aside className="inspector" aria-label="Hong Kong Boundary Control Points Live Flow">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0f766e' }}>
            <ShieldCheck size={13} />
            {isZh ? '入境事務處 · 全港出入境口岸實時與接駁樞紐' : 'ImmD · Live Control Points & Transit Hub'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close border drawer"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {isZh ? '出入境口岸實時人流' : 'HK Border Live Flow'}
            </h2>
            <div className="inspector-subtitle">
              {isZh
                ? `輪候更新：${borderData?.updatedAtHkt || '—'} HKT · 人次統計：${borderData?.paxDate || '—'}`
                : `Queue: ${borderData?.updatedAtHkt || '—'} HKT · Pax Date: ${borderData?.paxDate || '—'}`}
            </div>
          </div>
          <button
            className="btn btn-sm"
            onClick={onRefreshBorder}
            disabled={refreshing}
            title={isZh ? '刷新口岸輪候狀態' : 'Refresh queue status'}
          >
            <RefreshCw size={12} className={refreshing ? 'spin' : ''} />
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 9 }}>
          {CAT_FILTERS.map((c) => (
            <button
              key={c.id}
              className={`chip-pill ${cat === c.id ? 'active' : ''}`}
              onClick={() => setCat(c.id)}
            >
              {isZh ? c.zh : c.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {/* Territory-Wide Daily Passenger Flow KPI Summary */}
        <div className="stat-grid">
          <div className="live-card" style={{ borderColor: '#fecdd3', background: '#fff1f2' }}>
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#be123c' }}>
              <ArrowUpRight size={12} />
              {isZh ? '全港單日出境人次' : 'Total Departures'}
            </div>
            <div className="live-card-value num" style={{ color: '#be123c' }}>
              {summary.totalDep ? summary.totalDep.toLocaleString() : '—'}
            </div>
            <div style={{ fontSize: 10.5, color: '#881337' }}>
              {isZh ? '離港總人流' : 'Outbound Pax'}
            </div>
          </div>

          <div className="live-card" style={{ borderColor: '#bbf7d0', background: '#f0fdf4' }}>
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#15803d' }}>
              <ArrowDownLeft size={12} />
              {isZh ? '全港單日入境人次' : 'Total Arrivals'}
            </div>
            <div className="live-card-value num" style={{ color: '#15803d' }}>
              {summary.totalArr ? summary.totalArr.toLocaleString() : '—'}
            </div>
            <div style={{ fontSize: 10.5, color: '#14532d' }}>
              {isZh ? `合共 ${(summary.totalAll || 0).toLocaleString()} 人次` : `Total ${(summary.totalAll || 0).toLocaleString()}`}
            </div>
          </div>
        </div>

        {/* Official ImmD Portal Link */}
        <a
          href="https://www.immd.gov.hk/hkt/stat_20220101.html"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm"
          style={{ justifyContent: 'center', textDecoration: 'none', width: '100%' }}
        >
          <Users size={12} />
          <span>{isZh ? '入境處官方每日出入境統計 & 過關輪候' : 'ImmD Official Statistics & Waiting Time'}</span>
          <ExternalLink size={11} />
        </a>

        {/* Control Point Cards with Seamless Transit Connections */}
        <div className="child-list" style={{ gap: 8 }}>
          {points.map((cp) => {
            const isClosed = cp.status === 'closed' || cp.depQueue === 99;
            const depSt = getQueueBadge(cp.depQueue, lang, isClosed);
            const arrSt = getQueueBadge(cp.arrQueue, lang, isClosed);
            const depTot = cp.depPax?.total || 0;
            const arrTot = cp.arrPax?.total || 0;
            const sumTot = depTot + arrTot;
            const depPct = sumTot > 0 ? Math.round((depTot / sumTot) * 100) : 50;
            const mtrLink = PORT_MTR_LINKS[cp.code];
            const isAirportRelated = cp.code === 'AIR' || cp.code === 'HZM';

            return (
              <div
                key={cp.code}
                className="transport-card"
                style={{ borderColor: isClosed ? '#fecaca' : undefined }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, cursor: 'pointer' }}
                  onClick={() => onFocusPoi(cp.lat, cp.lng, 'border_ports', cp)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--text-primary)' }}>
                      {isZh ? cp.zh : cp.en}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>
                      🕒 {isZh ? cp.hoursZh : cp.hoursEn}
                    </div>
                  </div>
                  <MapPin size={14} color="#0f766e" style={{ flexShrink: 0, marginTop: 2 }} />
                </div>

                {/* Live Queue Status Badges (Departure & Arrival) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 7 }}>
                  <div style={{ padding: '4px 7px', borderRadius: 7, background: depSt.bg, color: depSt.color, fontSize: 10.5, fontWeight: 700 }}>
                    <div style={{ fontSize: 9.5, opacity: 0.8 }}>{isZh ? '出境過關輪候' : 'Departure Queue'}</div>
                    <div>{depSt.text}</div>
                  </div>
                  <div style={{ padding: '4px 7px', borderRadius: 7, background: arrSt.bg, color: arrSt.color, fontSize: 10.5, fontWeight: 700 }}>
                    <div style={{ fontSize: 9.5, opacity: 0.8 }}>{isZh ? '入境過關輪候' : 'Arrival Queue'}</div>
                    <div>{arrSt.text}</div>
                  </div>
                </div>

                {/* Daily Passenger Traffic Bar */}
                {sumTot > 0 && (
                  <div style={{ marginTop: 7 }}>
                    <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                      <span style={{ color: '#be123c', fontWeight: 700 }}>
                        ↗ {isZh ? '出境' : 'Dep'} {depTot.toLocaleString()}
                      </span>
                      <span style={{ color: '#15803d', fontWeight: 700 }}>
                        ↙ {isZh ? '入境' : 'Arr'} {arrTot.toLocaleString()}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#dcfce7', overflow: 'hidden', display: 'flex' }}>
                      <div style={{ width: `${depPct}%`, background: '#f43f5e' }} />
                      <div style={{ flex: 1, background: '#10b981' }} />
                    </div>
                    <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
                      {isZh
                        ? `港人 ${((cp.depPax?.hk || 0) + (cp.arrPax?.hk || 0)).toLocaleString()} · 內地客 ${((cp.depPax?.mainland || 0) + (cp.arrPax?.mainland || 0)).toLocaleString()} · 其他 ${((cp.depPax?.other || 0) + (cp.arrPax?.other || 0)).toLocaleString()}`
                        : `HK ${((cp.depPax?.hk || 0) + (cp.arrPax?.hk || 0)).toLocaleString()} · Mainland ${((cp.depPax?.mainland || 0) + (cp.arrPax?.mainland || 0)).toLocaleString()}`}
                    </div>
                  </div>
                )}

                {/* Complete Multi-Modal Connecting Transport Directory */}
                {cp.transports?.length > 0 ? (
                  <div
                    style={{
                      marginTop: 7,
                      padding: '7px 9px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>🚌 {isZh ? '口岸全部接駁交通' : 'Connecting Transport'}</span>
                      <span style={{ fontSize: 9.5, fontWeight: 700, color: '#64748b' }}>
                        {cp.transports.length} {isZh ? '類交通' : 'modes'}
                      </span>
                    </div>
                    {cp.transports.map((tr, i) => {
                      const mStr = String(tr.mode || '');
                      const modeBg =
                        /港鐵|機鐵|高鐵/.test(mStr)
                          ? '#0075c2'
                          : /九巴|城巴|嶼巴|皇巴|金巴|巴士|過境|跨境|機場/.test(mStr)
                          ? '#dc2626'
                          : /小巴/.test(mStr)
                          ? '#16a34a'
                          : /客輪|快船|渡輪/.test(mStr)
                          ? '#0284c7'
                          : /電車/.test(mStr)
                          ? '#047857'
                          : '#475569';
                      return (
                        <div
                          key={i}
                          style={{
                            paddingTop: i > 0 ? 5 : 0,
                            borderTop: i > 0 ? '1px dashed #e2e8f0' : 'none',
                            fontSize: 10.5,
                            lineHeight: 1.4,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                              <span style={{ background: modeBg, color: '#fff', fontSize: 9.5, fontWeight: 800, padding: '1px 6px', borderRadius: 4, flexShrink: 0 }}>
                                {tr.mode}
                              </span>
                              <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {tr.route}
                              </span>
                            </div>
                            {tr.fare && tr.fare !== '—' && (
                              <span style={{ fontSize: 9.5, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 6px', borderRadius: 999, flexShrink: 0 }} className="num">
                                {tr.fare}
                              </span>
                            )}
                          </div>
                          <div style={{ color: '#475569', marginTop: 2 }}>
                            {isZh ? tr.detailZh : tr.detailEn}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: 10.5, color: '#0369a1', marginTop: 5, fontWeight: 600 }}>
                    🚌 {isZh ? cp.transportZh : cp.transportEn}
                  </div>
                )}

                {/* Cross-Module Transit Action Buttons */}
                {!isClosed && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7, paddingTop: 6, borderTop: '1px dashed var(--border-subtle)' }}>
                    {mtrLink && onSelectMtrStation && (
                      <button
                        type="button"
                        className="connect-pill"
                        onClick={() => onSelectMtrStation(mtrLink.code)}
                      >
                        <TrainFront size={11} color="#0075c2" />
                        <span>{isZh ? mtrLink.zh : mtrLink.en}</span>
                      </button>
                    )}
                    {isAirportRelated && onOpenAirportDrawer && (
                      <button
                        type="button"
                        className="connect-pill"
                        onClick={onOpenAirportDrawer}
                      >
                        <Plane size={11} color="#0369a1" />
                        <span>{isZh ? '實時航班與機場巴士' : 'Flights & Airport Buses'}</span>
                      </button>
                    )}
                    {onSimulateLocation && (
                      <button
                        type="button"
                        className="connect-pill"
                        onClick={() => onSimulateLocation(cp.lat, cp.lng)}
                      >
                        <LocateFixed size={11} color="#2563eb" />
                        <span>{isZh ? '口岸周邊巴士/配套' : 'Nearby Buses'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
