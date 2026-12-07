import { ChevronRight, X } from 'lucide-react';
import { LIGHT_RAIL_LINE_BY_CODE } from '../data/lightRailMeta';
import { MTR_LINE_BY_CODE, MTR_STATIONS } from '../data/mtrData';
import { formatHaWait } from '../services/realtimeApi';
import { haversineKm } from '../utils/metrics';
import { CATEGORY_META } from './PoiDetailDrawer';

function formatDistLabel(distKm, isZh) {
  if (distKm == null || !Number.isFinite(distKm)) return null;
  if (distKm < 1) return `${Math.round(distKm * 1000)}m`;
  return `${distKm.toFixed(1)}km${isZh ? '' : ''}`;
}

export default function PoiMiniCard({
  lang,
  poi,
  mtrStationCode,
  liveData,
  userLocation,
  onExpand,
  onClose,
}) {
  const isZh = lang === 'zh';

  // Case A: Heavy Rail MTR Station
  if (mtrStationCode && !poi) {
    const st = MTR_STATIONS[mtrStationCode];
    if (!st) return null;
    const title = isZh ? `${st.name_zh}站` : `${st.name_en} Station`;
    const distKm =
      userLocation && st.lat != null && st.lng != null
        ? haversineKm([userLocation.lat, userLocation.lng], [st.lat, st.lng])
        : null;
    const distStr = formatDistLabel(distKm, isZh);

    return (
      <div
        className="hk-poi-mini-card"
        role="button"
        tabIndex={0}
        onClick={onExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpand();
          }
        }}
      >
        <div className="hk-poi-mini-icon" style={{ background: '#dc262618', color: '#dc2626' }}>
          🚇
        </div>
        <div className="hk-poi-mini-body">
          <div className="hk-poi-mini-title-row">
            <span className="hk-poi-mini-title">{title}</span>
            <span className="hk-poi-mini-cat">{isZh ? '港鐵站' : 'MTR'}</span>
            {distStr && <span className="hk-poi-mini-dist">{distStr}</span>}
          </div>
          <div className="hk-poi-mini-pills">
            {(st.lines || []).slice(0, 5).map((lineCode) => {
              const line = MTR_LINE_BY_CODE[lineCode];
              return (
                <span
                  key={lineCode}
                  className="hk-poi-mini-pill"
                  style={{ background: line?.color || '#334155', color: '#ffffff' }}
                >
                  {isZh ? line?.name_zh || lineCode : lineCode}
                </span>
              );
            })}
            {(mtrStationCode === 'CEN' || mtrStationCode === 'HOK') && (
              <span
                className="hk-poi-mini-pill"
                style={{ background: '#0f172a', color: '#ffffff' }}
              >
                {mtrStationCode === 'CEN'
                  ? isZh
                    ? '↔ 香港站直達轉乘'
                    : '↔ Hong Kong Stn'
                  : isZh
                    ? '↔ 中環站直達轉乘'
                    : '↔ Central Stn'}
              </span>
            )}
            {(mtrStationCode === 'TST' || mtrStationCode === 'ETS') && (
              <span
                className="hk-poi-mini-pill"
                style={{ background: '#475569', color: '#ffffff' }}
              >
                {mtrStationCode === 'TST'
                  ? isZh
                    ? '↔ 尖東站隧道轉乘'
                    : '↔ East TST Stn'
                  : isZh
                    ? '↔ 尖沙咀站隧道轉乘'
                    : '↔ TST Stn'}
              </span>
            )}
          </div>
        </div>
        <div className="hk-poi-mini-actions">
          <button
            type="button"
            className="hk-poi-mini-detail-btn"
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
          >
            <span>{isZh ? '詳情' : 'Details'}</span>
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className="hk-poi-mini-close-btn"
            aria-label={isZh ? '關閉' : 'Close'}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  // Case B: Any POI across all 50+ layers
  if (!poi) return null;

  const key = poi.overlayKey || 'poi';
  const cat = CATEGORY_META[key] || {
    emoji: '📍',
    zh: '地點資訊',
    en: 'Place Info',
    color: '#2563eb',
  };

  const title = isZh
    ? poi.name_zh || poi.zh || poi.title_zh || poi.name || poi.station_zh || poi.name_en || poi.en || cat.zh
    : poi.name_en || poi.en || poi.title_en || poi.name || poi.station_en || poi.name_zh || poi.zh || cat.en;

  const distKm =
    userLocation && poi.lat != null && poi.lng != null
      ? haversineKm([userLocation.lat, userLocation.lng], [poi.lat, poi.lng])
      : null;
  const distStr = formatDistLabel(distKm, isZh);

  // Build concise 1-line summary tailored by layer type
  let subtitle = null;
  let routePills = null;

  if (key === 'light_rail' && Array.isArray(poi.routes) && poi.routes.length > 0) {
    routePills = poi.routes.slice(0, 7).map((code) => ({
      label: code,
      color: LIGHT_RAIL_LINE_BY_CODE[code]?.color || '#d97706',
    }));
  } else if ((key === 'bus_stops' || key === 'gmb_stops') && Array.isArray(poi.routes) && poi.routes.length > 0) {
    routePills = poi.routes.slice(0, 6).map((r) => {
      const lbl = typeof r === 'string' ? r : r.route || r.code || '';
      return { label: lbl, color: key === 'gmb_stops' ? '#059669' : '#dc2626' };
    });
  } else if (key === 'hospitals') {
    const haList = liveData?.haWait || [];
    const matched = haList.find(
      (h) =>
        (poi.name_zh && h.hospName && h.hospName.includes(poi.name_zh.replace(/醫院$/, ''))) ||
        (poi.name_en && h.hospNameEn && h.hospNameEn.toLowerCase().includes(poi.name_en.toLowerCase().slice(0, 10)))
    );
    subtitle = matched
      ? `${isZh ? '急症室輪候' : 'A&E Wait'}: ${formatHaWait(matched.topWait, lang)}`
      : isZh
        ? poi.addr_zh || poi.district_zh || '公立醫院急症室'
        : poi.addr_en || poi.district_en || 'Public Hospital A&E';
  } else if (key === 'carparks') {
    const vac = poi.vacancy ?? poi.privateCarVacancy;
    subtitle =
      vac != null && vac >= 0
        ? `${isZh ? '私家車實時空位' : 'Live Vacancy'}: ${vac}`
        : isZh
          ? poi.addr_zh || poi.address_zh || '點擊詳情查看實時空位'
          : poi.addr_en || poi.address_en || 'Tap Details for live vacancy';
  } else if (key === 'weather' && poi.temp != null) {
    subtitle = `${poi.temp}°C${poi.rh != null ? ` · ${isZh ? '濕度' : 'RH'} ${poi.rh}%` : ''}`;
  } else if (key === 'aqhi' && poi.aqhi != null) {
    subtitle = `AQHI ${poi.aqhi}${poi.health_risk ? ` · ${poi.health_risk}` : ''}`;
  } else {
    subtitle = isZh
      ? poi.addr_zh || poi.address_zh || poi.subtitle_zh || poi.district_zh || poi.desc_zh || poi.area_zh || cat.zh
      : poi.addr_en || poi.address_en || poi.subtitle_en || poi.district_en || poi.desc_en || poi.area_en || cat.en;
  }

  return (
    <div
      className="hk-poi-mini-card"
      role="button"
      tabIndex={0}
      onClick={onExpand}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onExpand();
        }
      }}
    >
      <div className="hk-poi-mini-icon" style={{ background: `${cat.color}18`, color: cat.color }}>
        {cat.emoji}
      </div>
      <div className="hk-poi-mini-body">
        <div className="hk-poi-mini-title-row">
          <span className="hk-poi-mini-title">{title}</span>
          <span className="hk-poi-mini-cat">{isZh ? cat.zh : cat.en}</span>
          {distStr && <span className="hk-poi-mini-dist">{distStr}</span>}
        </div>
        {routePills ? (
          <div className="hk-poi-mini-pills">
            {routePills.map((p, idx) => (
              <span
                key={`${p.label}-${idx}`}
                className="hk-poi-mini-pill"
                style={{ background: p.color, color: '#ffffff' }}
              >
                {p.label}
              </span>
            ))}
            {poi.routes.length > routePills.length && (
              <span className="hk-poi-mini-more">+{poi.routes.length - routePills.length}</span>
            )}
          </div>
        ) : (
          <div className="hk-poi-mini-sub">{subtitle}</div>
        )}
      </div>
      <div className="hk-poi-mini-actions">
        <button
          type="button"
          className="hk-poi-mini-detail-btn"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
        >
          <span>{isZh ? '詳情' : 'Details'}</span>
          <ChevronRight size={14} />
        </button>
        <button
          type="button"
          className="hk-poi-mini-close-btn"
          aria-label={isZh ? '關閉' : 'Close'}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
