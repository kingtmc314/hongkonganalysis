import { useEffect, useMemo, useState } from 'react';
import {
  findStationNearbyItems,
  formatWalkMeta,
  loadStationNearbyDatasets,
} from '../utils/stationNearby';

const TRANSIT_CATS = [
  { key: 'mtr', emoji: '🚇', zh: '港鐵', en: 'MTR', bg: '#eff6ff', color: '#1d4ed8' },
  { key: 'bus', emoji: '🚌', zh: '巴士', en: 'Bus', bg: '#fef2f2', color: '#dc2626' },
  { key: 'gmb', emoji: '🚐', zh: '小巴', en: 'GMB', bg: '#ecfdf5', color: '#059669' },
  { key: 'lrt', emoji: '🚊', zh: '輕鐵', en: 'LRT', bg: '#fffbeb', color: '#b45309' },
  { key: 'tram', emoji: '🚃', zh: '電車', en: 'Tram', bg: '#f0fdf4', color: '#047857' },
  { key: 'ferry', emoji: '⛴️', zh: '渡輪', en: 'Ferry', bg: '#f0f9ff', color: '#0369a1' },
  { key: 'carparks', emoji: '🅿️', zh: '泊車', en: 'Parking', bg: '#f8fafc', color: '#334155' },
];

const AMENITY_CATS = [
  { key: 'banks', emoji: '🏦', zh: '銀行', en: 'Bank', bg: '#fffbeb', color: '#b45309' },
  { key: 'toilets', emoji: '🚻', zh: '公廁', en: 'Toilet', bg: '#f0fdfa', color: '#0d9488' },
  { key: 'stores', emoji: '🏪', zh: '便利店', en: 'Store', bg: '#fff7ed', color: '#c2410c' },
  { key: 'pharmacies', emoji: '💊', zh: '藥房', en: 'Pharmacy', bg: '#f0fdf4', color: '#15803d' },
  { key: 'water', emoji: '💧', zh: '飲水機', en: 'Water', bg: '#f0f9ff', color: '#0284c7' },
];

export default function StationNearbyHub({
  lang = 'zh',
  lat,
  lng,
  currentType = '',
  currentId = '',
  busStops = null,
  gmbStops = null,
  fitnessData = null,
  supportData = null,
  carparks = null,
  onSelectMtrStation,
  onFocusPoi,
  onEnableNearbyOverlays,
}) {
  const isZh = lang === 'zh';
  const [datasets, setDatasets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('amenities'); // 'transport' | 'amenities'
  const [radiusM, setRadiusM] = useState(500);
  const [transitFilter, setTransitFilter] = useState('all');
  const [amenityFilter, setAmenityFilter] = useState('all');

  useEffect(() => {
    let alive = true;
    loadStationNearbyDatasets({
      busStops,
      gmbStops,
      fitness: fitnessData,
      support: supportData,
    }).then((loaded) => {
      if (!alive) return;
      setDatasets(loaded);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [busStops, gmbStops, fitnessData, supportData]);

  // Reset sub-filters when switching stations/stops
  useEffect(() => {
    setTransitFilter('all');
    setAmenityFilter('all');
  }, [lat, lng, currentType, currentId]);

  const nearby = useMemo(() => {
    if (!datasets) return null;
    return findStationNearbyItems({
      lat,
      lng,
      radiusM,
      currentType,
      currentId,
      datasets,
      carparks: carparks || [],
    });
  }, [datasets, lat, lng, radiusM, currentType, currentId, carparks]);

  const visibleTransitRows = useMemo(() => {
    if (!nearby) return [];
    const list = [];
    TRANSIT_CATS.forEach((cat) => {
      if (transitFilter !== 'all' && transitFilter !== cat.key) return;
      (nearby.transport[cat.key] || []).forEach((item) => {
        list.push({ ...item, cat });
      });
    });
    return list.sort((a, b) => a.distM - b.distM);
  }, [nearby, transitFilter]);

  const visibleAmenityRows = useMemo(() => {
    if (!nearby) return [];
    const list = [];
    AMENITY_CATS.forEach((cat) => {
      if (amenityFilter !== 'all' && amenityFilter !== cat.key) return;
      (nearby.amenities[cat.key] || []).forEach((item) => {
        list.push({ ...item, cat });
      });
    });
    return list.sort((a, b) => a.distM - b.distM);
  }, [nearby, amenityFilter]);

  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return null;

  return (
    <div
      className="stat-card"
      style={{
        background: 'linear-gradient(180deg, rgba(248, 250, 252, 0.95), rgba(255, 255, 255, 0.98))',
        border: '1px solid var(--border-subtle)',
      }}
    >
      {/* Header + Radius Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>
          📍 {isZh ? '站點周邊轉乘與生活設施' : 'Nearby Transit & Amenities'}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[300, 500, 800].map((rVal) => (
            <button
              key={rVal}
              type="button"
              className={`pill-btn ${radiusM === rVal ? 'active' : ''}`}
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={() => setRadiusM(rVal)}
            >
              {rVal}m
            </button>
          ))}
        </div>
      </div>

      {/* Primary Two Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'transport' ? 'active' : ''}`}
          style={{
            justifyContent: 'center',
            fontSize: 11,
            padding: '5px 8px',
            fontWeight: 700,
          }}
          onClick={() => setActiveTab('transport')}
        >
          <span>🚍 {isZh ? '附近其他交通' : 'Other Transit'}</span>
          {nearby && <span className="num">({nearby.transportTotal})</span>}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'amenities' ? 'active' : ''}`}
          style={{
            justifyContent: 'center',
            fontSize: 11,
            padding: '5px 8px',
            fontWeight: 700,
          }}
          onClick={() => setActiveTab('amenities')}
        >
          <span>🏪 {isZh ? '銀行・廁所・便利店' : 'Banks・WC・Stores'}</span>
          {nearby && <span className="num">({nearby.amenitiesTotal})</span>}
        </button>
      </div>

      {loading || !nearby ? (
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center', padding: '12px 6px' }}>
          {isZh ? '正在檢索附近交通、銀行、公廁及便利店…' : 'Loading nearby transit, banks, toilets & stores…'}
        </div>
      ) : activeTab === 'transport' ? (
        <div>
          {/* Mode filter pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
            <button
              type="button"
              className={`pill-btn ${transitFilter === 'all' ? 'active' : ''}`}
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={() => setTransitFilter('all')}
            >
              {isZh ? '全部' : 'All'} ({nearby.transportTotal})
            </button>
            {TRANSIT_CATS.filter((c) => (nearby.transport[c.key]?.length || 0) > 0).map((c) => (
              <button
                key={c.key}
                type="button"
                className={`pill-btn ${transitFilter === c.key ? 'active' : ''}`}
                style={{ padding: '2px 7px', fontSize: 10.5 }}
                onClick={() => setTransitFilter(c.key)}
              >
                {c.emoji} {isZh ? c.zh : c.en} ({nearby.transport[c.key].length})
              </button>
            ))}
          </div>

          {onEnableNearbyOverlays && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 7, fontSize: 11 }}
              onClick={() => onEnableNearbyOverlays(['bus_stops', 'gmb_stops', 'light_rail', 'tram'])}
            >
              🗺️ {isZh ? '在地圖顯示附近巴士 / 小巴 / 電車圖層' : 'Show Nearby Bus / GMB / Tram Layers'}
            </button>
          )}

          {visibleTransitRows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '10px 6px', fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div>{isZh ? `${radiusM}m 內暫無其他交通站點` : `No other transit stops within ${radiusM}m`}</div>
              {radiusM < 800 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 6 }}
                  onClick={() => setRadiusM(800)}
                >
                  {isZh ? '擴大搜尋至 800m' : 'Expand to 800m'}
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 280, overflowY: 'auto' }}>
              {visibleTransitRows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="child-row"
                  style={{ padding: '6px 8px', alignItems: 'flex-start' }}
                  onClick={() => {
                    if (item.kind === 'mtr' && item.code) {
                      onSelectMtrStation?.(item.code);
                    } else {
                      onFocusPoi?.(item.lat, item.lng, item.overlayKey, item.raw);
                    }
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          background: item.cat.bg,
                          color: item.cat.color,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: 5,
                          flexShrink: 0,
                        }}
                      >
                        {item.cat.emoji} {isZh ? item.cat.zh : item.cat.en}
                      </span>
                      <span className="child-name" style={{ fontSize: 12 }}>
                        {isZh ? item.zh : item.en}
                        {item.kind === 'mtr' && isZh && !String(item.zh).endsWith('站') ? '站' : ''}
                      </span>
                    </div>

                    {item.kind === 'mtr' && item.lines?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 3 }}>
                        {item.lines.map((l) => (
                          <span
                            key={l.code}
                            style={{
                              background: l.color,
                              color: '#fff',
                              fontSize: 9.5,
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: 999,
                            }}
                          >
                            {isZh ? l.name_zh : l.code}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.routes?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 3 }}>
                        {item.routes.slice(0, 6).map((rno) => (
                          <span
                            key={rno}
                            className="num"
                            style={{
                              background: '#f1f5f9',
                              color: '#0f172a',
                              border: '1px solid #cbd5e1',
                              fontSize: 9.5,
                              fontWeight: 700,
                              padding: '0px 4px',
                              borderRadius: 4,
                            }}
                          >
                            {rno}
                          </span>
                        ))}
                        {item.routes.length > 6 && (
                          <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                            +{item.routes.length - 6}
                          </span>
                        )}
                      </div>
                    )}

                    {item.kind === 'carpark' && item.vacancy != null && (
                      <div className="child-sub num" style={{ marginTop: 2 }}>
                        {isZh ? `實時空位：${item.vacancy}` : `Live spaces: ${item.vacancy}`}
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 6 }}>
                    <div className="num" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {formatWalkMeta(item.distM, lang)}
                    </div>
                    <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                      {item.kind === 'mtr'
                        ? isZh ? '實時列車 ›' : 'Live MTR ›'
                        : isZh ? '查看詳情 ›' : 'Details ›'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div>
          {/* Amenity filter pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
            <button
              type="button"
              className={`pill-btn ${amenityFilter === 'all' ? 'active' : ''}`}
              style={{ padding: '2px 7px', fontSize: 10.5 }}
              onClick={() => setAmenityFilter('all')}
            >
              {isZh ? '全部' : 'All'} ({nearby.amenitiesTotal})
            </button>
            {AMENITY_CATS.map((c) => {
              const cnt = nearby.amenities[c.key]?.length || 0;
              return (
                <button
                  key={c.key}
                  type="button"
                  className={`pill-btn ${amenityFilter === c.key ? 'active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: 10.5, opacity: cnt === 0 ? 0.55 : 1 }}
                  onClick={() => setAmenityFilter(c.key)}
                >
                  {c.emoji} {isZh ? c.zh : c.en} ({cnt})
                </button>
              );
            })}
          </div>

          {onEnableNearbyOverlays && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 7, fontSize: 11 }}
              onClick={() => onEnableNearbyOverlays(['banks', 'toilets', 'supply_stations', 'pharmacies'])}
            >
              🗺️ {isZh ? '在地圖顯示附近銀行 / 公廁 / 便利店圖標' : 'Show Nearby Banks / Toilets / Stores'}
            </button>
          )}

          {visibleAmenityRows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '10px 6px', fontSize: 11.5, color: 'var(--text-muted)' }}>
              <div>{isZh ? `${radiusM}m 內暫無該類設施紀錄` : `No matching amenities within ${radiusM}m`}</div>
              {radiusM < 800 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 6 }}
                  onClick={() => setRadiusM(800)}
                >
                  {isZh ? '擴大搜尋至 800m' : 'Expand to 800m'}
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 280, overflowY: 'auto' }}>
              {visibleAmenityRows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="child-row"
                  style={{ padding: '6px 8px', alignItems: 'flex-start' }}
                  onClick={() => onFocusPoi?.(item.lat, item.lng, item.overlayKey, item.raw)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          background: item.cat.bg,
                          color: item.cat.color,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: 5,
                          flexShrink: 0,
                        }}
                      >
                        {item.cat.emoji} {isZh ? item.cat.zh : item.cat.en}
                      </span>
                      <span className="child-name" style={{ fontSize: 11.8 }}>
                        {isZh ? item.zh : item.en}
                      </span>
                    </div>
                    {(item.subZh || item.subEn) && (
                      <div
                        className="child-sub"
                        style={{
                          fontSize: 10.5,
                          marginTop: 2,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isZh ? item.subZh : item.subEn}
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 6 }}>
                    <div className="num" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {formatWalkMeta(item.distM, lang)}
                    </div>
                    <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                      {isZh ? '定位查看 ›' : 'Locate ›'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
